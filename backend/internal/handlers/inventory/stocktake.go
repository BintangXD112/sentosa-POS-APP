package inventory

import (
	"errors"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
	inventoryrepo "pos-backend/internal/repositories/inventory"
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
	items, err := inventoryrepo.New(database.Pool).ListStocktakes(c.Context(), biz, branch)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil stock opname"})
	}
	return c.JSON(fiber.Map{"stock_opnames": items})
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
	id, err := inventoryrepo.New(database.Pool).CreateStocktake(c.Context(), biz, user, branch, strings.TrimSpace(req.Notes), lines)
	if err != nil {
		if errors.Is(err, inventoryrepo.ErrProductNotInBranch) {
			return c.Status(400).JSON(fiber.Map{"error": "Produk tidak memiliki stok di cabang ini"})
		}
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
	err = inventoryrepo.New(database.Pool).ApproveStocktake(c.Context(), biz, user, branch, id)
	if errors.Is(err, inventoryrepo.ErrStocktakeNotProcessable) {
		return c.Status(400).JSON(fiber.Map{"error": "Stock opname tidak ditemukan atau sudah diproses"})
	}
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menyelesaikan approval"})
	}
	return c.JSON(fiber.Map{"message": "Stock opname disetujui", "status": "approved"})
}
