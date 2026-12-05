package inventory

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct{ pool *pgxpool.Pool }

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
