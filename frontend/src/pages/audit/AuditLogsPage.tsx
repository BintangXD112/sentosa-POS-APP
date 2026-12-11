import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Search,
  RefreshCw,
  FileJson,
  X,
  ChevronLeft,
  ChevronRight,
  FileDown,
  AlertCircle,
} from "lucide-react";
import { apiRequest } from "../../api/client";
import { useAuthStore } from "../../store/authStore";
import { exportAuditLogsPdf } from "../../utils/pdfExport";

interface AuditLogItem {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  ip_address: string;
  user_agent: string;
  created_at: string;
  actor_id: string | null;
  actor_name: string;
  actor_username: string;
  actor_role: string;
}

interface AuditLogStats {
  total_today: number;
  auth_2fa_count: number;
  sales_count: number;
  inventory_count: number;
}

const CATEGORIES = [
  { id: "all", label: "Semua Log" },
  { id: "auth", label: "Keamanan & 2FA" },
  { id: "sales", label: "Penjualan" },
  { id: "inventory", label: "Inventaris" },
  { id: "users", label: "Pengguna" },
  { id: "settings", label: "Pengaturan" },
];

export const AuditLogsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [stats, setStats] = useState<AuditLogStats>({
    total_today: 0,
    auth_2fa_count: 0,
    sales_count: 0,
    inventory_count: 0,
  });
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const limit = 30;
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeLog, setActiveLog] = useState<AuditLogItem | null>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveLog(null);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        category: selectedCategory,
        q: searchQuery,
        page: page.toString(),
        limit: limit.toString(),
      });
      const res = await apiRequest<{
        logs: AuditLogItem[];
        stats: AuditLogStats;
      }>(`/audit-logs?${params.toString()}`);
      setLogs(res.logs || []);
      if (res.stats) setStats(res.stats);
    } catch (err: any) {
      setError(err?.message || "Gagal memuat log audit.");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <p className="text-xs font-mono text-[var(--accent-text)] font-semibold mb-1">
            Keamanan Sistem
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            Log Audit
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Catatan aktivitas autentikasi, transaksi, stok, dan perubahan
            konfigurasi.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchLogs}
            className="btn-secondary px-3 text-xs inline-flex items-center gap-1.5"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            disabled={logs.length === 0}
            onClick={() =>
              exportAuditLogsPdf({
                logs,
                businessName: user?.business_name,
                userName: user?.full_name,
              })
            }
            className="btn-primary px-4 text-xs inline-flex items-center gap-1.5"
          >
            <FileDown className="w-4 h-4" aria-hidden="true" />
            <span>Ekspor PDF</span>
          </button>
        </div>
      </header>

      {/* Today stats strip */}
      <section className="surface-card rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-[var(--text-muted)]">Aktivitas Hari Ini</p>
          <p className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1">
            {stats.total_today}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Login &amp; 2FA</p>
          <p className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1">
            {stats.auth_2fa_count}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Penjualan</p>
          <p className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1">
            {stats.sales_count}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--text-muted)]">Inventaris</p>
          <p className="text-xl font-bold font-mono text-[var(--text-primary)] mt-1">
            {stats.inventory_count}
          </p>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Kategori log audit"
          className="flex flex-wrap gap-1.5"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setPage(1);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                    : "bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--line)] hover:bg-[var(--surface-2)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <label htmlFor="audit-search" className="sr-only">
            Cari aksi atau nama pelaku
          </label>
          <Search
            className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="audit-search"
            type="search" enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Cari aksi, pelaku, atau IP..."
            className="input-field w-full pl-10 pr-3 text-sm"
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
            onClick={fetchLogs}
            className="btn-secondary px-3 text-xs"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Mobile Card List */}
      <div className="md:hidden space-y-3">
        {loading ? (
          [...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-28 surface-card rounded-xl animate-pulse"
            />
          ))
        ) : logs.length === 0 ? (
          <div className="surface-card rounded-xl p-8 text-center text-xs text-[var(--text-muted)]">
            <ShieldCheck
              className="w-7 h-7 mx-auto mb-2 opacity-60"
              aria-hidden="true"
            />
            Tidak ada catatan log audit yang sesuai filter.
          </div>
        ) : (
          logs.map((log) => (
            <article
              key={log.id}
              className="surface-card rounded-xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[var(--accent-text)] truncate">
                    {log.action}
                  </p>
                  <p className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                    {log.actor_name || "Sistem"}
                  </p>
                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    {new Date(log.created_at).toLocaleString("id-ID")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveLog(log)}
                  aria-label={`Lihat payload JSON log ${log.action}`}
                  className="btn-secondary px-3 text-xs shrink-0 inline-flex items-center gap-1.5"
                >
                  <FileJson className="w-4 h-4" aria-hidden="true" />
                  <span>Detail</span>
                </button>
              </div>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--line-subtle)] text-[var(--text-muted)] font-mono">
                <span>{log.entity_type}</span>
                <span>{log.ip_address || "-"}</span>
              </div>
            </article>
          ))
        )}
      </div>

      <div className="surface-card rounded-xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                <th className="py-3 px-4">Waktu</th>
                <th className="py-3 px-4">Pelaku</th>
                <th className="py-3 px-4">Aksi</th>
                <th className="py-3 px-4">Entitas</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4 text-right">Detail</th>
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
              ) : logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-xs text-[var(--text-muted)]"
                  >
                    <ShieldCheck
                      className="w-7 h-7 mx-auto mb-2 opacity-60"
                      aria-hidden="true"
                    />
                    Tidak ada catatan log audit yang sesuai filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <td className="py-3 px-4 text-xs font-mono text-[var(--text-secondary)] whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {log.actor_name || "Sistem"}
                      </p>
                      <p className="text-xs font-mono text-[var(--text-muted)]">
                        {log.actor_role || "-"}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[var(--accent-text)]">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">
                      {log.entity_type}{" "}
                      {log.entity_id ? `(${log.entity_id.slice(0, 8)})` : ""}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[var(--text-muted)]">
                      {log.ip_address || "-"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveLog(log)}
                        aria-label={`Lihat payload JSON log ${log.action}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                      >
                        <FileJson className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-[var(--line)] flex items-center justify-between text-xs">
          <span className="text-[var(--text-muted)]">Halaman {page}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Halaman sebelumnya"
              className="btn-secondary w-10 h-10 min-h-[40px] flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={logs.length < limit}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Halaman berikutnya"
              className="btn-secondary w-10 h-10 min-h-[40px] flex items-center justify-center"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Log Detail Modal */}
      {activeLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
          onClick={() => setActiveLog(null)}
        >
          <div
            className="surface-card rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="audit-detail-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                Detail Aktivitas Audit
              </h2>
              <button
                type="button"
                onClick={() => setActiveLog(null)}
                aria-label="Tutup detail log"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-[var(--text-secondary)]">
              <p>
                Aksi:{" "}
                <strong className="font-mono text-[var(--text-primary)]">
                  {activeLog.action}
                </strong>
              </p>
              <p>
                Pelaku:{" "}
                <strong className="text-[var(--text-primary)]">
                  {activeLog.actor_name}
                </strong>
              </p>
              <p>
                User Agent:{" "}
                <span className="font-mono">{activeLog.user_agent || "-"}</span>
              </p>
            </div>
            <pre className="p-3 surface-inset rounded-lg text-xs font-mono text-[var(--text-primary)] overflow-x-auto max-h-64">
              {JSON.stringify(activeLog.details, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
