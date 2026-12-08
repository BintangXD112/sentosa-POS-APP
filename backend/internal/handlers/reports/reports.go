package reports

import (
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"pos-backend/internal/database"
)

func reportLocation() *time.Location {
	location, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		return time.FixedZone("WIB", 7*60*60)
	}
	return location
}

type DailySummaryResponse struct {
	TotalSales      int64 `json:"total_sales"`
	TotalOrders     int   `json:"total_orders"`
	CashSales       int64 `json:"cash_sales"`
	NonCashSales    int64 `json:"non_cash_sales"`
	ItemsSold       int   `json:"items_sold"`
	AverageOrderVal int64 `json:"average_order_value"`
}

type TopProductItem struct {
	ProductID   uuid.UUID `json:"product_id"`
	ProductName string    `json:"product_name"`
	TotalQty    int       `json:"total_qty"`
	TotalSales  int64     `json:"total_sales"`
}

type CashierPerformance struct {
	CashierName string `json:"cashier_name"`
	TotalOrders int    `json:"total_orders"`
	TotalSales  int64  `json:"total_sales"`
}

func GetReportsSummary(c *fiber.Ctx) error {
	branchID := c.Locals("branch_id").(uuid.UUID)
	bizID := c.Locals("business_id").(uuid.UUID)

	startDateStr := c.Query("start_date", "")
	endDateStr := c.Query("end_date", "")

	location := reportLocation()
	now := time.Now().In(location)
	var startTime, endTime time.Time

	if startDateStr != "" {
		parsedStart, err := time.ParseInLocation("2006-01-02", startDateStr, location)
		if err == nil {
			startTime = parsedStart
		} else {
			startTime = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, location)
		}
	} else {
		startTime = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	}

	if endDateStr != "" {
		parsedEnd, err := time.ParseInLocation("2006-01-02", endDateStr, location)
		if err == nil {
			endTime = parsedEnd.AddDate(0, 0, 1)
		} else {
			endTime = startTime.AddDate(0, 0, 1)
		}
	} else {
		endTime = startTime.AddDate(0, 0, 1)
	}

	var summary DailySummaryResponse

	// Sales aggregates
	err := database.Pool.QueryRow(c.Context(), `
		SELECT 
			COALESCE(SUM(total_amount), 0),
			COUNT(id)
		FROM sales
		WHERE business_id = $1 AND branch_id = $2 
		  AND status = 'completed'
		  AND created_at >= $3 AND created_at < $4
	`, bizID, branchID, startTime, endTime).Scan(&summary.TotalSales, &summary.TotalOrders)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to aggregate sales summary"})
	}

	if summary.TotalOrders > 0 {
		summary.AverageOrderVal = summary.TotalSales / int64(summary.TotalOrders)
	}

	// Items sold
	_ = database.Pool.QueryRow(c.Context(), `
		SELECT COALESCE(SUM(sl.quantity), 0)
		FROM sale_lines sl
		JOIN sales s ON sl.sale_id = s.id
		WHERE s.business_id = $1 AND s.branch_id = $2
		  AND s.status = 'completed'
		  AND s.created_at >= $3 AND s.created_at < $4
	`, bizID, branchID, startTime, endTime).Scan(&summary.ItemsSold)

	// Payment breakdown sums actual tender contributions, including split payments.
	_ = database.Pool.QueryRow(c.Context(), `
		SELECT 
			COALESCE(SUM(CASE WHEN p.payment_method = 'cash' THEN p.amount_paid-p.change_due ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN p.payment_method != 'cash' THEN p.amount_paid-p.change_due ELSE 0 END), 0)
		FROM sales s
		JOIN payments p ON p.sale_id = s.id
		WHERE s.business_id = $1 AND s.branch_id = $2
		  AND s.status = 'completed'
		  AND s.created_at >= $3 AND s.created_at < $4
	`, bizID, branchID, startTime, endTime).Scan(&summary.CashSales, &summary.NonCashSales)

	// Top Selling Products
	topRows, err := database.Pool.Query(c.Context(), `
		SELECT 
			sl.product_id, sl.product_name,
			SUM(sl.quantity) as total_qty,
			SUM(sl.subtotal) as total_sales
		FROM sale_lines sl
		JOIN sales s ON sl.sale_id = s.id
		WHERE s.business_id = $1 AND s.branch_id = $2
		  AND s.status = 'completed'
		  AND s.created_at >= $3 AND s.created_at < $4
		GROUP BY sl.product_id, sl.product_name
		ORDER BY total_qty DESC
		LIMIT 5
	`, bizID, branchID, startTime, endTime)

	var topProducts []TopProductItem
	if err == nil {
		defer topRows.Close()
		for topRows.Next() {
			var tp TopProductItem
			if err := topRows.Scan(&tp.ProductID, &tp.ProductName, &tp.TotalQty, &tp.TotalSales); err == nil {
				topProducts = append(topProducts, tp)
			}
		}
	}
	if topProducts == nil {
		topProducts = []TopProductItem{}
	}

	// Cashier performance
	cashierRows, err := database.Pool.Query(c.Context(), `
		SELECT 
			COALESCE(u.full_name, 'Kasir') as cashier_name,
			COUNT(s.id) as total_orders,
			SUM(s.total_amount) as total_sales
		FROM sales s
		LEFT JOIN users u ON s.user_id = u.id
		WHERE s.business_id = $1 AND s.branch_id = $2
		  AND s.status = 'completed'
		  AND s.created_at >= $3 AND s.created_at < $4
		GROUP BY u.full_name
		ORDER BY total_sales DESC
	`, bizID, branchID, startTime, endTime)

	var cashierStats []CashierPerformance
	if err == nil {
		defer cashierRows.Close()
		for cashierRows.Next() {
			var cp CashierPerformance
			if err := cashierRows.Scan(&cp.CashierName, &cp.TotalOrders, &cp.TotalSales); err == nil {
				cashierStats = append(cashierStats, cp)
			}
		}
	}
	if cashierStats == nil {
		cashierStats = []CashierPerformance{}
	}

	return c.JSON(fiber.Map{
		"start_date":          startTime.Format("2006-01-02"),
		"end_date":            endTime.Add(-time.Second).Format("2006-01-02"),
		"summary":             summary,
		"top_products":        topProducts,
		"cashier_performance": cashierStats,
	})
}

