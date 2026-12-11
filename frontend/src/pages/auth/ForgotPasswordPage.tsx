import React, { useState } from "react";
import {
  Store,
  Mail,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface ForgotPasswordPageProps {
  onBack: () => void;
}

export const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({
  onBack,
}) => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Terjadi kesalahan sistem.");
      setSent(true);
    } catch (err: any) {
      setError(err.message);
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
              Pemulihan Akses Akun
            </p>
          </div>
        </div>

        <div className="surface-card rounded-xl p-6">
          {sent ? (
            <div className="flex flex-col items-center text-center gap-4 py-2">
              <div className="w-11 h-11 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)]">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)] mb-1.5">
                  Tautan Reset Terkirim
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Jika email{" "}
                  <strong className="font-mono text-[var(--text-primary)]">
                    {email}
                  </strong>{" "}
                  terdaftar, petunjuk pengaturan ulang kata sandi telah dikirim.
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-2 font-mono">
                  Tautan berlaku selama 1 jam.
                </p>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="btn-secondary w-full text-xs flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Halaman Login</span>
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Login</span>
              </button>

              <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
                Lupa Kata Sandi
              </h2>
              <p className="text-xs text-[var(--text-muted)] mb-4 leading-relaxed">
                Masukkan email akun Anda untuk menerima tautan pengaturan ulang
                kata sandi.
              </p>

              {error && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-lg bg-[var(--danger-soft)] border border-[var(--danger-border)] text-[var(--danger-text)] text-xs flex items-start gap-2"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                    htmlFor="forgot-email"
                  >
                    Alamat Email Terdaftar
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@perusahaan.com"
                      className="input-field w-full pl-10 pr-3 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-primary w-full text-sm"
                >
                  {loading ? "Mengirim..." : "Kirim Tautan Reset"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
};
