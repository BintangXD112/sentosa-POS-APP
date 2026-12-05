import { useCallback, useState } from "react";
import { suppliersApi } from "../api/suppliers";
import type { InventoryMovement, Product, Supplier } from "../types";
import type { PurchaseOrder } from "../types/suppliers";

export function useSupplierResources() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [receivingMovements, setReceivingMovements] = useState<
    InventoryMovement[]
  >([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await suppliersApi.list();
      setSuppliers(response.suppliers || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    const response = await suppliersApi.products();
    setProducts(response.products || []);
  }, []);

  const loadReceivingHistory = useCallback(async () => {
    setLoading(true);
    try {
      const response = await suppliersApi.receivingHistory();
      setReceivingMovements(
        (response.movements || []).filter(
          (item) => item.movement_type === "receiving",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPurchaseOrders = useCallback(async () => {
    const response = await suppliersApi.purchaseOrders();
    setPurchaseOrders(response.purchase_orders || []);
  }, []);

  return {
    suppliers,
    products,
    receivingMovements,
    purchaseOrders,
    loading,
    loadSuppliers,
    loadProducts,
    loadReceivingHistory,
    loadPurchaseOrders,
    setSuppliers,
    setProducts,
  };
}
