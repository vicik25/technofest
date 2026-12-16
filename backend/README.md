# Backend LapakKita

Backend **Supabase** untuk marketplace kuliner UMKM: pembayaran manual (tunai, QRIS,
transfer) yang dikonfirmasi toko, nomor antrean harian, pesan cepat, laporan HPP, dan
notifikasi. Frontend vanilla berada di `../frontend/`.

## Struktur folder

```
backend/
├── supabase/                    ← jalankan berurutan di SQL Editor Supabase
│   ├── 01 – 06                  skema dasar: ekstensi, 16 tabel, fungsi, RLS, storage, data dummy
│   ├── 07_payment_schema.sql    kolom/tabel baru untuk pembayaran
│   ├── 08_payment_functions.sql checkout, unggah bukti, konfirmasi, tolak bukti
│   ├── 09_order_status_rules.sql aturan status bergantung pembayaran
│   ├── 10_notifications.sql     notifikasi database + pesan cepat
│   ├── 11_payment_storage.sql   bucket privat bukti bayar
│   ├── 12_review_fixes.sql      perbaikan view ulasan & upload logo awal
│   ├── 13_seed_payment.sql      data dummy pembayaran
│   ├── 14_security_hardening.sql perbaikan keamanan guard trigger & webhook
│   ├── 15_owner_upgrade.sql     naikkan akun menjadi pemilik sebelum setup toko
│   ├── 16_admin_ops_payment_timeout_push.sql admin, tenggat bayar, antrean FCM
│   ├── 17_atomic_product_costs.sql simpan produk dan HPP dalam satu transaksi
│   ├── 18_optional_simulation_alerts.sql skenario acuan, peringatan opsional, histori harga
│   ├── 19_auto_verify_unique_store_name.sql verifikasi otomatis toko unik
│   ├── 20_seed_three_new_stores.sql  data demo tiga toko tambahan
│   ├── 21_fill_seed_media.sql        isi/perbaiki media toko dan menu demo
│   └── 22_override_selected_media.sql URL media pilihan per toko/menu
├── supabase/functions/send-fcm/ Edge Function pengirim push FCM
├── supabase/functions/evaluate-business-alerts/ evaluator harian penyimpangan simulasi
├── api.js                       pintu masuk tunggal untuk frontend
├── api/                         modul klien per area tanggung jawab
│   ├── helpers.js               utilitas murni (nomor WA, jam buka)
│   ├── auth.js                  daftar, masuk, sesi, profil
│   ├── marketplace.js           foodcourt, daftar toko, halaman toko
│   ├── orders.js                checkout, riwayat, ulasan
│   ├── payments.js              info pembayaran toko, bukti, konfirmasi, tolak
│   ├── owner.js                 PIN, produk + HPP, POS, papan pesanan, pesan cepat
│   ├── media.js                 unggah gambar publik
│   ├── reports.js               laporan dan biaya
│   ├── notifications.js         notifikasi dan Realtime
│   └── admin.js                 verifikasi toko, moderasi, foodcourt
├── supabaseClient.js
├── config.example.js
└── tests/                       uji SQL + uji JS dengan Supabase tiruan
```

## Cara menjalankan

1. Buat proyek Supabase. Di **Authentication → Providers → Email**, matikan
   **Confirm email** (login memakai email semu `62xxx@lapakkita.app` tanpa OTP).
2. Buka SQL Editor, jalankan migrasi `01` sampai `18` secara berurutan.
   `16_disable_foodcourt_tables.sql` adalah perubahan opsional terpisah yang
   menonaktifkan meja foodcourt; jalankan hanya jika memang diinginkan.
3. Salin `config.example.js` menjadi `config.js`, lalu isi `url` dan `anonKey`.
   File `config.js` sudah diabaikan Git.
4. Akun dummy: sandi `password123`, PIN kasir `1234`.

Untuk mengisi foto toko/menu demo yang masih placeholder, jalankan
`supabase/21_fill_seed_media.sql` setelah data toko dan produk terkait tersedia.
Skrip ini mengisi URL kosong, placeholder, atau fallback untuk Kopi Senja,
Warung Ayam Geprek Pesisir, dan menu terkait. Untuk Seafood Bakar Teh Nia,
Dapur Nasi Liwet Bu Euis, dan Smoothie & Salad Hijau, skrip juga mengganti URL
media seed bawaan dengan foto yang lebih sesuai; URL lain yang sudah diisi
tidak ditimpa. URL foto merujuk ke Unsplash, tidak mengunggah file ke Supabase
Storage.

Untuk memakai URL gambar pilihan sendiri pada toko dan produk tertentu, jalankan
`supabase/22_override_selected_media.sql` setelah skrip 21. Skrip ini sengaja
mengganti media untuk baris yang disebutkan secara eksplisit.

Untuk production, jangan memasukkan akun dan transaksi contoh dari
`06_realtime_and_seed.sql` atau `13_seed_payment.sql`. File 06 juga mengatur
publikasi Realtime, jadi terapkan bagian publikasinya tanpa bagian seed.
Skrip 17 wajib dijalankan sebelum memakai frontend yang menggunakan RPC
`save_product_with_cost`.
Skrip 18 wajib dijalankan sebelum memakai skenario acuan, peringatan, histori
perubahan harga, atau ekspor laporan yang menyertakan riwayat tersebut. Skrip
17 tidak perlu dan tidak boleh diubah untuk fitur ini.

## Menjalankan frontend mode live

`frontend/index.html` menyalakan `window.FINDINEER_USE_SUPABASE` dan
`window.FINDINEER_ALLOW_DEMO_FALLBACK = true`. Frontend akan memuat
`backend/api.js`; bila koneksi Supabase gagal, aplikasi menampilkan layar error
atau menggunakan fallback demo `localStorage` sesuai flag tersebut. Matikan
fallback sebelum memakai aplikasi untuk transaksi production.

