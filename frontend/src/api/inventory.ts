import { apiRequest } from "./client";
import type { InventoryMovement } from "../types";
import type {
  InventoryItem,
  RestockCandidate,
  Stocktake,
  StockTransfer,
} from "../types/inventory";

export const inventoryApi = {
  restockCandidates: () =>
    apiRequest<{ items: RestockCandidate[] }>("/inventory/restock"),
  createRestockDraft: (
    branchId: string,
    supplierId: string,
    items: Array<{ product_id: string; quantity: number }>,
  ) =>
    apiRequest<{ id: string; order_number: string; status: "draft" }>(
      "/inventory/restock/purchase-orders",
      {
        method: "POST",
        body: JSON.stringify({
          branch_id: branchId,
          supplier_id: supplierId,
          items,
        }),
      },
    ),
  list: () => apiRequest<{ inventory: InventoryItem[] }>("/inventory"),
  movements: (limit = 100) =>
    apiRequest<{ movements: InventoryMovement[] }>(
      `/inventory/movements?limit=${limit}`,
    ),
  transfers: () =>
    apiRequest<{ transfers: StockTransfer[] }>("/stock-transfers"),
  createTransfer: (
    toBranchId: string,
    items: Array<{ product_id: string; quantity: number }>,
  ) =>
    apiRequest("/stock-transfers", {
      method: "POST",
      body: JSON.stringify({ to_branch_id: toBranchId, items }),
    }),
  dispatchTransfer: (id: string) =>
    apiRequest(`/stock-transfers/${id}/dispatch`, { method: "POST" }),
  receiveTransfer: (id: string) =>
    apiRequest(`/stock-transfers/${id}/receive`, { method: "POST" }),
  stocktakes: () =>
    apiRequest<{ stock_opnames: Stocktake[] }>("/stock-opnames"),
  createStocktake: (
    items: Array<{ product_id: string; counted_quantity: number }>,
  ) =>
    apiRequest("/stock-opnames", {
      method: "POST",
      body: JSON.stringify({ items }),
    }),
  approveStocktake: (id: string) =>
    apiRequest(`/stock-opnames/${id}/approve`, { method: "POST" }),
};
