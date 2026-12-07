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
│   └── 15_owner_upgrade.sql     naikkan akun menjadi pemilik sebelum setup toko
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
│   └── notifications.js         notifikasi dan Realtime
├── supabaseClient.js
├── config.example.js
└── tests/                       uji SQL + uji JS dengan Supabase tiruan
```

## Cara menjalankan

1. Buat proyek Supabase. Di **Authentication → Providers → Email**, matikan
   **Confirm email** (login memakai email semu `62xxx@lapakkita.app` tanpa OTP).
2. Buka SQL Editor, jalankan `01` sampai `15` **berurutan**.
3. Salin `config.example.js` menjadi `config.js`, lalu isi `url` dan `anonKey`.
   File `config.js` sudah diabaikan Git.
4. Akun dummy: sandi `password123`, PIN kasir `1234`.

## Menjalankan frontend mode live

`frontend/index.html` menyalakan `window.FINDINEER_USE_SUPABASE`. Frontend akan
memuat `backend/api.js`; bila `backend/config.js` tidak ada, otomatis kembali ke
database demo `localStorage`.

Jalankan server statis dari **root repo** (bukan dari folder `frontend/`) agar
`/backend/config.js` ikut tersaji:

```bash
python -m http.server 8000
# buka http://localhost:8000/frontend/
```

Tahap live saat ini: auth (login/logout/sesi/profil/daftar) dan marketplace
(foodcourt, toko, produk, ulasan, meja). Pesanan, pembayaran, POS, laporan, dan
admin masih memakai data demo.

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
- Edge Function FCM belum dibuat; isi notifikasi sudah dicatat database.
- Batas waktu pembayaran otomatis belum diputuskan.
