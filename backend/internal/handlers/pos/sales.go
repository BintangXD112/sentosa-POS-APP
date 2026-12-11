package pos

import (
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
)

type SaleSummary struct {
	ID            uuid.UUID `json:"id"`
	ReceiptNumber string    `json:"receipt_number"`
	BranchName    string    `json:"branch_name"`
	CashierName   string    `json:"cashier_name"`
	TotalAmount   int64     `json:"total_amount"`
	PaymentMethod string    `json:"payment_method"`
	Status        string    `json:"status"`
	CreatedAt     time.Time `json:"created_at"`
}

type SaleDetailResponse struct {
	ID            uuid.UUID             `json:"id"`
	ReceiptNumber string                `json:"receipt_number"`
	BranchName    string                `json:"branch_name"`
	CashierName   string                `json:"cashier_name"`
	Subtotal      int64                 `json:"subtotal"`
	Discount      int64                 `json:"discount_amount"`
	Tax           int64                 `json:"tax_amount"`
	TotalAmount   int64                 `json:"total_amount"`
	PaymentMethod string                `json:"payment_method"`
	AmountPaid    int64                 `json:"amount_paid"`
	ChangeDue     int64                 `json:"change_due"`
	Status        string                `json:"status"`
	Notes         string                `json:"notes"`
	CreatedAt     time.Time             `json:"created_at"`
	Lines         []CheckoutReceiptLine `json:"lines"`
}

func GetSales(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)

	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "20"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	offset := (page - 1) * limit

	query := `
		SELECT 
			s.id, s.receipt_number, b.name as branch_name, 
			COALESCE(u.full_name, 'Kasir') as cashier_name,
			s.total_amount, COALESCE(p.payment_method, 'cash') as payment_method,
			s.status, s.created_at
		FROM sales s
		JOIN branches b ON s.branch_id = b.id
		LEFT JOIN users u ON s.user_id = u.id
		LEFT JOIN LATERAL (
			SELECT STRING_AGG(DISTINCT payment_method, ' + ' ORDER BY payment_method) AS payment_method
			FROM payments WHERE sale_id = s.id
		) p ON true
		WHERE s.business_id = $1 AND s.branch_id = $2
		ORDER BY s.created_at DESC
		LIMIT $3 OFFSET $4
	`

	rows, err := database.Pool.Query(c.Context(), query, bizID, branchID, limit, offset)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch sales: " + err.Error()})
	}
	defer rows.Close()

	var sales []SaleSummary
	for rows.Next() {
		var s SaleSummary
		err := rows.Scan(
			&s.ID, &s.ReceiptNumber, &s.BranchName, &s.CashierName,
			&s.TotalAmount, &s.PaymentMethod, &s.Status, &s.CreatedAt,
		)
		if err == nil {
			sales = append(sales, s)
		}
	}

	if sales == nil {
		sales = []SaleSummary{}
	}

	return c.JSON(fiber.Map{
		"page":  page,
		"limit": limit,
		"sales": sales,
	})
}

