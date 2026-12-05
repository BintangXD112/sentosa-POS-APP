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
