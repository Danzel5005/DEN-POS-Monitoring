import { createClient } from "@supabase/supabase-js";

// ── Supabase client (SATU project milik pemilik aplikasi) ───────────────────
// Semua user memakai project yang SAMA; isolasi data dilakukan oleh RLS di
// database (lihat supabase/migrations/0001_init.sql), bukan di React.
//
// Konfigurasi lewat file `.env` di folder monitoring-frontend:
//   VITE_SUPABASE_URL      = https://<ref>.supabase.co
//   VITE_SUPABASE_ANON_KEY = <anon key>   (AMAN untuk browser; dilindungi RLS)
//
// Catatan: anon key memang dipakai di browser — itu memang perannya. JANGAN
// memakai service_role key di sini.

// Nilai publik proyek ini (anon key memang dikirim ke browser dan dilindungi
// RLS). Dipakai sebagai fallback agar build Cloudflare tetap berjalan walau
// environment variable dashboard belum diisi.
const FALLBACK_URL = "https://uopfinlwlvichryukvng.supabase.co";
const FALLBACK_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVvcGZpbmx3bHZpY2hyeXVrdm5nIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MTAzNzcsImV4cCI6MjEwNjE4NjM3N30.sJbqNl_uANgX9YVf2Ciat4nGW849X60N84WfAB1Bc2U";

const url = import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// ── Email login ──────────────────────────────────────────────────────────────
// Akun baru memakai email asli/valid. Akun lama memakai email internal
// "<username>@pos.local" dari konvensi sebelumnya; id itu tetap bisa dipakai
// untuk login dan ditampilkan sebagai username agar tidak membingungkan.
export const USERNAME_DOMAIN = "pos.local";

/** Input login: email asli diteruskan apa adanya, username lama dipetakan. */
export function loginIdentifierToEmail(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return trimmed.includes("@") ? trimmed.toLowerCase() : `${trimmed.toLowerCase()}@${USERNAME_DOMAIN}`;
}

/** Username tampilan: email asli memakai local-part, email internal hanya local-part. */
export function emailToUsername(email) {
  return String(email || "").split("@")[0];
}

/** Label yang ditampilkan/diedit: akun internal ditandai agar jelas bukan email asli. */
export function isLegacyInternalEmail(email) {
  return String(email || "").toLowerCase().endsWith(`@${USERNAME_DOMAIN}`);
}