func GetSaleByID(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	saleIDStr := c.Params("id")

	saleID, err := uuid.Parse(saleIDStr)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid sale ID format"})
	}

	var detail SaleDetailResponse
	var notes *string

	err = database.Pool.QueryRow(c.Context(), `
		SELECT 
			s.id, s.receipt_number, b.name as branch_name,
			COALESCE(u.full_name, 'Kasir') as cashier_name,
			s.subtotal, s.discount_amount, s.tax_amount, s.total_amount,
			COALESCE(p.payment_method, 'cash'), COALESCE(p.amount_paid, s.total_amount), COALESCE(p.change_due, 0),
			s.status, s.notes, s.created_at
		FROM sales s
		JOIN branches b ON s.branch_id = b.id
		LEFT JOIN users u ON s.user_id = u.id
		LEFT JOIN LATERAL (
			SELECT STRING_AGG(DISTINCT payment_method, ' + ' ORDER BY payment_method) AS payment_method,
				SUM(amount_paid) AS amount_paid, SUM(change_due) AS change_due
			FROM payments WHERE sale_id = s.id
		) p ON true
		WHERE s.id = $1 AND s.business_id = $2
	`, saleID, bizID).Scan(
		&detail.ID, &detail.ReceiptNumber, &detail.BranchName,
		&detail.CashierName, &detail.Subtotal, &detail.Discount, &detail.Tax, &detail.TotalAmount,
		&detail.PaymentMethod, &detail.AmountPaid, &detail.ChangeDue,
		&detail.Status, &notes, &detail.CreatedAt,
	)

	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Sale not found"})
	}

	if notes != nil {
		detail.Notes = *notes
	}

	// Fetch lines
	lineRows, err := database.Pool.Query(c.Context(), `
		SELECT id, product_id, product_name, unit_price, quantity, subtotal
		FROM sale_lines
		WHERE sale_id = $1
		ORDER BY id ASC
	`, saleID)
	if err == nil {
		defer lineRows.Close()
		for lineRows.Next() {
			var line CheckoutReceiptLine
			if err := lineRows.Scan(&line.SaleLineID, &line.ProductID, &line.ProductName, &line.UnitPrice, &line.Quantity, &line.Subtotal); err == nil {
				detail.Lines = append(detail.Lines, line)
			}
		}
	}

	if detail.Lines == nil {
		detail.Lines = []CheckoutReceiptLine{}
	}

	return c.JSON(detail)
}

