import React, { useState, useEffect, useCallback } from "react";
import {
  Eye,
  Printer,
  X,
  Ban,
  AlertTriangle,
  FileDown,
  Search,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import { exportTransactionsListPdf } from "../../utils/pdfExport";
import type { SaleDetail, SaleSummary } from "../../types";

export const SalesHistoryPage: React.FC = () => {
  const { currentBranch, user } = useAuthStore();
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 12;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedSale, setSelectedSale] = useState<SaleDetail | null>(null);

  const [voidTarget, setVoidTarget] = useState<SaleSummary | null>(null);
  const [voidLoading, setVoidLoading] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [returnQty, setReturnQty] = useState<Record<string, number>>({});
  const [returnSaving, setReturnSaving] = useState(false);

  const canVoid = user?.role === "owner" || user?.role === "branch_manager";

  const loadSales = useCallback(async () => {
    if (!currentBranch) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ sales: SaleSummary[] }>(
        "/sales?limit=100",
      );
      setSales(res.sales || []);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat riwayat transaksi.");
    } finally {
      setLoading(false);
    }
  }, [currentBranch]);

  useEffect(() => {
    loadSales();
  }, [loadSales]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedSale(null);
        setVoidTarget(null);
        setRefundReason("");
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const filteredSales = sales.filter((sale) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return [
      sale.receipt_number,
      sale.cashier_name,
      sale.payment_method,
      sale.status,
    ].some((value) => value?.toLowerCase().includes(query));
  });

  const totalPages = Math.max(1, Math.ceil(filteredSales.length / pageSize));
  const paginatedSales = filteredSales.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const viewSaleDetail = async (id: string) => {
    try {
      const res = await apiRequest<SaleDetail>(`/sales/${id}`);
      setSelectedSale(res);
      setReturnQty(
        Object.fromEntries(
          (res.lines || []).map((line) => [
            line.sale_line_id || line.product_id,
            0,
          ]),
        ),
      );
    } catch (e) {
      console.error(e);
    }
  };

  const submitPartialReturn = async () => {
    if (!selectedSale || !returnReason.trim()) return;
    const items = selectedSale.lines
      .map((line) => ({
        sale_line_id: line.sale_line_id,
        quantity: returnQty[line.sale_line_id || line.product_id] || 0,
      }))
      .filter((item) => item.sale_line_id && item.quantity > 0);
    if (!items.length) return;
    setReturnSaving(true);
    try {
      await apiRequest(`/sales/${selectedSale.id}/return`, {
        method: "POST",
        body: JSON.stringify({ reason: returnReason.trim(), items }),
      });
      setSelectedSale(null);
      setReturnReason("");
      loadSales();
    } catch (err: any) {
      setVoidError(err?.message || "Gagal memproses retur.");
    } finally {
      setReturnSaving(false);
    }
  };

  const executeVoid = async () => {
    if (!voidTarget) return;
    setVoidLoading(true);
    setVoidError(null);
    try {
      if (!refundReason.trim()) {
        setVoidError("Alasan refund wajib diisi.");
        setVoidLoading(false);
        return;
      }
      await apiRequest(`/sales/${voidTarget.id}/refund`, {
        method: "POST",
        body: JSON.stringify({ reason: refundReason.trim() }),
      });
      setVoidTarget(null);
      setRefundReason("");
      loadSales();
      if (selectedSale?.id === voidTarget.id) setSelectedSale(null);
    } catch (err: any) {
      setVoidError(err?.message || "Gagal membatalkan transaksi.");
    } finally {
      setVoidLoading(false);
    }
  };

  const formatIDR = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            {currentBranch?.name || "Cabang Aktif"}
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Riwayat Transaksi
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Inspeksi struk, cetak ulang, atau pembatalan transaksi (void).
          </p>
        </div>

        <button
          type="button"
          disabled={filteredSales.length === 0}
          onClick={() =>
            exportTransactionsListPdf({
              sales: filteredSales,
              branchName: currentBranch?.name,
              businessName: user?.business_name,
              userName: user?.full_name,
            })
          }
          className="btn-secondary px-4 text-xs inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <FileDown className="w-4 h-4" aria-hidden="true" />
          <span>Ekspor PDF</span>
        </button>
      </header>

      {/* Search */}
      <div className="surface-card rounded-xl p-3">
        <label htmlFor="sales-search" className="sr-only">
          Cari nomor struk, nama kasir, atau metode bayar
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="sales-search"
            type="search" enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor struk, kasir, metode pembayaran..."
            className="input-field w-full pl-10 pr-4 text-sm"
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadSales}
            className="btn-secondary px-3 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Mobile Card List */}
      <div className="md:hidden space-y-3">
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-32 surface-card rounded-xl animate-pulse"
            />
          ))
        ) : paginatedSales.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center text-[var(--text-muted)]">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Belum ada riwayat transaksi
            </p>
            <p className="text-xs mt-1">
              {searchQuery
                ? "Tidak ada transaksi yang cocok dengan pencarian Anda."
                : "Transaksi yang diselesaikan di kasir akan muncul di sini."}
            </p>
          </div>
        ) : (
          paginatedSales.map((s) => {
            const isVoid = s.status === "voided";
            return (
              <article
                key={s.id}
                className="surface-card rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-[var(--text-primary)] truncate">
                      {s.receipt_number}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {new Date(s.created_at).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      · {s.cashier_name || "-"}
                    </p>
                  </div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-semibold border shrink-0 ${
                      isVoid
                        ? "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger-border)]"
                        : "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]"
                    }`}
                  >
                    {isVoid ? "Void" : "Selesai"}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--line-subtle)]">
                  <span className="font-mono text-xs uppercase text-[var(--text-secondary)]">
                    {s.payment_method}
                  </span>
                  <span
                    className={`font-mono text-base font-bold ${
                      isVoid
                        ? "line-through text-[var(--text-muted)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {formatIDR(s.total_amount)}
                  </span>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => viewSaleDetail(s.id)}
                    className="btn-secondary flex-1 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>Lihat Struk</span>
                  </button>
                  {canVoid && !isVoid && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoidTarget(s);
                        setVoidError(null);
                      }}
                      className="min-h-[44px] px-4 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Ban className="w-4 h-4" aria-hidden="true" />
                      <span>Refund</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <div className="surface-card rounded-xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3 px-4">No. Struk</th>
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Kasir</th>
                <th className="py-3 px-4">Metode</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-subtle)] text-sm">
              {loading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="p-4">
                      <div className="h-5 bg-[var(--surface-2)] rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : paginatedSales.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-[var(--text-muted)]"
                  >
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Belum ada riwayat transaksi
                    </p>
                    <p className="text-xs mt-1">
                      {searchQuery
                        ? "Tidak ada transaksi yang cocok dengan pencarian Anda."
                        : "Transaksi yang diselesaikan di kasir akan muncul di sini."}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedSales.map((s) => {
                  const isVoid = s.status === "voided";
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-[var(--surface-2)] transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[var(--text-primary)] whitespace-nowrap">
                        {s.receipt_number}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {new Date(s.created_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3 px-4 text-[var(--text-primary)]">
                        {s.cashier_name || "-"}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs uppercase text-[var(--text-secondary)]">
                        {s.payment_method}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-xs font-semibold border ${
                            isVoid
                              ? "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger-border)]"
                              : "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]"
                          }`}
                        >
                          {isVoid ? "Void" : "Selesai"}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${
                          isVoid
                            ? "line-through text-[var(--text-muted)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {formatIDR(s.total_amount)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => viewSaleDetail(s.id)}
                            aria-label={`Lihat detail struk ${s.receipt_number}`}
                            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]"
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                          {canVoid && !isVoid && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(s);
                                setVoidError(null);
                                setRefundReason("");
                              }}
                              aria-label={`Batalkan transaksi ${s.receipt_number}`}
                              className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                            >
                              <Ban className="w-4 h-4" aria-hidden="true" />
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

        {/* Pagination */}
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

      {/* Sale Detail Modal */}
      {selectedSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sale-detail-title"
          onClick={() => setSelectedSale(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-sm overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[var(--line)] flex items-center justify-between">
              <h2
                id="sale-detail-title"
                className="text-sm font-bold text-[var(--text-primary)]"
              >
                Detail Struk
              </h2>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                aria-label="Tutup detail struk"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              id="printable-receipt"
              className="p-5 bg-white text-zinc-900 font-mono text-xs space-y-3 max-h-[65vh] overflow-y-auto"
            >
              <div className="text-center border-b border-dashed border-zinc-300 pb-3">
                <p className="font-bold text-sm">
                  {user?.business_name || "Sentosa POS"}
                </p>
                <p>{selectedSale.branch_name}</p>
                <p className="text-[11px] text-zinc-600 mt-1">
                  {selectedSale.receipt_number}
                </p>
              </div>
              <div className="space-y-1.5 border-b border-dashed border-zinc-300 pb-3">
                {selectedSale.lines.map((line, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <div>
                      <p className="font-semibold">{line.product_name}</p>
                      <p className="text-[11px] text-zinc-600">
                        {line.quantity} x {formatIDR(line.unit_price)}
                      </p>
                    </div>
                    <span className="font-semibold shrink-0">
                      {formatIDR(line.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-bold text-sm">
                  <span>TOTAL</span>
                  <span>{formatIDR(selectedSale.total_amount)}</span>
                </div>
                <div className="flex justify-between text-zinc-700">
                  <span>
                    Bayar ({selectedSale.payment_method.toUpperCase()})
                  </span>
                  <span>{formatIDR(selectedSale.amount_paid)}</span>
                </div>
                <div className="flex justify-between text-zinc-700">
                  <span>Kembalian</span>
                  <span>{formatIDR(selectedSale.change_due)}</span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[var(--line)] flex gap-2">
              {canVoid && selectedSale.status === "completed" && (
                <div className="w-full space-y-2 border-b border-[var(--line)] pb-3 mb-1">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Retur sebagian
                  </p>
                  {selectedSale.lines.map((line) => (
                    <div
                      key={line.sale_line_id || line.product_id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate">
                        {line.product_name} (maks. {line.quantity})
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={line.quantity}
                        value={
                          returnQty[line.sale_line_id || line.product_id] || 0
                        }
                        onChange={(e) =>
                          setReturnQty({
                            ...returnQty,
                            [line.sale_line_id || line.product_id]: Math.min(
                              line.quantity,
                              Number(e.target.value),
                            ),
                          })
                        }
                        className="input-field w-20 text-xs"
                      />
                    </div>
                  ))}
                  <input
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="input-field w-full text-xs"
                    placeholder="Alasan retur"
                  />
                  <button
                    type="button"
                    disabled={returnSaving}
                    onClick={submitPartialReturn}
                    className="btn-secondary w-full text-xs"
                  >
                    {returnSaving ? "Memproses..." : "Proses Retur Terpilih"}
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary w-full text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Cetak Ulang Struk</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Void Confirmation Modal */}
      {voidTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="void-modal-title"
          onClick={() => setVoidTarget(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="void-modal-title"
                  className="text-base font-bold text-[var(--text-primary)]"
                >
                  Proses Refund?
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Struk{" "}
                  <strong className="font-mono">
                    {voidTarget.receipt_number}
                  </strong>{" "}
                  senilai{" "}
                  <strong className="font-mono">
                    {formatIDR(voidTarget.total_amount)}
                  </strong>{" "}
                  akan direfund dan stok produk dikembalikan.
                </p>
                <label
                  htmlFor="refund-reason"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Alasan refund
                </label>
                <textarea
                  id="refund-reason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  rows={3}
                  className="input-field w-full text-sm"
                  placeholder="Contoh: barang rusak atau pesanan dibatalkan"
                />
              </div>
            </div>

            {voidError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
              >
                {voidError}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={voidLoading}
                onClick={executeVoid}
                className="min-h-[44px] flex-1 rounded-lg bg-[var(--danger)] text-white font-semibold text-xs px-4"
              >
                {voidLoading ? "Memproses..." : "Ya, Proses Refund"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
