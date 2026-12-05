# AGENTS.md — Sentosa POS

Panduan ringkas proyek **Sentosa POS** (Multi-Branch Web Point of Sale) untuk Codex dan agen coding lainnya.

## Ringkasan Arsitektur

- **Backend**: Go + Fiber v2 + PostgreSQL (`pgxpool`) di `backend/`
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand di `frontend/`
- **Deployment**: Vercel (`vercel.json` mengarahkan `/api/(.*)` ke service `backend` dan `/(.*)` ke service `frontend`). Standalone binary Go juga menyematkan build frontend via `//go:embed dist/*` di `backend/cmd/server/main.go` (folder `backend/cmd/server/dist/` harus tetap ada agar `go build` tidak gagal).

## Struktur Folder

### Backend (`backend/`)
- `cmd/server/main.go`: Entrypoint HTTP server Fiber, middleware CORS/Auth/Branch, dan registrasi seluruh route `/api/v1`.
- `cmd/migrate/main.go`: Runner migrasi SQL. **Penting:** jangan ubah nama file di `backend/migrations/*.sql` karena nama file dicatat langsung ke tabel `schema_migrations`.
- `cmd/seed/main.go`: Seed data awal (bisnis, cabang, user default, kategori, unit, produk).
- `internal/auth/jwt.go`: Pembuatan dan parsing JWT.
- `internal/database/`: Koneksi PostgreSQL (`db.go`) dan pencatatan audit (`audit.go`).
- `internal/middleware/auth.go`: `AuthRequired`, `RequireRoles`, `ValidateBranchAccess`.
- `internal/models/branch.go`: Struct bersama lintas package (`BranchResponse`).
- `internal/handlers/`: Dipisah per domain:
  - `auth/`: `auth.go`, `two_factor.go`, `password_reset.go`, `change_password.go`
  - `pos/`: `checkout.go`, `sales.go`, `qris.go`
  - `inventory/`: `products.go`, `inventory.go`, `suppliers.go`
  - `business/`: `business.go`
  - `users/`: `users.go`
  - `reports/`: `reports.go`
  - `audit/`: `audit_logs.go`

### Frontend (`frontend/src/`)
- `App.tsx`: Root router berbasis tab (`dashboard`, `pos`, `inventory`, `suppliers`, `sales`, `reports`, `audit-logs`, `settings`) dan alur autentikasi.
- `api/client.ts`: Wrapper `fetch` ke `/api/v1` yang otomatis menyisipkan `Authorization: Bearer <token>` dan `X-Branch-ID`.
- `store/`: `authStore.ts` (sesi, token, cabang aktif), `cartStore.ts` (keranjang POS), `themeStore.ts` (mode terang/gelap, aksen warna, mode padat).
- `components/layout/Sidebar.tsx`: Sidebar desktop collapsible + `MobileTopBar` + drawer mobile.
- `pages/`: Dipisah per domain:
  - `auth/`: `LoginPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`
  - `dashboard/`: `DashboardPage.tsx`
  - `pos/`: `PosPage.tsx`
  - `sales/`: `SalesHistoryPage.tsx`
  - `inventory/`: `InventoryPage.tsx`
  - `suppliers/`: `SuppliersPage.tsx`
  - `reports/`: `ReportsPage.tsx`
  - `audit/`: `AuditLogsPage.tsx`
  - `settings/`: `SettingsPage.tsx`
- `types/index.ts`: Definisi TypeScript model domain.
- `utils/pdfExport.ts`: Generator cetak PDF berbasis window print.
- `index.css`: Design tokens CSS (Light & Dark mode) dan utilitas dasar.

## Aturan Desain & UI/UX

- **Arah Visual**: *Warm Retail Paper* (terang default `#f6f4ef` / `#ffffff`, mode gelap `#121316` / `#1a1c20`, aksen `#047857` terang / `#10b981` gelap).
- **Tipografi**: `Instrument Sans` untuk UI + `IBM Plex Mono` untuk angka mata uang, SKU, dan struk (`tabular-nums`).
- **Aksesibilitas & Mobile**:
  - Target sentuh minimal `44px`, `:focus-visible` kontras tinggi, modal dan drawer wajib bisa ditutup dengan `Escape`.
  - `.input-field` menggunakan `16px` di mobile untuk mencegah auto-zoom iOS Safari.
  - Halaman tabel (`SalesHistoryPage`, `InventoryPage`, `AuditLogsPage`, daftar staf di `SettingsPage`) menyediakan tampilan kartu khusus mobile (`md:hidden`) dan tabel di desktop (`hidden md:block`).
  - Hindari em dash (`—`) pada teks UI dan hindari metrik/data palsu.

## Batasan Role, Auth & API Penting

- **Role yang tersedia**: `owner`, `branch_manager`, `cashier`, `inventory_staff`.
- **Branch Scoping**: Endpoint di grup `branchScoped` memerlukan header `X-Branch-ID` (otomatis dikirim oleh `apiRequest` dari `authStore.currentBranch`).
- **Reports Guard**: `GET /api/v1/reports/summary` hanya boleh dipanggil oleh `owner` dan `branch_manager`. Untuk `cashier`, `DashboardPage.tsx` menghitung ringkasan dari `GET /api/v1/sales?limit=100` agar tidak memicu `403 Forbidden`.
- **Checkout Idempotency**: `POST /api/v1/checkout` wajib menyertakan `idempotency_key` (UUID).
- **2FA & Trusted Device**: Login mengirim `X-Device-Token` (`localStorage: sentosa_device_token`). Bila `require_2fa` aktif pada bisnis dan perangkat belum tepercaya, user diarahkan ke input OTP 6 digit (`/auth/verify-2fa`, `/auth/resend-2fa`).
- **Simulasi QRIS**: `POST /api/v1/qris/session` menghasilkan URL konfirmasi yang di-polling via `GET /api/v1/qris/status/:id`; halaman konfirmasi publik tersedia di `GET /api/v1/qris/confirm/:id` dan `POST /api/v1/qris/pay/:id`.

## Environment Variables (`backend/.env`)

Lihat `backend/.env.example`:
- Wajib: `DATABASE_URL`, `JWT_SECRET`
- Opsional / Email & Server: `PORT` (default `8080`), `APP_ENV`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `FRONTEND_URL`, `QRIS_HOST`, `NO_BROWSER`

## Perintah Build & Verifikasi

```powershell
# Frontend (di Windows PowerShell jika npm.ps1 diblokir, gunakan cmd /c)
cd frontend
cmd /c "npm run build && npm run lint"

# Backend
cd backend
go build ./...
go vet ./...
```

## Konvensi Git

- Branch aktif pengembangan saat ini: `v0/dashboard-otp-fix`, dan branch utama produksi: `master`.
- Saat diminta push dan sinkronisasi, pastikan perubahan diverifikasi build/lint lalu di-merge ke `master` dan di-push ke keduanya.
