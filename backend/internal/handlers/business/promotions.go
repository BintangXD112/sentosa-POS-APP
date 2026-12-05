package business

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
	"strings"
	"time"
)

type Promotion struct {
	ID            uuid.UUID  `json:"id"`
	Code          string     `json:"code"`
	Name          string     `json:"name"`
	DiscountType  string     `json:"discount_type"`
	DiscountValue int64      `json:"discount_value"`
	MinPurchase   int64      `json:"min_purchase"`
	UsageLimit    *int       `json:"usage_limit,omitempty"`
	UsedCount     int        `json:"used_count"`
	StartsAt      time.Time  `json:"starts_at"`
	EndsAt        *time.Time `json:"ends_at,omitempty"`
	IsActive      bool       `json:"is_active"`
}

func ListPromotions(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	rows, err := database.Pool.Query(c.Context(), `SELECT id,code,name,discount_type,discount_value,min_purchase,usage_limit,used_count,starts_at,ends_at,is_active FROM promotions WHERE business_id=$1 ORDER BY created_at DESC`, biz)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil promo"})
	}
	defer rows.Close()
	out := []Promotion{}
	for rows.Next() {
		var p Promotion
		if rows.Scan(&p.ID, &p.Code, &p.Name, &p.DiscountType, &p.DiscountValue, &p.MinPurchase, &p.UsageLimit, &p.UsedCount, &p.StartsAt, &p.EndsAt, &p.IsActive) == nil {
			out = append(out, p)
		}
	}
	return c.JSON(fiber.Map{"promotions": out})
}
func CreatePromotion(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	var promotionCount int
	if err := database.Pool.QueryRow(c.Context(), `SELECT COUNT(*) FROM promotions WHERE business_id=$1`, biz).Scan(&promotionCount); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memeriksa jumlah voucher"})
	}
	if promotionCount >= 5 {
		return c.Status(409).JSON(fiber.Map{"error": "Maksimal 5 voucher per toko. Hapus voucher lama sebelum membuat yang baru."})
	}
	var req struct {
		Code          string     `json:"code"`
		Name          string     `json:"name"`
		DiscountType  string     `json:"discount_type"`
		DiscountValue int64      `json:"discount_value"`
		MinPurchase   int64      `json:"min_purchase"`
		UsageLimit    *int       `json:"usage_limit"`
		StartsAt      time.Time  `json:"starts_at"`
		EndsAt        *time.Time `json:"ends_at"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.Code) == "" || req.DiscountValue <= 0 {
		return c.Status(400).JSON(fiber.Map{"error": "Data promo tidak valid"})
	}
	req.Code = strings.ToUpper(strings.TrimSpace(req.Code))
	if req.DiscountType != "percentage" && req.DiscountType != "fixed" {
		return c.Status(400).JSON(fiber.Map{"error": "Tipe diskon tidak valid"})
	}
	if req.DiscountType == "percentage" && req.DiscountValue > 100 {
		return c.Status(400).JSON(fiber.Map{"error": "Persentase diskon maksimal 100"})
	}
	if req.StartsAt.IsZero() {
		req.StartsAt = time.Now()
	}
	id := uuid.New()
	_, err := database.Pool.Exec(c.Context(), `INSERT INTO promotions(id,business_id,code,name,discount_type,discount_value,min_purchase,usage_limit,starts_at,ends_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, id, biz, req.Code, strings.TrimSpace(req.Name), req.DiscountType, req.DiscountValue, req.MinPurchase, req.UsageLimit, req.StartsAt, req.EndsAt)
	if err != nil {
		return c.Status(409).JSON(fiber.Map{"error": "Kode promo sudah digunakan atau data tidak valid"})
	}
	return c.Status(201).JSON(fiber.Map{"id": id, "code": req.Code})
}

func UpdatePromotionStatus(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID voucher tidak valid"})
	}
	var req struct {
		Enabled *bool `json:"enabled"`
	}
	if err := c.BodyParser(&req); err != nil || req.Enabled == nil {
		return c.Status(400).JSON(fiber.Map{"error": "Status voucher tidak valid"})
	}
	res, err := database.Pool.Exec(c.Context(), `UPDATE promotions SET is_active=$1 WHERE id=$2 AND business_id=$3`, *req.Enabled, id, biz)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal memperbarui status voucher"})
	}
	if res.RowsAffected() == 0 {
		return c.Status(404).JSON(fiber.Map{"error": "Voucher tidak ditemukan"})
	}
	return c.JSON(fiber.Map{"message": "Status voucher diperbarui", "is_active": *req.Enabled})
}

func DeletePromotion(c *fiber.Ctx) error {
	biz := c.Locals("business_id").(uuid.UUID)
	id, err := uuid.Parse(c.Params("id"))
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "ID voucher tidak valid"})
	}
	res, err := database.Pool.Exec(c.Context(), `DELETE FROM promotions WHERE id=$1 AND business_id=$2`, id, biz)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menghapus voucher"})
	}
	if res.RowsAffected() == 0 {
		return c.Status(404).JSON(fiber.Map{"error": "Voucher tidak ditemukan"})
	}
	return c.JSON(fiber.Map{"message": "Voucher berhasil dihapus"})
}
