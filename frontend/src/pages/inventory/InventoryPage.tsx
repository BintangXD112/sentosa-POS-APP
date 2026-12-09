import React, { useState, useEffect, useCallback } from "react";
import {
  Boxes,
  History,
  Edit3,
  Trash2,
  X,
  Search,
  FileDown,
  Plus,
  Send,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { inventoryApi } from "../../api/inventory";
import { PageTabs } from "../../components/ui/PageTabs";
import { RestockPanel } from "../../components/inventory/RestockPanel";
import { useInventoryFlows } from "../../hooks/useInventoryFlows";
import {
  StocktakePanel,
  TransferPanel,
} from "../../components/inventory/InventoryFlowPanels";
import { useAuthStore } from "../../store/authStore";
import { exportInventoryReportPdf } from "../../utils/pdfExport";
import type { InventoryMovement } from "../../types";

interface InventoryItem {
  product_id: string;
  product_name: string;
  sku: string;
  barcode?: string;
  stock_quantity: number;
  min_stock_alert: number;
  unit_symbol?: string;
  category_name?: string;
}

interface CategoryItem {
  id: string;
  name: string;
}
interface UnitItem {
  id: string;
  name: string;
  symbol: string;
}

interface ProductFormState {
  name: string;
  sku: string;
  barcode: string;
  selling_price: string;
  cost_price: string;
  category_id: string;
  unit_id: string;
  initial_stock: string;
  min_stock_alert: string;
}

const emptyForm = (): ProductFormState => ({
  name: "",
  sku: "",
  barcode: "",
  selling_price: "",
  cost_price: "0",
  category_id: "",
  unit_id: "",
  initial_stock: "0",
  min_stock_alert: "5",
});

export const InventoryPage: React.FC = () => {
  const { currentBranch, user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<
    "stocks" | "movements" | "transfers" | "stocktakes" | "restock"
  >("stocks");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(
    null,
  );
  const [stockToAdd, setStockToAdd] = useState<number>(0);
  const [adjustment, setAdjustment] = useState<{
    branchId: string;
    requestId: string;
  } | null>(null);
  const [adjustNotes, setAdjustNotes] = useState<string>("");
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  const canAdjustStock =
    user?.role === "owner" ||
    user?.role === "branch_manager" ||
    user?.role === "inventory_staff";
  const canManageProducts =
    user?.role === "owner" ||
    user?.role === "branch_manager" ||
    user?.role === "inventory_staff";
  const canDeleteProduct =
    user?.role === "owner" || user?.role === "branch_manager";
  const canManageInventoryFlows = canAdjustStock;

  const [deleteConfirmProduct, setDeleteConfirmProduct] =
    useState<InventoryItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productForm, setProductForm] = useState<ProductFormState>(emptyForm());
  const [productFormError, setProductFormError] = useState<string | null>(null);
  const [productFormLoading, setProductFormLoading] = useState(false);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const {
    transfers,
    stocktakes,
    loadTransfers: loadTransferList,
    loadStocktakes: loadStocktakeList,
  } = useInventoryFlows();
  const [transferModal, setTransferModal] = useState(false);
  const [transferTo, setTransferTo] = useState("");
  const [transferItems, setTransferItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);
  const [transferProductSearch, setTransferProductSearch] = useState("");
  const [transferProductId, setTransferProductId] = useState("");
  const [transferQuantity, setTransferQuantity] = useState(1);
  const [transferSaving, setTransferSaving] = useState(false);
  const [stocktakeModal, setStocktakeModal] = useState(false);
  const [stocktakeItems, setStocktakeItems] = useState<
    Array<{ productId: string; counted: number }>
  >([]);
  const [stocktakeSearch, setStocktakeSearch] = useState("");
  const [stocktakeSaving, setStocktakeSaving] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAdjustingItem(null);
        setShowProductModal(false);
        setDeleteConfirmProduct(null);
        setTransferModal(false);
        setStocktakeModal(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const loadStock = useCallback(async () => {
    if (!currentBranch) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await inventoryApi.list();
      setInventory(res.inventory || []);
    } catch (e: any) {
      setLoadError(e?.message || "Gagal memuat data stok inventaris.");
    } finally {
      setLoading(false);
    }
  }, [currentBranch]);

  const loadMovements = useCallback(async () => {
    if (!currentBranch) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await inventoryApi.movements();
      setMovements(res.movements || []);
    } catch (e: any) {
      setLoadError(e?.message || "Gagal memuat riwayat mutasi stok.");
    } finally {
      setLoading(false);
    }
  }, [currentBranch]);

  const loadTransfers = useCallback(async () => {
    try {
      await loadTransferList();
    } catch (e: any) {
      setLoadError(e?.message || "Gagal memuat transfer stok.");
    }
  }, [loadTransferList]);
  const loadStocktakes = useCallback(async () => {
    try {
      await loadStocktakeList();
    } catch (e: any) {
      setLoadError(e?.message || "Gagal memuat stock opname.");
    }
  }, [loadStocktakeList]);

  useEffect(() => {
    if (activeTab === "stocks") loadStock();
    else if (activeTab === "movements") loadMovements();
    else if (activeTab === "transfers") loadTransfers();
    else if (activeTab === "stocktakes") loadStocktakes();
  }, [activeTab, loadStock, loadMovements, loadTransfers, loadStocktakes]);

  const openTransfer = () => {
    if (!canManageInventoryFlows) return;
    if (!user?.branches?.some((b) => b.id !== currentBranch?.id)) {
      setLoadError("Belum ada cabang tujuan yang aktif untuk transfer stok.");
      return;
    }
    if (!inventory.length) {
      setLoadError("Belum ada stok produk yang dapat ditransfer.");
      return;
    }
    setTransferTo(
      user?.branches?.find((b) => b.id !== currentBranch?.id)?.id || "",
    );
    setTransferItems([]);
    setTransferProductSearch("");
    setTransferProductId(inventory[0].product_id);
    setTransferQuantity(1);
    setTransferModal(true);
  };
  const addTransferItem = () => {
    if (!transferProductId || transferQuantity < 1) return;
    setTransferItems((items) => {
      const existing = items.find(
        (item) => item.productId === transferProductId,
      );
      return existing
        ? items.map((item) =>
            item.productId === transferProductId
              ? { ...item, quantity: item.quantity + transferQuantity }
              : item,
          )
        : [
            ...items,
            { productId: transferProductId, quantity: transferQuantity },
          ];
    });
    setTransferQuantity(1);
  };
  const saveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTo) {
      setLoadError("Pilih cabang tujuan terlebih dahulu.");
      return;
    }
    if (
      !transferItems.length ||
      transferItems.some((x) => !x.productId || x.quantity < 1)
    ) {
      setLoadError("Pilih produk dan jumlah transfer yang valid.");
      return;
    }
    setTransferSaving(true);
    try {
      await inventoryApi.createTransfer(
        transferTo,
        transferItems.map((x) => ({
          product_id: x.productId,
          quantity: x.quantity,
        })),
      );
      setTransferModal(false);
      loadTransfers();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal membuat transfer stok.");
    } finally {
      setTransferSaving(false);
    }
  };
  const updateTransfer = async (id: string, action: "dispatch" | "receive") => {
    try {
      if (action === "dispatch") await inventoryApi.dispatchTransfer(id);
      else await inventoryApi.receiveTransfer(id);
      loadTransfers();
      loadStock();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memperbarui transfer stok.");
    }
  };
  const openStocktake = () => {
    if (!canManageInventoryFlows) return;
    if (!inventory.length) {
      setLoadError("Belum ada stok produk untuk dihitung.");
      return;
    }
    setStocktakeItems(
      inventory.map((x) => ({
        productId: x.product_id,
        counted: x.stock_quantity,
      })),
    );
    setStocktakeSearch("");
    setStocktakeModal(true);
  };
  const saveStocktake = async (e: React.FormEvent) => {
    e.preventDefault();
    setStocktakeSaving(true);
    try {
      await inventoryApi.createStocktake(
        stocktakeItems.map((x) => ({
          product_id: x.productId,
          counted_quantity: x.counted,
        })),
      );
      setStocktakeModal(false);
      loadStocktakes();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal menyimpan stock opname.");
    } finally {
      setStocktakeSaving(false);
    }
  };
  const approveStocktake = async (id: string) => {
    try {
      await inventoryApi.approveStocktake(id);
      loadStocktakes();
      loadStock();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal menyetujui stock opname.");
    }
  };

  const loadCatalogMeta = async () => {
    try {
      const [catRes, unitRes] = await Promise.all([
        apiRequest<{ categories: CategoryItem[] }>("/categories"),
        apiRequest<{ units: UnitItem[] }>("/units"),
      ]);
      setCategories(catRes.categories || []);
      setUnits(unitRes.units || []);
      return { cats: catRes.categories || [], uts: unitRes.units || [] };
    } catch {
      return { cats: [], uts: [] };
    }
  };

  const handleOpenAddProduct = async () => {
    setEditingProductId(null);
    setProductFormError(null);
    const { cats, uts } = await loadCatalogMeta();
    setProductForm({
      ...emptyForm(),
      category_id: cats[0]?.id || "",
      unit_id: uts[0]?.id || "",
    });
    setShowProductModal(true);
  };

  const handleOpenEditProduct = async (item: InventoryItem) => {
    setEditingProductId(item.product_id);
    setProductFormError(null);
    const { cats, uts } = await loadCatalogMeta();
    try {
      const res = await apiRequest<{ products: any[] }>(
        `/products?q=${encodeURIComponent(item.sku)}&limit=5`,
      );
      const found =
        (res.products || []).find((p) => p.id === item.product_id) ||
        res.products?.[0];
      setProductForm({
        name: found?.name || item.product_name,
        sku: found?.sku || item.sku,
        barcode: found?.barcode || item.barcode || "",
        selling_price: String(found?.selling_price ?? 0),
        cost_price: String(found?.cost_price ?? 0),
        category_id: found?.category_id || cats[0]?.id || "",
        unit_id: found?.unit_id || uts[0]?.id || "",
        initial_stock: "0",
        min_stock_alert: String(item.min_stock_alert ?? 5),
      });
      setShowProductModal(true);
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memuat detail produk.");
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = productForm.name.trim();
    const sku = productForm.sku.trim();
    const sellingPrice = parseInt(productForm.selling_price || "0", 10);

    if (!name || !sku || Number.isNaN(sellingPrice) || sellingPrice < 0) {
      setProductFormError(
        "Nama produk, SKU, dan harga jual wajib diisi dengan benar.",
      );
      return;
    }

    setProductFormLoading(true);
    setProductFormError(null);
    try {
      const payload = {
        name,
        sku,
        barcode: productForm.barcode.trim(),
        selling_price: sellingPrice,
        cost_price: parseInt(productForm.cost_price || "0", 10),
        category_id: productForm.category_id,
        unit_id: productForm.unit_id,
        initial_stock: editingProductId
          ? 0
          : parseInt(productForm.initial_stock || "0", 10),
        min_stock_alert: parseInt(productForm.min_stock_alert || "5", 10),
      };

      if (editingProductId) {
        await apiRequest(`/products/${editingProductId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setShowProductModal(false);
      loadStock();
    } catch (err: any) {
      setProductFormError(err?.message || "Gagal menyimpan produk.");
    } finally {
      setProductFormLoading(false);
    }
  };

  const handleDeleteProduct = async (item: InventoryItem) => {
    setDeleteLoading(true);
    try {
      await apiRequest(`/products/${item.product_id}`, { method: "DELETE" });
      setDeleteConfirmProduct(null);
      loadStock();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal menghapus produk.");
      setDeleteConfirmProduct(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const openAddStock = (item: InventoryItem) => {
    if (!currentBranch || adjustLoading) return;
    setAdjustingItem(item);
    setAdjustment({
      branchId: currentBranch.id,
      requestId: crypto.randomUUID(),
    });
    setStockToAdd(0);
    setAdjustNotes("");
    setAdjustError(null);
  };

  const executeAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !adjustingItem ||
      !adjustment ||
      adjustLoading ||
      adjustment.branchId !== useAuthStore.getState().currentBranch?.id
    )
      return;
    if (!Number.isInteger(stockToAdd) || stockToAdd <= 0) {
      setAdjustError("Masukkan jumlah stok yang ingin ditambahkan.");
      return;
    }

    setAdjustLoading(true);
    setAdjustError(null);
    try {
      await apiRequest("/inventory/adjust", {
        method: "POST",
        body: JSON.stringify({
          product_id: adjustingItem.product_id,
          add_quantity: stockToAdd,
          request_id: adjustment.requestId,
          notes: adjustNotes || "Penambahan stok manual",
        }),
      });
      setAdjustingItem(null);
      loadStock();
    } catch (err: any) {
      setAdjustError(err?.message || "Gagal menyesuaikan stok.");
    } finally {
      setAdjustLoading(false);
    }
  };

  const filteredInventory = inventory.filter((item) => {
    const q = searchQuery.toLowerCase();
    return (
      item.product_name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      (item.barcode && item.barcode.toLowerCase().includes(q))
    );
  });

  const activeItems = activeTab === "stocks" ? filteredInventory : movements;
  const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));
  const paginatedInventory = filteredInventory.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const paginatedMovements = movements.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            {currentBranch?.name || "Cabang Aktif"}
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Inventaris &amp; Stok
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Pantau stok fisik cabang, tambah produk, dan tinjau mutasi barang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={inventory.length === 0}
            onClick={() =>
              exportInventoryReportPdf({
                inventory,
                branchName: currentBranch?.name,
                businessName: user?.business_name,
                userName: user?.full_name,
              })
            }
            className="btn-secondary px-4 text-xs inline-flex items-center gap-1.5"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>Ekspor PDF</span>
          </button>
          {canManageProducts && (
            <button
              type="button"
              onClick={handleOpenAddProduct}
              className="btn-primary px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Produk</span>
            </button>
          )}
        </div>
      </header>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PageTabs
          label="Tampilan inventaris"
          tabs={[
            {
              id: "stocks",
              label: "Stok Produk",
              icon: <Boxes className="w-4 h-4" aria-hidden="true" />,
            },
            ...(canManageInventoryFlows
              ? [
                  {
                    id: "restock" as const,
                    label: "Restock",
                    icon: <Plus className="w-4 h-4" aria-hidden="true" />,
                  },
                  {
                    id: "transfers" as const,
                    label: "Transfer Stok",
                    icon: <Send className="w-4 h-4" aria-hidden="true" />,
                  },
                  {
                    id: "stocktakes" as const,
                    label: "Stock Opname",
                    icon: <Edit3 className="w-4 h-4" aria-hidden="true" />,
                  },
                ]
              : []),
            {
              id: "movements",
              label: "Riwayat Mutasi",
              icon: <History className="w-4 h-4" aria-hidden="true" />,
            },
          ]}
          activeTab={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            setPage(1);
          }}
        />

        {activeTab === "stocks" && (
          <div className="relative w-full sm:w-72">
            <label htmlFor="inventory-search" className="sr-only">
              Cari produk atau SKU
            </label>
            <Search
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="inventory-search"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama produk atau SKU..."
              className="input-field w-full pl-10 pr-3 text-sm"
            />
          </div>
        )}
      </div>

      {activeTab !== "restock" && loadError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={
              activeTab === "stocks"
                ? loadStock
                : activeTab === "movements"
                  ? loadMovements
                  : activeTab === "transfers"
                    ? loadTransfers
                    : loadStocktakes
            }
            className="btn-secondary px-3 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
      )}

      {activeTab === "restock" ? (
        currentBranch &&
        canManageInventoryFlows && (
          <RestockPanel key={currentBranch.id} branchId={currentBranch.id} />
        )
      ) : activeTab === "stocktakes" &&
        !canManageInventoryFlows ? null : activeTab === "stocktakes" ? (
        <StocktakePanel
          items={stocktakes}
          canApprove={user?.role === "owner" || user?.role === "branch_manager"}
          onStart={openStocktake}
          onApprove={approveStocktake}
        />
      ) : activeTab === "transfers" ? (
        <TransferPanel
          items={transfers}
          onStart={openTransfer}
          onUpdate={updateTransfer}
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {loading ? (
              [...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="h-32 surface-card rounded-xl animate-pulse"
                />
              ))
            ) : activeTab === "stocks" ? (
              paginatedInventory.length === 0 ? (
                <div className="surface-card rounded-xl p-8 text-center text-[var(--text-muted)]">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Belum ada data stok
                  </p>
                  <p className="text-xs mt-1">
                    Tambahkan produk baru untuk mulai mengelola inventaris
                    cabang.
                  </p>
                </div>
              ) : (
                paginatedInventory.map((item) => {
                  const isOut = item.stock_quantity <= 0;
                  const isLow =
                    item.stock_quantity > 0 &&
                    item.stock_quantity <= item.min_stock_alert;
                  return (
                    <article
                      key={item.product_id}
                      className="surface-card rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[var(--text-primary)]">
                            {item.product_name}
                          </h3>
                          <p className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                            {item.sku} · {item.category_name || "-"}
                          </p>
                        </div>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-semibold border shrink-0 ${
                            isOut
                              ? "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger-border)]"
                              : isLow
                                ? "bg-[var(--warning-soft)] text-[var(--warning-text)] border-[var(--warning-border)]"
                                : "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]"
                          }`}
                        >
                          {isOut ? "Habis" : isLow ? "Menipis" : "Aman"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--line-subtle)] text-xs">
                        <span className="text-[var(--text-secondary)]">
                          Stok tersedia
                        </span>
                        <span className="font-mono text-base font-bold text-[var(--text-primary)]">
                          {item.stock_quantity} {item.unit_symbol || "pcs"}
                        </span>
                      </div>

                      {(canAdjustStock ||
                        canManageProducts ||
                        canDeleteProduct) && (
                        <div className="flex items-center gap-2 pt-1">
                          {canAdjustStock && (
                            <button
                              type="button"
                              onClick={() => openAddStock(item)}
                              className="btn-secondary flex-1 text-xs"
                            >
                              Tambah Stok
                            </button>
                          )}
                          {canManageProducts && (
                            <button
                              type="button"
                              onClick={() => handleOpenEditProduct(item)}
                              aria-label={`Edit produk ${item.product_name}`}
                              className="btn-secondary w-11 px-0 flex items-center justify-center"
                            >
                              <Edit3 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                          {canDeleteProduct && (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmProduct(item)}
                              aria-label={`Hapus produk ${item.product_name}`}
                              className="min-h-[44px] w-11 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-text)] flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )
            ) : paginatedMovements.length === 0 ? (
              <div className="surface-card rounded-xl p-8 text-center text-xs text-[var(--text-muted)]">
                Belum ada riwayat mutasi stok pada cabang ini.
              </div>
            ) : (
              paginatedMovements.map((m) => (
                <article
                  key={m.id}
                  className="surface-card rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">
                        {m.product_name}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {new Date(m.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        ·{" "}
                        <span className="font-mono uppercase">
                          {m.movement_type}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold ${
                        m.quantity >= 0
                          ? "text-[var(--accent-text)]"
                          : "text-[var(--danger-text)]"
                      }`}
                    >
                      {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--line-subtle)] text-[var(--text-secondary)]">
                    <span>{m.notes || "-"}</span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      Sisa: {m.balance_after}
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Desktop Content Table */}
          <div className="surface-card rounded-xl overflow-hidden">
            {activeTab === "stocks" ? (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Kategori</th>
                      <th className="py-3 px-4 text-right">Stok</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line-subtle)] text-sm">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i}>
                          <td colSpan={6} className="p-4">
                            <div className="h-5 bg-[var(--surface-2)] rounded animate-pulse" />
                          </td>
                        </tr>
                      ))
                    ) : paginatedInventory.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-[var(--text-muted)]"
                        >
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            Belum ada data stok
                          </p>
                          <p className="text-xs mt-1">
                            Tambahkan produk baru untuk mulai mengelola
                            inventaris cabang.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      paginatedInventory.map((item) => {
                        const isOut = item.stock_quantity <= 0;
                        const isLow =
                          item.stock_quantity > 0 &&
                          item.stock_quantity <= item.min_stock_alert;
                        return (
                          <tr
                            key={item.product_id}
                            className="hover:bg-[var(--surface-2)] transition-colors"
                          >
                            <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                              {item.product_name}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-[var(--text-secondary)]">
                              {item.sku}
                            </td>
                            <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                              {item.category_name || "-"}
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-[var(--text-primary)]">
                              {item.stock_quantity} {item.unit_symbol || "pcs"}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-xs font-semibold border ${
                                  isOut
                                    ? "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger-border)]"
                                    : isLow
                                      ? "bg-[var(--warning-soft)] text-[var(--warning-text)] border-[var(--warning-border)]"
                                      : "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]"
                                }`}
                              >
                                {isOut ? "Habis" : isLow ? "Menipis" : "Aman"}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {canAdjustStock && (
                                  <button
                                    type="button"
                                    onClick={() => openAddStock(item)}
                                    className="min-h-[38px] px-2.5 rounded-lg text-xs font-semibold border border-[var(--line)] bg-[var(--surface-1)] hover:bg-[var(--surface-3)] text-[var(--text-primary)]"
                                  >
                                    Tambah Stok
                                  </button>
                                )}
                                {canManageProducts && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditProduct(item)}
                                    aria-label={`Edit produk ${item.product_name}`}
                                    className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
                                  >
                                    <Edit3
                                      className="w-4 h-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                                {canDeleteProduct && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteConfirmProduct(item)
                                    }
                                    aria-label={`Hapus produk ${item.product_name}`}
                                    className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                                  >
                                    <Trash2
                                      className="w-4 h-4"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <th className="py-3 px-4">Waktu</th>
                      <th className="py-3 px-4">Produk</th>
                      <th className="py-3 px-4">Tipe</th>
                      <th className="py-3 px-4 text-right">Perubahan</th>
                      <th className="py-3 px-4 text-right">Sisa Stok</th>
                      <th className="py-3 px-4">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line-subtle)] text-sm">
                    {loading ? (
                      [...Array(5)].map((_, i) => (
                        <tr key={i}>
                          <td colSpan={6} className="p-4">
                            <div className="h-5 bg-[var(--surface-2)] rounded animate-pulse" />
                          </td>
                        </tr>
                      ))
                    ) : paginatedMovements.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-[var(--text-muted)]"
                        >
                          Belum ada riwayat mutasi stok pada cabang ini.
                        </td>
                      </tr>
                    ) : (
                      paginatedMovements.map((m) => (
                        <tr key={m.id}>
                          <td className="py-3 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                            {new Date(m.created_at).toLocaleString("id-ID", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                            {m.product_name}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs uppercase text-[var(--text-secondary)]">
                            {m.movement_type}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-bold ${
                              m.quantity >= 0
                                ? "text-[var(--accent-text)]"
                                : "text-[var(--danger-text)]"
                            }`}
                          >
                            {m.quantity >= 0 ? `+${m.quantity}` : m.quantity}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[var(--text-primary)]">
                            {m.balance_after}
                          </td>
                          <td className="py-3 px-4 text-xs text-[var(--text-muted)]">
                            {m.notes || "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[var(--line)] flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">
                  Halaman {page} dari {totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    aria-label="Halaman sebelumnya"
                    className="btn-secondary w-10 h-10 min-h-[40px] flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label="Halaman berikutnya"
                    className="btn-secondary w-10 h-10 min-h-[40px] flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Adjust Stock Modal */}
          {adjustingItem && adjustment?.branchId === currentBranch?.id && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
              role="dialog"
              aria-modal="true"
              aria-labelledby="adjust-stock-title"
              onClick={() => setAdjustingItem(null)}
            >
              <form
                onSubmit={executeAdjustment}
                className="surface-card rounded-xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h2
                    id="adjust-stock-title"
                    className="text-base font-bold text-[var(--text-primary)]"
                  >
                    Tambah Stok
                  </h2>
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    aria-label="Tutup dialog penyesuaian stok"
                    className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-xs text-[var(--text-secondary)]">
                  Produk:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {adjustingItem.product_name}
                  </strong>
                </p>

                {adjustError && (
                  <div
                    role="alert"
                    className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
                  >
                    {adjustError}
                  </div>
                )}

                <div>
                  <div className="rounded-lg bg-[var(--surface-2)] border border-[var(--line)] p-3 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Stok saat ini
                    </span>
                    <strong className="font-mono text-base text-[var(--text-primary)]">
                      {adjustingItem.stock_quantity}{" "}
                      {adjustingItem.unit_symbol || "pcs"}
                    </strong>
                  </div>

                  <div>
                    <label
                      htmlFor="adjust-stock-val"
                      className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                    >
                      Jumlah yang ditambahkan
                    </label>
                    <input
                      id="adjust-stock-val"
                      type="number"
                      min={1}
                      step={1}
                      autoFocus
                      value={stockToAdd || ""}
                      onChange={(e) => setStockToAdd(Number(e.target.value))}
                      className="input-field w-full px-3 font-mono font-bold text-sm"
                    />
                    <div className="flex flex-wrap gap-2 mt-2">
                      {[1, 5, 10, 20].map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          onClick={() => setStockToAdd(amount)}
                          className="btn-secondary min-h-9 px-3 text-xs"
                        >
                          +{amount}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Perkiraan stok setelah disimpan:{" "}
                      <strong>
                        {adjustingItem.stock_quantity + (stockToAdd || 0)}{" "}
                        {adjustingItem.unit_symbol || "pcs"}
                      </strong>
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="adjust-stock-notes"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                  >
                    Catatan (opsional)
                  </label>
                  <input
                    id="adjust-stock-notes"
                    type="text"
                    value={adjustNotes}
                    onChange={(e) => setAdjustNotes(e.target.value)}
                    placeholder="Contoh: Restock dari supplier"
                    className="input-field w-full px-3 text-sm"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustingItem(null)}
                    className="btn-secondary flex-1 text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={adjustLoading}
                    className="btn-primary flex-1 text-xs"
                  >
                    {adjustLoading ? "Menyimpan..." : "Tambah Stok"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Add/Edit Product Modal */}
        </>
      )}

      {stocktakeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 p-3 sm:p-6 flex items-start sm:items-center justify-center overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stocktake-modal-title"
        >
          <form
            onSubmit={saveStocktake}
            className="surface-card rounded-2xl w-full max-w-3xl p-4 sm:p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
                  Inventaris
                </p>
                <h2
                  id="stocktake-modal-title"
                  className="text-lg font-bold text-[var(--text-primary)] mt-1"
                >
                  Hitung Fisik Stok
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Periksa jumlah aktual setiap barang, lalu simpan sebagai draft
                  opname.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStocktakeModal(false)}
                aria-label="Tutup hitung fisik"
                className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[var(--surface-3)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                <input
                  value={stocktakeSearch}
                  onChange={(e) => setStocktakeSearch(e.target.value)}
                  placeholder="Cari nama atau SKU barang..."
                  className="input-field w-full pl-9 text-sm"
                />
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                {stocktakeItems.length} barang dalam opname
              </span>
            </div>
            <div className="border border-[var(--line)] rounded-xl overflow-hidden">
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] sm:grid-cols-[minmax(0,1fr)_8rem] gap-3 px-4 py-2.5 bg-[var(--surface-2)] text-[10px] uppercase tracking-wide font-semibold text-[var(--text-muted)]">
                <span>Barang</span>
                <span className="text-right">Aktual</span>
              </div>
              <div className="divide-y divide-[var(--line)] max-h-[50vh] overflow-y-auto">
                {stocktakeItems
                  .filter((item) => {
                    const product = inventory.find(
                      (x) => x.product_id === item.productId,
                    );
                    const query = stocktakeSearch.toLowerCase();
                    return (
                      !query ||
                      `${product?.product_name || ""} ${product?.sku || ""}`
                        .toLowerCase()
                        .includes(query)
                    );
                  })
                  .map((item) => {
                    const product = inventory.find(
                      (x) => x.product_id === item.productId,
                    );
                    const itemIndex = stocktakeItems.findIndex(
                      (x) => x.productId === item.productId,
                    );
                    return (
                      <div
                        key={item.productId}
                        className="grid grid-cols-[minmax(0,1fr)_7rem] sm:grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 px-4 py-3"
                      >
                        <div className="min-w-0 text-xs text-[var(--text-primary)]">
                          <p className="font-semibold break-words">
                            {product?.product_name || item.productId}
                          </p>
                          <p className="text-[var(--text-muted)] mt-0.5 truncate">
                            {product?.sku || "Tanpa SKU"} · Sistem{" "}
                            {product?.stock_quantity ?? 0}
                          </p>
                        </div>
                        <input
                          type="number"
                          min="0"
                          value={item.counted}
                          onChange={(e) =>
                            setStocktakeItems(
                              stocktakeItems.map((x, j) =>
                                j === itemIndex
                                  ? { ...x, counted: Number(e.target.value) }
                                  : x,
                              ),
                            )
                          }
                          aria-label={`Jumlah aktual ${product?.product_name || item.productId}`}
                          className="input-field w-full text-sm text-right"
                        />
                      </div>
                    );
                  })}
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={() => setStocktakeModal(false)}
                className="btn-secondary w-full sm:w-auto sm:min-w-32 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={stocktakeSaving}
                className="btn-primary w-full sm:w-auto sm:min-w-40 text-xs"
              >
                {stocktakeSaving ? "Menyimpan..." : "Simpan Draft"}
              </button>
            </div>
          </form>
        </div>
      )}

      {transferModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 p-3 sm:p-6 flex items-start sm:items-center justify-center overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-modal-title"
        >
          <form
            onSubmit={saveTransfer}
            className="surface-card rounded-2xl w-full max-w-3xl p-4 sm:p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
                  Perpindahan stok
                </p>
                <h2
                  id="transfer-modal-title"
                  className="text-lg font-bold text-[var(--text-primary)] mt-1"
                >
                  Buat Transfer Stok
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Tentukan cabang tujuan, lalu tambahkan barang yang akan
                  dikirim.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferModal(false)}
                aria-label="Tutup transfer stok"
                className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[var(--surface-3)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Cabang tujuan
              </label>
              <select
                value={transferTo}
                onChange={(e) => setTransferTo(e.target.value)}
                aria-label="Cabang tujuan"
                className="input-field w-full text-sm"
              >
                <option value="">Pilih cabang tujuan</option>
                {user?.branches
                  ?.filter((b) => b.id !== currentBranch?.id)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--line)] space-y-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  Tambah barang
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Barang yang sama akan digabung otomatis.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_6rem_auto] gap-2">
                <select
                  value={transferProductId}
                  onChange={(e) => setTransferProductId(e.target.value)}
                  className="input-field min-w-0 text-sm"
                >
                  <option value="">Pilih produk</option>
                  {inventory
                    .filter(
                      (p) =>
                        !transferProductSearch ||
                        `${p.product_name} ${p.sku}`
                          .toLowerCase()
                          .includes(transferProductSearch.toLowerCase()),
                    )
                    .map((p) => (
                      <option key={p.product_id} value={p.product_id}>
                        {p.product_name} · stok {p.stock_quantity}
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={transferQuantity}
                  onChange={(e) => setTransferQuantity(Number(e.target.value))}
                  aria-label="Jumlah transfer"
                  className="input-field w-full text-sm"
                />
                <button
                  type="button"
                  onClick={addTransferItem}
                  className="btn-primary inline-flex items-center justify-center min-h-[42px] w-full sm:w-auto px-4 text-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Tambahkan
                </button>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Daftar transfer</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {transferItems.length} jenis barang
                </span>
              </div>
              <div className="border border-[var(--line)] rounded-xl divide-y divide-[var(--line)] max-h-[35vh] overflow-y-auto">
                {transferItems.length ? (
                  transferItems.map((item) => {
                    const product = inventory.find(
                      (p) => p.product_id === item.productId,
                    );
                    return (
                      <div
                        key={item.productId}
                        className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.25rem] items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3"
                      >
                        <div className="min-w-0 text-xs text-[var(--text-primary)]">
                          <p className="font-semibold break-words">
                            {product?.product_name || item.productId}
                          </p>
                          <p className="text-[var(--text-muted)] mt-0.5 truncate">
                            Stok tersedia: {product?.stock_quantity ?? 0}
                          </p>
                        </div>
                        <input
                          type="number"
                          min="1"
                          max={product?.stock_quantity}
                          value={item.quantity}
                          onChange={(e) =>
                            setTransferItems(
                              transferItems.map((x) =>
                                x.productId === item.productId
                                  ? { ...x, quantity: Number(e.target.value) }
                                  : x,
                              ),
                            )
                          }
                          aria-label={`Jumlah ${product?.product_name || item.productId}`}
                          className="input-field w-full text-sm text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setTransferItems(
                              transferItems.filter(
                                (x) => x.productId !== item.productId,
                              ),
                            )
                          }
                          aria-label={`Hapus ${product?.product_name || item.productId}`}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <p className="p-5 text-xs text-center text-[var(--text-muted)]">
                    Belum ada barang. Pilih produk lalu klik Tambahkan.
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={() => setTransferModal(false)}
                className="btn-secondary w-full sm:w-auto sm:min-w-32 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={transferSaving || !transferItems.length}
                className="btn-primary w-full sm:w-auto sm:min-w-40 text-xs"
              >
                {transferSaving ? "Menyimpan..." : "Simpan Transfer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showProductModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          onClick={() => setShowProductModal(false)}
        >
          <form
            onSubmit={handleSaveProduct}
            className="surface-card rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="product-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {editingProductId ? "Edit Produk" : "Tambah Produk Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                aria-label="Tutup form produk"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {productFormError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
              >
                {productFormError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="prod-name"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Nama Produk
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Contoh: Kopi Arabika 250g"
                  className="input-field w-full px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-sku"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    SKU
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, sku: e.target.value }))
                    }
                    placeholder="KOPI-001"
                    className="input-field w-full px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-barcode"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Barcode (Opsional)
                  </label>
                  <input
                    id="prod-barcode"
                    type="text"
                    value={productForm.barcode}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, barcode: e.target.value }))
                    }
                    placeholder="899..."
                    className="input-field w-full px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-sell"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Harga Jual (IDR)
                  </label>
                  <input
                    id="prod-sell"
                    type="number"
                    required
                    min={0}
                    value={productForm.selling_price}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        selling_price: e.target.value,
                      }))
                    }
                    className="input-field w-full px-3 text-sm font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-cost"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Harga Modal (IDR)
                  </label>
                  <input
                    id="prod-cost"
                    type="number"
                    min={0}
                    value={productForm.cost_price}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        cost_price: e.target.value,
                      }))
                    }
                    className="input-field w-full px-3 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-cat"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Kategori
                  </label>
                  <select
                    id="prod-cat"
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        category_id: e.target.value,
                      }))
                    }
                    className="input-field w-full px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="prod-unit"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Satuan
                  </label>
                  <select
                    id="prod-unit"
                    value={productForm.unit_id}
                    onChange={(e) =>
                      setProductForm((p) => ({ ...p, unit_id: e.target.value }))
                    }
                    className="input-field w-full px-3 text-sm"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {!editingProductId && (
                  <div>
                    <label
                      htmlFor="prod-init-stock"
                      className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                    >
                      Stok Awal
                    </label>
                    <input
                      id="prod-init-stock"
                      type="number"
                      min={0}
                      value={productForm.initial_stock}
                      onChange={(e) =>
                        setProductForm((p) => ({
                          ...p,
                          initial_stock: e.target.value,
                        }))
                      }
                      className="input-field w-full px-3 text-sm font-mono"
                    />
                  </div>
                )}
                <div>
                  <label
                    htmlFor="prod-min-stock"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Batas Stok Menipis
                  </label>
                  <input
                    id="prod-min-stock"
                    type="number"
                    min={0}
                    value={productForm.min_stock_alert}
                    onChange={(e) =>
                      setProductForm((p) => ({
                        ...p,
                        min_stock_alert: e.target.value,
                      }))
                    }
                    className="input-field w-full px-3 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={productFormLoading}
                className="btn-primary flex-1 text-xs"
              >
                {productFormLoading ? "Menyimpan..." : "Simpan Produk"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteConfirmProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-prod-title"
          onClick={() => setDeleteConfirmProduct(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-prod-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Hapus Produk?
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Produk <strong>{deleteConfirmProduct.product_name}</strong> akan
              dihapus dari daftar aktif.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmProduct(null)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => handleDeleteProduct(deleteConfirmProduct)}
                className="min-h-[44px] flex-1 rounded-lg bg-[var(--danger)] text-white font-semibold text-xs px-4"
              >
                {deleteLoading ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
