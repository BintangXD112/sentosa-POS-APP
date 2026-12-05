package inventory

import (
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
	inventoryservice "pos-backend/internal/services/inventory"
)

type StocktakeLineInput struct {
	ProductID       uuid.UUID `json:"product_id"`
	CountedQuantity int       `json:"counted_quantity"`
}
type StocktakeInput struct {
	Notes string               `json:"notes"`
	Items []StocktakeLineInput `json:"items"`
}

func ListStocktakes(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	branch := c.Locals("branch_id").(uuid.UUID)
	rows, err := database.Pool.Query(c.Context(), `SELECT so.id,so.status,COALESCE(so.notes,''),so.created_at,COUNT(sol.id) FROM stock_opnames so LEFT JOIN stock_opname_lines sol ON sol.opname_id=so.id WHERE so.business_id=$1 AND so.branch_id=$2 GROUP BY so.id ORDER BY so.created_at DESC LIMIT 100`, biz, branch)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil stock opname"})
	}
	defer rows.Close()
	type item struct {
		ID        uuid.UUID `json:"id"`
		Status    string    `json:"status"`
		Notes     string    `json:"notes"`
		CreatedAt time.Time `json:"created_at"`
		LineCount int       `json:"line_count"`
	}
	out := []item{}
	for rows.Next() {
		var x item
		if rows.Scan(&x.ID, &x.Status, &x.Notes, &x.CreatedAt, &x.LineCount) == nil {
			out = append(out, x)
		}
	}
	return c.JSON(fiber.Map{"stock_opnames": out})
}

func CreateStocktake(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	user := c.Locals("user_id").(uuid.UUID)
	branch := c.Locals("branch_id").(uuid.UUID)
	var req StocktakeInput
	if err := c.BodyParser(&req); err != nil || len(req.Items) == 0 {
		return c.Status(400).JSON(fiber.Map{"error": "Minimal satu barang harus dihitung"})
	}
	lines := make([]inventoryservice.StocktakeLine, len(req.Items))
	for i, line := range req.Items {
		lines[i] = inventoryservice.StocktakeLine{ProductID: line.ProductID, CountedQuantity: line.CountedQuantity}
	}
	if err := inventoryservice.ValidateStocktakeLines(lines); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": err.Error()})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai stock opname"})
	}
	defer tx.Rollback(c.Context())
	id := uuid.New()
	if _, err = tx.Exec(c.Context(), `INSERT INTO stock_opnames(id,business_id,branch_id,notes,created_by) VALUES($1,$2,$3,$4,$5)`, id, biz, branch, strings.TrimSpace(req.Notes), user); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membuat stock opname"})
	}
	for _, line := range req.Items {
		var system int
		if err = tx.QueryRow(c.Context(), `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2`, branch, line.ProductID).Scan(&system); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "Produk tidak memiliki stok di cabang ini"})
		}
		difference := line.CountedQuantity - system
		if _, err = tx.Exec(c.Context(), `INSERT INTO stock_opname_lines(opname_id,product_id,system_quantity,counted_quantity,difference) VALUES($1,$2,$3,$4,$5)`, id, line.ProductID, system, line.CountedQuantity, difference); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan hasil hitung"})
		}
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyimpan stock opname"})
	}
	return c.Status(201).JSON(fiber.Map{"id": id, "status": "draft"})
}

func ApproveStocktake(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	user := c.Locals("user_id").(uuid.UUID)
	branch := c.Locals("branch_id").(uuid.UUID)
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID stock opname tidak valid"})
	}
	tx, err := database.Pool.Begin(c.Context())
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memulai transaksi"})
	}
	defer tx.Rollback(c.Context())
	var ok bool
	err = tx.QueryRow(c.Context(), `SELECT EXISTS(SELECT 1 FROM stock_opnames WHERE id=$1 AND business_id=$2 AND branch_id=$3 AND status='draft')`, id, biz, branch).Scan(&ok)
	if err != nil || !ok {
		return c.Status(400).JSON(fiber.Map{"error": "Stock opname tidak ditemukan atau sudah diproses"})
	}
	rows, err := tx.Query(c.Context(), `SELECT product_id,difference FROM stock_opname_lines WHERE opname_id=$1`, id)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca hasil hitung"})
	}
	type line struct {
		p uuid.UUID
		d int
	}
	lines := []line{}
	for rows.Next() {
		var x line
		_ = rows.Scan(&x.p, &x.d)
		lines = append(lines, x)
	}
	rows.Close()
	for _, x := range lines {
		if x.d == 0 {
			continue
		}
		var stock int
		if err = tx.QueryRow(c.Context(), `UPDATE branch_inventory SET stock_quantity=stock_quantity+$1,updated_at=NOW() WHERE branch_id=$2 AND product_id=$3 RETURNING stock_quantity`, x.d, branch, x.p).Scan(&stock); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal memperbarui stok"})
		}
		if _, err = tx.Exec(c.Context(), `INSERT INTO inventory_movements(business_id,branch_id,product_id,movement_type,quantity,balance_after,reference_id,notes,user_id) VALUES($1,$2,$3,'adjustment',$4,$5,$6,'Penyesuaian stock opname',$7)`, biz, branch, x.p, x.d, stock, id.String(), user); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal mencatat penyesuaian"})
		}
	}
	if _, err = tx.Exec(c.Context(), `UPDATE stock_opnames SET status='approved',approved_by=$1,approved_at=NOW() WHERE id=$2`, user, id); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyetujui stock opname"})
	}
	if err = tx.Commit(c.Context()); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyelesaikan approval"})
	}
	return c.JSON(fiber.Map{"message": "Stock opname disetujui", "status": "approved"})
}
