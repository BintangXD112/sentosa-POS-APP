import React, { useEffect, useMemo, useState, useCallback } from "react";
import { PackageCheck, ArrowRight, AlertCircle, RefreshCw } from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import type { ReportData, SaleSummary } from "../../types";

const roleContent = {
  owner: {
    title: "Ringkasan Bisnis",
    subtitle:
      "Pantau ringkasan seluruh cabang dan detail penjualan cabang terpilih.",
  },
  branch_manager: {
    title: "Ringkasan Operasional Cabang",
    subtitle:
      "Pantau penjualan kasir, volume barang keluar, dan aktivitas harian cabang.",
  },
  cashier: {
    title: "Ringkasan Terminal Kasir",
    subtitle:
      "Pantau transaksi selesai dan total item terjual pada periode aktif.",
  },
  inventory_staff: {
    title: "Ringkasan Pergerakan Barang",
    subtitle:
      "Pantau volume barang keluar dari penjualan untuk kebutuhan restock.",
  },
} as const;

const ranges = [
  { label: "Hari ini", days: 1 },
  { label: "3 hari", days: 3 },
  { label: "7 hari", days: 7 },
  { label: "14 hari", days: 14 },
  { label: "30 hari", days: 30 },
];

export const DashboardPage: React.FC<{ onNavigate: (tab: string) => void }> = ({
  onNavigate,
}) => {
  const { user, currentBranch } = useAuthStore();
  const content =
    roleContent[user?.role as keyof typeof roleContent] ?? roleContent.cashier;
  const [selectedRange, setSelectedRange] = useState("7 hari");
  const [report, setReport] = useState<ReportData | null>(null);
  const [businessSummary, setBusinessSummary] = useState<{
    total_sales: number;
    total_orders: number;
    active_branches: number;
    low_stock_products: number;
    branches: Array<{
      branch_id: string;
      branch_name: string;
      total_sales: number;
      total_orders: number;
    }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<{
    low_stock: Array<{
      product_id: string;
      product_name: string;
      stock: number;
      minimum: number;
    }>;
    pending: {
      purchase_orders: number;
      incoming_transfers: number;
      stock_opnames: number;
    };
  } | null>(null);

  const selectedDays =
    ranges.find((range) => range.label === selectedRange)?.days ?? 7;

  const canViewReports =
    user?.role === "owner" || user?.role === "branch_manager";

  const loadDashboard = useCallback(async () => {
    if (!currentBranch || !user) return;
    setLoading(true);
    setError(null);
    try {
      apiRequest<typeof notifications>("/notifications")
        .then((res) => setNotifications(res))
        .catch(() => undefined);
      const end = new Date();
      const start = new Date(end);
      start.setDate(start.getDate() - (selectedDays - 1));
      start.setHours(0, 0, 0, 0);

      const toDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      if (user.role === "owner") {
        const [data, business] = await Promise.all([
          apiRequest<ReportData>(
            `/reports/summary?start_date=${toDate(start)}&end_date=${toDate(end)}`,
          ),
          apiRequest<NonNullable<typeof businessSummary>>(
            `/reports/business-summary?start_date=${toDate(start)}&end_date=${toDate(end)}`,
          ),
        ]);
        setReport(data);
        setBusinessSummary(business);
      } else if (canViewReports) {
        setBusinessSummary(null);
        const data = await apiRequest<ReportData>(
          `/reports/summary?start_date=${toDate(start)}&end_date=${toDate(end)}`,
        );
        setReport(data);
      } else if (user.role === "cashier") {
        setBusinessSummary(null);
        const res = await apiRequest<{ sales: SaleSummary[] }>(
          "/sales?limit=100",
        );
        const completedInRange = (res.sales || []).filter((s) => {
          if (s.status !== "completed") return false;
          const created = new Date(s.created_at);
          return created >= start && created <= end;
        });

        let totalSales = 0;
        let cashSales = 0;
        let nonCashSales = 0;
        completedInRange.forEach((s) => {
          totalSales += s.total_amount;
          if (s.payment_method === "cash") cashSales += s.total_amount;
          else nonCashSales += s.total_amount;
        });

        const totalOrders = completedInRange.length;
        setReport({
          start_date: toDate(start),
          end_date: toDate(end),
          summary: {
            total_sales: totalSales,
            total_orders: totalOrders,
            cash_sales: cashSales,
            non_cash_sales: nonCashSales,
            items_sold: totalOrders,
            average_order_value:
              totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0,
          },
          top_products: [],
          cashier_performance: [],
        });
      } else {
        setBusinessSummary(null);
        // inventory_staff does not have access to /reports/summary; keep empty summary without 403
        setReport({
          start_date: toDate(start),
          end_date: toDate(end),
          summary: {
            total_sales: 0,
            total_orders: 0,
            cash_sales: 0,
            non_cash_sales: 0,
            items_sold: 0,
            average_order_value: 0,
          },
          top_products: [],
          cashier_performance: [],
        });
      }
    } catch (err: any) {
      setError(err?.message || "Gagal memuat ringkasan data dari server.");
      setReport(null);
      setBusinessSummary(null);
    } finally {
      setLoading(false);
    }
  }, [currentBranch, user, canViewReports, selectedDays]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const formatIDR = (value: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value || 0);

  const summary = report?.summary;
  const paymentTotal =
    (summary?.cash_sales ?? 0) + (summary?.non_cash_sales ?? 0);
  const cashPercent = paymentTotal
    ? Math.round(((summary?.cash_sales ?? 0) / paymentTotal) * 100)
    : 0;
  const topProducts = report?.top_products?.slice(0, 5) ?? [];
  const maxProductQty = Math.max(
    ...topProducts.map((product) => product.total_qty),
    1,
  );
  const performers = report?.cashier_performance?.slice(0, 5) ?? [];
  const maxPerformance = Math.max(
    ...performers.map((person) => person.total_sales),
    1,
  );

  const quickActions = useMemo(() => {
    if (user?.role === "owner") {
      return [
        {
          tab: "pos",
          label: "Buka Kasir POS",
          desc: "Mulai transaksi penjualan baru",
        },
        {
          tab: "reports",
          label: "Laporan Penjualan",
          desc: "Rekapitulasi omset dan cetak PDF",
        },
        {
          tab: "inventory",
          label: "Manajemen Stok",
          desc: "Periksa stok barang dan mutasi",
        },
        {
          tab: "settings",
          label: "Pengaturan Toko",
          desc: "Kelola cabang dan akun staf",
        },
      ];
    }
    if (user?.role === "inventory_staff") {
      return [
        {
          tab: "inventory",
          label: "Inventaris Produk",
          desc: "Kelola stok fisik gudang",
        },
        {
          tab: "suppliers",
          label: "Supplier & Pasokan",
          desc: "Catat penerimaan barang masuk",
        },
      ];
    }
    if (user?.role === "cashier") {
      return [
        {
          tab: "pos",
          label: "Kasir Penjualan",
          desc: "Buka terminal transaksi",
        },
        {
          tab: "sales",
          label: "Riwayat Transaksi",
          desc: "Cari struk dan cetak ulang",
        },
      ];
    }
    return [
      { tab: "pos", label: "Kasir Penjualan", desc: "Mulai pesanan kasir" },
      {
        tab: "reports",
        label: "Laporan Cabang",
        desc: "Lihat rekapitulasi penjualan",
      },
      {
        tab: "inventory",
        label: "Inventaris",
        desc: "Pantau ketersediaan barang",
      },
      { tab: "suppliers", label: "Supplier", desc: "Penerimaan pasokan baru" },
    ];
  }, [user?.role]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[var(--line)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            {currentBranch?.name || "Cabang Aktif"}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {content.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Halo, {user?.full_name}. {content.subtitle}
          </p>
        </div>

        {/* Period Filter */}
        <div
          role="group"
          aria-label="Filter rentang waktu"
          className="inline-flex flex-wrap items-center gap-1 bg-[var(--surface-2)] border border-[var(--line)] p-1 rounded-lg self-start lg:self-auto"
        >
          {ranges.map((range) => {
            const active = selectedRange === range.label;
            return (
              <button
                key={range.label}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedRange(range.label)}
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[var(--surface-1)] text-[var(--text-primary)] border border-[var(--line)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {range.label}
              </button>
            );
          })}
        </div>
      </header>

      {user?.role === "owner" && (
        <section className="surface-card rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Kinerja Lintas Cabang
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Rekap bisnis untuk periode {selectedRange}.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-lg bg-[var(--surface-2)] p-3">
              <p className="text-xs text-[var(--text-muted)]">
                Omset seluruh cabang
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {loading ? "..." : formatIDR(businessSummary?.total_sales ?? 0)}
              </p>
            </div>
            <div className="rounded-lg bg-[var(--surface-2)] p-3">
              <p className="text-xs text-[var(--text-muted)]">Cabang aktif</p>
              <p className="mt-1 font-mono text-lg font-bold text-[var(--text-primary)]">
                {loading ? "..." : businessSummary?.active_branches ?? 0}
              </p>
            </div>
            <div className="rounded-lg bg-[var(--surface-2)] p-3">
              <p className="text-xs text-[var(--text-muted)]">
                Produk stok rendah
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[var(--warning-text)]">
                {loading ? "..." : businessSummary?.low_stock_products ?? 0}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--line)] text-xs uppercase text-[var(--text-muted)]">
                  <th className="py-2 pr-4">Cabang</th>
                  <th className="py-2 px-4 text-right">Transaksi</th>
                  <th className="py-2 pl-4 text-right">Omset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-subtle)]">
                {(businessSummary?.branches || []).map((branch) => (
                  <tr key={branch.branch_id}>
                    <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">
                      {branch.branch_name}
                    </td>
                    <td className="py-2 px-4 text-right font-mono text-[var(--text-secondary)]">
                      {branch.total_orders}
                    </td>
                    <td className="py-2 pl-4 text-right font-mono font-semibold text-[var(--text-primary)]">
                      {formatIDR(branch.total_sales)}
                    </td>
                  </tr>
                ))}
                {!loading && businessSummary?.branches.length === 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-5 text-center text-xs text-[var(--text-muted)]"
                    >
                      Belum ada cabang aktif.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {notifications &&
        (notifications.low_stock.length > 0 ||
          Object.values(notifications.pending).some((value) => value > 0)) && (
          <section className="surface-card rounded-xl p-4 border-l-4 border-[var(--warning)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Perlu perhatian
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {notifications.low_stock.length} produk stok rendah ·{" "}
                  {notifications.pending.purchase_orders +
                    notifications.pending.incoming_transfers +
                    notifications.pending.stock_opnames}{" "}
                  approval/aktivitas pending
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("inventory")}
                className="btn-secondary text-xs"
              >
                Buka Inventaris
              </button>
            </div>
            {notifications.low_stock.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {notifications.low_stock.slice(0, 5).map((item) => (
                  <span
                    key={item.product_id}
                    className="text-xs px-2.5 py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger-text)]"
                  >
                    {item.product_name}: {item.stock}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

      {/* Error State (R-27) */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm">
            <AlertCircle
              className="w-5 h-5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Gagal memuat ringkasan dashboard</p>
              <p className="text-xs opacity-90 mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="btn-secondary px-3 text-xs flex items-center gap-1.5 self-start sm:self-auto shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* Primary Focal Metric + Operational Ledger Strip */}
      <section
        aria-label="Ringkasan angka penjualan"
        className="grid gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-5 surface-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Total Omset ({selectedRange})
            </p>
            {loading ? (
              <div className="h-9 w-48 bg-[var(--surface-2)] rounded mt-3 animate-pulse" />
            ) : (
              <p className="mt-2 text-3xl font-bold font-mono tracking-tight text-[var(--text-primary)]">
                {formatIDR(summary?.total_sales ?? 0)}
              </p>
            )}
          </div>
          <div className="mt-5 pt-3 border-t border-[var(--line-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>Rata-rata per transaksi</span>
            <span className="font-mono font-semibold text-[var(--text-primary)]">
              {loading ? "..." : formatIDR(summary?.average_order_value ?? 0)}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 surface-card rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--line-subtle)]">
          <div className="pb-4 sm:pb-0 sm:pr-5 flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Transaksi Selesai
            </span>
            <p className="mt-2 text-2xl font-bold font-mono text-[var(--text-primary)]">
              {loading
                ? "..."
                : new Intl.NumberFormat("id-ID").format(
                    summary?.total_orders ?? 0,
                  )}
            </p>
            <span className="mt-2 text-xs text-[var(--text-muted)]">
              Struk tercetak
            </span>
          </div>

          <div className="py-4 sm:py-0 sm:px-5 flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Item Terjual
            </span>
            <p className="mt-2 text-2xl font-bold font-mono text-[var(--text-primary)]">
              {loading
                ? "..."
                : new Intl.NumberFormat("id-ID").format(
                    summary?.items_sold ?? 0,
                  )}
            </p>
            <span className="mt-2 text-xs text-[var(--text-muted)]">
              Total unit fisik
            </span>
          </div>

          <div className="pt-4 sm:pt-0 sm:pl-5 flex flex-col justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Porsi Tunai
            </span>
            <p className="mt-2 text-2xl font-bold font-mono text-[var(--accent-text)]">
              {loading ? "..." : `${cashPercent}%`}
            </p>
            <span className="mt-2 text-xs text-[var(--text-muted)]">
              Dari total {formatIDR(paymentTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* Main Split: Top Products & Payment Breakdown */}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        {/* Top Products */}
        <section className="surface-card rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-[var(--line-subtle)] pb-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Produk Paling Banyak Terjual
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Berdasarkan kuantitas unit pada periode {selectedRange}
              </p>
            </div>
            {loading && (
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Memuat...
              </span>
            )}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-10 bg-[var(--surface-2)] rounded animate-pulse"
                />
              ))}
            </div>
          ) : topProducts.length > 0 ? (
            <div className="space-y-4">
              {topProducts.map((product, idx) => (
                <div key={product.product_id} className="space-y-1.5">
                  <div className="flex justify-between items-baseline gap-2 text-xs sm:text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--text-secondary)] text-xs font-mono font-semibold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="truncate font-semibold text-[var(--text-primary)]">
                        {product.product_name}
                      </span>
                    </div>
                    <div className="text-right shrink-0 font-mono text-xs">
                      <span className="font-bold text-[var(--accent-text)]">
                        {product.total_qty} unit
                      </span>
                      <span className="text-[var(--text-muted)] ml-2">
                        {formatIDR(product.total_sales)}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{
                        width: `${Math.max((product.total_qty / maxProductQty) * 100, 4)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 px-4 text-center rounded-lg border border-dashed border-[var(--line)]">
              <PackageCheck
                className="w-7 h-7 mx-auto mb-2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Belum ada penjualan pada periode ini
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Catat transaksi pertama melalui menu Kasir Penjualan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("pos")}
                className="btn-primary px-4 text-xs mt-4 inline-flex items-center gap-1.5"
              >
                <span>Buka Kasir</span>
              </button>
            </div>
          )}
        </section>

        {/* Payment Breakdown */}
        <section className="surface-card rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="border-b border-[var(--line-subtle)] pb-3 mb-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Proporsi Tunai vs Non-Tunai
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Komposisi metode pembayaran cabang
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 py-2">
              <div
                aria-label={`Tunai ${cashPercent} persen, Non-Tunai ${100 - cashPercent} persen`}
                className="relative grid size-28 shrink-0 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(var(--accent) ${cashPercent}%, var(--info) ${cashPercent}% 100%)`,
                }}
              >
                <div className="grid size-20 place-items-center rounded-full bg-[var(--surface-1)] border border-[var(--line)]">
                  <span className="text-lg font-bold text-[var(--text-primary)] font-mono">
                    {cashPercent}%
                  </span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)] -mt-1">
                    TUNAI
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 text-xs w-full">
                <div className="flex items-center justify-between p-2.5 rounded-lg surface-inset">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm bg-[var(--accent)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[var(--text-secondary)]">
                      Tunai (Cash)
                    </span>
                  </div>
                  <strong className="text-[var(--text-primary)] font-mono">
                    {formatIDR(summary?.cash_sales ?? 0)}
                  </strong>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-lg surface-inset">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm bg-[var(--info)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[var(--text-secondary)]">
                      Non-Tunai (QRIS/Debit)
                    </span>
                  </div>
                  <strong className="text-[var(--text-primary)] font-mono">
                    {formatIDR(summary?.non_cash_sales ?? 0)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-[var(--line-subtle)] pt-3 text-xs text-[var(--text-secondary)] flex justify-between items-center">
            <span>Total terhitung</span>
            <strong className="text-[var(--text-primary)] font-mono text-sm">
              {formatIDR(summary?.total_sales ?? 0)}
            </strong>
          </div>
        </section>
      </div>

      {/* Quick Actions */}
      <section className="surface-card rounded-xl p-5">
        <h2 className="text-base font-bold text-[var(--text-primary)] mb-3">
          Akses Cepat
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map(({ tab, label, desc }) => (
            <button
              key={tab}
              type="button"
              onClick={() => onNavigate(tab)}
              className="min-h-[64px] p-3.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--line)] text-left transition-colors group"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {label}
                </span>
                <ArrowRight
                  className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-text)] transition-colors"
                  aria-hidden="true"
                />
              </div>
              <p className="text-xs text-[var(--text-muted)]">{desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Cashier Leaderboard (Owner only when data exists) */}
      {user?.role === "owner" && performers.length > 0 && (
        <section className="surface-card rounded-xl p-5">
          <div className="border-b border-[var(--line-subtle)] pb-3 mb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Kinerja Kasir
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Kontribusi omset per petugas kasir pada periode {selectedRange}
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {performers.map((person) => (
              <div
                key={person.cashier_name}
                className="p-3.5 surface-inset rounded-lg"
              >
                <div className="flex justify-between items-baseline mb-2 text-xs">
                  <span className="font-semibold text-[var(--text-primary)] truncate">
                    {person.cashier_name}
                  </span>
                  <span className="font-mono font-bold text-[var(--accent-text)]">
                    {formatIDR(person.total_sales)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] mb-2 font-mono">
                  <span>{person.total_orders} transaksi</span>
                  <span>
                    {Math.round((person.total_sales / maxPerformance) * 100)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--surface-3)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{
                      width: `${Math.max((person.total_sales / maxPerformance) * 100, 4)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
