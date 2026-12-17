# FINDINEER

**Techcomfest 2027 — Web Application Competition**<br>
**Sub-Tema 2:** *Economy & Digital Empowerment (UMKM / Ekonomi Kreatif)* — **SDG 8**

FINDINEER membantu UMKM kuliner mengelola penjualan online dan kasir dalam satu
aplikasi, sekaligus memberi pemilik toko data biaya, HPP, dan simulasi keputusan
harga. Aplikasi dibuat sebagai MVP tanpa layanan kurir maupun payment gateway
otomatis.

**Tim pengembang:** Ousit

## Tautan penting

- **Web App:** [findineer.vercel.app](https://findineer.vercel.app)
- **Video demo:** [Google Drive](https://drive.google.com/file/d/1pNWyeb1ri4SJyA8dQnLhRkUhePCmp8cb/view?usp=drivesdk)
- **Dokumentasi:** [Backend](backend/README.md) · [Frontend](frontend/README.md) ·
  [Design System](frontend/DESIGN_SYSTEM.md) ·
  [Panduan Edge Function send-fcm](backend/supabase/functions/send-fcm/README.md) ·
  [Pengujian](backend/tests/README.md)

## Masalah dan solusi

1. **Marketplace kuliner:** pelanggan dapat menjelajahi toko dan menu, membuat
   pesanan, mengunggah bukti pembayaran, serta memberi ulasan. Metode pembayaran
   digital dilakukan langsung kepada toko dan dikonfirmasi oleh pemilik.
2. **Operasional terintegrasi online + POS:** pemilik mengelola produk, stok,
   pesanan, pesan cepat, dan transaksi kasir. Penyelesaian transaksi memperbarui
   stok dan menjadi sumber laporan. Pemilihan meja tersedia untuk toko mandiri
   yang mengaktifkannya; meja bersama foodcourt dinonaktifkan di alur pelanggan.
3. **Business Intelligence, laporan, dan simulasi:** dashboard menyajikan
   transaksi lunas, omzet, laba kotor berbasis HPP, serta biaya operasional.
   Pemilik dapat membandingkan skenario harga, melihat titik impas (BEP), dan
   menerapkan perubahan harga/HPP setelah meninjau simulasi.
4. **Modul Admin:** admin dapat memverifikasi toko, memoderasi ulasan, melihat
   ringkasan pengguna/toko, dan mengelola informasi foodcourt.

## Akun demo untuk penjurian

Web app dikonfigurasi untuk menggunakan Supabase live dengan akun dan data demo
yang disediakan oleh seed SQL. Halaman login memiliki tombol **Coba Cepat Akun
Demo** untuk mempercepat pengujian lintas peran. Jika koneksi Supabase tidak
tersedia, konfigurasi saat ini mengizinkan aplikasi beralih ke data demo lokal di
`localStorage`; data lokal tersebut tidak tersinkron ke Supabase.

| Peran | Akun demo | Nomor WhatsApp | Kata sandi |
|---|---|---:|---|
| Pemilik UMKM | Budi | `6281200000001` | `password123` |
| Pelanggan | Rina | `6281300000001` | `password123` |
| Admin Platform | Admin | `6281100000001` | `password123` |

**PIN Mode Kasir (POS): `1234`.** Untuk kembali dari POS ke Mode Merchant,
masukkan kata sandi akun Pemilik (`password123`).

> **Peringatan kredensial default:** `password123` dan PIN `1234` adalah
> kredensial **default** khusus akun demo penjurian. Mohon **tidak diubah** pada
> akun demo bersama agar juri/penguji lain tetap dapat masuk. Untuk penggunaan
> sungguhan atau deployment mandiri, daftar dengan akun pribadi atau segera ganti
> kata sandi dan PIN bawaan.

## Status integrasi live

`frontend/index.html` mengaktifkan Supabase dan fallback demo. Saat koneksi live
berhasil, alur berikut membaca/menulis data melalui Supabase dan modul
`backend/api/`:

- **Auth dan profil:** masuk, daftar, sesi, serta upgrade role pemilik.
- **Marketplace dan pesanan:** data toko/menu, checkout, status pesanan, ulasan,
  dan Realtime untuk pesanan/notifikasi.
- **Pembayaran manual:** informasi QRIS/rekening, unggah bukti, konfirmasi atau
  penolakan oleh toko, dan pembayaran tunai. **Tidak ada payment gateway yang
  terintegrasi.**
- **POS dan operasional toko:** transaksi kasir, stok, produk/HPP, pengeluaran,
  antrean pesanan, dan pesan cepat.
- **Laporan:** RPC `get_report` menghitung transaksi selesai dan lunas; biaya
  operasional dibaca dari tabel `expenses`. Saat RPC gagal, UI live mencatat
  peringatan dan dapat menampilkan laporan kosong—bukan salinan laporan lokal.
- **Simulasi bisnis:** perhitungan skenario berjalan di frontend menggunakan data
  produk, volume penjualan, biaya, dan asumsi pemilik. Jika migrasi 18 diterapkan,
  skenario acuan, pengaturan peringatan, perubahan harga/HPP yang diterapkan,
  riwayat, dan event peringatan disimpan di Supabase melalui RPC. Volume produk
  dapat berasal dari RPC; bila data tidak tersedia, UI dapat memakai cache order
  atau estimasi awal, sehingga angka estimasi perlu ditinjau sebelum menjadi
  keputusan bisnis.
- **Admin:** RPC `admin_verify_store`, `admin_toggle_review`, dan
  `admin_save_venue` tersedia setelah migrasi utama 16.
- **Tenggat pembayaran:** migrasi utama 16 memberi tenggat default **60 menit**
  untuk pembayaran online QRIS/transfer. Fungsi `expire_unpaid_orders()` dapat
  membatalkan pesanan kedaluwarsa, mengembalikan stok, dan mengirim notifikasi.
  Migrasi mencoba menjadwalkan pemeriksaan tiap 5 menit bila `pg_cron` tersedia.
  Jika tidak, perlu cron eksternal; frontend juga mencoba pemeriksaan berkala
  selama sesi pengguna aktif. Tanpa scheduler atau sesi aktif, pembersihan tidak
  dijamin berjalan tepat waktu.
- **Notifikasi:** catatan notifikasi tersimpan di Supabase dan memakai Realtime.
  Push FCM bersifat opsional: antrean SQL tersedia, tetapi pengiriman memerlukan
  deploy Edge Function `send-fcm`, secrets Firebase, izin browser, dan scheduler.
  Konfigurasi Web Firebase berada di
  `frontend/js/services/firebaseConfig.js`; keberadaan kode/config saja tidak
  membuktikan Edge Function sudah di-deploy atau push sudah terjadwal.
- **Peringatan simulasi:** migrasi 18 membuat evaluator
  `evaluate_business_simulation_alerts`; trigger order dapat mengevaluasi setelah
  transaksi selesai dan lunas. Edge Function
  `evaluate-business-alerts` tersedia untuk pemanggilan terjadwal, tetapi evaluasi
  harian tanpa transaksi memerlukan deploy dan jadwal eksternal. Jangan
  menganggap evaluasi harian otomatis aktif sebelum layanan itu disiapkan.

### Status meja foodcourt

`16_disable_foodcourt_tables.sql` mengubah meja dengan `venue_id` menjadi
nonaktif. Frontend live juga tidak memuat meja bersama venue untuk pemilihan
pelanggan. Meja mandiri milik toko (`venue_id IS NULL`) tetap dapat digunakan
jika toko mengaktifkan nomor meja. RPC admin dari migrasi utama 16 dapat
mengaktifkan atau membuat ulang baris meja venue; jalankan kembali migrasi
penonaktifan setelah pengelolaan venue bila status nonaktif di database harus
dipertahankan.

## Teknologi dan struktur monorepo

- **Frontend:** Vanilla HTML, CSS, dan JavaScript ES Modules; tanpa build step.
- **Backend:** Supabase Postgres, Auth, Storage, Realtime, RPC, serta Supabase
  Edge Functions berbasis Deno.
- **Lokal:** `dev-server.cjs` memakai Node.js built-ins dan menyediakan fallback
  route SPA.
- **Deployment:** `vercel.json` me-rewrite route aplikasi ke entry point frontend.

```text
.
├── index.html                 # Pengarah ke frontend/
├── dev-server.cjs
├── vercel.json
├── frontend/
│   ├── README.md
│   ├── DESIGN_SYSTEM.md
│   ├── index.html
│   ├── assets/
│   ├── css/
│   └── js/
│       ├── components/
│       ├── pages/
│       └── services/
└── backend/
    ├── README.md
    ├── api.js
    ├── api/
    ├── config.example.js
    ├── supabase/
    │   ├── *.sql
    │   └── functions/
    └── tests/
```

## Menjalankan di lokal

### Menyiapkan Supabase

1. Buat proyek Supabase dan matikan **Confirm email** pada provider Email agar
   alur autentikasi nomor WhatsApp dengan email internal dapat digunakan.
2. Jalankan migrasi di SQL Editor sesuai urutan di bawah. Untuk penjurian, migrasi
   seed menyiapkan akun dan data contoh; jangan jalankan seed demo pada database
   produksi.
3. Salin `backend/config.example.js` menjadi `backend/config.js`, lalu isi
   konfigurasi proyek Supabase. Jangan membagikan atau meng-commit nilai
   konfigurasi tersebut. Tanpa konfigurasi yang valid, bootstrap live gagal;
   karena fallback aktif pada frontend, aplikasi menggunakan database demo
   `localStorage`.

### Urutan migrasi SQL

Jalankan setiap file satu kali sesuai urutan ini (file bernomor 16 sengaja
diurutkan secara eksplisit):

1. `01_extensions_and_types.sql`
2. `02_tables.sql`
3. `03_functions_and_triggers.sql`
4. `04_rls_policies.sql`
5. `05_storage.sql`
6. `06_realtime_and_seed.sql`
7. `07_payment_schema.sql`
8. `08_payment_functions.sql`
9. `09_order_status_rules.sql`
10. `10_notifications.sql`
11. `11_payment_storage.sql`
12. `12_review_fixes.sql`
13. `13_seed_payment.sql`
14. `14_security_hardening.sql`
15. `15_owner_upgrade.sql`
16. `16_admin_ops_payment_timeout_push.sql` — RPC admin, tenggat pembayaran,
    antrean push, dan RPC volume produk.
17. `16_disable_foodcourt_tables.sql` — nonaktifkan meja bersama foodcourt
    setelah RPC admin venue dibuat.
18. `17_atomic_product_costs.sql` — simpan produk dan HPP secara atomik.
19. `18_optional_simulation_alerts.sql` — skenario, riwayat harga, dan peringatan
    simulasi.
20. `19_auto_verify_unique_store_name.sql` — verifikasi otomatis toko publik
    dengan nama unik.
21. `20_seed_three_new_stores.sql` — data demo tambahan.
22. `21_fill_seed_media.sql` — melengkapi media data demo.
23. `22_override_selected_media.sql` — menerapkan override media pilihan.

File 21 dan 22 mengubah URL media pada data demo; keduanya tidak mengunggah file
ke Supabase Storage. Untuk deployment tanpa data demo, tinjau file seed/media
sebelum menjalankannya.

### Menjalankan aplikasi web

Dari **root repositori**:

```bash
node dev-server.cjs
```

Buka [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Server menyajikan
`frontend/index.html`, modul `/backend/`, dan melakukan fallback untuk route SPA.
VS Code Live Server hanya menyajikan file statis; akses langsung atau refresh
route bersih seperti `/owner/produk` dapat menghasilkan 404 karena rewrite SPA
tidak tersedia. Saat deploy ke Vercel, gunakan root repositori sebagai **Root
Directory** agar frontend dan backend tersedia.

Route bersih pemilik antara lain `/owner`, `/owner/produk`, `/owner/pesanan`,
`/owner/laporan`, `/owner/simulasi`, dan `/owner/pengaturan`. Router juga
menormalkan alias internal seperti `/owner/products` menjadi `/owner/produk`.

### Edge Functions dan FCM (opsional)

- Konfigurasi Firebase Web App berada di
  `frontend/js/services/firebaseConfig.js`.
- Untuk push FCM, ikuti [panduan send-fcm](backend/supabase/functions/send-fcm/README.md),
  siapkan secrets di Supabase, deploy function, dan jadwalkan pemanggilannya.
- Untuk evaluasi peringatan simulasi harian, deploy
  `evaluate-business-alerts` dan jadwalkan pemanggilan terautentikasi sesuai
  panduan backend. Tanpa jadwal, trigger order hanya mengevaluasi saat ada
  transaksi yang selesai dan lunas.

## Pengujian otomatis

Jalankan dari root repositori:

```bash
bash backend/tests/js/run.sh
bash backend/tests/run_sql_tests.sh
```

Tes JavaScript memuat API backend dengan Supabase tiruan dan menjalankan tes
simulasi frontend. Tes SQL menggunakan PostgreSQL lokal dengan skema `auth` dan
`storage` tiruan; ini bukan pengganti pengujian pada proyek Supabase.

> Skrip SQL menghapus lalu membuat ulang database lokal yang namanya ditetapkan
> di dalam skrip. Jangan arahkan koneksi tes ke database penting. Skrip
> menjalankan file migrasi bernomor dan skenario SQL; periksa output untuk
> mengetahui hasil migrasi maupun kasus yang memang diharapkan gagal.

## Keamanan, batasan, dan orisinalitas

- RLS membatasi data berdasarkan peran/pemilik. HPP produk (`product_costs`) dan
  snapshot HPP transaksi (`order_item_costs`) dipisahkan dari data katalog dan
  hanya dapat dibaca pemilik toko terkait. `store_secrets` tidak memiliki policy
  akses langsung dari klien; PIN dikelola melalui RPC.
- Bukti pembayaran disimpan pada bucket privat. Kebijakan Storage membatasi
  unggahan pelanggan untuk pesanan miliknya dan pembacaan kepada pelanggan
  terkait atau pemilik toko.
- MVP tidak menyediakan kurir maupun payment gateway otomatis. Pembayaran
  tunai/QRIS/transfer dicatat di aplikasi; bukti atau status bayar digital
  dikonfirmasi manual oleh toko.
- Proyek tidak menggunakan template website builder. Tim bertanggung jawab
  memahami kode sumber dan menjaga keamanan data, termasuk bila menggunakan alat
  bantu AI.

Untuk detail implementasi, skema, kebijakan RLS, dan panduan backend/frontend,
lihat tautan dokumentasi pada bagian [Tautan penting](#tautan-penting).
