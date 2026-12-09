// ============================================================================
// Supabase Edge Function: send-fcm
// Mengirim antrean push_queue ke Firebase Cloud Messaging HTTP v1.
//
// Deploy:
//   supabase functions deploy send-fcm --no-verify-jwt
// Secrets:
//   FCM_PROJECT_ID, FCM_CLIENT_EMAIL, FCM_PRIVATE_KEY
//   (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY otomatis tersedia di Edge Function)
//
// Fungsi ini mengambil baris `push_queue` berstatus pending lewat RPC
// claim_push_queue(), mengirim satu per satu, lalu menandai hasilnya lewat
// complete_push_queue(). Token FCM yang tidak valid dihapus otomatis.
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const FCM_PROJECT_ID = Deno.env.get('FCM_PROJECT_ID') ?? '';
const FCM_CLIENT_EMAIL = Deno.env.get('FCM_CLIENT_EMAIL') ?? '';
const FCM_PRIVATE_KEY = (Deno.env.get('FCM_PRIVATE_KEY') ?? '').replace(/\\n/g, '\n');

const encoder = new TextEncoder();
let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem) {
  const clean = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const raw = atob(clean);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

async function getGoogleAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessTokenExpiresAt > now + 60) {
    return cachedAccessToken;
  }

  const header = { alg: 'RS256', typ: 'JWT' };
  const claim = {
    iss: FCM_CLIENT_EMAIL,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  };

  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claim))}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(FCM_PRIVATE_KEY),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(unsigned));
  const assertion = `${unsigned}.${base64UrlEncode(signature)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`OAuth FCM gagal: ${data.error_description || data.error || res.status}`);
  }

  cachedAccessToken = data.access_token;
  cachedAccessTokenExpiresAt = now + Number(data.expires_in || 3600);
  return cachedAccessToken;
}

function stringifyData(data) {
  const out = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (value === null || value === undefined) continue;
    out[key] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  return out;
}

async function sendOne(accessToken, item) {
  const message = {
    token: item.token,
    notification: { title: item.title, body: item.body },
    data: stringifyData(item.data),
    webpush: {
      notification: {
        icon: '/frontend/assets/icons/brand-mark.svg',
      },
      fcm_options: { link: '/frontend/#/orders' },
    },
  };

  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${FCM_PROJECT_ID}/messages:send`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true };

  const errorCode = data?.error?.details?.[0]?.errorCode || data?.error?.status || '';
  const messageText = data?.error?.message || `FCM HTTP ${res.status}`;
  const tokenInvalid = /UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND/i.test(`${errorCode} ${messageText}`);
  return { ok: false, error: messageText, tokenInvalid };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok');
  }

  if (!FCM_PROJECT_ID || !FCM_CLIENT_EMAIL || !FCM_PRIVATE_KEY) {
    return jsonResponse(
      { error: 'FCM_PROJECT_ID, FCM_CLIENT_EMAIL, dan FCM_PRIVATE_KEY belum diisi.' },
      500
    );
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const limit = Number(new URL(req.url).searchParams.get('limit') || 50);
  const { data: rows, error } = await supabase.rpc('claim_push_queue', {
    p_limit: Math.max(1, Math.min(limit, 200)),
  });

  if (error) {
    return jsonResponse({ error: error.message }, 500);
  }

  const queue = Array.isArray(rows) ? rows : [];
  if (queue.length === 0) {
    return jsonResponse({ sent: 0, failed: 0, message: 'Antrean kosong.' });
  }

  let accessToken;
  try {
    accessToken = await getGoogleAccessToken();
  } catch (err) {
    for (const item of queue) {
      await supabase.rpc('complete_push_queue', {
        p_id: item.id,
        p_success: false,
        p_error: String(err.message || err),
      });
    }
    return jsonResponse({ error: String(err.message || err) }, 500);
  }

  let sent = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      const result = await sendOne(accessToken, item);
      await supabase.rpc('complete_push_queue', {
        p_id: item.id,
        p_success: result.ok,
        p_error: result.ok ? null : result.error,
      });

      if (result.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (result.tokenInvalid) {
          await supabase.rpc('delete_push_token', { p_token: item.token });
        }
      }
    } catch (err) {
      failed += 1;
      await supabase.rpc('complete_push_queue', {
        p_id: item.id,
        p_success: false,
        p_error: String(err.message || err),
      });
    }
  }

  return jsonResponse({ sent, failed, total: queue.length });
});
