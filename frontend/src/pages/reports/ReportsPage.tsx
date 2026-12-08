import React, { useState, useEffect, useCallback } from "react";
import { FileDown, AlertCircle, RefreshCw, BarChart3 } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import { exportSalesReportPdf } from "../../utils/pdfExport";
import type { ReportData } from "../../types";

export const ReportsPage: React.FC = () => {
  const { currentBranch, user } = useAuthStore();
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<"today" | "7days" | "30days">(
    "today",
  );
  const [profitLoss, setProfitLoss] = useState<{
    revenue: number;
    discount: number;
    cogs: number;
    gross_profit: number;
    gross_margin_percent: number;
  } | null>(null);

  const loadReports = useCallback(async () => {
    if (!currentBranch) return;
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      const start = new Date();
      if (dateRange === "7days") start.setDate(now.getDate() - 6);
      else if (dateRange === "30days") start.setDate(now.getDate() - 29);

      const formatDateParam = (date: Date) =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const startStr = formatDateParam(start);
      const endStr = formatDateParam(now);

      const [res, pl] = await Promise.all([
        apiRequest<ReportData>(
          `/reports/summary?start_date=${startStr}&end_date=${endStr}`,
        ),
        apiRequest<typeof profitLoss>(
          `/reports/profit-loss?start_date=${startStr}&end_date=${endStr}`,
        ),
      ]);
      setData(res);
      setProfitLoss(pl);
    } catch (e: any) {
      setError(e?.message || "Gagal memuat laporan penjualan.");
    } finally {
      setLoading(false);
    }
  }, [currentBranch, dateRange]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const formatIDR = (val: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val || 0);

  const summary = data?.summary || {
    total_sales: 0,
    total_orders: 0,
    cash_sales: 0,
    non_cash_sales: 0,
    items_sold: 0,
    average_order_value: 0,
  };

  const handleExportPdf = () => {
    if (!data) return;
    exportSalesReportPdf({
      data,
      profitLoss,
      branchName: currentBranch?.name,
      businessName: user?.business_name || "Sentosa Retail Group",
      dateRange,
      userName: user?.full_name || "Petugas Kasir",
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            {currentBranch?.name || "Cabang Aktif"}
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Laporan Penjualan
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Rekapitulasi omset, metode pembayaran, dan peringkat produk cabang.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Pilih periode laporan"
            className="inline-flex items-center gap-1 bg-[var(--surface-2)] border border-[var(--line)] p-1 rounded-lg"
          >
            {[
              { id: "today", label: "Hari Ini" },
              { id: "7days", label: "7 Hari" },
              { id: "30days", label: "30 Hari" },
            ].map((item) => {
              const active = dateRange === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDateRange(item.id as any)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[var(--surface-1)] text-[var(--text-primary)] border border-[var(--line)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!data}
            onClick={handleExportPdf}
            className="btn-primary px-4 text-xs inline-flex items-center gap-2"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </header>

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
            onClick={loadReports}
            className="btn-secondary px-3 text-xs flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Summary Ledger */}
      <section className="surface-card rounded-xl p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Total Omset
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[var(--accent-text)]">
            {loading ? "..." : formatIDR(summary.total_sales)}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Total Transaksi
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[var(--text-primary)]">
            {loading ? "..." : summary.total_orders}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Pembayaran Tunai
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[var(--text-primary)]">
            {loading ? "..." : formatIDR(summary.cash_sales)}
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Non-Tunai
          </p>
          <p className="mt-1.5 text-xl sm:text-2xl font-bold font-mono text-[var(--text-primary)]">
            {loading ? "..." : formatIDR(summary.non_cash_sales)}
          </p>
        </div>
      </section>

      <section className="surface-card rounded-xl p-5">
        <p className="text-[11px] text-[var(--text-muted)] mb-3">
          HPP transaksi baru memakai harga modal yang disimpan saat checkout.
          Transaksi lama memakai harga modal produk saat migrasi.
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              HPP
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono text-[var(--text-primary)]">
              {formatIDR(profitLoss?.cogs || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Diskon
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono text-[var(--text-primary)]">
              {formatIDR(profitLoss?.discount || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Laba Kotor
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono text-[var(--accent-text)]">
              {formatIDR(profitLoss?.gross_profit || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Margin Kotor
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono text-[var(--text-primary)]">
              {(profitLoss?.gross_margin_percent || 0).toFixed(1)}%
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Top Products Table */}
        <section className="surface-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[var(--line)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Produk Terlaris
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 px-4">Produk</th>
                  <th className="py-2.5 px-4 text-right">Qty</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {!data?.top_products?.length ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 text-center text-xs text-[var(--text-muted)]"
                    >
                      <BarChart3
                        className="w-6 h-6 mx-auto mb-2 opacity-60"
                        aria-hidden="true"
                      />
                      Belum ada produk terjual pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.top_products.map((p) => (
                    <tr key={p.product_id}>
                      <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                        {p.product_name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {p.total_qty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[var(--text-primary)]">
                        {formatIDR(p.total_sales)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cashier Performance Table */}
        <section className="surface-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[var(--line)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Performa Kasir
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 px-4">Nama Kasir</th>
                  <th className="py-2.5 px-4 text-right">Transaksi</th>
                  <th className="py-2.5 px-4 text-right">Omset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {!data?.cashier_performance?.length ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 text-center text-xs text-[var(--text-muted)]"
                    >
                      Belum ada aktivitas kasir pada periode ini.
                    </td>
                  </tr>
                ) : (
                  data.cashier_performance.map((c) => (
                    <tr key={c.cashier_name}>
                      <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                        {c.cashier_name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {c.total_orders}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[var(--text-primary)]">
                        {formatIDR(c.total_sales)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
