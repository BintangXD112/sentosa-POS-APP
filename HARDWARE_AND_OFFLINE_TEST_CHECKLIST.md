# Sentosa POS - Hardware & Offline Test Checklist

Checklist ini dipakai saat aplikasi dijalankan di perangkat toko. Status diisi setelah pengujian nyata.

## Barcode Scanner USB

- [ ] Scanner terdeteksi sebagai keyboard oleh Windows.
- [ ] Fokuskan kursor ke pencarian POS.
- [ ] Scan barcode produk yang aktif dan memiliki stok.
- [ ] Pastikan produk yang cocok muncul.
- [ ] Tekan Enter dari scanner dan pastikan satu unit masuk keranjang.
- [ ] Scan barcode yang sama beberapa kali dan pastikan quantity bertambah sesuai jumlah scan.
- [ ] Scan barcode produk tanpa stok dan pastikan tidak masuk keranjang.

## Printer Thermal

- [ ] Jadikan printer thermal sebagai printer default Windows.
- [ ] Selesaikan transaksi tunai percobaan.
- [ ] Tekan `Cetak Ulang Struk`.
- [ ] Pastikan ukuran kertas dan pemotongan struk sesuai printer.
- [ ] Pastikan karakter Rupiah, nama produk, total, pembayaran, dan kembalian tercetak.
- [ ] Uji ulang pada printer 58 mm dan 80 mm jika keduanya digunakan.

## Offline Checkout

- [ ] Login dan buka halaman POS saat online.
- [ ] Putuskan koneksi jaringan setelah katalog termuat.
- [ ] Masukkan produk ke keranjang dan lakukan checkout.
- [ ] Pastikan pesan transaksi disimpan untuk sinkronisasi muncul.
- [ ] Pastikan jumlah antrean offline tampil di panel POS.
- [ ] Sambungkan kembali jaringan.
- [ ] Pastikan antrean terkirim otomatis dan jumlah antrean kembali nol.
- [ ] Pastikan hanya satu transaksi tercatat di riwayat, memanfaatkan idempotency key.
- [ ] Uji refresh halaman sebelum koneksi kembali dan pastikan antrean localStorage tetap ada.

Tanggal pengujian: ____________________

Tester: ______________________________

Hasil/catatan: ____________________________________________________________