func GetProfitLoss(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	branchID := c.Locals("branch_id").(uuid.UUID)
	location := reportLocation()
	start, err := time.ParseInLocation("2006-01-02", c.Query("start_date", time.Now().In(location).Format("2006-01-02")), location)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Tanggal mulai tidak valid"})
	}
	end, err := time.ParseInLocation("2006-01-02", c.Query("end_date", start.Format("2006-01-02")), location)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Tanggal akhir tidak valid"})
	}
	end = end.AddDate(0, 0, 1)
	var revenue, discount, cogs int64
	var orders int
	err = database.Pool.QueryRow(c.Context(), `
		SELECT
			COALESCE(SUM(s.total_amount),0),
			COALESCE(SUM(s.discount_amount),0),
			COALESCE((SELECT SUM(sl.quantity*sl.cost_price)
				FROM sale_lines sl
				JOIN sales sale ON sale.id=sl.sale_id
				WHERE sale.business_id=$1 AND sale.branch_id=$2 AND sale.status='completed'
				AND sale.created_at >= $3 AND sale.created_at < $4),0),
			COUNT(*)
		FROM sales s
		WHERE s.business_id=$1 AND s.branch_id=$2 AND s.status='completed'
		AND s.created_at >= $3 AND s.created_at < $4
	`, bizID, branchID, start, end).Scan(&revenue, &discount, &cogs, &orders)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menghitung laba rugi"})
	}
	grossProfit := revenue - cogs
	margin := float64(0)
	if revenue > 0 {
		margin = float64(grossProfit) * 100 / float64(revenue)
	}
	return c.JSON(fiber.Map{
		"start_date": start.Format("2006-01-02"), "end_date": end.Add(-time.Second).Format("2006-01-02"),
		"revenue": revenue, "discount": discount, "cogs": cogs,
		"gross_profit": grossProfit, "gross_margin_percent": margin, "orders": orders,
	})
}

type BranchBusinessSummary struct {
	BranchID    uuid.UUID `json:"branch_id"`
	BranchName  string    `json:"branch_name"`
	TotalSales  int64     `json:"total_sales"`
	TotalOrders int       `json:"total_orders"`
}

func GetBusinessSummary(c *fiber.Ctx) error {
	bizID := c.Locals("business_id").(uuid.UUID)
	location := reportLocation()
	start, err := time.ParseInLocation("2006-01-02", c.Query("start_date", time.Now().In(location).Format("2006-01-02")), location)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Tanggal mulai tidak valid"})
	}
	end, err := time.ParseInLocation("2006-01-02", c.Query("end_date", start.Format("2006-01-02")), location)
	if err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "Tanggal akhir tidak valid"})
	}
	end = end.AddDate(0, 0, 1)
	rows, err := database.Pool.Query(c.Context(), `
		SELECT b.id,b.name,COALESCE(SUM(s.total_amount),0),COUNT(s.id)
		FROM branches b
		LEFT JOIN sales s ON s.branch_id=b.id AND s.business_id=b.business_id
			AND s.status='completed' AND s.created_at >= $2 AND s.created_at < $3
		WHERE b.business_id=$1 AND b.is_active
		GROUP BY b.id,b.name
		ORDER BY SUM(s.total_amount) DESC NULLS LAST,b.name
	`, bizID, start, end)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal mengambil ringkasan cabang"})
	}
	defer rows.Close()
	branches := []BranchBusinessSummary{}
	var totalSales int64
	var totalOrders int
	for rows.Next() {
		var branch BranchBusinessSummary
		if err := rows.Scan(&branch.BranchID, &branch.BranchName, &branch.TotalSales, &branch.TotalOrders); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca ringkasan cabang"})
		}
		totalSales += branch.TotalSales
		totalOrders += branch.TotalOrders
		branches = append(branches, branch)
	}
	if err := rows.Err(); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal membaca ringkasan cabang"})
	}
	var lowStockProducts int
	if err := database.Pool.QueryRow(c.Context(), `
		SELECT COUNT(*) FROM branch_inventory bi
		JOIN branches b ON b.id=bi.branch_id
		JOIN products p ON p.id=bi.product_id
		WHERE bi.business_id=$1 AND b.is_active AND p.is_active
		AND bi.stock_quantity<=bi.min_stock_alert
	`, bizID).Scan(&lowStockProducts); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": "Gagal menghitung stok rendah lintas cabang"})
	}
	return c.JSON(fiber.Map{
		"start_date": start.Format("2006-01-02"), "end_date": end.Add(-time.Second).Format("2006-01-02"),
		"total_sales": totalSales, "total_orders": totalOrders,
		"active_branches": len(branches), "low_stock_products": lowStockProducts,
		"branches": branches,
	})
}
