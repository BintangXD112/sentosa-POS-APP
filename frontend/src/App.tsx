import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { Store, RefreshCw } from "lucide-react";
import { useAuthStore, isTokenExpired } from "./store/authStore";
import { useThemeStore } from "./store/themeStore";
import { apiRequest } from "./api/client";
import { Sidebar, MobileTopBar } from "./components/layout/Sidebar";
import { LoginPage } from "./pages/auth/LoginPage";
import { ForgotPasswordPage } from "./pages/auth/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/auth/ResetPasswordPage";
const PosPage = lazy(() =>
  import("./pages/pos/PosPage").then((module) => ({ default: module.PosPage })),
);
const InventoryPage = lazy(() =>
  import("./pages/inventory/InventoryPage").then((module) => ({
    default: module.InventoryPage,
  })),
);
const SalesHistoryPage = lazy(() =>
  import("./pages/sales/SalesHistoryPage").then((module) => ({
    default: module.SalesHistoryPage,
  })),
);
const ReportsPage = lazy(() =>
  import("./pages/reports/ReportsPage").then((module) => ({
    default: module.ReportsPage,
  })),
);
const SuppliersPage = lazy(() =>
  import("./pages/suppliers/SuppliersPage").then((module) => ({
    default: module.SuppliersPage,
  })),
);
const SettingsPage = lazy(() =>
  import("./pages/settings/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);
const AuditLogsPage = lazy(() =>
  import("./pages/audit/AuditLogsPage").then((module) => ({
    default: module.AuditLogsPage,
  })),
);
const DashboardPage = lazy(() =>
  import("./pages/dashboard/DashboardPage").then((module) => ({
    default: module.DashboardPage,
  })),
);

type AuthPage = "login" | "forgot-password";

function getInitialPage(): "reset-password" | "app" {
  return window.location.pathname === "/reset-password"
    ? "reset-password"
    : "app";
}

export function App() {
  useThemeStore();
  const {
    token,
    user,
    isVerifyingSession,
    updateUser,
    updateLastActive,
    logout,
    setIsVerifyingSession,
  } = useAuthStore();

  const [authPage, setAuthPage] = useState<AuthPage>("login");
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [page] = useState(getInitialPage);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [activeTab]);

  // Close mobile drawer on Escape and return focus to trigger
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSidebarOpen(false);
        mobileMenuTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileSidebarOpen]);

  // Verify saved session on startup
  useEffect(() => {
    const verifySavedSession = async () => {
      const currentToken = useAuthStore.getState().token;
      if (!currentToken) {
        setIsVerifyingSession(false);
        return;
      }

      if (isTokenExpired(currentToken)) {
        logout("Sesi login Anda telah berakhir. Silakan masuk kembali.");
        setIsVerifyingSession(false);
        return;
      }

      try {
        const res = await apiRequest<{ user: any }>("/auth/me");
        if (res && res.user) {
          updateUser(res.user);
          updateLastActive();
        }
      } catch (err: any) {
        if (err?.status === 401 || err?.status === 403) {
          logout(
            "Sesi Anda telah berakhir atau akun dinonaktifkan. Silakan login kembali.",
          );
        } else {
          console.warn(
            "Gagal memverifikasi sesi dengan server, menggunakan cache lokal:",
            err,
          );
        }
      } finally {
        setIsVerifyingSession(false);
      }
    };

    verifySavedSession();
  }, [setIsVerifyingSession, updateUser, updateLastActive, logout]);

  // Inactivity tracking & periodic token expiration watcher
  useEffect(() => {
    if (!token) return;

    let lastThrottle = Date.now();
    const handleUserActivity = () => {
      const now = Date.now();
      if (now - lastThrottle > 15000) {
        lastThrottle = now;
        updateLastActive();
      }
    };

    window.addEventListener("mousemove", handleUserActivity);
    window.addEventListener("keydown", handleUserActivity);
    window.addEventListener("click", handleUserActivity);
    window.addEventListener("touchstart", handleUserActivity);

    const interval = setInterval(() => {
      const state = useAuthStore.getState();
      if (!state.token) return;

      if (isTokenExpired(state.token)) {
        logout(
          "Sesi login Anda telah berakhir demi keamanan. Silakan login kembali.",
        );
        return;
      }

      const MAX_INACTIVITY_MS = 12 * 60 * 60 * 1000;
      if (
        state.lastActiveAt &&
        Date.now() - state.lastActiveAt > MAX_INACTIVITY_MS
      ) {
        logout(
          "Sesi Anda telah kedaluwarsa karena tidak ada aktivitas selama 12 jam.",
        );
      }
    }, 30000);

    return () => {
      window.removeEventListener("mousemove", handleUserActivity);
      window.removeEventListener("keydown", handleUserActivity);
      window.removeEventListener("click", handleUserActivity);
      window.removeEventListener("touchstart", handleUserActivity);
      clearInterval(interval);
    };
  }, [token, logout, updateLastActive]);

  if (page === "reset-password") {
    return <ResetPasswordPage />;
  }

  if (isVerifyingSession) {
    return (
      <main className="min-h-screen bg-[var(--app-bg)] flex flex-col justify-center items-center p-4">
        <div className="surface-card rounded-xl p-6 flex flex-col items-center text-center max-w-xs w-full">
          <div className="w-12 h-12 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center mb-4">
            <Store className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-base font-bold text-[var(--text-primary)] mb-1">
            Sentosa POS
          </h1>
          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <RefreshCw
              className="w-3.5 h-3.5 animate-spin text-[var(--accent-text)]"
              aria-hidden="true"
            />
            <span>Memeriksa sesi kasir...</span>
          </div>
        </div>
      </main>
    );
  }

  if (!token || !user) {
    if (authPage === "forgot-password") {
      return <ForgotPasswordPage onBack={() => setAuthPage("login")} />;
    }
    return (
      <LoginPage onForgotPassword={() => setAuthPage("forgot-password")} />
    );
  }

  const closeMobileSidebar = () => {
    setMobileSidebarOpen(false);
    mobileMenuTriggerRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--text-primary)] font-sans">
      <a href="#workspace" onClick={event => { event.preventDefault(); document.getElementById("workspace")?.focus(); }} className="skip-workspace">Langsung ke konten</a>
      <div className="hidden lg:block">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          collapsed={sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
        />
      </div>

      {mobileSidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
          onClick={closeMobileSidebar}
        >
          <div className="fixed inset-0 bg-black/55" aria-hidden="true" />
          <div
            className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar
              activeTab={activeTab}
              setActiveTab={(tab) => {
                setActiveTab(tab);
                setMobileSidebarOpen(false);
                requestAnimationFrame(() => document.getElementById("workspace")?.focus());
              }}
              collapsed={false}
              setCollapsed={() => {}}
              onCloseMobile={closeMobileSidebar}
              isMobile
            />
          </div>
        </div>
      )}

      <MobileTopBar
        onMenuClick={() => setMobileSidebarOpen(true)}
        activeTab={activeTab}
        menuButtonRef={mobileMenuTriggerRef}
      />

      <main
        id="workspace" tabIndex={-1}
        className={`workspace transition-all duration-200 ${
          sidebarCollapsed ? "lg:ml-16" : "lg:ml-64"
        } pt-14 lg:pt-0 min-h-screen`}
      >
        <Suspense
          fallback={
            <div className="p-6">
              <div className="surface-card rounded-xl h-32 animate-pulse" />
            </div>
          }
        >
          {activeTab === "dashboard" && (
            <DashboardPage onNavigate={setActiveTab} />
          )}
          {activeTab === "pos" && <PosPage />}
          {activeTab === "inventory" && <InventoryPage />}
          {activeTab === "suppliers" && <SuppliersPage />}
          {activeTab === "discounts" && (
            <SettingsPage initialSection="promotions" />
          )}
          {activeTab === "sales" && <SalesHistoryPage />}
          {activeTab === "reports" && <ReportsPage />}
          {activeTab === "audit-logs" && <AuditLogsPage />}
          {activeTab === "settings" && <SettingsPage />}
        </Suspense>
      </main>
    </div>
  );
}

export default App;
