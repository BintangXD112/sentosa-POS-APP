package business

import (
 "strings"
 "time"
 "github.com/gofiber/fiber/v2"
 "github.com/google/uuid"
 "pos-backend/internal/database"
)

type Customer struct { ID uuid.UUID `json:"id"`; Name string `json:"name"`; Phone string `json:"phone"`; Email string `json:"email"`; PointsBalance int `json:"points_balance"`; CreatedAt time.Time `json:"created_at"` }

func ListCustomers(c *fiber.Ctx) error { biz:=c.Locals("business_id").(uuid.UUID); q:="%"+strings.TrimSpace(c.Query("q"))+"%"; rows,err:=database.Pool.Query(c.Context(),`SELECT id,name,COALESCE(phone,''),COALESCE(email,''),points_balance,created_at FROM customers WHERE business_id=$1 AND (name ILIKE $2 OR COALESCE(phone,'') ILIKE $2) ORDER BY name LIMIT 100`,biz,q);if err!=nil{return c.Status(500).JSON(fiber.Map{"error":"Gagal mengambil pelanggan"})};defer rows.Close();out:=[]Customer{};for rows.Next(){var x Customer;if rows.Scan(&x.ID,&x.Name,&x.Phone,&x.Email,&x.PointsBalance,&x.CreatedAt)==nil{out=append(out,x)}};return c.JSON(fiber.Map{"customers":out}) }
func CreateCustomer(c *fiber.Ctx) error { biz:=c.Locals("business_id").(uuid.UUID);var req struct{Name,Phone,Email string};if err:=c.BodyParser(&req);err!=nil||strings.TrimSpace(req.Name)==""{return c.Status(400).JSON(fiber.Map{"error":"Nama pelanggan wajib diisi"})};id:=uuid.New();_,err:=database.Pool.Exec(c.Context(),`INSERT INTO customers(id,business_id,name,phone,email) VALUES($1,$2,$3,NULLIF($4,''),NULLIF($5,'') )`,id,biz,strings.TrimSpace(req.Name),strings.TrimSpace(req.Phone),strings.TrimSpace(req.Email));if err!=nil{return c.Status(409).JSON(fiber.Map{"error":"Nomor pelanggan sudah terdaftar atau data tidak valid"})};return c.Status(201).JSON(fiber.Map{"id":id,"message":"Pelanggan berhasil dibuat"}) }
