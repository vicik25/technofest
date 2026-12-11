# Edge Function `send-fcm`

Mengirim notifikasi in-app (`notifications`) menjadi push FCM.

## Alur

```
notifications INSERT
  → trigger enqueue_push_for_notification()
  → push_queue (pending)
  → Edge Function send-fcm (cron / manual)
  → FCM HTTP v1
  → complete_push_queue()
```

## 1. Siapkan Firebase

1. Buat project Firebase dan daftarkan Web App.
2. Cloud Messaging → Web Push certificates → buat key pair.
3. Isi `frontend/js/firebaseConfig.js`:
   - `FIREBASE_CONFIG` dari Project settings → General → Your apps.
   - `FCM_VAPID_KEY` dari Web Push certificates.
4. Project settings → Service accounts → Generate new private key.
   Simpan JSON-nya, ambil `project_id`, `client_email`, dan `private_key`.

## 2. Isi secrets Edge Function

```bash
supabase secrets set \
  FCM_PROJECT_ID="your-project-id" \
  FCM_CLIENT_EMAIL="firebase-adminsdk-xxxxx@your-project.iam.gserviceaccount.com" \
  FCM_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

`SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` sudah disediakan otomatis oleh
Supabase untuk Edge Function.

## 3. Deploy

```bash
supabase functions deploy send-fcm --no-verify-jwt
```

`--no-verify-jwt` dipakai agar bisa dipanggil oleh cron/internal. Handler tetap
memeriksa header `Authorization: Bearer <service-role-key>` sebelum memproses
antrean. Jangan pernah mengirim service role key ke browser atau aplikasi klien.

## 4. Jadwalkan

Pilih salah satu:

- **Dashboard Supabase** → Edge Functions → `send-fcm` → Schedules → tiap 1 menit.
- **pg_cron + pg_net**:

```sql
SELECT cron.schedule(
  'lapakkita-send-fcm',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://<project-ref>.supabase.co/functions/v1/send-fcm',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <service-role-key>'
    ),
    body := '{}'::jsonb
  );
  $$
);
```

## 5. Uji manual

1. Login sebagai pelanggan di browser, tekan **Aktifkan Notifikasi Push**.
2. Pastikan ada baris di `push_tokens`.
3. Buat/ubah status pesanan agar trigger membuat baris `notifications`.
4. Cek `push_queue`; panggil fungsi:

```bash
curl -i -X POST \
  "https://<project-ref>.supabase.co/functions/v1/send-fcm" \
  -H "Authorization: Bearer <service-role-key>"
```

Respons berisi `{ sent, failed, total }`.

## Catatan

- Token FCM yang tidak valid (`UNREGISTERED` / `INVALID_ARGUMENT`) dihapus dari
  `push_tokens` agar tidak dicoba terus.
- Gagal kirim dicoba ulang maksimal 5 kali (`push_queue.attempts`).
- Notifikasi tetap tersedia di aplikasi lewat tabel `notifications` dan Realtime,
  jadi push bersifat pelengkap.
