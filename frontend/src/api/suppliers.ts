import { apiRequest } from "./client";
import type { Product, Supplier, InventoryMovement } from "../types";
import type { PurchaseOrder } from "../types/suppliers";

export const suppliersApi = {
  list: () => apiRequest<{ suppliers: Supplier[] }>("/suppliers"),
  products: () => apiRequest<{ products: Product[] }>("/products?limit=150"),
  receivingHistory: (limit = 100) =>
    apiRequest<{ movements: InventoryMovement[] }>(
      `/inventory/movements?limit=${limit}`,
    ),
  purchaseOrders: () =>
    apiRequest<{ purchase_orders: PurchaseOrder[] }>("/purchase-orders"),
  createPurchaseOrder: (payload: {
    branch_id: string;
    supplier_id?: string;
    items: Array<{ product_id: string; quantity: number }>;
  }) =>
    apiRequest("/purchase-orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  approvePurchaseOrder: (id: string) =>
    apiRequest(`/purchase-orders/${id}/approve`, { method: "POST" }),
  receivePurchaseOrder: (id: string) =>
    apiRequest(`/purchase-orders/${id}/receive`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};
