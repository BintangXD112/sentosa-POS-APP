import React, { useState, useRef, useEffect } from "react";
import {
  Store,
  ShoppingCart,
  Boxes,
  Truck,
  Receipt,
  Tags,
  BarChart3,
  Settings,
  LogOut,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  LayoutDashboard,
  Check,
  Sun,
  Moon,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useCartStore } from "../../store/cartStore";
import { useThemeStore } from "../../store/themeStore";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  isMobile?: boolean;
  onCloseMobile?: () => void;
}

const roleLabels: Record<string, string> = {
  owner: "Owner",
  branch_manager: "Branch Manager",
  cashier: "Kasir",
  inventory_staff: "Staf Gudang",
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
  isMobile = false,
  onCloseMobile,
}) => {
  const { user, currentBranch, setCurrentBranch, logout } = useAuthStore();
  const totalCartItems = useCartStore((s) => s.getTotalItems());
  const { colorMode, toggleColorMode } = useThemeStore();
  const [showBranchMenu, setShowBranchMenu] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const branchMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        branchMenuRef.current &&
        !branchMenuRef.current.contains(e.target as Node)
      ) {
        setShowBranchMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowBranchMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  interface NavItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    roles?: string[];
  }

  const navSections = [
    {
      title: "Operasional",
      items: [
        {
          id: "pos",
          label: "Kasir Penjualan",
          icon: ShoppingCart,
          badge: totalCartItems || undefined,
        },
        { id: "sales", label: "Riwayat Transaksi", icon: Receipt },
      ] as NavItem[],
    },
    {
      title: "Manajemen",
      items: [
        { id: "inventory", label: "Inventaris & Stok", icon: Boxes },
        {
          id: "suppliers",
          label: "Supplier & Pasokan",
          icon: Truck,
          roles: ["owner", "branch_manager", "inventory_staff"],
        },
        {
          id: "discounts",
          label: "Diskon & Promo",
          icon: Tags,
          roles: ["owner", "branch_manager"],
        },
      ] as NavItem[],
    },
    {
      title: "Analisis",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
        {
          id: "reports",
          label: "Laporan Penjualan",
          icon: BarChart3,
          roles: ["owner", "branch_manager"],
        },
        {
          id: "audit-logs",
          label: "Log Audit",
          icon: ShieldCheck,
          roles: ["owner"],
        },
      ] as NavItem[],
    },
    {
      title: "Sistem",
      items: [
        { id: "settings", label: "Pengaturan", icon: Settings },
      ] as NavItem[],
    },
  ];

  return (
    <aside
      aria-label="Navigasi utama"
      className={`fixed left-0 top-0 h-full z-40 flex flex-col bg-[var(--surface-1)] border-r border-[var(--line)] transition-all duration-200 ${
        collapsed ? "w-16" : "w-64"
      }`}
    >
      {/* Brand Header */}
      <div
        className={`relative flex items-center h-14 border-b border-[var(--line)] px-3 ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        {!collapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[var(--text-primary)] tracking-tight truncate">
                {user?.business_name || "Sentosa POS"}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                Multi-Cabang
              </div>
            </div>
          </div>
        ) : (
          <div
            className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shrink-0"
            title={user?.business_name || "Sentosa POS"}
          >
            <Store className="w-4 h-4" aria-hidden="true" />
          </div>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
            aria-label="Tutup menu navigasi"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className={
              collapsed
                ? "absolute -right-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[var(--surface-1)] border border-[var(--line-strong)] text-[var(--text-primary)] hover:bg-[var(--surface-2)] flex items-center justify-center shadow-sm z-50"
                : "w-9 h-9 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)] flex items-center justify-center"
            }
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Branch Selector */}
      {!collapsed && user && user.branches && user.branches.length > 0 && (
        <div
          className="px-3 py-2.5 border-b border-[var(--line-subtle)] relative"
          ref={branchMenuRef}
        >
          <button
            type="button"
            onClick={() => setShowBranchMenu((v) => !v)}
            aria-expanded={showBranchMenu}
            aria-haspopup="listbox"
            className="w-full min-h-[44px] flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--line)] text-left transition-colors"
          >
            <Building2
              className="w-4 h-4 text-[var(--accent-text)] shrink-0"
              aria-hidden="true"
            />
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Cabang Aktif
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {currentBranch ? currentBranch.name : "Pilih Cabang"}
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${showBranchMenu ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {showBranchMenu && (
            <div
              role="listbox"
              aria-label="Daftar cabang"
              className="absolute left-3 right-3 top-full mt-1 bg-[var(--surface-1)] border border-[var(--line-strong)] rounded-lg shadow-lg py-1 z-50"
            >
              {user.branches.map((b) => {
                const selected = currentBranch?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setCurrentBranch(b);
                      setShowBranchMenu(false);
                    }}
                    className={`w-full min-h-[40px] text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                      selected
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    {selected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {collapsed && user && user.branches && user.branches.length > 0 && (
        <div className="flex justify-center py-2.5 border-b border-[var(--line-subtle)]">
          <div
            className="w-10 h-10 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--accent-text)]"
            title={`Cabang Aktif: ${currentBranch?.name ?? "Pilih Cabang"}`}
          >
            <Building2 className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
      )}

      {!collapsed && (
        <div className="px-3 pt-3">
          <input type="search" aria-label="Cari menu" placeholder="Cari menu…"
            className="input-field w-full px-3" value={menuSearch}
            onChange={(event) => setMenuSearch(event.target.value)} />
        </div>
      )}
      <nav
        className="flex-1 py-3 px-2 overflow-y-auto space-y-5"
        aria-label="Menu aplikasi"
      >
        {!collapsed && menuSearch.trim() && !navSections.some(section => section.items.some(item =>
          (!item.roles || (user && item.roles.includes(user.role))) &&
          item.label.toLowerCase().includes(menuSearch.trim().toLowerCase())
        )) && <p role="status" className="px-3 text-sm text-[var(--text-muted)]">Menu tidak ditemukan.</p>}
        {navSections.map((sec, idx) => {
          const visibleItems = sec.items.filter((item) => {
            if (!collapsed && !item.label.toLowerCase().includes(menuSearch.trim().toLowerCase())) return false;
            if (!item.roles) return true;
            return user && item.roles.includes(user.role);
          });

          if (visibleItems.length === 0) return null;

          return (
            <div key={sec.title} className="space-y-1">
              {!collapsed && (
                <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {sec.title}
                </div>
              )}
              {collapsed && idx > 0 && (
                <div className="my-2 border-t border-[var(--line-subtle)] mx-2" />
              )}

              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => { setMenuSearch(""); setActiveTab(item.id); }}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`w-full min-h-[44px] flex items-center rounded-lg transition-colors relative ${
                      collapsed ? "justify-center px-2" : "gap-3 px-3 text-left"
                    } ${
                      isActive
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    {/* Shape indicator that survives icon-only collapse */}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[var(--accent)]"
                      />
                    )}

                    <div className="relative shrink-0 flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {collapsed &&
                        item.badge !== undefined &&
                        item.badge > 0 && (
                          <span className="absolute -top-2 -right-2 px-1 text-[10px] font-mono font-bold bg-[var(--accent)] text-[var(--accent-fg)] rounded-full min-w-[16px] text-center">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}
                    </div>

                    {!collapsed && (
                      <span className="text-sm truncate flex-1">
                        {item.label}
                      </span>
                    )}

                    {!collapsed &&
                      item.badge !== undefined &&
                      item.badge > 0 && (
                        <span className="px-1.5 py-0.5 text-[11px] font-mono font-semibold bg-[var(--accent)] text-[var(--accent-fg)] rounded">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Theme Toggle & User Footer */}
      <div className="border-t border-[var(--line)] p-2.5 bg-[var(--surface-2)] space-y-2">
        <button
          type="button"
          onClick={toggleColorMode}
          aria-label={
            colorMode === "light"
              ? "Aktifkan mode gelap"
              : "Aktifkan mode terang"
          }
          title={colorMode === "light" ? "Mode Gelap" : "Mode Terang"}
          className={`w-full min-h-[40px] flex items-center rounded-lg border border-[var(--line)] bg-[var(--surface-1)] hover:bg-[var(--surface-3)] text-xs font-medium text-[var(--text-primary)] transition-colors ${
            collapsed ? "justify-center px-2" : "justify-between px-3"
          }`}
        >
          {!collapsed && (
            <span>
              {colorMode === "light" ? "Tampilan Terang" : "Tampilan Gelap"}
            </span>
          )}
          {colorMode === "light" ? (
            <Moon
              className="w-4 h-4 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
          ) : (
            <Sun
              className="w-4 h-4 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
          )}
        </button>

        {collapsed ? (
          <button
            type="button"
            onClick={() => logout()}
            aria-label="Keluar dari akun"
            title="Keluar dari akun"
            className="w-full min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)] transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <div className="flex items-center gap-2.5 pt-1">
            <div className="w-9 h-9 rounded-lg bg-[var(--surface-1)] border border-[var(--line)] flex items-center justify-center text-xs font-bold text-[var(--accent-text)] shrink-0 font-mono">
              {user?.full_name?.charAt(0).toUpperCase() ?? "U"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {user?.full_name}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                {user?.role ? roleLabels[user.role] || user.role : ""}
              </div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              aria-label="Keluar dari akun"
              title="Keluar dari akun"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};

interface MobileTopBarProps {
  onMenuClick: () => void;
  activeTab: string;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  onMenuClick,
  activeTab,
  menuButtonRef,
}) => {
  const { currentBranch, user } = useAuthStore();
  const totalCartItems = useCartStore((s) => s.getTotalItems());
  const { colorMode, toggleColorMode } = useThemeStore();

  const tabLabels: Record<string, string> = {
    dashboard: "Dashboard",
    pos: "Kasir",
    discounts: "Diskon & Promo",
    inventory: "Inventaris",
    suppliers: "Supplier",
    sales: "Transaksi",
    reports: "Laporan",
    "audit-logs": "Log Audit",
    settings: "Pengaturan",
  };

  return (
    <header className="lg:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-[var(--surface-1)] border-b border-[var(--line)] flex items-center justify-between px-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={onMenuClick}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <div className="text-sm font-bold text-[var(--text-primary)] truncate leading-tight">
            {tabLabels[activeTab] ?? activeTab}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate leading-tight">
            {currentBranch?.name || user?.business_name || "Sentosa POS"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {activeTab === "pos" && totalCartItems > 0 && (
          <span className="px-2 py-1 rounded-md bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs font-mono font-bold text-[var(--accent-text)]">
            {totalCartItems} item
          </span>
        )}
        <button
          type="button"
          onClick={toggleColorMode}
          aria-label={
            colorMode === "light"
              ? "Aktifkan mode gelap"
              : "Aktifkan mode terang"
          }
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
        >
          {colorMode === "light" ? (
            <Moon className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Sun className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
};
