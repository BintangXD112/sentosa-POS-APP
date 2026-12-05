# Sentosa POS - Feature Progress Tracker

Dokumen ini menjadi sumber status implementasi fitur, hasil verifikasi, dan sinkronisasi database.

Status: `[x]` selesai dan terverifikasi, `[~]` sebagian/berjalan, `[ ]` belum dikerjakan.

Terakhir diperbarui: 2026-12-06

## Ringkasan Status

| Area | Status | Testing | Migration/DB |
|---|---:|---|---|
| Autentikasi, JWT, role access | [x] | Build/lint sebelumnya | Sudah ada |
| Multi-cabang dan branch scoping | [x] | Backend test | Sudah ada |
| POS dan checkout idempotent | [x] | Backend/frontend build | Sudah ada |
| Pembayaran tunai, transfer, debit, QRIS simulasi | [x] | Frontend build | Sudah ada |
| Riwayat transaksi dan void | [x] | Frontend build | Sudah ada |
| Inventaris dan mutasi stok | [x] | Backend/frontend build | Sudah ada |
| Supplier dan restock | [x] | Backend/frontend build | Sudah ada |
| Dashboard dan laporan penjualan | [x] | Frontend build | Sudah ada |
| Audit log | [x] | Frontend build | Sudah ada |
| 2FA dan trusted device | [x] | Build sebelumnya | Migration 004/005 sudah diterapkan |
| Shift kasir dan rekonsiliasi kas | [x] | `go test ./...`, frontend build | Migration 006 sudah diterapkan |
| Refund dan retur barang | [x] | Refund penuh + retur item per baris, backend/frontend build+lints berhasil | Migration 007 dan 012 sudah diterapkan |
| Purchase order | [x] | Backend `go test ./...`, frontend build/lint berhasil | Migration 008 sudah diterapkan |
| Transfer stok antar-cabang | [x] | Backend `go test ./...`, frontend build/lint berhasil | Memakai tabel `stock_transfers` yang sudah ada |
| Stock opname | [x] | Backend `go test ./...`, frontend build/lint berhasil | Migration 009 sudah diterapkan |
| Customer/member dan loyalty | [x] | Backend/frontend build+lints berhasil | Migration 010 sudah diterapkan |
| Promo, diskon, dan pricing rules | [x] | Backend/frontend build+lints berhasil | Migration 011 sudah diterapkan |
| HPP, margin, dan laporan laba rugi | [x] | Backend/frontend build+lints berhasil | Tidak membutuhkan migration baru; memakai `cost_price` |
| Notifikasi stok/approval | [x] | Backend `go test ./...`, frontend build berhasil | Tidak membutuhkan migration baru |
| Integrasi barcode/printer thermal | [~] | Scanner keyboard dan browser print sudah didukung; uji perangkat fisik belum | Tidak membutuhkan migration |
| Mode offline dan sinkronisasi | [~] | Checkout queue lokal + retry online dan build/lint berhasil; uji jaringan nyata belum | Tidak membutuhkan migration |

## Verifikasi Terakhir

- Backend: `go test ./...` berhasil.
- Frontend: `npm run build` berhasil.
- Frontend lint: berhasil dengan warning lint yang sudah ada pada beberapa `useEffect`.
- Database: koneksi PostgreSQL berhasil.
- Migration diterapkan: `004_two_factor_settings.sql`, `006_cashier_shifts.sql`, `007_refunds.sql`, `008_purchase_orders.sql`, `009_stock_opnames.sql`, `010_customers_loyalty.sql`, `011_promotions.sql`, `012_partial_returns.sql`.
- Refund/retur: refund penuh dan retur item per baris sudah tersedia dengan alasan, pengembalian stok, UI, serta audit log.
- Purchase order: API draft, approval, penerimaan, penambahan stok, inventory movement, dan UI PO sudah ditambahkan.
- Migration lain yang tercatat sudah dilewati oleh migrator karena sudah diterapkan.

## Sisa Verifikasi / Pekerjaan

1. Uji fisik barcode scanner dan printer thermal.
2. Uji jaringan putus/sambung untuk antrean offline.

Prosedur rinci: [HARDWARE_AND_OFFLINE_TEST_CHECKLIST.md](HARDWARE_AND_OFFLINE_TEST_CHECKLIST.md)

Setiap perubahan wajib memperbarui tabel status, hasil testing, dan migration terkait di file ini.