func VoidSale(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	saleIDStr := c.Params("id")

	saleID, err := uuid.Parse(saleIDStr)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid sale ID"})
	}

	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to begin transaction"})
	}
	defer tx.Rollback(c.Context())

	var branchID uuid.UUID
	var status string
	var receiptNumber string
	var refundReason string
	var refundReq struct {
		Reason string `json:"reason"`
	}
	_ = c.BodyParser(&refundReq)
	refundReason = strings.TrimSpace(refundReq.Reason)
	err = tx.QueryRow(c.Context(), `
		SELECT branch_id, status, receipt_number 
		FROM sales 
		WHERE id = $1 AND business_id = $2 
		FOR UPDATE
	`, saleID, bizID).Scan(&branchID, &status, &receiptNumber)

	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Sale not found"})
	}

	if status == "voided" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Sale is already voided"})
	}
	var hasPartialReturn bool
	if err = tx.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM sale_returns WHERE sale_id=$1)`, saleID).Scan(&hasPartialReturn); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal memeriksa riwayat retur"})
	}
	if hasPartialReturn {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Transaksi sudah memiliki retur sebagian. Proses retur item tersisa melalui alur retur item."})
	}

	// Mark sale as voided
	_, err = tx.Exec(c.Context(), "UPDATE sales SET status = 'voided', refund_reason = NULLIF($2, ''), refunded_at = NOW() WHERE id = $1", saleID, refundReason)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to void sale"})
	}

	// Restore inventory
	lines, err := tx.Query(c.Context(), `
		SELECT sl.product_id, sl.quantity-COALESCE((
			SELECT SUM(srl.quantity) FROM sale_return_lines srl WHERE srl.sale_line_id=sl.id
		),0)
		FROM sale_lines sl WHERE sl.sale_id=$1
		AND sl.quantity>COALESCE((SELECT SUM(srl.quantity) FROM sale_return_lines srl WHERE srl.sale_line_id=sl.id),0)
	`, saleID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to load sale lines"})
	}
	defer lines.Close()

	type LineRestock struct {
		ProductID uuid.UUID
		Quantity  int
	}
	var restockList []LineRestock
	for lines.Next() {
		var l LineRestock
		if err := lines.Scan(&l.ProductID, &l.Quantity); err == nil {
			restockList = append(restockList, l)
		}
	}
	lines.Close()

	for _, item := range restockList {
		var currentStock int
		_ = tx.QueryRow(c.Context(), "SELECT stock_quantity FROM branch_inventory WHERE branch_id = $1 AND product_id = $2 FOR UPDATE", branchID, item.ProductID).Scan(&currentStock)

		newStock := currentStock + item.Quantity
		_, _ = tx.Exec(c.Context(), "UPDATE branch_inventory SET stock_quantity = $1, updated_at = NOW() WHERE branch_id = $2 AND product_id = $3", newStock, branchID, item.ProductID)

		// Auditable movement
		_, _ = tx.Exec(c.Context(), `
			INSERT INTO inventory_movements (
				business_id, branch_id, product_id, movement_type, quantity, balance_after, reference_id, notes, user_id
			) VALUES ($1, $2, $3, 'adjustment', $4, $5, $6, $7, $8)
		`, bizID, branchID, item.ProductID, item.Quantity, newStock, receiptNumber, "Pembatalan Transaksi "+receiptNumber, userID)
	}

	// Restore redeemed points and reverse points earned on the voided sale.
	_, err = tx.Exec(c.Context(), `
		UPDATE customers
		SET points_balance=GREATEST(0,points_balance-(SELECT GREATEST(loyalty_points_earned-loyalty_points_reversed,0) FROM sales WHERE id=$1))
			+(SELECT loyalty_points_redeemed FROM sales WHERE id=$1), updated_at=NOW()
		WHERE id=(SELECT customer_id FROM sales WHERE id=$1)
	`, saleID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Gagal mengembalikan poin pelanggan"})
	}

	// Audit log
	_, _ = tx.Exec(c.Context(), `
		INSERT INTO audit_logs (id, business_id, user_id, action, entity_type, entity_id, details, ip_address, user_agent, created_at)
		VALUES (gen_random_uuid(), $1, $2, 'sales.void', 'sales', $3, $4, $5, $6, NOW())
	`, bizID, userID, saleID.String(), fmt.Sprintf(`{"receipt_number":"%s"}`, receiptNumber), c.IP(), c.Get("User-Agent"))

	if err := tx.Commit(c.Context()); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to commit void"})
	}

	return c.JSON(fiber.Map{
		"message":        "Sale successfully voided and inventory restored",
		"sale_id":        saleID,
		"receipt_number": receiptNumber,
	})
}

// RefundSale is the explicit refund endpoint. It shares the transactional
// inventory restoration and audit behavior of voiding, while requiring a reason.
func RefundSale(c *fiber.Ctx) error {
	var req struct {
		Reason string `json:"reason"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.Reason) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Alasan refund wajib diisi"})
	}
	return VoidSale(c)
}