Jalankan server statis dari **root repo** (bukan dari folder `frontend/`) agar
`/backend/config.js` ikut tersaji:

```bash
python -m http.server 8000
# buka http://localhost:8000/frontend/
```

Mode live mencakup auth, marketplace, pesanan, pembayaran/bukti bayar, POS,
dashboard pemilik, laporan/biaya, notifikasi, dan modul admin. Data demo hanya
dipakai saat mode Supabase dimatikan atau fallback diaktifkan secara eksplisit.

> **Migrasi 16 wajib dijalankan setelah migrasi 15.** Sebelum itu, aksi admin
> (verifikasi toko, moderasi ulasan, foodcourt), pengingat tenggat bayar, dan
> antrean FCM belum tersedia; UI akan menampilkan pesan agar migrasi dijalankan.
> Kolom `orders.payment_due_at` baru ada setelah migrasi ini, jadi banner tenggat
> pembayaran juga baru muncul sesudahnya.

## Batas waktu pembayaran

Pembayaran digital (QRIS/transfer) otomatis kedaluwarsa **60 menit** setelah
checkout. Ubah lewat tabel `platform_settings`:

```sql
UPDATE public.platform_settings
SET value = '45'::jsonb
WHERE key = 'payment_timeout_minutes';
```

Fungsi `expire_unpaid_orders()` membatalkan pesanan, mengembalikan stok,
melepas meja, dan mengirim notifikasi. Jalankan otomatis lewat pg_cron (dibuat
oleh migrasi 16 bila `pg_cron` aktif) atau panggil dari frontend/cron.

## Push notification FCM

1. Jalankan migrasi `16` (membuat `push_queue` dan trigger).
2. Isi `frontend/js/firebaseConfig.js`.
3. Deploy Edge Function `send-fcm` — petunjuk lengkap di
   `supabase/functions/send-fcm/README.md`.
4. Tanpa konfigurasi Firebase, tombol notifikasi tetap memakai Notification API
   browser dan riwayat Realtime.

## Peringatan penyimpangan simulasi (opsional)

Migrasi `18_optional_simulation_alerts.sql` menambahkan skenario acuan per toko,
pengaturan opt-in dengan ambang 5–90%, riwayat perubahan harga/HPP yang
diterapkan dari simulasi, dan notifikasi yang masuk ke inbox pemilik. Peringatan
dibuat jika rata-rata laba kotor harian selama 7 hari penuh berada di bawah
target acuan melewati ambang. Acuan baru perlu berumur setidaknya 7 hari sebelum
evaluasi pertama; trigger pesanan selesai/lunas mengevaluasi lebih cepat saat
ada transaksi, sementara jadwal harian tetap diperlukan untuk mendeteksi hari
tanpa transaksi. Fitur ini tidak mengubah harga secara otomatis.

Setelah migrasi:

1. Deploy `evaluate-business-alerts` dan jadwalkan pemanggilan `POST` harian
   dengan header `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`.
2. Jika push perangkat diinginkan, deploy/jadwalkan `send-fcm` (misalnya tiap
   menit), isi secrets FCM seperti pada petunjuknya, dan pastikan pemilik
   mengizinkan notifikasi browser serta mendaftarkan token perangkat.
3. Jika jadwal/FCM belum disiapkan, peringatan tetap tersimpan sebagai
   notifikasi in-app, tetapi evaluasi tanpa transaksi/push perangkat tidak
   berjalan otomatis.

Ambang peringatan default 20% dan selalu dapat diubah pemilik. CSV laporan
diunduh dari halaman Laporan; berisi KPI/seri harian/produk/biaya serta riwayat
harga dan peringatan yang tersedia, dengan UTF-8 BOM dan delimiter titik koma
agar lebih mudah dibuka di Excel ber-locale Indonesia.

## Perbaikan keamanan (migrasi 14)

Dua temuan kritis yang diperbaiki:

1. **Eskalasi role & self-approval toko.** `guard_profile_role_change()` dan
   `guard_store_fields()` semula `SECURITY DEFINER` tetapi memakai `current_user`.
   Di dalam `SECURITY DEFINER`, `current_user` adalah pemilik fungsi, bukan
   pemanggil, sehingga pengecekan selalu lolos. Keduanya sekarang
   `SECURITY INVOKER`.
2. **Webhook pembayaran bisa dipanggil klien.** `handle_payment_gateway_webhook()`
   tetap `SECURITY DEFINER`, tetapi sekarang memeriksa role dari klaim JWT /
   `session_user`, dan hak `EXECUTE` dicabut dari `PUBLIC`, `anon`, dan
   `authenticated` (hanya `service_role`).

Uji regresinya ada di `tests/sql/04_security_hardening.sql`.

## Pengujian

```bash
bash tests/run_sql_tests.sh     # butuh PostgreSQL lokal + bash
bash tests/js/run.sh            # butuh Node.js
```

Catatan: uji SQL memakai PostgreSQL lokal dengan skema `auth`/`storage` tiruan,
bukan proyek Supabase sungguhan. Setelah migrasi dijalankan di Supabase, ulangi
alur utama sekali dari frontend.

## Catatan lain

- Nomor antrean hanya untuk pesanan online; pesanan POS tidak diberi nomor.
- Bukti bayar disimpan sebagai path di bucket privat, dibaca lewat signed URL.
- Push FCM memakai Edge Function `send-fcm` + antrean `push_queue`; notifikasi
  dalam aplikasi tetap dicatat di database.
- Batas waktu pembayaran digital default 60 menit (dapat diubah di
  `platform_settings`).
