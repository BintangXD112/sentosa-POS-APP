import { useCallback, useState } from "react";
import { inventoryApi } from "../api/inventory";
import type { Stocktake, StockTransfer } from "../types/inventory";

export function useInventoryFlows() {
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [stocktakes, setStocktakes] = useState<Stocktake[]>([]);

  const loadTransfers = useCallback(async () => {
    const response = await inventoryApi.transfers();
    setTransfers(response.transfers || []);
  }, []);

  const loadStocktakes = useCallback(async () => {
    const response = await inventoryApi.stocktakes();
    setStocktakes(response.stock_opnames || []);
  }, []);

  return { transfers, stocktakes, loadTransfers, loadStocktakes };
}
