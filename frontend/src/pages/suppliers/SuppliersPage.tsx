import React, { useState, useEffect, useCallback } from "react";
import {
  Truck,
  Plus,
  PackagePlus,
  Search,
  Phone,
  Mail,
  MapPin,
  Edit2,
  Trash2,
  X,
  History,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { suppliersApi } from "../../api/suppliers";
import { useAuthStore } from "../../store/authStore";
import type { Supplier } from "../../types";
import { PageTabs } from "../../components/ui/PageTabs";
import { useSupplierResources } from "../../hooks/useSupplierResources";
import { PurchaseOrderPanel } from "../../components/suppliers/PurchaseOrderPanel";

export const SuppliersPage: React.FC = () => {
  const { currentBranch, user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<
    "suppliers" | "history" | "purchase-orders"
  >("suppliers");
  const {
    suppliers,
    products,
    receivingMovements,
    purchaseOrders,
    loading,
    loadSuppliers: loadSupplierData,
    loadProducts: loadProductData,
    loadReceivingHistory: loadReceivingData,
    loadPurchaseOrders: loadPurchaseOrderData,
  } = useSupplierResources();
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poItems, setPoItems] = useState<
    Array<{ productId: string; quantity: number }>
  >([]);
  const [poProductId, setPoProductId] = useState("");
  const [poQuantity, setPoQuantity] = useState(1);
  const [poSaving, setPoSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 9;

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [sName, setSName] = useState("");
  const [sContact, setSContact] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sAddress, setSAddress] = useState("");
  const [sNotes, setSNotes] = useState("");
  const [supplierSaving, setSupplierSaving] = useState(false);
  const [supplierError, setSupplierError] = useState<string | null>(null);

  const [deleteConfirmSupplier, setDeleteConfirmSupplier] =
    useState<Supplier | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [restockModalOpen, setRestockModalOpen] = useState(false);
  const [restockSupplierId, setRestockSupplierId] = useState<string>("");
  const [restockItems, setRestockItems] = useState<
    Array<{ id: string; productId: string; quantity: number }>
  >([]);
  const [restockRef, setRestockRef] = useState<string>("");
  const [restockNotes, setRestockNotes] = useState<string>("");
  const [restockSaving, setRestockSaving] = useState(false);
  const [restockSuccessMsg, setRestockSuccessMsg] = useState<string | null>(
    null,
  );
  const [restockError, setRestockError] = useState<string | null>(null);

  const canManageSuppliers =
    user?.role === "owner" ||
    user?.role === "branch_manager" ||
    user?.role === "inventory_staff";

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSupplierModalOpen(false);
        setDeleteConfirmSupplier(null);
        setRestockModalOpen(false);
        setPoModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const loadSuppliers = useCallback(async () => {
    setLoadError(null);
    try {
      await loadSupplierData();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memuat daftar supplier.");
    }
  }, [loadSupplierData]);
  const loadProducts = useCallback(async () => {
    try {
      await loadProductData();
    } catch (err) {
      console.error(err);
    }
  }, [loadProductData]);
  const loadReceivingHistory = useCallback(async () => {
    setLoadError(null);
    try {
      await loadReceivingData();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memuat riwayat pasokan.");
    }
  }, [loadReceivingData]);
  const loadPurchaseOrders = useCallback(async () => {
    try {
      await loadPurchaseOrderData();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memuat purchase order.");
    }
  }, [loadPurchaseOrderData]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);
  useEffect(() => {
    if (activeTab === "history") loadReceivingHistory();
    else if (activeTab === "purchase-orders") loadPurchaseOrders();
    else loadSuppliers();
  }, [activeTab, loadSuppliers, loadReceivingHistory, loadPurchaseOrders]);

  const openPurchaseOrder = () => {
    if (!currentBranch) {
      setLoadError("Cabang aktif belum tersedia.");
      return;
    }
    if (!products.length) {
      setLoadError(
        "Produk belum tersedia. Muat ulang halaman atau tambahkan produk terlebih dahulu.",
      );
      return;
    }
    setPoSupplierId(suppliers[0]?.id || "");
    setPoItems([]);
    setPoProductId(products[0].id);
    setPoQuantity(1);
    setPoModalOpen(true);
  };
  const addPOItem = () => {
    if (!poProductId || poQuantity < 1) return;
    setPoItems((items) => {
      const existing = items.find((item) => item.productId === poProductId);
      return existing
        ? items.map((item) =>
            item.productId === poProductId
              ? { ...item, quantity: item.quantity + poQuantity }
              : item,
          )
        : [...items, { productId: poProductId, quantity: poQuantity }];
    });
    setPoQuantity(1);
  };
  const savePurchaseOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBranch) {
      setLoadError("Cabang aktif belum tersedia.");
      return;
    }
    if (
      !poItems.length ||
      poItems.some((x) => !x.productId || x.quantity < 1)
    ) {
      setLoadError("Pilih produk dan jumlah pesanan yang valid.");
      return;
    }
    setPoSaving(true);
    setLoadError(null);
    try {
      await suppliersApi.createPurchaseOrder({
        branch_id: currentBranch.id,
        supplier_id: poSupplierId || undefined,
        items: poItems.map((x) => ({
          product_id: x.productId,
          quantity: x.quantity,
        })),
      });
      setPoModalOpen(false);
      loadPurchaseOrders();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal membuat purchase order.");
    } finally {
      setPoSaving(false);
    }
  };
  const updatePO = async (id: string, action: "approve" | "receive") => {
    try {
      if (action === "approve") await suppliersApi.approvePurchaseOrder(id);
      else await suppliersApi.receivePurchaseOrder(id);
      loadPurchaseOrders();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal memperbarui purchase order.");
    }
  };

  const handleOpenAddSupplier = () => {
    setEditingSupplier(null);
    setSName("");
    setSContact("");
    setSPhone("");
    setSEmail("");
    setSAddress("");
    setSNotes("");
    setSupplierError(null);
    setSupplierModalOpen(true);
  };

  const handleOpenEditSupplier = (s: Supplier) => {
    setEditingSupplier(s);
    setSName(s.name);
    setSContact(s.contact_person || "");
    setSPhone(s.phone || "");
    setSEmail(s.email || "");
    setSAddress(s.address || "");
    setSNotes(s.notes || "");
    setSupplierError(null);
    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) {
      setSupplierError("Nama supplier wajib diisi.");
      return;
    }

    setSupplierSaving(true);
    setSupplierError(null);
    try {
      const body = JSON.stringify({
        name: sName.trim(),
        contact_person: sContact.trim(),
        phone: sPhone.trim(),
        email: sEmail.trim(),
        address: sAddress.trim(),
        notes: sNotes.trim(),
      });
      if (editingSupplier) {
        await apiRequest(`/suppliers/${editingSupplier.id}`, {
          method: "PUT",
          body,
        });
      } else {
        await apiRequest("/suppliers", { method: "POST", body });
      }
      setSupplierModalOpen(false);
      loadSuppliers();
    } catch (err: any) {
      setSupplierError(err?.message || "Gagal menyimpan data supplier.");
    } finally {
      setSupplierSaving(false);
    }
  };

  const handleDeleteSupplier = async (s: Supplier) => {
    setDeleteLoading(true);
    try {
      await apiRequest(`/suppliers/${s.id}`, { method: "DELETE" });
      setDeleteConfirmSupplier(null);
      loadSuppliers();
    } catch (err: any) {
      setLoadError(err?.message || "Gagal menghapus supplier.");
      setDeleteConfirmSupplier(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleOpenRestock = (preselectSupplierId?: string) => {
    setRestockSupplierId(preselectSupplierId || (suppliers[0]?.id ?? ""));
    setRestockItems([
      {
        id: `item-${Date.now()}-1`,
        productId: products[0]?.id ?? "",
        quantity: 10,
      },
    ]);
    setRestockRef(`PO-${Date.now().toString().slice(-6)}`);
    setRestockNotes("");
    setRestockError(null);
    setRestockSuccessMsg(null);
    setRestockModalOpen(true);
  };

  const handleExecuteRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBranch) {
      setRestockError("Cabang tujuan belum dipilih.");
      return;
    }
    if (
      restockItems.length === 0 ||
      restockItems.some((it) => !it.productId || it.quantity <= 0)
    ) {
      setRestockError(
        "Pastikan setiap baris memiliki produk dan jumlah lebih dari 0.",
      );
      return;
    }

    setRestockSaving(true);
    setRestockError(null);
    try {
      const res = await apiRequest<{ message: string }>("/suppliers/restock", {
        method: "POST",
        body: JSON.stringify({
          supplier_id: restockSupplierId || undefined,
          branch_id: currentBranch.id,
          items: restockItems.map((it) => ({
            product_id: it.productId,
            quantity: it.quantity,
          })),
          reference_id: restockRef,
          notes: restockNotes,
        }),
      });
      setRestockSuccessMsg(res.message || "Pasokan stok berhasil dicatat.");
      loadProducts();
      loadSuppliers();
      if (activeTab === "history") loadReceivingHistory();
      setTimeout(() => setRestockModalOpen(false), 900);
    } catch (err: any) {
      setRestockError(err?.message || "Gagal memproses pasokan.");
    } finally {
      setRestockSaving(false);
    }
  };

  const filteredSuppliers = suppliers.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      (s.contact_person && s.contact_person.toLowerCase().includes(q)) ||
      (s.phone && s.phone.toLowerCase().includes(q))
    );
  });

  const activeList =
    activeTab === "suppliers" ? filteredSuppliers : receivingMovements;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const paginatedSuppliers = filteredSuppliers.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );
  const paginatedHistory = receivingMovements.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            {currentBranch?.name || "Cabang Aktif"}
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Supplier &amp; Pasokan
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Kelola daftar pemasok dan catat penerimaan stok barang masuk.
          </p>
        </div>

        {canManageSuppliers && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenRestock()}
              className="btn-secondary px-4 text-xs inline-flex items-center gap-1.5"
            >
              <PackagePlus className="w-4 h-4" aria-hidden="true" />
              <span>Catat Pasokan</span>
            </button>
            <button
              type="button"
              onClick={openPurchaseOrder}
              className="btn-secondary px-4 text-xs inline-flex items-center gap-1.5"
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>Buat PO</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddSupplier}
              className="btn-primary px-4 text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Supplier</span>
            </button>
          </div>
        )}
      </header>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PageTabs
          label="Tab supplier"
          tabs={[
            {
              id: "suppliers",
              label: "Daftar Supplier",
              icon: <Truck className="w-4 h-4" aria-hidden="true" />,
            },
            {
              id: "purchase-orders",
              label: "Purchase Order",
              icon: <ClipboardList className="w-4 h-4" aria-hidden="true" />,
            },
            {
              id: "history",
              label: "Riwayat Masuk",
              icon: <History className="w-4 h-4" aria-hidden="true" />,
            },
          ]}
          activeTab={activeTab}
          onChange={(tab) => {
            setActiveTab(tab);
            setPage(1);
          }}
        />

        {activeTab === "suppliers" && (
          <div className="relative w-full sm:w-72">
            <label htmlFor="supplier-search" className="sr-only">
              Cari nama supplier atau kontak
            </label>
            <Search
              className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="supplier-search"
              type="search" enterKeyHint="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari supplier atau kontak..."
              className="input-field w-full pl-10 pr-3 text-sm"
            />
          </div>
        )}
      </div>

      {loadError && (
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
              activeTab === "suppliers"
                ? loadSuppliers
                : activeTab === "history"
                  ? loadReceivingHistory
                  : loadPurchaseOrders
            }
            className="btn-secondary px-3 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {activeTab === "purchase-orders" ? (
        <PurchaseOrderPanel
          items={purchaseOrders}
          canApprove={user?.role === "owner" || user?.role === "branch_manager"}
          onCreate={openPurchaseOrder}
          onUpdate={updatePO}
        />
      ) : activeTab === "suppliers" ? (
        loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="h-44 surface-card rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : paginatedSuppliers.length === 0 ? (
          <div className="surface-card rounded-xl p-10 text-center">
            <Truck
              className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Belum ada data supplier
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Tambahkan supplier untuk mencatat asal pasokan barang.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedSuppliers.map((s) => (
              <article
                key={s.id}
                className="surface-card rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {s.name}
                      </h2>
                      {s.contact_person && (
                        <p className="text-xs text-[var(--text-muted)]">
                          Kontak: {s.contact_person}
                        </p>
                      )}
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-xs font-mono text-[var(--text-secondary)]">
                      {s.total_supplies || 0} pasokan
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                    {s.phone && (
                      <p className="flex items-center gap-2">
                        <Phone
                          className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>{s.phone}</span>
                      </p>
                    )}
                    {s.email && (
                      <p className="flex items-center gap-2">
                        <Mail
                          className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{s.email}</span>
                      </p>
                    )}
                    {s.address && (
                      <p className="flex items-start gap-2">
                        <MapPin
                          className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="line-clamp-2">{s.address}</span>
                      </p>
                    )}
                  </div>
                </div>

                {canManageSuppliers && (
                  <div className="pt-3 border-t border-[var(--line-subtle)] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenRestock(s.id)}
                      className="min-h-[40px] px-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs font-semibold"
                    >
                      Restock Barang
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEditSupplier(s)}
                        aria-label={`Edit supplier ${s.name}`}
                        className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmSupplier(s)}
                        aria-label={`Hapus supplier ${s.name}`}
                        className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )
      ) : (
        <div className="surface-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-4 text-right">Jumlah Masuk</th>
                  <th className="py-3 px-4">Referensi / Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)] text-sm">
                {paginatedHistory.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 text-center text-xs text-[var(--text-muted)]"
                    >
                      Belum ada riwayat penerimaan pasokan barang.
                    </td>
                  </tr>
                ) : (
                  paginatedHistory.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {new Date(m.created_at).toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                        {m.product_name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[var(--accent-text)]">
                        +{m.quantity}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--text-muted)]">
                        {m.notes || m.reference_id || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs pt-2">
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

      {/* Supplier Add/Edit Modal */}
      {poModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 p-3 sm:p-6 flex items-start sm:items-center justify-center overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="po-modal-title"
        >
          <form
            onSubmit={savePurchaseOrder}
            className="surface-card rounded-2xl w-full max-w-3xl p-4 sm:p-6 space-y-5 shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
                  Pengadaan barang
                </p>
                <h2
                  id="po-modal-title"
                  className="text-lg font-bold text-[var(--text-primary)] mt-1"
                >
                  Buat Purchase Order
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Pilih supplier dan tambahkan barang yang ingin dipesan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                aria-label="Tutup purchase order"
                className="shrink-0 w-9 h-9 rounded-lg flex items-center justify-center hover:bg-[var(--surface-3)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Supplier
              </label>
              <select
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                className="input-field w-full text-sm"
              >
                <option value="">Supplier umum</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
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
                  value={poProductId}
                  onChange={(e) => setPoProductId(e.target.value)}
                  className="input-field min-w-0 text-sm"
                >
                  <option value="">Pilih produk</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.sku}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={poQuantity}
                  onChange={(e) => setPoQuantity(Number(e.target.value))}
                  aria-label="Jumlah pesanan"
                  className="input-field w-full text-sm"
                />
                <button
                  type="button"
                  onClick={addPOItem}
                  className="btn-primary inline-flex items-center justify-center min-h-[42px] w-full sm:w-auto px-4 text-xs whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Tambahkan
                </button>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold">Daftar barang PO</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {poItems.length} jenis barang
                </span>
              </div>
              <div className="border border-[var(--line)] rounded-xl divide-y divide-[var(--line)] max-h-[35vh] overflow-y-auto">
                {poItems.length ? (
                  poItems.map((item) => {
                    const product = products.find(
                      (p) => p.id === item.productId,
                    );
                    return (
                      <div
                        key={item.productId}
                        className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.25rem] items-center gap-2 sm:gap-3 px-3 sm:px-4 py-3"
                      >
                        <div className="min-w-0 text-xs text-[var(--text-primary)]">
                          <p className="font-semibold break-words">
                            {product?.name || item.productId}
                          </p>
                          <p className="text-[var(--text-muted)] mt-0.5 truncate">
                            {product?.sku || "Tanpa SKU"}
                          </p>
                        </div>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            setPoItems(
                              poItems.map((x) =>
                                x.productId === item.productId
                                  ? { ...x, quantity: Number(e.target.value) }
                                  : x,
                              ),
                            )
                          }
                          aria-label={`Jumlah ${product?.name || item.productId}`}
                          className="input-field w-full text-sm text-right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPoItems(
                              poItems.filter(
                                (x) => x.productId !== item.productId,
                              ),
                            )
                          }
                          aria-label={`Hapus ${product?.name || item.productId}`}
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
                onClick={() => setPoModalOpen(false)}
                className="btn-secondary w-full sm:w-auto sm:min-w-32 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={poSaving || !poItems.length}
                className="btn-primary w-full sm:w-auto sm:min-w-40 text-xs"
              >
                {poSaving ? "Menyimpan..." : "Simpan PO"}
              </button>
            </div>
          </form>
        </div>
      )}

      {supplierModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-3 sm:p-6 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="supplier-modal-title"
          onClick={() => setSupplierModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSupplier}
            className="surface-card rounded-2xl w-full max-w-lg p-4 sm:p-6 space-y-5 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
                  Data pemasok
                </p>
                <h2
                  id="supplier-modal-title"
                  className="text-lg font-bold text-[var(--text-primary)] mt-1"
                >
                  {editingSupplier ? "Edit Supplier" : "Tambah Supplier Baru"}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Lengkapi informasi supplier untuk memudahkan pengadaan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                aria-label="Tutup form supplier"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {supplierError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
              >
                {supplierError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="sup-name"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Nama Supplier
                </label>
                <input
                  id="sup-name"
                  type="text"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sup-contact"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Nama Kontak
                  </label>
                  <input
                    id="sup-contact"
                    type="text"
                    value={sContact}
                    onChange={(e) => setSContact(e.target.value)}
                    className="input-field w-full px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sup-phone"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Telepon
                  </label>
                  <input
                    id="sup-phone"
                    type="text"
                    value={sPhone}
                    onChange={(e) => setSPhone(e.target.value)}
                    className="input-field w-full px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="sup-email"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Email
                </label>
                <input
                  id="sup-email"
                  type="email"
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="sup-address"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Alamat
                </label>
                <input
                  id="sup-address"
                  type="text"
                  value={sAddress}
                  onChange={(e) => setSAddress(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={supplierSaving}
                className="btn-primary flex-1 text-xs"
              >
                {supplierSaving ? "Menyimpan..." : "Simpan Supplier"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Restock Modal */}
      {restockModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto p-3 sm:p-6 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restock-modal-title"
          onClick={() => setRestockModalOpen(false)}
        >
          <form
            onSubmit={handleExecuteRestock}
            className="surface-card rounded-2xl w-full max-w-2xl p-4 sm:p-6 space-y-5 shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-text)] font-bold">
                  Penerimaan stok
                </p>
                <h2
                  id="restock-modal-title"
                  className="text-lg font-bold text-[var(--text-primary)] mt-1"
                >
                  Catat Pasokan Barang Masuk
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Catat barang yang diterima agar stok cabang langsung
                  bertambah.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRestockModalOpen(false)}
                aria-label="Tutup form pasokan"
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {restockError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
              >
                {restockError}
              </div>
            )}
            {restockSuccessMsg && (
              <div
                role="status"
                className="p-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs"
              >
                {restockSuccessMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="restock-supplier"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Supplier
                </label>
                <select
                  id="restock-supplier"
                  value={restockSupplierId}
                  onChange={(e) => setRestockSupplierId(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                >
                  <option value="">Tanpa Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="restock-ref"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  No. Referensi PO
                </label>
                <input
                  id="restock-ref"
                  type="text"
                  value={restockRef}
                  onChange={(e) => setRestockRef(e.target.value)}
                  className="input-field w-full px-3 text-sm font-mono"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Daftar Barang
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRestockItems((prev) => [
                      ...prev,
                      {
                        id: `item-${Date.now()}`,
                        productId: products[0]?.id ?? "",
                        quantity: 10,
                      },
                    ])
                  }
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline py-1"
                >
                  + Tambah Baris
                </button>
              </div>
              <div className="border border-[var(--line)] rounded-xl divide-y divide-[var(--line)] overflow-hidden">
                {restockItems.map((it) => (
                  <div
                    key={it.id}
                    className="grid grid-cols-[minmax(0,1fr)_5.5rem_2.25rem] items-center gap-2 px-3 py-3"
                  >
                    <select
                      aria-label="Pilih produk"
                      value={it.productId}
                      onChange={(e) =>
                        setRestockItems((prev) =>
                          prev.map((row) =>
                            row.id === it.id
                              ? { ...row, productId: e.target.value }
                              : row,
                          ),
                        )
                      }
                      className="input-field min-w-0 w-full px-3 text-xs"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label="Jumlah masuk"
                      type="number"
                      min={1}
                      value={it.quantity}
                      onChange={(e) =>
                        setRestockItems((prev) =>
                          prev.map((row) =>
                            row.id === it.id
                              ? {
                                  ...row,
                                  quantity: Math.max(1, Number(e.target.value)),
                                }
                              : row,
                          ),
                        )
                      }
                      className="input-field w-full px-3 text-xs font-mono text-right"
                    />
                    {restockItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRestockItems((prev) =>
                            prev.filter((row) => row.id !== it.id),
                          )
                        }
                        aria-label="Hapus baris"
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="restock-notes"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
              >
                Catatan (Opsional)
              </label>
              <input
                id="restock-notes"
                type="text"
                value={restockNotes}
                onChange={(e) => setRestockNotes(e.target.value)}
                className="input-field w-full px-3 text-sm"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={() => setRestockModalOpen(false)}
                className="btn-secondary w-full sm:w-auto sm:min-w-32 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={restockSaving}
                className="btn-primary w-full sm:w-auto sm:min-w-40 text-xs"
              >
                {restockSaving ? "Menyimpan..." : "Simpan Pasokan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirmSupplier && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-sup-title"
          onClick={() => setDeleteConfirmSupplier(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="delete-sup-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              Hapus Supplier?
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Data supplier <strong>{deleteConfirmSupplier.name}</strong> akan
              dihapus.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmSupplier(null)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => handleDeleteSupplier(deleteConfirmSupplier)}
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
