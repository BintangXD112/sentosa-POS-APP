import React, { useState, useEffect, useCallback } from "react";
import {
  User,
  Users,
  Lock,
  Palette,
  Store,
  Plus,
  Edit2,
  Trash2,
  X,
  Sun,
  Moon,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useThemeStore, type AccentColor } from "../../store/themeStore";
import { apiRequest } from "../../api/client";
import type { Branch, Role } from "../../types";

type Section =
  | "profile"
  | "store"
  | "users"
  | "promotions"
  | "security"
  | "appearance"
  | "about";

interface ManagedUser {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  branches: Branch[];
}

export const SettingsPage: React.FC<{ initialSection?: Section }> = ({
  initialSection = "profile",
}) => {
  const { user, currentBranch, setCurrentBranch, updateUser } = useAuthStore();
  const {
    colorMode,
    setColorMode,
    accentColor,
    setAccentColor,
    compactMode,
    setCompactMode,
  } = useThemeStore();
  const [activeSection, setActiveSection] = useState<Section>(initialSection);

  // Profile
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [username, setUsername] = useState(user?.username || "");
  const [email, setEmail] = useState(user?.email || "");
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const togglePromotion = async (promo: (typeof promotions)[number]) => {
    setPromoActionId(promo.id);
    try {
      await apiRequest(`/promotions/${promo.id}/status`, {
        method: "PUT",
        body: JSON.stringify({ enabled: !promo.is_active }),
      });
      await fetchPromotions();
    } catch (e: any) {
      setPromoMsg({
        type: "error",
        text: e?.message || "Gagal mengubah status voucher.",
      });
    } finally {
      setPromoActionId(null);
    }
  };

  const deletePromotion = async (promo: (typeof promotions)[number]) => {
    if (!window.confirm(`Hapus voucher ${promo.code}?`)) return;
    setPromoActionId(promo.id);
    try {
      await apiRequest(`/promotions/${promo.id}`, { method: "DELETE" });
      setPromoMsg({ type: "success", text: "Voucher berhasil dihapus." });
      await fetchPromotions();
    } catch (e: any) {
      setPromoMsg({
        type: "error",
        text: e?.message || "Gagal menghapus voucher.",
      });
    } finally {
      setPromoActionId(null);
    }
  };

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setUsername(user.username || "");
      setEmail(user.email || "");
    }
  }, [user]);

  // Business & Branches (Owner)
  const isOwner = user?.role === "owner";
  const canManagePromotions =
    user?.role === "owner" || user?.role === "branch_manager";
  const [bizLoading, setBizLoading] = useState(false);
  const [bizSaving, setBizSaving] = useState(false);
  const [bizMsg, setBizMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [bizName, setBizName] = useState(user?.business_name || "");
  const [bizCurrency, setBizCurrency] = useState("IDR");
  const [bizPhone, setBizPhone] = useState("");
  const [bizAddress, setBizAddress] = useState("");
  const [bizReceiptFooter, setBizReceiptFooter] = useState("");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);
  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [twoFactorMsg, setTwoFactorMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [branchesList, setBranchesList] = useState<Branch[]>([]);

  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const [newBranchData, setNewBranchData] = useState({
    name: "",
    address: "",
    phone: "",
    is_active: true,
  });
  const [branchSaving, setBranchSaving] = useState(false);
  const [branchMsg, setBranchMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [promotions, setPromotions] = useState<
    Array<{
      id: string;
      code: string;
      name: string;
      discount_type: string;
      discount_value: number;
      min_purchase: number;
      is_active: boolean;
    }>
  >([]);
  const [promoForm, setPromoForm] = useState({
    code: "",
    name: "",
    discount_type: "percentage",
    discount_value: "10",
    min_purchase: "0",
  });
  const [promoSaving, setPromoSaving] = useState(false);
  const [promoMsg, setPromoMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [promoActionId, setPromoActionId] = useState<string | null>(null);

  // Users (Owner)
  const [usersList, setUsersList] = useState<ManagedUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [uUsername, setUUsername] = useState("");
  const [uFullName, setUFullName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uRole, setURole] = useState<Role>("cashier");
  const [uIsActive, setUIsActive] = useState(true);
  const [uBranchIds, setUBranchIds] = useState<string[]>([]);
  const [userSaving, setUserSaving] = useState(false);
  const [userMsg, setUserMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Security (Password)
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [passLoading, setPassLoading] = useState(false);
  const [passMsg, setPassMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchBusinessData = useCallback(async () => {
    if (!isOwner) return;
    setBizLoading(true);
    try {
      const data = await apiRequest<{
        business: {
          name: string;
          currency: string;
          phone: string;
          address: string;
          receipt_footer: string;
          two_factor_enabled: boolean;
        };
        branches: Branch[];
      }>("/business");
      if (data.business) {
        setBizName(data.business.name || "");
        setBizCurrency(data.business.currency || "IDR");
        setBizPhone(data.business.phone || "");
        setBizAddress(data.business.address || "");
        setBizReceiptFooter(data.business.receipt_footer || "");
        setTwoFactorEnabled(data.business.two_factor_enabled !== false);
      }
      // Some deployed API versions may omit branches from /business. The owner
      // session already contains the active branches, so use it as a fallback.
      const availableBranches = data.branches?.length
        ? data.branches
        : user?.branches || [];
      setBranchesList(availableBranches);
    } catch (e) {
      // Keep staff branch assignment usable when an older production backend
      // does not expose GET /business yet. Owner login already includes branches.
      setBranchesList(user?.branches || []);
      if (!user?.branches?.length) console.error(e);
    } finally {
      setBizLoading(false);
    }
  }, [isOwner, user]);

  const fetchUsers = useCallback(async () => {
    if (!isOwner) return;
    setUsersLoading(true);
    try {
      const res = await apiRequest<{ users: ManagedUser[] }>("/users");
      setUsersList(res.users || []);
    } catch (e) {
      console.error(e);
    } finally {
      setUsersLoading(false);
    }
  }, [isOwner]);

  const fetchPromotions = useCallback(async () => {
    if (!canManagePromotions) return;
    try {
      const res = await apiRequest<{ promotions: typeof promotions }>(
        "/promotions",
      );
      setPromotions(res.promotions || []);
    } catch (e) {
      console.error(e);
      setPromoMsg({
        type: "error",
        text: "Promo gagal dimuat. Periksa koneksi lalu coba muat ulang halaman.",
      });
    }
  }, [canManagePromotions]);

  useEffect(() => {
    if ((activeSection === "store" || activeSection === "users") && isOwner) {
      fetchBusinessData();
      if (activeSection === "users") fetchUsers();
    }
    if (activeSection === "promotions" && canManagePromotions)
      fetchPromotions();
  }, [
    activeSection,
    isOwner,
    canManagePromotions,
    fetchBusinessData,
    fetchUsers,
    fetchPromotions,
  ]);

  const createPromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    setPromoSaving(true);
    setPromoMsg(null);
    const value = Number(promoForm.discount_value);
    const minimum = Number(promoForm.min_purchase);
    if (
      !Number.isFinite(value) ||
      value <= 0 ||
      (promoForm.discount_type === "percentage" && value > 100) ||
      !Number.isFinite(minimum) ||
      minimum < 0
    ) {
      setPromoMsg({
        type: "error",
        text:
          promoForm.discount_type === "percentage"
            ? "Diskon harus 1–100% dan minimum belanja tidak boleh negatif."
            : "Nominal diskon harus lebih dari 0 dan minimum belanja tidak boleh negatif.",
      });
      setPromoSaving(false);
      return;
    }
    try {
      await apiRequest("/promotions", {
        method: "POST",
        body: JSON.stringify({
          code: promoForm.code.trim(),
          name: promoForm.name.trim(),
          discount_type: promoForm.discount_type,
          discount_value: value,
          min_purchase: minimum,
        }),
      });
      setPromoForm({
        code: "",
        name: "",
        discount_type: "percentage",
        discount_value: "10",
        min_purchase: "0",
      });
      setPromoMsg({ type: "success", text: "Promo berhasil dibuat." });
      fetchPromotions();
    } catch (e: any) {
      setPromoMsg({
        type: "error",
        text: e?.message || "Gagal membuat promo.",
      });
    } finally {
      setPromoSaving(false);
    }
  };

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setUserModalOpen(false);
        setEditingBranch(null);
        setIsAddingBranch(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    if (!fullName.trim() || username.trim().length < 3) {
      setProfileMsg({
        type: "error",
        text: "Nama lengkap wajib diisi dan username minimal 3 karakter.",
      });
      return;
    }
    setProfileLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: any }>(
        "/auth/profile",
        {
          method: "PUT",
          body: JSON.stringify({
            full_name: fullName.trim(),
            username: username.trim(),
            email: email.trim(),
          }),
        },
      );
      if (res.user) updateUser(res.user, res.token);
      setProfileMsg({ type: "success", text: "Profil berhasil diperbarui." });
    } catch (err: any) {
      setProfileMsg({
        type: "error",
        text: err?.message || "Gagal memperbarui profil.",
      });
    } finally {
      setProfileLoading(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setBizMsg(null);
    if (!bizName.trim()) {
      setBizMsg({ type: "error", text: "Nama bisnis wajib diisi." });
      return;
    }
    setBizSaving(true);
    try {
      await apiRequest("/business", {
        method: "PUT",
        body: JSON.stringify({
          name: bizName.trim(),
          currency: bizCurrency.trim() || "IDR",
          phone: bizPhone.trim(),
          address: bizAddress.trim(),
          receipt_footer: bizReceiptFooter.trim(),
        }),
      });
      if (user) updateUser({ ...user, business_name: bizName.trim() });
      setBizMsg({
        type: "success",
        text: "Pengaturan toko berhasil disimpan.",
      });
    } catch (err: any) {
      setBizMsg({
        type: "error",
        text: err?.message || "Gagal menyimpan pengaturan toko.",
      });
    } finally {
      setBizSaving(false);
    }
  };

  const handleToggleTwoFactor = async () => {
    if (!isOwner || twoFactorSaving) return;
    const next = !twoFactorEnabled;
    setTwoFactorSaving(true);
    setTwoFactorMsg(null);
    try {
      await apiRequest("/business/two-factor", {
        method: "PUT",
        body: JSON.stringify({ enabled: next }),
      });
      setTwoFactorEnabled(next);
      setTwoFactorMsg({
        type: "success",
        text: next ? "2FA OTP diaktifkan." : "2FA OTP dinonaktifkan.",
      });
    } catch (err: any) {
      setTwoFactorMsg({
        type: "error",
        text: err?.message || "Gagal mengubah pengaturan 2FA.",
      });
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch || !editingBranch.name.trim()) return;
    setBranchSaving(true);
    setBranchMsg(null);
    try {
      await apiRequest(`/branches/${editingBranch.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editingBranch.name.trim(),
          address: editingBranch.address.trim(),
          phone: editingBranch.phone.trim(),
          is_active: editingBranch.is_active,
        }),
      });
      setBranchesList((prev) =>
        prev.map((b) => (b.id === editingBranch.id ? editingBranch : b)),
      );
      if (currentBranch?.id === editingBranch.id)
        setCurrentBranch(editingBranch);
      setEditingBranch(null);
    } catch (err: any) {
      setBranchMsg({
        type: "error",
        text: err?.message || "Gagal memperbarui cabang.",
      });
    } finally {
      setBranchSaving(false);
    }
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchData.name.trim()) return;
    setBranchSaving(true);
    setBranchMsg(null);
    try {
      const res = await apiRequest<{ branch: Branch }>("/branches", {
        method: "POST",
        body: JSON.stringify(newBranchData),
      });
      setBranchesList((prev) => [...prev, res.branch]);
      if (user)
        updateUser({
          ...user,
          branches: [...(user.branches || []), res.branch],
        });
      setNewBranchData({ name: "", address: "", phone: "", is_active: true });
      setIsAddingBranch(false);
    } catch (err: any) {
      setBranchMsg({
        type: "error",
        text: err?.message || "Gagal membuat cabang baru.",
      });
    } finally {
      setBranchSaving(false);
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserMsg(null);
    if (
      !uFullName.trim() ||
      !uUsername.trim() ||
      (!editingUser && uPassword.length < 6)
    ) {
      setUserMsg({
        type: "error",
        text: "Lengkapi nama, username, dan kata sandi (minimal 6 karakter).",
      });
      return;
    }
    if (!editingUser && uBranchIds.length === 0) {
      setUserMsg({
        type: "error",
        text: "Pilih minimal satu cabang untuk user baru.",
      });
      return;
    }
    setUserSaving(true);
    try {
      if (editingUser) {
        await apiRequest(`/users/${editingUser.id}`, {
          method: "PUT",
          body: JSON.stringify({
            username: uUsername.trim().toLowerCase(),
            full_name: uFullName.trim(),
            email: uEmail.trim(),
            role: uRole,
            password: uPassword || undefined,
            is_active: uIsActive,
            branch_ids: uBranchIds,
          }),
        });
      } else {
        await apiRequest("/users", {
          method: "POST",
          body: JSON.stringify({
            username: uUsername.trim().toLowerCase(),
            full_name: uFullName.trim(),
            email: uEmail.trim(),
            password: uPassword,
            role: uRole,
            branch_ids: uBranchIds,
          }),
        });
      }
      setUserModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      setUserMsg({
        type: "error",
        text: err?.message || "Gagal menyimpan data pengguna.",
      });
    } finally {
      setUserSaving(false);
    }
  };

  const handleDeleteUser = async (u: ManagedUser) => {
    if (u.id === user?.id) return;
    try {
      await apiRequest(`/users/${u.id}`, { method: "DELETE" });
      fetchUsers();
    } catch (e) {
      console.error(e);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass.length < 8 || newPass !== confirmPass) {
      setPassMsg({
        type: "error",
        text: "Kata sandi baru minimal 8 karakter dan harus cocok.",
      });
      return;
    }
    setPassLoading(true);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPass,
          new_password: newPass,
        }),
      });
      setPassMsg({ type: "success", text: "Kata sandi berhasil diperbarui." });
      setCurrentPass("");
      setNewPass("");
      setConfirmPass("");
    } catch (err: any) {
      setPassMsg({
        type: "error",
        text: err?.message || "Gagal memperbarui kata sandi.",
      });
    } finally {
      setPassLoading(false);
    }
  };

  const sections: {
    id: Section;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "profile", label: "Profil Saya", icon: User },
    ...(isOwner
      ? [
          { id: "store" as Section, label: "Toko & Cabang", icon: Store },
          { id: "users" as Section, label: "Manajemen Staf", icon: Users },
        ]
      : []),
    { id: "security", label: "Keamanan", icon: Lock },
    { id: "appearance", label: "Tampilan", icon: Palette },
    { id: "about", label: "Tentang Aplikasi", icon: Info },
  ];

  const renderMessage = (
    msg: { type: "success" | "error"; text: string } | null,
  ) => {
    if (!msg) return null;
    const isErr = msg.type === "error";
    return (
      <div
        role={isErr ? "alert" : "status"}
        className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
          isErr
            ? "bg-[var(--danger-soft)] border-[var(--danger-border)] text-[var(--danger-text)]"
            : "bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]"
        }`}
      >
        {isErr ? (
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>{msg.text}</span>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <header className="border-b border-[var(--line)] pb-4">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          {initialSection === "promotions" && activeSection === "promotions" ? "Diskon & Promo" : "Pengaturan"}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-0.5">
          Kelola akun, cabang, staf, dan preferensi tampilan.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav
          aria-label="Kategori pengaturan"
          className="flex lg:flex-col gap-1 overflow-x-auto pb-1"
        >
          {sections.map((s) => {
            const Icon = s.icon;
            const active = activeSection === s.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveSection(s.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)] border border-transparent"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{s.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="surface-card rounded-xl p-5 sm:p-6">
          {activeSection === "profile" && (
            <form onSubmit={handleSaveProfile} className="space-y-4 max-w-md">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Profil Saya
              </h2>
              {renderMessage(profileMsg)}
              <div>
                <label
                  htmlFor="prof-name"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-username"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Username
                </label>
                <input
                  id="prof-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-field w-full px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="prof-email"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Email
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={profileLoading}
                className="btn-primary px-5 text-xs"
              >
                {profileLoading ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </form>
          )}

          {activeSection === "store" && isOwner && (
            <div className="space-y-8">
              <form
                onSubmit={handleSaveBusiness}
                className="space-y-4 max-w-lg"
              >
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Informasi Bisnis
                </h2>
                {renderMessage(bizMsg)}
                {bizLoading ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Memuat data toko...
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="biz-name"
                          className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                        >
                          Nama Bisnis
                        </label>
                        <input
                          id="biz-name"
                          type="text"
                          value={bizName}
                          onChange={(e) => setBizName(e.target.value)}
                          className="input-field w-full px-3 text-sm"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="biz-phone"
                          className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                        >
                          Telepon
                        </label>
                        <input
                          id="biz-phone"
                          type="text"
                          value={bizPhone}
                          onChange={(e) => setBizPhone(e.target.value)}
                          className="input-field w-full px-3 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="biz-addr"
                        className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                      >
                        Alamat Utama
                      </label>
                      <input
                        id="biz-addr"
                        type="text"
                        value={bizAddress}
                        onChange={(e) => setBizAddress(e.target.value)}
                        className="input-field w-full px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="biz-footer"
                        className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                      >
                        Catatan Kaki Struk
                      </label>
                      <input
                        id="biz-footer"
                        type="text"
                        value={bizReceiptFooter}
                        onChange={(e) => setBizReceiptFooter(e.target.value)}
                        className="input-field w-full px-3 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={bizSaving}
                      className="btn-primary px-5 text-xs"
                    >
                      {bizSaving ? "Menyimpan..." : "Simpan Pengaturan Toko"}
                    </button>
                  </>
                )}
              </form>

              <div className="pt-6 border-t border-[var(--line)] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Daftar Cabang
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsAddingBranch(true)}
                    className="btn-secondary px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Cabang</span>
                  </button>
                </div>

                {renderMessage(branchMsg)}

                <div className="grid gap-3 sm:grid-cols-2">
                  {branchesList.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 surface-inset rounded-lg flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {b.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">
                          {b.address || "Alamat belum diatur"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingBranch(b)}
                        aria-label={`Edit cabang ${b.name}`}
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                      >
                        <Edit2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeSection === "users" && isOwner && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Manajemen Staf
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setUUsername("");
                    setUFullName("");
                    setUEmail("");
                    setUPassword("");
                    setURole("cashier");
                    setUIsActive(true);
                    setUBranchIds(
                      branchesList.filter((b) => b.is_active).map((b) => b.id),
                    );
                    setUserMsg(null);
                    setUserModalOpen(true);
                  }}
                  className="btn-primary px-4 text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Staf</span>
                </button>
              </div>

              {usersLoading ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Memuat daftar staf...
                </p>
              ) : (
                <>
                  {/* Mobile Staff Cards */}
                  <div className="md:hidden space-y-3">
                    {usersList.map((u) => (
                      <div
                        key={u.id}
                        className="p-3.5 surface-inset rounded-lg flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {u.full_name}
                          </p>
                          <p className="text-xs font-mono text-[var(--text-muted)] truncate">
                            {u.username} · {u.role}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUser(u);
                              setUUsername(u.username);
                              setUFullName(u.full_name);
                              setUEmail(u.email);
                              setUPassword("");
                              setURole(u.role);
                              setUIsActive(u.is_active);
                              setUBranchIds(u.branches?.map((b) => b.id) || []);
                              setUserMsg(null);
                              setUserModalOpen(true);
                            }}
                            aria-label={`Edit staf ${u.full_name}`}
                            className="w-11 h-11 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                          >
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          {u.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUser(u)}
                              aria-label={`Hapus staf ${u.full_name}`}
                              className="w-11 h-11 flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Staff Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-xs font-semibold uppercase text-[var(--text-muted)]">
                          <th className="py-2.5 px-3">Nama</th>
                          <th className="py-2.5 px-3">Username</th>
                          <th className="py-2.5 px-3">Peran</th>
                          <th className="py-2.5 px-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line-subtle)]">
                        {usersList.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 px-3 font-semibold text-[var(--text-primary)]">
                              {u.full_name}
                            </td>
                            <td className="py-3 px-3 font-mono text-xs text-[var(--text-secondary)]">
                              {u.username}
                            </td>
                            <td className="py-3 px-3 text-xs">{u.role}</td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(u);
                                  setUUsername(u.username);
                                  setUFullName(u.full_name);
                                  setUEmail(u.email);
                                  setUPassword("");
                                  setURole(u.role);
                                  setUIsActive(u.is_active);
                                  setUBranchIds(
                                    u.branches?.map((b) => b.id) || [],
                                  );
                                  setUserMsg(null);
                                  setUserModalOpen(true);
                                }}
                                aria-label={`Edit staf ${u.full_name}`}
                                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                              >
                                <Edit2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                              {u.id !== user?.id && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u)}
                                  aria-label={`Hapus staf ${u.full_name}`}
                                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                                >
                                  <Trash2
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeSection === "promotions" && canManagePromotions && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Diskon & Promo
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Buat promo lalu masukkan kodenya saat checkout di halaman
                  Kasir.
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Voucher aktif: {promotions.length}/5. Maksimal 5 voucher per
                  toko. Hapus voucher lama sebelum membuat yang baru.
                </p>
              </div>
              {renderMessage(promoMsg)}
              <form
                onSubmit={createPromotion}
                className="grid gap-4 sm:grid-cols-2 max-w-2xl rounded-xl border border-[var(--line)] p-4"
              >
                <div>
                  <label
                    htmlFor="promo-code"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Kode promo
                  </label>
                  <input
                    id="promo-code"
                    required
                    maxLength={40}
                    value={promoForm.code}
                    onChange={(e) =>
                      setPromoForm({
                        ...promoForm,
                        code: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="Contoh: HEMAT10"
                    className="input-field w-full text-sm"
                  />
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Kode yang diketik kasir saat transaksi.
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="promo-name"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Nama promo
                  </label>
                  <input
                    id="promo-name"
                    required
                    value={promoForm.name}
                    onChange={(e) =>
                      setPromoForm({ ...promoForm, name: e.target.value })
                    }
                    placeholder="Contoh: Diskon pelanggan baru"
                    className="input-field w-full text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="promo-type"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Jenis diskon
                  </label>
                  <select
                    id="promo-type"
                    value={promoForm.discount_type}
                    onChange={(e) =>
                      setPromoForm({
                        ...promoForm,
                        discount_type: e.target.value,
                      })
                    }
                    className="input-field w-full text-sm"
                  >
                    <option value="percentage">Persentase (%)</option>
                    <option value="fixed">Potongan nominal (Rp)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="promo-value"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    {promoForm.discount_type === "percentage"
                      ? "Besar diskon (%)"
                      : "Besar potongan (Rp)"}
                  </label>
                  <input
                    id="promo-value"
                    required
                    type="number"
                    min="1"
                    max={
                      promoForm.discount_type === "percentage" ? 100 : undefined
                    }
                    step="1"
                    value={promoForm.discount_value}
                    onChange={(e) =>
                      setPromoForm({
                        ...promoForm,
                        discount_value: e.target.value,
                      })
                    }
                    className="input-field w-full text-sm"
                  />
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {promoForm.discount_type === "percentage"
                      ? "Masukkan angka 1 sampai 100."
                      : "Masukkan nominal Rupiah tanpa titik atau simbol."}
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="promo-minimum"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Minimum belanja (Rp)
                  </label>
                  <input
                    id="promo-minimum"
                    type="number"
                    min="0"
                    step="1"
                    value={promoForm.min_purchase}
                    onChange={(e) =>
                      setPromoForm({
                        ...promoForm,
                        min_purchase: e.target.value,
                      })
                    }
                    className="input-field w-full text-sm"
                  />
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Isi 0 jika promo tidak memiliki minimum belanja.
                  </p>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={promoSaving || promotions.length >= 5}
                    className="btn-primary min-h-11 w-full text-sm"
                  >
                    {promoSaving
                      ? "Menyimpan..."
                      : promotions.length >= 5
                        ? "Batas 5 Voucher Tercapai"
                        : "Simpan Promo"}
                  </button>
                </div>
              </form>
              <div className="divide-y divide-[var(--line)] overflow-hidden rounded-lg border border-[var(--line)]">
                {promotions.length === 0 ? (
                  <p className="p-5 text-sm text-[var(--text-muted)]">
                    Belum ada promo.
                  </p>
                ) : (
                  promotions.map((promo) => (
                    <div
                      key={promo.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div>
                        <p className="font-mono text-sm font-semibold text-[var(--text-primary)]">
                          {promo.code}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {promo.name} ·{" "}
                          {promo.discount_type === "percentage"
                            ? `${promo.discount_value}%`
                            : `Rp ${promo.discount_value.toLocaleString("id-ID")}`}
                        </p>
                        <p className="mt-1 text-xs text-[var(--text-muted)]">
                          Minimum belanja Rp{" "}
                          {promo.min_purchase.toLocaleString("id-ID")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={promoActionId === promo.id}
                          onClick={() => togglePromotion(promo)}
                          className="btn-secondary min-h-9 px-3 text-xs"
                        >
                          {promoActionId === promo.id
                            ? "Memproses..."
                            : promo.is_active
                              ? "Nonaktifkan"
                              : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={promoActionId === promo.id}
                          onClick={() => deletePromotion(promo)}
                          className="btn-secondary min-h-9 px-3 text-xs text-[var(--danger-text)]"
                        >
                          Hapus
                        </button>
                        <span className="text-xs text-[var(--accent-text)]">
                          {promo.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeSection === "security" && (
            <div className="space-y-6 max-w-md">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Ubah Kata Sandi
                </h2>
                {renderMessage(passMsg)}
                <div>
                  <label
                    htmlFor="sec-cur"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Kata Sandi Saat Ini
                  </label>
                  <input
                    id="sec-cur"
                    type="password"
                    required
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className="input-field w-full px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sec-new"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Kata Sandi Baru
                  </label>
                  <input
                    id="sec-new"
                    type="password"
                    required
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="input-field w-full px-3 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sec-conf"
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                  >
                    Konfirmasi Kata Sandi Baru
                  </label>
                  <input
                    id="sec-conf"
                    type="password"
                    required
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="input-field w-full px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={passLoading}
                  className="btn-primary px-5 text-xs"
                >
                  {passLoading ? "Memperbarui..." : "Perbarui Kata Sandi"}
                </button>
              </form>

              {isOwner && (
                <div className="pt-5 border-t border-[var(--line)] space-y-3">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Verifikasi Dua Faktor (2FA OTP)
                  </h3>
                  {renderMessage(twoFactorMsg)}
                  <div className="p-4 surface-inset rounded-lg flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        Wajibkan OTP Email untuk Perangkat Baru
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Berlaku untuk seluruh staf bisnis.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={twoFactorEnabled}
                      disabled={twoFactorSaving}
                      onClick={handleToggleTwoFactor}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                        twoFactorEnabled
                          ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                          : "bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--line)]"
                      }`}
                    >
                      {twoFactorEnabled ? "Aktif" : "Nonaktif"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeSection === "appearance" && (
            <div className="space-y-6 max-w-lg">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Tampilan &amp; Kenyamanan
              </h2>

              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Mode Warna
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    aria-pressed={colorMode === "light"}
                    onClick={() => setColorMode("light")}
                    className={`min-h-[48px] px-4 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                      colorMode === "light"
                        ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                        : "bg-[var(--surface-1)] border-[var(--line)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Sun className="w-4 h-4" aria-hidden="true" />
                    <span>Terang (Warm Paper)</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={colorMode === "dark"}
                    onClick={() => setColorMode("dark")}
                    className={`min-h-[48px] px-4 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
                      colorMode === "dark"
                        ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                        : "bg-[var(--surface-1)] border-[var(--line)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Moon className="w-4 h-4" aria-hidden="true" />
                    <span>Gelap (Obsidian)</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                  Warna Aksen
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    ["emerald", "blue", "violet", "amber"] as AccentColor[]
                  ).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={accentColor === c}
                      onClick={() => setAccentColor(c)}
                      className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold capitalize ${
                        accentColor === c
                          ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]"
                          : "bg-[var(--surface-1)] border-[var(--line)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 surface-inset rounded-lg flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Mode Padat (Compact)
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Mengurangi padding tabel untuk layar kecil.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={compactMode}
                  onClick={() => setCompactMode(!compactMode)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold border ${
                    compactMode
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                      : "bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--line)]"
                  }`}
                >
                  {compactMode ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            </div>
          )}

          {activeSection === "about" && (
            <div className="space-y-3 max-w-md text-sm text-[var(--text-secondary)]">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Tentang Sentosa POS
              </h2>
              <p>Sistem kasir dan manajemen stok multi-cabang berbasis web.</p>
              <p className="text-xs font-mono text-[var(--text-muted)]">
                Stack: React + Vite + Go Fiber + PostgreSQL
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Branch Modal */}
      {(isAddingBranch || editingBranch) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="branch-modal-title"
          onClick={() => {
            setIsAddingBranch(false);
            setEditingBranch(null);
          }}
        >
          <form
            onSubmit={editingBranch ? handleSaveBranch : handleCreateBranch}
            className="surface-card rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="branch-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {editingBranch ? "Edit Cabang" : "Tambah Cabang Baru"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsAddingBranch(false);
                  setEditingBranch(null);
                }}
                aria-label="Tutup form cabang"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label
                htmlFor="br-name"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
              >
                Nama Cabang
              </label>
              <input
                id="br-name"
                type="text"
                required
                value={editingBranch ? editingBranch.name : newBranchData.name}
                onChange={(e) =>
                  editingBranch
                    ? setEditingBranch({
                        ...editingBranch,
                        name: e.target.value,
                      })
                    : setNewBranchData({
                        ...newBranchData,
                        name: e.target.value,
                      })
                }
                className="input-field w-full px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="br-addr"
                className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
              >
                Alamat
              </label>
              <input
                id="br-addr"
                type="text"
                value={
                  editingBranch ? editingBranch.address : newBranchData.address
                }
                onChange={(e) =>
                  editingBranch
                    ? setEditingBranch({
                        ...editingBranch,
                        address: e.target.value,
                      })
                    : setNewBranchData({
                        ...newBranchData,
                        address: e.target.value,
                      })
                }
                className="input-field w-full px-3 text-sm"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddingBranch(false);
                  setEditingBranch(null);
                }}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={branchSaving}
                className="btn-primary flex-1 text-xs"
              >
                {branchSaving ? "Menyimpan..." : "Simpan Cabang"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* User Modal */}
      {userModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
          onClick={() => setUserModalOpen(false)}
        >
          <form
            onSubmit={handleSaveUser}
            className="surface-card rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="user-modal-title"
                className="text-base font-bold text-[var(--text-primary)]"
              >
                {editingUser ? "Edit Staf" : "Tambah Staf Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                aria-label="Tutup form staf"
                className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {renderMessage(userMsg)}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="usr-fullname"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="usr-fullname"
                  type="text"
                  required
                  value={uFullName}
                  onChange={(e) => setUFullName(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="usr-username"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Username
                </label>
                <input
                  id="usr-username"
                  type="text"
                  required
                  value={uUsername}
                  onChange={(e) => setUUsername(e.target.value)}
                  className="input-field w-full px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label
                  htmlFor="usr-email"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Email
                </label>
                <input
                  id="usr-email"
                  type="email"
                  value={uEmail}
                  onChange={(e) => setUEmail(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="usr-role"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  Peran
                </label>
                <select
                  id="usr-role"
                  value={uRole}
                  onChange={(e) => setURole(e.target.value as Role)}
                  className="input-field w-full px-3 text-sm"
                >
                  <option value="cashier">Kasir</option>
                  <option value="inventory_staff">Staf Gudang</option>
                  <option value="branch_manager">Branch Manager</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="usr-pass"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1"
                >
                  {editingUser ? "Kata Sandi Baru (Opsional)" : "Kata Sandi"}
                </label>
                <input
                  id="usr-pass"
                  type="password"
                  required={!editingUser}
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  className="input-field w-full px-3 text-sm"
                />
              </div>
              <fieldset className="space-y-2">
                <legend className="block text-xs font-semibold text-[var(--text-primary)]">
                  Assign Cabang{" "}
                  {editingUser ? "(opsional untuk diubah)" : "(wajib)"}
                </legend>
                {branchesList.filter((branch) => branch.is_active).length ===
                0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Belum ada cabang aktif.
                  </p>
                ) : (
                  <div className="space-y-2 rounded-lg border border-[var(--line)] p-3">
                    {branchesList
                      .filter((branch) => branch.is_active)
                      .map((branch) => (
                        <label
                          key={branch.id}
                          className="flex min-h-11 items-center gap-2 text-sm text-[var(--text-primary)]"
                        >
                          <input
                            type="checkbox"
                            checked={uBranchIds.includes(branch.id)}
                            onChange={(e) => {
                              setUBranchIds((current) =>
                                e.target.checked
                                  ? [...current, branch.id]
                                  : current.filter((id) => id !== branch.id),
                              );
                            }}
                            className="h-4 w-4 accent-[var(--accent)]"
                          />
                          <span>{branch.name}</span>
                        </label>
                      ))}
                  </div>
                )}
                {editingUser && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Biarkan pilihan seperti semula jika assignment cabang tidak
                    ingin diubah.
                  </p>
                )}
              </fieldset>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="btn-secondary flex-1 text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={userSaving}
                className="btn-primary flex-1 text-xs"
              >
                {userSaving ? "Menyimpan..." : "Simpan Staf"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
