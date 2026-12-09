export interface InventoryItem {
  product_id: string;
  product_name: string;
  sku: string;
  barcode?: string;
  stock_quantity: number;
  min_stock_alert: number;
  unit_symbol?: string;
  category_name?: string;
}

export interface StockTransfer {
  id: string;
  status: string;
  from_branch: string;
  to_branch: string;
  notes: string;
  total_quantity: number;
}

export interface Stocktake {
  id: string;
  status: string;
  notes: string;
  line_count: number;
}

export interface InventoryLineDraft {
  productId: string;
  quantity: number;
}

export interface StocktakeLineDraft {
  productId: string;
  counted: number;
}

export interface RestockCandidate {
  product_id: string;
  product_name: string;
  sku: string;
  stock_quantity: number;
  min_stock_alert: number;
  open_po_quantity: number;
}
