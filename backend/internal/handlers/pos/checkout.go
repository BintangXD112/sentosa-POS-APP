package pos

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"pos-backend/internal/database"
)

type CartItemInput struct {
	ProductID uuid.UUID `json:"product_id"`
	Quantity  int       `json:"quantity"`
}

type CheckoutPaymentInput struct {
	Method     string `json:"method"` // 'cash', 'transfer', 'qris', 'debit'
	AmountPaid int64  `json:"amount_paid"`
}

type CheckoutRequest struct {
	IdempotencyKey        string                          `json:"idempotency_key"`
	Items                 []CartItemInput                 `json:"items"`
	Payment               CheckoutPaymentInput            `json:"payment"`
	AdditionalPayment     *CheckoutAdditionalPaymentInput `json:"additional_payment,omitempty"`
	Notes                 string                          `json:"notes"`
	CustomerID            *uuid.UUID                      `json:"customer_id,omitempty"`
	PromoCode             string                          `json:"promo_code,omitempty"`
	LoyaltyPointsToRedeem int                             `json:"loyalty_points_to_redeem,omitempty"`
}

type CheckoutAdditionalPaymentInput struct {
	Method string `json:"method"`
	Amount int64  `json:"amount"`
}

type CheckoutReceiptLine struct {
	SaleLineID  uuid.UUID `json:"sale_line_id,omitempty"`
	ProductID   uuid.UUID `json:"product_id"`
	ProductName string    `json:"product_name"`
	UnitPrice   int64     `json:"unit_price"`
	Quantity    int       `json:"quantity"`
	Subtotal    int64     `json:"subtotal"`
	CostPrice   int64     `json:"-"`
}

type CheckoutResponse struct {
	SaleID        uuid.UUID             `json:"sale_id"`
	ReceiptNumber string                `json:"receipt_number"`
	BranchName    string                `json:"branch_name"`
	CashierName   string                `json:"cashier_name"`
	CreatedAt     time.Time             `json:"created_at"`
	Subtotal      int64                 `json:"subtotal"`
	Discount      int64                 `json:"discount"`
	Tax           int64                 `json:"tax"`
	Total         int64                 `json:"total"`
	PaymentMethod string                `json:"payment_method"`
	AmountPaid    int64                 `json:"amount_paid"`
	ChangeDue     int64                 `json:"change_due"`
	Lines         []CheckoutReceiptLine `json:"lines"`
}

