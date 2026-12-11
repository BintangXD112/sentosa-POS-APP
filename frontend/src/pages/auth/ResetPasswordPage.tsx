import React, { useState, useEffect } from "react";
import {
  Store,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

export const ResetPasswordPage: React.FC = () => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "verifying" | "form" | "success" | "error"
  >("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("token");
    if (!t) {
      setStatus("error");
      setMessage(
        "Token reset kata sandi tidak ditemukan. Silakan minta tautan baru.",
      );
      return;
    }

    setToken(t);

    const verifyToken = async () => {
      try {
        const res = await fetch(
          `/api/v1/auth/verify-reset-token?token=${encodeURIComponent(t)}`,
        );
        const data = await res.json();
        if (!res.ok || !data.valid) {
          setStatus("error");
          setMessage(
            data.error ||
              "Tautan reset kata sandi sudah tidak valid atau kedaluwarsa.",
          );
        } else {
          setStatus("form");
        }
      } catch (err: any) {
        setStatus("error");
        setMessage(
          err.message || "Gagal memverifikasi tautan reset kata sandi.",
        );
      }
    };

    verifyToken();
  }, []);

  const strength = (() => {
    if (password.length === 0) return 0;
    let s = 0;
    if (password.length >= 8) s++;
    if (/[A-Z]/.test(password)) s++;
    if (/[0-9]/.test(password)) s++;
    if (/[^A-Za-z0-9]/.test(password)) s++;
    return s;
  })();

  const strengthLabel = ["", "Lemah", "Cukup", "Kuat", "Sangat Kuat"][strength];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setMessage("Kata sandi minimal 8 karakter.");
      return;
    }
    if (password !== confirm) {
      setMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mereset kata sandi.");
      setStatus("success");
      setMessage(data.message || "Kata sandi Anda berhasil diperbarui.");
    } catch (err: any) {
      setStatus("error");
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen min-h-screen bg-[var(--app-bg)] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
              Sentosa POS
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Atur Ulang Kata Sandi
            </p>
          </div>
        </div>

        <div className="surface-card rounded-xl p-6">
          {status === "verifying" && (
            <div className="flex flex-col items-center text-center gap-3 py-6">
              <Loader2
                className="w-6 h-6 text-[var(--accent-text)] animate-spin"
                aria-hidden="true"
              />
              <div>
                <h2 className="text-sm font-bold text-[var(--text-primary)] mb-1">
                  Memeriksa Tautan...
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Memverifikasi keabsahan token keamanan.
                </p>
              </div>
            </div>
          )}

          {status === "success" && (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <div className="w-11 h-11 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
                  Kata Sandi Diperbarui
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {message}
                </p>
              </div>
              <a
                href="/"
                className="btn-primary w-full text-sm flex items-center justify-center"
              >
                Masuk dengan Kata Sandi Baru
              </a>
            </div>
          )}

          {status === "error" && (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <div className="w-11 h-11 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] flex items-center justify-center text-[var(--danger-text)]">
                <AlertCircle className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
                  Tautan Tidak Berlaku
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {message}
                </p>
              </div>
              <a
                href="/"
                className="btn-primary w-full text-sm flex items-center justify-center"
              >
                Kembali ke Halaman Login
              </a>
            </div>
          )}

          {status === "form" && (
            <>
              <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
                Buat Kata Sandi Baru
              </h2>
              <p className="text-xs text-[var(--text-muted)] mb-4">
                Gunakan kombinasi minimal 8 karakter.
              </p>

              {message && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs"
                >
                  {message}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                    htmlFor="new-password"
                  >
                    Kata Sandi Baru
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="new-password"
                      type={showPass ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 8 karakter"
                      className="input-field w-full pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={
                        showPass ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showPass ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="flex gap-1">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${
                              i <= strength
                                ? "bg-[var(--accent)]"
                                : "bg-[var(--surface-3)]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                        Kekuatan: {strengthLabel}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                    htmlFor="confirm-password"
                  >
                    Ulangi Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="confirm-password"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="Ketik ulang kata sandi"
                      className="input-field w-full pl-10 pr-11 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={
                        showConfirm
                          ? "Sembunyikan konfirmasi kata sandi"
                          : "Lihat konfirmasi kata sandi"
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      {showConfirm ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {confirm && password !== confirm && (
                    <p className="mt-1 text-xs text-[var(--danger-text)]">
                      Kata sandi tidak cocok.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full text-sm"
                >
                  {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
};
