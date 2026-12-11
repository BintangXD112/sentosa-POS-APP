package main

import (
	"embed"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/filesystem"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/joho/godotenv"
	"pos-backend/internal/database"
	auditHandler "pos-backend/internal/handlers/audit"
	authHandler "pos-backend/internal/handlers/auth"
	businessHandler "pos-backend/internal/handlers/business"
	inventoryHandler "pos-backend/internal/handlers/inventory"
	posHandler "pos-backend/internal/handlers/pos"
	reportsHandler "pos-backend/internal/handlers/reports"
	usersHandler "pos-backend/internal/handlers/users"
	"pos-backend/internal/middleware"
)

//go:embed dist/*
var embedDist embed.FS

func openBrowser(url string) {
	var cmd string
	var args []string

	switch runtime.GOOS {
	case "windows":
		cmd = "rundll32"
		args = []string{"url.dll,FileProtocolHandler", url}
	case "darwin":
		cmd = "open"
		args = []string{url}
	default:
		cmd = "xdg-open"
		args = []string{url}
	}
	_ = exec.Command(cmd, args...).Start()
}

func main() {
	// Try loading .env from various possible locations
	_ = godotenv.Load()
	_ = godotenv.Load(".env")
	_ = godotenv.Load("backend/.env")
	_ = godotenv.Load("../backend/.env")

	if exePath, err := os.Executable(); err == nil {
		exeDir := filepath.Dir(exePath)
		_ = godotenv.Load(filepath.Join(exeDir, ".env"))
		_ = godotenv.Load(filepath.Join(exeDir, "backend", ".env"))
	}

	pool := database.ConnectDB()
	defer pool.Close()
	fmt.Println("Database connection pool established.")

	app := fiber.New(fiber.Config{
		AppName: "Sentosa Multi-Branch Web POS v1.0",
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			return c.Status(code).JSON(fiber.Map{
				"error": err.Error(),
			})
		},
	})

	app.Use(recover.New())
	app.Use(logger.New())
	app.Use(cors.New(cors.Config{
		AllowOrigins:     "*",
		AllowHeaders:     "Origin, Content-Type, Accept, Authorization, X-Branch-ID, X-Idempotency-Key",
		AllowMethods:     "GET, POST, PUT, DELETE, OPTIONS",
		AllowCredentials: false,
	}))

	// Health Check
	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "ok", "app": "Sentosa Multi-Branch Web POS"})
	})

	api := app.Group("/api/v1")
	api.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"status":   "ok",
			"database": "connected",
			"version":  "1.0",
		})
	})

	// Public Auth Routes
	api.Post("/auth/login", authHandler.Login)
	api.Post("/auth/verify-2fa", authHandler.VerifyTwoFactor)
	api.Post("/auth/resend-2fa", authHandler.ResendTwoFactorCode)
	api.Post("/auth/forgot-password", authHandler.ForgotPassword)
	api.Get("/auth/verify-reset-token", authHandler.VerifyResetToken)
	api.Post("/auth/reset-password", authHandler.ResetPassword)

	// Public QRIS pages (accessed by phone - no auth required)
	api.Get("/qris/confirm/:id", posHandler.ConfirmQRISPage)
	api.Post("/qris/pay/:id", posHandler.PayQRIS)

	// Protected Routes
	protected := api.Group("", middleware.AuthRequired())
	protected.Get("/auth/me", authHandler.Me)
	protected.Put("/auth/profile", authHandler.UpdateProfile)
	protected.Post("/auth/change-password", authHandler.ChangePassword)

	// Business & Store Settings
	protected.Get("/business", businessHandler.GetBusiness)
	protected.Get("/customers", businessHandler.ListCustomers)
	protected.Post("/customers", businessHandler.CreateCustomer)
	protected.Get("/promotions", middleware.RequireRoles("owner", "branch_manager"), businessHandler.ListPromotions)
	protected.Post("/promotions", middleware.RequireRoles("owner", "branch_manager"), businessHandler.CreatePromotion)
	protected.Put("/promotions/:id/status", middleware.RequireRoles("owner", "branch_manager"), businessHandler.UpdatePromotionStatus)
	protected.Delete("/promotions/:id", middleware.RequireRoles("owner", "branch_manager"), businessHandler.DeletePromotion)
	protected.Put("/business", middleware.RequireRoles("owner"), businessHandler.UpdateBusiness)
	protected.Put("/business/two-factor", middleware.RequireRoles("owner"), businessHandler.UpdateTwoFactorSetting)
	protected.Post("/branches", middleware.RequireRoles("owner"), businessHandler.CreateBranch)
	protected.Put("/branches/:id", middleware.RequireRoles("owner"), businessHandler.UpdateBranch)

	// User Management (Owner only)
	protected.Get("/users", middleware.RequireRoles("owner"), usersHandler.GetUsers)
	protected.Post("/users", middleware.RequireRoles("owner"), usersHandler.CreateUser)
	protected.Put("/users/:id", middleware.RequireRoles("owner"), usersHandler.UpdateUser)
	protected.Delete("/users/:id", middleware.RequireRoles("owner"), usersHandler.DeleteUser)

	// Audit Logs (Owner only)
	protected.Get("/audit-logs", middleware.RequireRoles("owner"), auditHandler.GetAuditLogs)

	// Suppliers Management & Inbound Restock
	protected.Get("/suppliers", inventoryHandler.GetSuppliers)
	protected.Post("/suppliers", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreateSupplier)
	protected.Put("/suppliers/:id", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.UpdateSupplier)
	protected.Delete("/suppliers/:id", middleware.RequireRoles("owner", "branch_manager"), inventoryHandler.DeleteSupplier)
	protected.Post("/suppliers/restock", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.RestockFromSupplier)
	protected.Get("/purchase-orders", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.ListPurchaseOrders)
	protected.Post("/purchase-orders", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreatePurchaseOrder)
	protected.Post("/purchase-orders/:id/approve", middleware.RequireRoles("owner", "branch_manager"), inventoryHandler.ApprovePurchaseOrder)
	protected.Post("/purchase-orders/:id/receive", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.ReceivePurchaseOrder)

	// Branch-scoped routes
	branchScoped := protected.Group("", middleware.ValidateBranchAccess())
	branchScoped.Get("/shifts/current", posHandler.GetCurrentShift)
	branchScoped.Get("/shifts", middleware.RequireRoles("owner", "branch_manager", "cashier"), posHandler.ListShifts)
	branchScoped.Post("/shifts/open", middleware.RequireRoles("owner", "branch_manager", "cashier"), posHandler.OpenShift)
	branchScoped.Post("/shifts/close", middleware.RequireRoles("owner", "branch_manager", "cashier"), posHandler.CloseShift)

	// Catalog & Products
	branchScoped.Get("/products", inventoryHandler.GetProducts)
	branchScoped.Post("/products", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreateProduct)
	branchScoped.Put("/products/:id", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.UpdateProduct)
	branchScoped.Delete("/products/:id", middleware.RequireRoles("owner", "branch_manager"), inventoryHandler.DeleteProduct)
	branchScoped.Get("/categories", inventoryHandler.GetCategories)
	branchScoped.Get("/units", inventoryHandler.GetUnits)

	// Checkout Engine
	branchScoped.Post("/checkout", posHandler.ProcessCheckout)

	// Sales & Receipts
	branchScoped.Get("/sales", posHandler.GetSales)
	branchScoped.Get("/sales/:id", posHandler.GetSaleByID)
	branchScoped.Post("/sales/:id/void", middleware.RequireRoles("owner", "branch_manager"), posHandler.VoidSale)
	branchScoped.Post("/sales/:id/refund", middleware.RequireRoles("owner", "branch_manager"), posHandler.RefundSale)
	branchScoped.Post("/sales/:id/return", middleware.RequireRoles("owner", "branch_manager"), posHandler.ReturnSaleItems)

	// Inventory
	branchScoped.Get("/inventory", inventoryHandler.GetBranchInventory)
	branchScoped.Get("/inventory/restock", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.GetRestockCandidates)
	branchScoped.Post("/inventory/restock/purchase-orders", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreatePurchaseOrder)
	branchScoped.Post("/inventory/adjust", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.AdjustStock)
	branchScoped.Get("/inventory/movements", inventoryHandler.GetInventoryMovements)
	branchScoped.Get("/notifications", inventoryHandler.GetNotifications)
	branchScoped.Get("/stock-opnames", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.ListStocktakes)
	branchScoped.Post("/stock-opnames", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreateStocktake)
	branchScoped.Post("/stock-opnames/:id/approve", middleware.RequireRoles("owner", "branch_manager"), inventoryHandler.ApproveStocktake)
	branchScoped.Get("/stock-transfers", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.ListTransfers)
	branchScoped.Post("/stock-transfers", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.CreateTransfer)
	branchScoped.Post("/stock-transfers/:id/dispatch", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.DispatchTransfer)
	branchScoped.Post("/stock-transfers/:id/receive", middleware.RequireRoles("owner", "branch_manager", "inventory_staff"), inventoryHandler.ReceiveTransfer)

	// Reports
	branchScoped.Get("/reports/summary", middleware.RequireRoles("owner", "branch_manager"), reportsHandler.GetReportsSummary)
	branchScoped.Get("/reports/profit-loss", middleware.RequireRoles("owner", "branch_manager"), reportsHandler.GetProfitLoss)
	branchScoped.Get("/reports/business-summary", middleware.RequireRoles("owner"), reportsHandler.GetBusinessSummary)

	// QRIS Simulation Session (protected)
	protected.Post("/qris/session", posHandler.CreateQRISSession)
	protected.Get("/qris/status/:id", posHandler.GetQRISStatus)

	// Embedded Static Frontend (React SPA)
	app.Use("/", filesystem.New(filesystem.Config{
		Root:         http.FS(embedDist),
		PathPrefix:   "dist",
		Index:        "index.html",
		NotFoundFile: "dist/index.html",
		Next: func(c *fiber.Ctx) bool {
			return strings.HasPrefix(c.Path(), "/api")
		},
	}))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	url := "http://localhost:" + port
	fmt.Printf("\n=======================================================\n")
	fmt.Printf("   Sentosa POS — Multi-Branch POS System\n")
	fmt.Printf("   Aplikasi berjalan di: %s\n", url)
	fmt.Printf("   Backend & Frontend aktif dan siap digunakan.\n")
	fmt.Printf("=======================================================\n\n")

	// Open browser automatically unless disabled or running in cloud/Vercel
	if os.Getenv("NO_BROWSER") != "1" && os.Getenv("VERCEL") == "" {
		go func() {
			time.Sleep(800 * time.Millisecond)
			openBrowser(url)
		}()
	}

	log.Printf("Server starting on port %s ...\n", port)
	log.Fatal(app.Listen(":" + port))
}
