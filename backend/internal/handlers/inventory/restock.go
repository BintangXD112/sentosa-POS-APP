package inventory

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
)

type restockCandidate struct {
	ProductID      uuid.UUID `json:"product_id"`
	ProductName    string    `json:"product_name"`
	SKU            string    `json:"sku"`
	StockQuantity  int       `json:"stock_quantity"`
	MinStockAlert  int       `json:"min_stock_alert"`
	OpenPOQuantity int64     `json:"open_po_quantity"`
}

func GetRestockCandidates(c *fiber.Ctx) error {
	branchID := c.Locals("branch_id").(uuid.UUID)
	bizID := c.Locals("business_id").(uuid.UUID)

	rows, err := database.Pool.Query(c.Context(), `
		WITH open_orders AS (
			SELECT line.product_id, SUM(GREATEST(line.quantity - line.received_quantity, 0)) AS pending
			FROM purchase_orders po
			JOIN purchase_order_lines line ON line.purchase_order_id = po.id
			WHERE po.branch_id = $1 AND po.business_id = $2 AND po.status IN ('draft', 'approved')
			GROUP BY line.product_id
		)
		SELECT p.id, p.name, p.sku, COALESCE(bi.stock_quantity, 0),
		       COALESCE(bi.min_stock_alert, 5), COALESCE(open_orders.pending, 0)
		FROM products p
		LEFT JOIN branch_inventory bi ON bi.product_id = p.id AND bi.branch_id = $1 AND bi.business_id = $2
		LEFT JOIN open_orders ON open_orders.product_id = p.id
		WHERE p.business_id = $2 AND p.is_active
		  AND COALESCE(bi.stock_quantity, 0) <= COALESCE(bi.min_stock_alert, 5)
		ORDER BY COALESCE(bi.stock_quantity, 0), p.name, p.id
	`, branchID, bizID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memuat daftar restock"})
	}
	defer rows.Close()

	items := []restockCandidate{}
	for rows.Next() {
		var item restockCandidate
		if err := rows.Scan(&item.ProductID, &item.ProductName, &item.SKU, &item.StockQuantity, &item.MinStockAlert, &item.OpenPOQuantity); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca daftar restock"})
		}
		items = append(items, item)
	}
	if rows.Err() != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca daftar restock"})
	}
	return c.JSON(fiber.Map{"items": items})
}
