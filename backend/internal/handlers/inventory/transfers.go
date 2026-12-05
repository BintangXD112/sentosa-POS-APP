package inventory

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
	inventoryservice "pos-backend/internal/services/inventory"
	"strings"
	"time"
)

type TransferLineInput struct {
	ProductID uuid.UUID `json:"product_id"`
	Quantity  int       `json:"quantity"`
}
type TransferInput struct {
	ToBranchID uuid.UUID           `json:"to_branch_id"`
	Notes      string              `json:"notes"`
	Items      []TransferLineInput `json:"items"`
}

func ListTransfers(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	rows, err := database.Pool.Query(c.Context(), `SELECT st.id,st.status,fb.name,tb.name,st.notes,st.created_at,COUNT(stl.id),COALESCE(SUM(stl.quantity),0) FROM stock_transfers st JOIN branches fb ON fb.id=st.from_branch_id JOIN branches tb ON tb.id=st.to_branch_id LEFT JOIN stock_transfer_lines stl ON stl.transfer_id=st.id WHERE st.business_id=$1 AND (st.from_branch_id=$2 OR st.to_branch_id=$2) GROUP BY st.id,fb.name,tb.name ORDER BY st.created_at DESC LIMIT 100`, bizID, branchID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil transfer stok: " + err.Error()})
	}
	defer rows.Close()
	type item struct {
		ID            uuid.UUID `json:"id"`
		Status        string    `json:"status"`
		FromBranch    string    `json:"from_branch"`
		ToBranch      string    `json:"to_branch"`
		Notes         string    `json:"notes"`
		CreatedAt     time.Time `json:"created_at"`
		LineCount     int       `json:"line_count"`
		TotalQuantity int       `json:"total_quantity"`
	}
	out := []item{}
	for rows.Next() {
		var x item
		if err := rows.Scan(&x.ID, &x.Status, &x.FromBranch, &x.ToBranch, &x.Notes, &x.CreatedAt, &x.LineCount, &x.TotalQuantity); err == nil {
			out = append(out, x)
		}
	}
	return c.JSON(fiber.Map{"transfers": out})
}