func ProcessCheckout(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	cashierName := c.Locals("full_name").(string)

	var req CheckoutRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid checkout payload",
		})
	}

	// 1. Idempotency Key validation
	if strings.TrimSpace(req.IdempotencyKey) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Idempotency key is required",
		})
	}
	requestBytes, _ := json.Marshal(req)
	requestHashBytes := sha256.Sum256(requestBytes)
	requestHash := hex.EncodeToString(requestHashBytes[:])

	// Check if this idempotency key already processed
	var savedStatus int
	var savedBody string
	var savedHash string
	err := database.Pool.QueryRow(c.Context(), `
		SELECT response_status, response_body, request_hash
		FROM idempotency_records 
		WHERE key = $1 AND business_id = $2
	`, req.IdempotencyKey, bizID).Scan(&savedStatus, &savedBody, &savedHash)

	if err == nil {
		if savedHash != "" && savedHash != requestHash {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Idempotency key sudah digunakan untuk transaksi berbeda"})
		}
		// Return saved idempotent response
		c.Set("Content-Type", "application/json")
		c.Set("X-Idempotent-Replay", "true")
		return c.Status(savedStatus).SendString(savedBody)
	}
	if err != pgx.ErrNoRows {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal memeriksa transaksi sebelumnya"})
	}

	if len(req.Items) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Cart cannot be empty",
		})
	}
	if req.LoyaltyPointsToRedeem < 0 || (req.LoyaltyPointsToRedeem > 0 && req.CustomerID == nil) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Pilih pelanggan dan jumlah poin yang valid untuk penukaran"})
	}

	// Validate payment methods
	switch req.Payment.Method {
	case "qris":
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "QRIS hanya tersedia untuk simulasi"})
	case "cash", "transfer", "debit":
	default:
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Unsupported payment method. Supported: cash, transfer, debit",
		})
	}
	if req.AdditionalPayment != nil && (req.Payment.Method != "cash" || (req.AdditionalPayment.Method != "transfer" && req.AdditionalPayment.Method != "debit") || req.AdditionalPayment.Amount <= 0) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Pembayaran campuran harus berupa tunai dan transfer atau debit dengan nominal valid"})
	}

	// Begin Atomic Transaction
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Gagal memulai transaksi",
		})
	}
	defer tx.Rollback(c.Context())
	if req.CustomerID != nil {
		var exists bool
		if err := tx.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM customers WHERE id=$1 AND business_id=$2)`, *req.CustomerID, bizID).Scan(&exists); err != nil || !exists {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Pelanggan tidak ditemukan"})
		}
		if req.LoyaltyPointsToRedeem > 0 {
			var pointsBalance int
			if err := tx.QueryRow(c.Context(), `SELECT points_balance FROM customers WHERE id=$1 AND business_id=$2 FOR UPDATE`, *req.CustomerID, bizID).Scan(&pointsBalance); err != nil || pointsBalance < req.LoyaltyPointsToRedeem {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Saldo poin pelanggan tidak mencukupi"})
			}
		}
	}

	// Every sale must belong to an active cashier shift so it can be reconciled.
	var shiftID uuid.UUID
	if err := tx.QueryRow(c.Context(), `
		SELECT id FROM cashier_shifts
		WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status='open'
		FOR UPDATE
	`, bizID, branchID, userID).Scan(&shiftID); err != nil {
		if err == pgx.ErrNoRows {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Buka shift kasir sebelum memproses transaksi"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal memeriksa shift kasir"})
	}

	// Fetch branch details
	var branchName string
	err = tx.QueryRow(c.Context(), "SELECT name FROM branches WHERE id = $1", branchID).Scan(&branchName)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Branch not found",
		})
	}

	// Calculate and Lock products & inventory
	var calculatedSubtotal int64 = 0
	var receiptLines []CheckoutReceiptLine

	for _, item := range req.Items {
		if item.Quantity <= 0 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Item quantity must be greater than zero",
			})
		}

		// Fetch authoritative product price & name
		var prod struct {
			Name         string
			SellingPrice int64
			CostPrice    int64
			IsActive     bool
		}
		err := tx.QueryRow(c.Context(), `
			SELECT name, selling_price, cost_price, is_active
			FROM products 
			WHERE id = $1 AND business_id = $2
		`, item.ProductID, bizID).Scan(&prod.Name, &prod.SellingPrice, &prod.CostPrice, &prod.IsActive)

		if err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": fmt.Sprintf("Product %s not found in business catalog", item.ProductID),
			})
		}

		if !prod.IsActive {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": fmt.Sprintf("Product %s is not active", prod.Name),
			})
		}

		// Concurrency protection: SELECT FOR UPDATE on branch_inventory
		var inventoryID uuid.UUID
		var currentStock int
		err = tx.QueryRow(c.Context(), `
			SELECT id, stock_quantity 
			FROM branch_inventory 
			WHERE branch_id = $1 AND product_id = $2
			FOR UPDATE
		`, branchID, item.ProductID).Scan(&inventoryID, &currentStock)

		if err != nil {
			if err == pgx.ErrNoRows {
				return c.Status(fiber.StatusConflict).JSON(fiber.Map{
					"error":        fmt.Sprintf("Product '%s' has no stock record in this branch", prod.Name),
					"error_code":   "INSUFFICIENT_STOCK",
					"product_id":   item.ProductID,
					"product_name": prod.Name,
					"available":    0,
					"requested":    item.Quantity,
				})
			}
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Gagal memeriksa stok",
			})
		}

		if currentStock < item.Quantity {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"error":        fmt.Sprintf("Insufficient stock for '%s'. Available: %d, Requested: %d", prod.Name, currentStock, item.Quantity),
				"error_code":   "INSUFFICIENT_STOCK",
				"product_id":   item.ProductID,
				"product_name": prod.Name,
				"available":    currentStock,
				"requested":    item.Quantity,
			})
		}

		lineSubtotal := prod.SellingPrice * int64(item.Quantity)
		calculatedSubtotal += lineSubtotal

		// Deduct stock
		newStock := currentStock - item.Quantity
		_, err = tx.Exec(c.Context(), `
			UPDATE branch_inventory 
			SET stock_quantity = $1, updated_at = NOW() 
			WHERE id = $2
		`, newStock, inventoryID)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Gagal memperbarui stok",
			})
		}

		receiptLines = append(receiptLines, CheckoutReceiptLine{
			ProductID:   item.ProductID,
			ProductName: prod.Name,
			UnitPrice:   prod.SellingPrice,
			Quantity:    item.Quantity,
			Subtotal:    lineSubtotal,
			CostPrice:   prod.CostPrice,
		})
	}

	discountAmount := int64(0)
	if strings.TrimSpace(req.PromoCode) != "" {
		var typ string
		var val, min int64
		var promoID uuid.UUID
		err = tx.QueryRow(c.Context(), `SELECT id,discount_type,discount_value,min_purchase FROM promotions WHERE business_id=$1 AND code=$2 AND is_active AND starts_at<=NOW() AND (ends_at IS NULL OR ends_at>=NOW()) AND (usage_limit IS NULL OR used_count<usage_limit) FOR UPDATE`, bizID, strings.ToUpper(strings.TrimSpace(req.PromoCode))).Scan(&promoID, &typ, &val, &min)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Kode promo tidak valid atau sudah tidak berlaku"})
		}
		if calculatedSubtotal < min {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Minimal pembelian untuk promo belum tercapai"})
		}
		if typ == "percentage" {
			discountAmount = calculatedSubtotal * val / 100
		} else {
			discountAmount = val
		}
		if discountAmount > calculatedSubtotal {
			discountAmount = calculatedSubtotal
		}
		_, err = tx.Exec(c.Context(), `UPDATE promotions SET used_count=used_count+1 WHERE id=$1`, promoID)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal memakai promo"})
		}
	}
	loyaltyDiscount := int64(req.LoyaltyPointsToRedeem) * 100 // 1 poin = Rp100
	if loyaltyDiscount > calculatedSubtotal-discountAmount {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Nilai penukaran poin melebihi sisa tagihan setelah promo"})
	}
	discountAmount += loyaltyDiscount
	totalAmount := calculatedSubtotal - discountAmount
	cashDue := totalAmount
	if req.AdditionalPayment != nil {
		if req.AdditionalPayment.Amount >= totalAmount {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Nominal pembayaran kedua harus lebih kecil dari total tagihan"})
		}
		cashDue -= req.AdditionalPayment.Amount
	}
	amountPaid := req.Payment.AmountPaid
	if req.Payment.Method != "cash" {
		amountPaid = totalAmount
	}
	if amountPaid < cashDue {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":       fmt.Sprintf("Pembayaran tunai (%d) kurang dari sisa yang harus dibayar (%d)", amountPaid, cashDue),
			"total":       cashDue,
			"amount_paid": amountPaid,
		})
	}

	changeDue := amountPaid - cashDue

	// Generate safe sequential receipt number: e.g. RCP-YYYYMMDD-XXXX
	datePrefix := time.Now().Format("20060102")
	var seqCount int
	err = tx.QueryRow(c.Context(), `
		INSERT INTO receipt_counters (business_id, receipt_day, last_number) VALUES ($1, $2, 1)
		ON CONFLICT (business_id, receipt_day) DO UPDATE
		SET last_number = receipt_counters.last_number + 1
		RETURNING last_number
	`, bizID, datePrefix).Scan(&seqCount)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal membuat nomor struk"})
	}
	receiptNumber := fmt.Sprintf("RCP-%s-%04d", datePrefix, seqCount)
	loyaltyPoints := int(totalAmount / 10000)
	// Insert Sale Record
	saleID := uuid.New()
	_, err = tx.Exec(c.Context(), `
		INSERT INTO sales (
			id, business_id, branch_id, user_id, receipt_number,
		subtotal, discount_amount, tax_amount, total_amount, status, notes, shift_id, customer_id, loyalty_points_earned, loyalty_points_redeemed
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'completed', $10, $11, $12, $13, $14)
	`, saleID, bizID, branchID, userID, receiptNumber, calculatedSubtotal, discountAmount, 0, totalAmount, req.Notes, shiftID, req.CustomerID, loyaltyPoints, req.LoyaltyPointsToRedeem)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Gagal mencatat transaksi",
		})
	}
	if req.CustomerID != nil && (loyaltyPoints > 0 || req.LoyaltyPointsToRedeem > 0) {
		_, err = tx.Exec(c.Context(), `UPDATE customers SET points_balance=points_balance+$1-$2,updated_at=NOW() WHERE id=$3`, loyaltyPoints, req.LoyaltyPointsToRedeem, *req.CustomerID)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal memperbarui poin pelanggan"})
		}
	}

	// Insert Sale Lines & Auditable Inventory Movements
	for _, line := range receiptLines {
		lineID := uuid.New()
		_, err = tx.Exec(c.Context(), `
			INSERT INTO sale_lines (
				id, sale_id, product_id, product_name, unit_price, quantity, subtotal, cost_price
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		`, lineID, saleID, line.ProductID, line.ProductName, line.UnitPrice, line.Quantity, line.Subtotal, line.CostPrice)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Gagal mencatat rincian transaksi",
			})
		}

		// Insert inventory movement
		var currentBalance int
		_ = tx.QueryRow(c.Context(), "SELECT stock_quantity FROM branch_inventory WHERE branch_id = $1 AND product_id = $2", branchID, line.ProductID).Scan(&currentBalance)

		_, err = tx.Exec(c.Context(), `
			INSERT INTO inventory_movements (
				business_id, branch_id, product_id, movement_type, quantity, balance_after, reference_id, notes, user_id
			) VALUES ($1, $2, $3, 'sale', $4, $5, $6, $7, $8)
		`, bizID, branchID, line.ProductID, -line.Quantity, currentBalance, receiptNumber, "Penjualan Kasir "+receiptNumber, userID)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "Failed to record inventory movement: " + err.Error(),
			})
		}
	}

	// Insert Payment Record
	paymentID := uuid.New()
	_, err = tx.Exec(c.Context(), `
		INSERT INTO payments (
			id, sale_id, payment_method, amount_paid, change_due
		) VALUES ($1, $2, $3, $4, $5)
	`, paymentID, saleID, req.Payment.Method, amountPaid, changeDue)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Gagal mencatat pembayaran",
		})
	}
	if req.AdditionalPayment != nil {
		_, err = tx.Exec(c.Context(), `INSERT INTO payments(sale_id,payment_method,amount_paid,change_due) VALUES($1,$2,$3,0)`, saleID, req.AdditionalPayment.Method, req.AdditionalPayment.Amount)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal mencatat pembayaran kedua"})
		}
	}
	paymentMethod := req.Payment.Method
	totalPaid := amountPaid
	if req.AdditionalPayment != nil {
		paymentMethod += " + " + req.AdditionalPayment.Method
		totalPaid += req.AdditionalPayment.Amount
	}

	// Build response object
	resp := CheckoutResponse{
		SaleID:        saleID,
		ReceiptNumber: receiptNumber,
		BranchName:    branchName,
		CashierName:   cashierName,
		CreatedAt:     time.Now(),
		Subtotal:      calculatedSubtotal,
		Discount:      discountAmount,
		Tax:           0,
		Total:         totalAmount,
		PaymentMethod: paymentMethod,
		AmountPaid:    totalPaid,
		ChangeDue:     changeDue,
		Lines:         receiptLines,
	}

	respJSON, _ := json.Marshal(resp)

	// Save into idempotency_records within the same transaction!
	_, err = tx.Exec(c.Context(), `
		INSERT INTO idempotency_records (
			key, business_id, endpoint, request_hash, response_status, response_body
		) VALUES ($1, $2, '/api/v1/checkout', $3, 200, $4)
	`, req.IdempotencyKey, bizID, requestHash, string(respJSON))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to save idempotency record: " + err.Error(),
		})
	}

	// Commit Transaction
	if err := tx.Commit(c.Context()); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Gagal menyimpan transaksi. Periksa riwayat sebelum mencoba ulang.",
		})
	}

	database.LogAudit(c.Context(), bizID, &userID, "checkout.sale", "sale", saleID.String(), map[string]interface{}{
		"receipt_number":          receiptNumber,
		"total_amount":            totalAmount,
		"discount_amount":         discountAmount,
		"payment_method":          paymentMethod,
		"loyalty_points_redeemed": req.LoyaltyPointsToRedeem,
		"branch_name":             branchName,
		"items_count":             len(receiptLines),
	}, c.IP(), c.Get("User-Agent"))

	return c.JSON(resp)
}
