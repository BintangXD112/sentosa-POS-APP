package inventory

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	inventoryservice "pos-backend/internal/services/inventory"
)

type Repository struct{ pool *pgxpool.Pool }

var ErrProductNotInBranch = errors.New("produk tidak memiliki stok di cabang ini")
var ErrPurchaseOrderConflict = errors.New("nomor purchase order sudah digunakan atau data supplier tidak valid")
var ErrPurchaseOrderProductInvalid = errors.New("produk purchase order tidak valid atau bukan milik bisnis ini")
var ErrTransferStockInsufficient = errors.New("stok tidak mencukupi untuk transfer")

func New(pool *pgxpool.Pool) *Repository { return &Repository{pool: pool} }

type TransferSummary struct {
	ID            uuid.UUID `json:"id"`
	Status        string    `json:"status"`
	FromBranch    string    `json:"from_branch"`
	ToBranch      string    `json:"to_branch"`
	Notes         string    `json:"notes"`
	CreatedAt     time.Time `json:"created_at"`
	LineCount     int       `json:"line_count"`
	TotalQuantity int       `json:"total_quantity"`
}

func (r *Repository) ListTransfers(ctx context.Context, businessID, branchID uuid.UUID) ([]TransferSummary, error) {
	rows, err := r.pool.Query(ctx, `SELECT st.id,st.status,fb.name,tb.name,st.notes,st.created_at,COUNT(stl.id),COALESCE(SUM(stl.quantity),0) FROM stock_transfers st JOIN branches fb ON fb.id=st.from_branch_id JOIN branches tb ON tb.id=st.to_branch_id LEFT JOIN stock_transfer_lines stl ON stl.transfer_id=st.id WHERE st.business_id=$1 AND (st.from_branch_id=$2 OR st.to_branch_id=$2) GROUP BY st.id,fb.name,tb.name ORDER BY st.created_at DESC LIMIT 100`, businessID, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []TransferSummary{}
	for rows.Next() {
		var item TransferSummary
		if err := rows.Scan(&item.ID, &item.Status, &item.FromBranch, &item.ToBranch, &item.Notes, &item.CreatedAt, &item.LineCount, &item.TotalQuantity); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

type StocktakeSummary struct {
	ID        uuid.UUID `json:"id"`
	Status    string    `json:"status"`
	Notes     string    `json:"notes"`
	CreatedAt time.Time `json:"created_at"`
	LineCount int       `json:"line_count"`
}

func (r *Repository) ListStocktakes(ctx context.Context, businessID, branchID uuid.UUID) ([]StocktakeSummary, error) {
	rows, err := r.pool.Query(ctx, `SELECT so.id,so.status,COALESCE(so.notes,''),so.created_at,COUNT(sol.id) FROM stock_opnames so LEFT JOIN stock_opname_lines sol ON sol.opname_id=so.id WHERE so.business_id=$1 AND so.branch_id=$2 GROUP BY so.id ORDER BY so.created_at DESC LIMIT 100`, businessID, branchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []StocktakeSummary{}
	for rows.Next() {
		var item StocktakeSummary
		if err := rows.Scan(&item.ID, &item.Status, &item.Notes, &item.CreatedAt, &item.LineCount); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

type PurchaseOrderSummary struct {
	ID            uuid.UUID `json:"id"`
	OrderNumber   string    `json:"order_number"`
	Status        string    `json:"status"`
	Supplier      string    `json:"supplier_name"`
	CreatedAt     time.Time `json:"created_at"`
	LineCount     int       `json:"line_count"`
	TotalQuantity int       `json:"total_quantity"`
}

func (r *Repository) ListPurchaseOrders(ctx context.Context, businessID uuid.UUID) ([]PurchaseOrderSummary, error) {
	rows, err := r.pool.Query(ctx, `SELECT po.id,po.order_number,po.status,COALESCE(s.name,''),po.created_at,COUNT(pol.id),COALESCE(SUM(pol.quantity),0) FROM purchase_orders po LEFT JOIN suppliers s ON s.id=po.supplier_id LEFT JOIN purchase_order_lines pol ON pol.purchase_order_id=po.id WHERE po.business_id=$1 GROUP BY po.id,s.name ORDER BY po.created_at DESC LIMIT 100`, businessID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []PurchaseOrderSummary{}
	for rows.Next() {
		var item PurchaseOrderSummary
		if err := rows.Scan(&item.ID, &item.OrderNumber, &item.Status, &item.Supplier, &item.CreatedAt, &item.LineCount, &item.TotalQuantity); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (r *Repository) UpdatePurchaseOrderStatus(ctx context.Context, id, businessID, userID uuid.UUID, status string) (bool, error) {
	result, err := r.pool.Exec(ctx, `UPDATE purchase_orders SET status=$1,approved_by=CASE WHEN $1='approved' THEN $2 ELSE approved_by END,approved_at=CASE WHEN $1='approved' THEN NOW() ELSE approved_at END WHERE id=$3 AND business_id=$4 AND status=CASE WHEN $1='approved' THEN 'draft' ELSE 'approved' END`, status, userID, id, businessID)
	if err != nil {
		return false, err
	}
	return result.RowsAffected() > 0, nil
}

func (r *Repository) CreateStocktake(ctx context.Context, businessID, userID, branchID uuid.UUID, notes string, lines []inventoryservice.StocktakeLine) (uuid.UUID, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)
	id := uuid.New()
	if _, err = tx.Exec(ctx, `INSERT INTO stock_opnames(id,business_id,branch_id,notes,created_by) VALUES($1,$2,$3,$4,$5)`, id, businessID, branchID, notes, userID); err != nil {
		return uuid.Nil, err
	}
	for _, line := range lines {
		var system int
		if err = tx.QueryRow(ctx, `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2`, branchID, line.ProductID).Scan(&system); err != nil {
			return uuid.Nil, ErrProductNotInBranch
		}
		difference := line.CountedQuantity - system
		if _, err = tx.Exec(ctx, `INSERT INTO stock_opname_lines(opname_id,product_id,system_quantity,counted_quantity,difference) VALUES($1,$2,$3,$4,$5)`, id, line.ProductID, system, line.CountedQuantity, difference); err != nil {
			return uuid.Nil, err
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return uuid.Nil, err
	}
	return id, nil
}

type PurchaseOrderCreate struct {
	BusinessID  uuid.UUID
	UserID      uuid.UUID
	BranchID    uuid.UUID
	SupplierID  *uuid.UUID
	OrderNumber string
	Notes       string
	Items       []inventoryservice.PurchaseOrderLine
}

func (r *Repository) CreatePurchaseOrder(ctx context.Context, input PurchaseOrderCreate) (uuid.UUID, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)
	id := uuid.New()
	if _, err = tx.Exec(ctx, `INSERT INTO purchase_orders(id,business_id,branch_id,supplier_id,order_number,notes,created_by) VALUES($1,$2,$3,$4,$5,$6,$7)`, id, input.BusinessID, input.BranchID, input.SupplierID, input.OrderNumber, input.Notes, input.UserID); err != nil {
		return uuid.Nil, ErrPurchaseOrderConflict
	}
	for _, line := range input.Items {
		result, execErr := tx.Exec(ctx, `INSERT INTO purchase_order_lines(purchase_order_id,product_id,quantity) SELECT $1,id,$3 FROM products WHERE id=$2 AND business_id=$4`, id, line.ProductID, line.Quantity, input.BusinessID)
		if execErr != nil || result.RowsAffected() == 0 {
			return uuid.Nil, ErrPurchaseOrderProductInvalid
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return uuid.Nil, err
	}
	return id, nil
}

type TransferCreate struct {
	BusinessID uuid.UUID
	UserID     uuid.UUID
	FromBranch uuid.UUID
	ToBranch   uuid.UUID
	Notes      string
	Items      []inventoryservice.TransferLine
}

func (r *Repository) CreateTransfer(ctx context.Context, input TransferCreate) (uuid.UUID, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return uuid.Nil, err
	}
	defer tx.Rollback(ctx)
	id := uuid.New()
	if _, err = tx.Exec(ctx, `INSERT INTO stock_transfers(id,business_id,from_branch_id,to_branch_id,status,notes,created_by) VALUES($1,$2,$3,$4,'draft',$5,$6)`, id, input.BusinessID, input.FromBranch, input.ToBranch, input.Notes, input.UserID); err != nil {
		return uuid.Nil, err
	}
	for _, line := range input.Items {
		var stock int
		if err = tx.QueryRow(ctx, `SELECT stock_quantity FROM branch_inventory WHERE branch_id=$1 AND product_id=$2`, input.FromBranch, line.ProductID).Scan(&stock); err != nil || stock < line.Quantity {
			return uuid.Nil, ErrTransferStockInsufficient
		}
		if _, err = tx.Exec(ctx, `INSERT INTO stock_transfer_lines(transfer_id,product_id,quantity) VALUES($1,$2,$3)`, id, line.ProductID, line.Quantity); err != nil {
			return uuid.Nil, err
		}
	}
	if err = tx.Commit(ctx); err != nil {
		return uuid.Nil, err
	}
	return id, nil
}