func CreateTransfer(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	fromID := c.Locals("branch_id").(uuid.UUID)
	var req TransferInput
	if err := c.BodyParser(&req); err != nil || req.ToBranchID == uuid.Nil || req.ToBranchID == fromID || len(req.Items) == 0 {
		return c.Status(400).JSON(fiber.Map{"error": "Cabang tujuan berbeda dan minimal satu barang wajib dipilih"})
	}
	lines := make([]inventoryservice.TransferLine, len(req.Items))
	for i, line := range req.Items {
		lines[i] = inventoryservice.TransferLine{ProductID: line.ProductID, Quantity: line.Quantity}
	}
	if err := inventoryservice.ValidateTransferLines(lines); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	var exists bool
	if err := database.Pool.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM branches WHERE id=$1 AND business_id=$2 AND is_active)`, req.ToBranchID, bizID).Scan(&exists); err != nil || !exists {
		return c.Status(400).JSON(fiber.Map{"error": "Cabang tujuan tidak valid"})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai transaksi"})
	}
	defer tx.Rollback(c.Context())
	id := uuid.New()
	if _, err = tx.Exec(c.Context(), `INSERT INTO stock_transfers(id,business_id,from_branch_id,to_branch_id,status,notes,created_by) VALUES($1,$2,$3,$4,'draft',$5,$6)`, id, bizID, fromID, req.ToBranchID, strings.TrimSpace(req.Notes), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membuat transfer"})
	}
	for _, line := range req.Items {
		var stock int
		if err = tx.QueryRow(c.Context(), `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2`, fromID, line.ProductID).Scan(&stock); err != nil || stock < line.Quantity {
			return c.Status(400).JSON(fiber.Map{"error": "Stok tidak mencukupi untuk transfer"})
		}
		if _, err = tx.Exec(c.Context(), `INSERT INTO stock_transfer_lines(transfer_id,product_id,quantity) VALUES($1,$2,$3)`, id, line.ProductID, line.Quantity); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan item transfer"})
		}
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan transfer"})
	}
	database.LogAudit(c.Context(), bizID, &userID, "inventory.transfer.create", "stock_transfer", id.String(), nil, c.IP(), c.Get("User-Agent"))
	return c.Status(201).JSON(fiber.Map{"id": id, "status": "draft"})
}

func DispatchTransfer(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID transfer tidak valid"})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai transaksi"})
	}
	defer tx.Rollback(c.Context())
	rows, err := tx.Query(c.Context(), `SELECT stl.product_id,stl.quantity FROM stock_transfer_lines stl JOIN stock_transfers st ON st.id=stl.transfer_id WHERE st.id=$1 AND st.business_id=$2 AND st.from_branch_id=$3 AND st.status='draft'`, id, bizID, branchID)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Transfer tidak ditemukan atau status tidak sesuai"})
	}
	type line struct {
		p uuid.UUID
		q int
	}
	lines := []line{}
	for rows.Next() {
		var x line
		_ = rows.Scan(&x.p, &x.q)
		lines = append(lines, x)
	}
	rows.Close()
	if len(lines) == 0 {
		return c.Status(400).JSON(fiber.Map{"error": "Transfer tidak ditemukan atau tidak memiliki item"})
	}
	for _, x := range lines {
		var stock int
		if err = tx.QueryRow(c.Context(), `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2 FOR UPDATE`, branchID, x.p).Scan(&stock); err != nil || stock < x.q {
			return c.Status(400).JSON(fiber.Map{"error": "Stok tidak mencukupi"})
		}
		_, err = tx.Exec(c.Context(), `UPDATE branch_inventory SET stock_quantity=stock_quantity-$1,updated_at=NOW() WHERE branch_id=$2 AND product_id=$3`, x.q, branchID, x.p)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mengurangi stok"})
		}
		_, err = tx.Exec(c.Context(), `INSERT INTO inventory_movements(business_id,branch_id,product_id,movement_type,quantity,balance_after,reference_id,notes,user_id) SELECT $1,$2,$3,'transfer_out',$4,stock_quantity,$5,'Pengiriman transfer stok',$6 FROM branch_inventory WHERE branch_id=$2 AND product_id=$3`, bizID, branchID, x.p, -x.q, id.String(), userID)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat mutasi"})
		}
	}
	if _, err = tx.Exec(c.Context(), `UPDATE stock_transfers SET status='dispatched',dispatched_at=NOW() WHERE id=$1`, id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengirim transfer"})
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyelesaikan transfer"})
	}
	return c.JSON(fiber.Map{"message": "Transfer dikirim", "status": "dispatched"})
}

func ReceiveTransfer(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	userID := c.Locals("user_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID transfer tidak valid"})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai transaksi"})
	}
	defer tx.Rollback(c.Context())
	var fromID uuid.UUID
	if err = tx.QueryRow(c.Context(), `UPDATE stock_transfers SET status='received',received_by=$1,received_at=NOW() WHERE id=$2 AND business_id=$3 AND to_branch_id=$4 AND status='dispatched' RETURNING from_branch_id`, userID, id, bizID, branchID).Scan(&fromID); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Transfer tidak ditemukan atau belum dikirim"})
	}
	rows, err := tx.Query(c.Context(), `SELECT product_id,quantity FROM stock_transfer_lines WHERE transfer_id=$1`, id)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca item transfer"})
	}
	type line struct {
		p uuid.UUID
		q int
	}
	lines := []line{}
	for rows.Next() {
		var x line
		_ = rows.Scan(&x.p, &x.q)
		lines = append(lines, x)
	}
	rows.Close()
	for _, x := range lines {
		var stock int
		err = tx.QueryRow(c.Context(), `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2 FOR UPDATE`, branchID, x.p).Scan(&stock)
		if err != nil {
			_, err = tx.Exec(c.Context(), `INSERT INTO branch_inventory(business_id,branch_id,product_id,stock_quantity) VALUES($1,$2,$3,$4)`, bizID, branchID, x.p, x.q)
			stock = x.q
		} else {
			stock += x.q
			_, err = tx.Exec(c.Context(), `UPDATE branch_inventory SET stock_quantity=$1,updated_at=NOW() WHERE branch_id=$2 AND product_id=$3`, stock, branchID, x.p)
		}
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal menambah stok"})
		}
		_, err = tx.Exec(c.Context(), `INSERT INTO inventory_movements(business_id,branch_id,product_id,movement_type,quantity,balance_after,reference_id,notes,user_id) VALUES($1,$2,$3,'transfer_in',$4,$5,$6,'Penerimaan transfer stok',$7)`, bizID, branchID, x.p, x.q, stock, id.String(), userID)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat penerimaan"})
		}
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyelesaikan penerimaan"})
	}
	return c.JSON(fiber.Map{"message": "Transfer diterima", "status": "received", "from_branch_id": fromID})
}
