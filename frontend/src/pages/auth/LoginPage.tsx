import React, { useState, useEffect } from "react";
import {
  Store,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Clock,
  X,
  AlertCircle,
  Sun,
  Moon,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useThemeStore } from "../../store/themeStore";

interface LoginPageProps {
  onForgotPassword: () => void;
}

async function getStableDeviceToken(): Promise<string> {
  const fingerprint = [
    navigator.userAgent,
    navigator.platform,
    navigator.language,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    window.screen.width,
    window.screen.height,
    window.devicePixelRatio,
    navigator.hardwareConcurrency || "",
    navigator.maxTouchPoints || "",
  ].join("|");
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(fingerprint),
    );
    return `fp-${Array.from(new Uint8Array(digest))
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")}`;
  }
  let hash = 0;
  for (let i = 0; i < fingerprint.length; i += 1)
    hash = ((hash << 5) - hash + fingerprint.charCodeAt(i)) | 0;
  return `fp-${Math.abs(hash).toString(36)}-${fingerprint.length.toString(36)}`;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onForgotPassword }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState(true);

  const [is2FA, setIs2FA] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [verifying2FA, setVerifying2FA] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  const { setAuth, sessionExpiredReason, setSessionExpiredReason } =
    useAuthStore();
  const { colorMode, toggleColorMode } = useThemeStore();

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((c) => c - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Username dan kata sandi wajib diisi.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const storedDeviceToken = await getStableDeviceToken();
      localStorage.setItem("sentosa_device_token", storedDeviceToken);

      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Device-Token": storedDeviceToken,
        },
        body: JSON.stringify({
          username: username.trim(),
          password,
          device_token: storedDeviceToken,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Username atau kata sandi salah.");

      if (data.require_2fa) {
        setChallengeToken(data.challenge_token);
        setMaskedEmail(data.masked_email || "email Anda");
        setIs2FA(true);
        setOtpCode("");
        setResendCooldown(60);
      } else {
        setAuth(data.token, data.user, rememberMe);
      }
    } catch (err: any) {
      setError(err.message || "Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode || otpCode.trim().length !== 6) {
      setError("Masukkan kode verifikasi 6 digit lengkap.");
      return;
    }

    setVerifying2FA(true);
    setError(null);
    try {
      const userAgentDesc = navigator.userAgent.includes("Windows")
        ? "Windows PC"
        : navigator.userAgent.includes("Macintosh")
          ? "Mac"
          : navigator.userAgent.includes("Android")
            ? "Android Phone"
            : navigator.userAgent.includes("iPhone")
              ? "iPhone"
              : "Browser Web";
      const deviceToken = await getStableDeviceToken();

      const res = await fetch("/api/v1/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challenge_token: challengeToken,
          code: otpCode.trim(),
          trust_device: trustDevice,
          device_token: deviceToken,
          device_name: userAgentDesc,
        }),
      });

      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Kode verifikasi tidak valid.");

      if (data.device_token) {
        localStorage.setItem(
          "sentosa_device_token",
          data.device_token || deviceToken,
        );
      }

      setAuth(data.token, data.user, trustDevice);
    } catch (err: any) {
      setError(err.message || "Verifikasi gagal.");
    } finally {
      setVerifying2FA(false);
    }
  };

  const handleResendCode = async () => {
    if (resendCooldown > 0 || !challengeToken) return;
    setResendingCode(true);
    setError(null);
    setResendNotice(null);
    try {
      const res = await fetch("/api/v1/auth/resend-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge_token: challengeToken }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim ulang kode");

      setResendNotice("Kode verifikasi baru telah dikirim ke email Anda.");
      setResendCooldown(60);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setResendingCode(false);
    }
  };

  return (
    <main className="auth-screen min-h-screen bg-[var(--app-bg)] flex flex-col justify-center items-center p-4 relative">
      <div className="absolute top-4 right-4">
        <button
          type="button"
          onClick={toggleColorMode}
          aria-label={
            colorMode === "light"
              ? "Aktifkan mode gelap"
              : "Aktifkan mode terang"
          }
          className="btn-secondary px-3 flex items-center gap-2 text-xs"
        >
          {colorMode === "light" ? (
            <>
              <Moon className="w-4 h-4" aria-hidden="true" />
              <span>Gelap</span>
            </>
          ) : (
            <>
              <Sun className="w-4 h-4" aria-hidden="true" />
              <span>Terang</span>
            </>
          )}
        </button>
      </div>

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
              Sistem Kasir &amp; Inventaris Multi-Cabang
            </p>
          </div>
        </div>

        {is2FA ? (
          <div className="surface-card rounded-xl p-6">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Verifikasi Dua Faktor
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Perangkat baru terdeteksi
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-4">
              Masukkan kode 6 digit yang dikirim ke{" "}
              <strong className="text-[var(--text-primary)] font-mono">
                {maskedEmail}
              </strong>
              .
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

            {resendNotice && (
              <div
                role="status"
                className="mb-4 p-3 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs flex items-start gap-2"
              >
                <CheckCircle2
                  className="w-4 h-4 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{resendNotice}</span>
              </div>
            )}

            <form onSubmit={handleVerify2FA} className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                  htmlFor="2fa-code-input"
                >
                  Kode Verifikasi 6 Digit
                </label>
                <input
                  id="2fa-code-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/[^0-9]/g, ""))
                  }
                  placeholder="000000"
                  className="input-field w-full text-center tracking-[0.5em] text-xl font-bold font-mono px-3"
                />
              </div>

              <div className="p-3 surface-inset rounded-lg flex items-start gap-2.5">
                <input
                  id="trust-device-check"
                  type="checkbox"
                  checked={trustDevice}
                  onChange={(e) => setTrustDevice(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[var(--accent)]"
                />
                <label
                  htmlFor="trust-device-check"
                  className="text-xs text-[var(--text-secondary)] leading-snug"
                >
                  <span className="font-semibold text-[var(--text-primary)] block">
                    Ingat perangkat ini selama 30 hari
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Tidak perlu memasukkan kode OTP lagi di browser ini.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={verifying2FA || otpCode.length !== 6}
                className="btn-primary w-full text-sm flex items-center justify-center gap-2"
              >
                {verifying2FA ? "Memverifikasi..." : "Verifikasi & Masuk"}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-[var(--line-subtle)] flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setIs2FA(false);
                  setError(null);
                }}
                className="min-h-[44px] px-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ganti Akun</span>
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || resendingCode}
                onClick={handleResendCode}
                className="min-h-[44px] px-2 text-[var(--accent-text)] disabled:text-[var(--text-muted)] flex items-center gap-1.5 font-semibold"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${resendingCode ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>
                  {resendCooldown > 0
                    ? `Kirim ulang (${resendCooldown}s)`
                    : "Kirim Ulang Kode"}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="surface-card rounded-xl p-6">
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">
              Masuk ke Akun
            </h2>
            <p className="text-xs text-[var(--text-muted)] mb-5">
              Gunakan username atau email terdaftar Anda.
            </p>

            {sessionExpiredReason && (
              <div
                role="status"
                className="mb-4 p-3 rounded-lg bg-[var(--warning-soft)] border border-[var(--warning-border)] text-[var(--warning-text)] text-xs flex items-start gap-2"
              >
                <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex-1 min-w-0">
                  <span className="font-semibold block">Sesi Berakhir</span>
                  <span className="leading-relaxed">
                    {sessionExpiredReason}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSessionExpiredReason(null)}
                  aria-label="Tutup pemberitahuan sesi"
                  className="p-1 rounded hover:bg-black/10"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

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

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                  htmlFor="login-username"
                >
                  Username
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    autoFocus
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: cashier"
                    className="input-field w-full pl-10 pr-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    className="block text-xs font-semibold text-[var(--text-primary)]"
                    htmlFor="login-password"
                  >
                    Kata Sandi
                  </label>
                  <button
                    type="button"
                    onClick={onForgotPassword}
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline py-1"
                  >
                    Lupa kata sandi?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="input-field w-full pl-10 pr-11 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? "Sembunyikan kata sandi"
                        : "Lihat kata sandi"
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <input
                  id="remember-me-check"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent)]"
                />
                <label
                  htmlFor="remember-me-check"
                  className="text-xs text-[var(--text-secondary)]"
                >
                  Tetap masuk di perangkat ini
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full text-sm flex items-center justify-center"
              >
                {loading ? "Memproses..." : "Masuk ke Kasir"}
              </button>
            </form>
          </div>
        )}
      </div>
    </main>
  );
};
