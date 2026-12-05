export interface PurchaseOrder {
  id: string;
  order_number: string;
  status: string;
  supplier_name: string;
  created_at: string;
  total_quantity: number;
}

export interface PurchaseOrderLineDraft {
  productId: string;
  quantity: number;
}

export interface RestockLineDraft {
  id: string;
  productId: string;
  quantity: number;
}
