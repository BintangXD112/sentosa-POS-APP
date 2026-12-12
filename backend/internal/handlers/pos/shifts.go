package pos

import (
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
)

type ShiftResponse struct {
	ID             uuid.UUID   `json:"id"`
	BranchID       uuid.UUID   `json:"branch_id"`
	UserID         uuid.UUID   `json:"user_id"`
	CashierName    string      `json:"cashier_name"`
	OpeningCash    int64       `json:"opening_cash"`
	ClosingCash    *int64      `json:"closing_cash,omitempty"`
	ExpectedCash   int64       `json:"expected_cash"`
	CashDifference *int64      `json:"cash_difference,omitempty"`
	Status         string      `json:"status"`
	OpeningNotes   string      `json:"opening_notes"`
	ClosingNotes   string      `json:"closing_notes"`
	OpenedAt       interface{} `json:"opened_at"`
	ClosedAt       interface{} `json:"closed_at,omitempty"`
}

func GetCurrentShift(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	return shiftQuery(c, true, `WHERE s.business_id=$1 AND s.branch_id=$2 AND s.user_id=$3 AND s.status='open'`, bizID, branchID, userID)
}

func ListShifts(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	limit, _ := strconv.Atoi(c.Query("limit", "30"))
	if limit < 1 || limit > 100 {
		limit = 30
	}
	return shiftQuery(c, false, `WHERE s.business_id=$1 AND s.branch_id=$2 ORDER BY s.opened_at DESC LIMIT $3`, bizID, branchID, limit)
}

func shiftQuery(c *fiber.Ctx, currentOnly bool, where string, args ...interface{}) error {
	rows, err := database.Pool.Query(c.Context(), `SELECT s.id,s.branch_id,s.user_id,COALESCE(u.full_name,'Kasir'),s.opening_cash,s.closing_cash,CASE WHEN s.status='open' THEN s.opening_cash+COALESCE((SELECT SUM(p.amount_paid-p.change_due) FROM sales sale JOIN payments p ON p.sale_id=sale.id WHERE sale.shift_id=s.id AND sale.status='completed' AND p.payment_method='cash'),0) ELSE COALESCE(s.expected_cash,0) END,s.cash_difference,s.status,COALESCE(s.opening_notes,''),COALESCE(s.closing_notes,''),s.opened_at,s.closed_at FROM cashier_shifts s LEFT JOIN users u ON u.id=s.user_id `+where, args...)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil shift: " + err.Error()})
	}
	defer rows.Close()
	out := []ShiftResponse{}
	for rows.Next() {
		var s ShiftResponse
		if err := rows.Scan(&s.ID, &s.BranchID, &s.UserID, &s.CashierName, &s.OpeningCash, &s.ClosingCash, &s.ExpectedCash, &s.CashDifference, &s.Status, &s.OpeningNotes, &s.ClosingNotes, &s.OpenedAt, &s.ClosedAt); err == nil {
			out = append(out, s)
		}
	}
	if currentOnly {
		if len(out) == 0 {
			return c.JSON(fiber.Map{"shift": nil})
		}
		return c.JSON(fiber.Map{"shift": out[0]})
	}
	return c.JSON(fiber.Map{"shifts": out})
}

func OpenShift(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	// Carry forward the previous shift's system balance for the shared branch drawer.
	// A branch with no shift history starts at zero.
	var openingCash int64
	err := database.Pool.QueryRow(c.Context(), `SELECT COALESCE((SELECT COALESCE(expected_cash,closing_cash,opening_cash) FROM cashier_shifts WHERE business_id=$1 AND branch_id=$2 AND status='closed' ORDER BY closed_at DESC NULLS LAST LIMIT 1),0)`, bizID, branchID).Scan(&openingCash)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil saldo shift sebelumnya"})
	}
	var id uuid.UUID
	err = database.Pool.QueryRow(c.Context(), `INSERT INTO cashier_shifts(business_id,branch_id,user_id,opening_cash,opening_notes) VALUES($1,$2,$3,$4,$5) RETURNING id`, bizID, branchID, userID, openingCash, "Saldo otomatis dari shift sebelumnya").Scan(&id)
	if err != nil {
		return c.Status(409).JSON(fiber.Map{"error": "Anda masih memiliki shift aktif di cabang ini"})
	}
	database.LogAudit(c.Context(), bizID, &userID, "shift.open", "cashier_shift", id.String(), map[string]interface{}{"opening_cash": openingCash}, c.IP(), c.Get("User-Agent"))
	return c.JSON(fiber.Map{"message": "Shift dibuka", "shift_id": id, "opening_cash": openingCash})
}

func CloseShift(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai penutupan shift"})
	}
	defer tx.Rollback(c.Context())
	var id uuid.UUID
	var opening int64
	err = tx.QueryRow(c.Context(), `SELECT id,opening_cash FROM cashier_shifts WHERE business_id=$1 AND branch_id=$2 AND user_id=$3 AND status='open' FOR UPDATE`, bizID, branchID, userID).Scan(&id, &opening)
	if err != nil {
		return c.Status(404).JSON(fiber.Map{"error": "Tidak ada shift aktif"})
	}
	var cashSales int64
	err = tx.QueryRow(c.Context(), `SELECT COALESCE(SUM(p.amount_paid-p.change_due),0) FROM sales s JOIN payments p ON p.sale_id=s.id WHERE s.shift_id=$1 AND s.status='completed' AND p.payment_method='cash'`, id).Scan(&cashSales)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menghitung kas tunai shift"})
	}
	expected := opening + cashSales
	// Closing cash is the system-calculated balance. Physical cash counting is not
	// available without a connected cash drawer/counting device.
	closingCash := expected
	diff := int64(0)
	_, err = tx.Exec(c.Context(), `UPDATE cashier_shifts SET closing_cash=$1,expected_cash=$2,cash_difference=$3,closing_notes=$4,status='closed',closed_at=NOW() WHERE id=$5`, closingCash, expected, diff, "Saldo akhir otomatis dari transaksi", id)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menutup shift"})
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan penutupan shift"})
	}
	database.LogAudit(c.Context(), bizID, &userID, "shift.close", "cashier_shift", id.String(), map[string]interface{}{"closing_cash": closingCash, "expected_cash": expected, "cash_difference": diff}, c.IP(), c.Get("User-Agent"))
	return c.JSON(fiber.Map{"message": "Shift ditutup", "closing_cash": closingCash, "expected_cash": expected, "cash_difference": diff})
}
