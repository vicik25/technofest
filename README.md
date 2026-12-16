# FINDENEER

Marketplace kuliner UMKM + POS foodcourt: pembayaran manual (tunai, QRIS, transfer)
yang dikonfirmasi toko, nomor antrean harian, pesan cepat, laporan HPP, modul admin,
dan notifikasi. Frontend **vanilla HTML/CSS/JS** tanpa build step; backend memakai
**Supabase** (Postgres + Auth + Storage + Realtime).

## Struktur folder

- `frontend/`: aplikasi web (clean URL routing, view per peran, mode demo & live).
- `backend/`: SQL migrasi, modul API, Edge Function push FCM, dan pengujian.
- `backend/README.md`: detail skema, kebijakan RLS, dan cara menjalankan.

## Menjalankan aplikasi

1. Jalankan seluruh migrasi `backend/supabase/01` sampai `16` **berurutan** di SQL
   Editor Supabase (lihat `backend/README.md`).
2. Salin `backend/config.example.js` menjadi `backend/config.js`, isi `url` dan
   `anonKey`.
3. Sajikan dari **root repo** agar halaman utama langsung membuka aplikasi dan
   `/backend/config.js` ikut tersaji:

   ```bash
   node dev-server.cjs
   # buka http://127.0.0.1:8000/
   ```

   Server pengembangan ini menggunakan Node.js built-ins dan melakukan
   fallback route SPA ke `frontend/index.html`. VS Code Live Server tidak
   mendukung rewrite tersebut: aset tetap dapat disajikan, tetapi akses langsung
   atau refresh pada route seperti `/owner/produk` akan 404. Untuk Vercel, file
   `vercel.json` di root repo mengarahkan route aplikasi ke `frontend/index.html`.
   Pastikan Vercel menggunakan root repo sebagai **Root Directory**, agar file
   frontend serta modul `/backend/` tetap tersedia.

Tanpa `backend/config.js`, aplikasi otomatis memakai database demo di
`localStorage`.

Akun demo (sandi `password123`, PIN kasir `1234`):

| Peran    | Nomor WhatsApp |
| -------- | -------------- |
| Pemilik  | 6281200000001  |
| Pelanggan| 6281300000001  |
| Admin    | 6281100000001  |

## Status mode live

Sudah memakai Supabase: auth, marketplace, checkout & pesanan, unggah/konfirmasi/
tolak bukti bayar, POS, dashboard & laporan pemilik, biaya operasional, notifikasi
Realtime, dan modul admin (verifikasi toko, moderasi ulasan, foodcourt).

Fitur yang bergantung pada migrasi **16** (jalankan sekali di SQL Editor):

- tenggat pembayaran otomatis **60 menit** untuk QRIS/transfer,
  `orders.payment_due_at` + `payments.expires_at`, dan `expire_unpaid_orders()`;
- RPC admin `admin_verify_store`, `admin_toggle_review`, `admin_save_venue`;
- antrean push FCM `push_queue` + trigger notifikasi.

Sebelum migrasi 16 dijalankan, aksi admin dan pengingat tenggat akan menampilkan
pesan yang meminta migrasi tersebut dijalankan.

## Checklist uji di Supabase sungguhan

1. Masuk sebagai pelanggan → checkout QRIS/transfer → pastikan halaman pesanan
   menampilkan tenggat pembayaran.
2. Unggah bukti bayar → masuk sebagai pemilik → konfirmasi/tolak dari papan pesanan.
3. Pemilik: buka POS, buat transaksi tunai/QRIS, cek stok berkurang dan laporan
   bertambah; tambah biaya operasional.
4. Admin: setujui/tolak pendaftaran toko Public, sembunyikan ulasan, ubah jumlah meja
   foodcourt.
5. Tunggu (atau ubah tenggat menjadi 5 menit) hingga pesanan digital kedaluwarsa →
   pastikan status menjadi `cancelled/expired`, stok kembali, dan notifikasi masuk.
6. Notifikasi push: isi `frontend/js/firebaseConfig.js`, deploy Edge Function
   `send-fcm`, lalu klik "Aktifkan Notifikasi Push".