func ReturnSaleItems(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	user := c.Locals("user_id").(uuid.UUID)
	branch := c.Locals("branch_id").(uuid.UUID)
	saleID, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID transaksi tidak valid"})
	}
	var req struct {
		Reason string `json:"reason"`
		Items  []struct {
			SaleLineID uuid.UUID `json:"sale_line_id"`
			Quantity   int       `json:"quantity"`
		} `json:"items"`
	}
	if err = c.BodyParser(&req); err != nil || strings.TrimSpace(req.Reason) == "" || len(req.Items) == 0 {
		return c.Status(400).JSON(fiber.Map{"error": "Alasan dan minimal satu item retur wajib diisi"})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai retur"})
	}
	defer tx.Rollback(c.Context())
	var status string
	var receipt string
	var saleSubtotal int64
	var pointsEarned int
	var pointsReversed int
	if err = tx.QueryRow(c.Context(), `SELECT status,receipt_number,subtotal,loyalty_points_earned,loyalty_points_reversed FROM sales WHERE id=$1 AND business_id=$2 AND branch_id=$3 FOR UPDATE`, saleID, biz, branch).Scan(&status, &receipt, &saleSubtotal, &pointsEarned, &pointsReversed); err != nil || status != "completed" {
		return c.Status(400).JSON(fiber.Map{"error": "Transaksi tidak ditemukan atau sudah tidak dapat diretur"})
	}
	rid := uuid.New()
	if _, err = tx.Exec(c.Context(), `INSERT INTO sale_returns(id,business_id,sale_id,reason,created_by) VALUES($1,$2,$3,$4,$5)`, rid, biz, saleID, strings.TrimSpace(req.Reason), user); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat retur"})
	}
	var total int64
	for _, item := range req.Items {
		if item.Quantity <= 0 {
			return c.Status(400).JSON(fiber.Map{"error": "Quantity retur harus lebih dari 0"})
		}
		var product uuid.UUID
		var unit int64
		var sold int
		var returned int
		err = tx.QueryRow(c.Context(), `SELECT sl.product_id,sl.unit_price,sl.quantity,COALESCE((SELECT SUM(srl.quantity) FROM sale_return_lines srl WHERE srl.sale_line_id=sl.id),0) FROM sale_lines sl WHERE sl.id=$1 AND sl.sale_id=$2`, item.SaleLineID, saleID).Scan(&product, &unit, &sold, &returned)
		if err != nil || item.Quantity+returned > sold {
			return c.Status(400).JSON(fiber.Map{"error": "Quantity retur melebihi quantity terjual"})
		}
		amount := unit * int64(item.Quantity)
		total += amount
		if _, err = tx.Exec(c.Context(), `INSERT INTO sale_return_lines(id,return_id,sale_line_id,product_id,quantity,amount) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5)`, rid, item.SaleLineID, product, item.Quantity, amount); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan item retur"})
		}
		var stock int
		if err = tx.QueryRow(c.Context(), `UPDATE branch_inventory SET stock_quantity=stock_quantity+$1,updated_at=NOW() WHERE branch_id=$2 AND product_id=$3 RETURNING stock_quantity`, item.Quantity, branch, product).Scan(&stock); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mengembalikan stok"})
		}
		if _, err = tx.Exec(c.Context(), `INSERT INTO inventory_movements(business_id,branch_id,product_id,movement_type,quantity,balance_after,reference_id,notes,user_id) VALUES($1,$2,$3,'adjustment',$4,$5,$6,$7,$8)`, biz, branch, product, item.Quantity, stock, rid.String(), "Retur sebagian "+receipt, user); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat mutasi retur"})
		}
	}
	var cumulativeReturnValue int64
	if err = tx.QueryRow(c.Context(), `SELECT COALESCE(SUM(srl.amount),0) FROM sale_return_lines srl JOIN sale_returns sr ON sr.id=srl.return_id WHERE sr.sale_id=$1`, saleID).Scan(&cumulativeReturnValue); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menghitung poin retur"})
	}
	targetPointsReversed := 0
	if saleSubtotal > 0 {
		targetPointsReversed = int(int64(pointsEarned) * cumulativeReturnValue / saleSubtotal)
	}
	if targetPointsReversed > pointsEarned {
		targetPointsReversed = pointsEarned
	}
	pointsToReverse := targetPointsReversed - pointsReversed
	if pointsToReverse > 0 {
		if _, err = tx.Exec(c.Context(), `UPDATE customers SET points_balance=GREATEST(0,points_balance-$1),updated_at=NOW() WHERE id=(SELECT customer_id FROM sales WHERE id=$2)`, pointsToReverse, saleID); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal menyesuaikan poin retur"})
		}
		if _, err = tx.Exec(c.Context(), `UPDATE sales SET loyalty_points_reversed=$1 WHERE id=$2`, targetPointsReversed, saleID); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat poin retur"})
		}
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyelesaikan retur"})
	}
	database.LogAudit(c.Context(), biz, &user, "sales.return", "sale", saleID.String(), map[string]interface{}{"return_id": rid.String(), "amount": total, "reason": req.Reason}, c.IP(), c.Get("User-Agent"))
	return c.Status(201).JSON(fiber.Map{"message": "Retur item berhasil diproses", "return_id": rid, "refund_amount": total})
}
