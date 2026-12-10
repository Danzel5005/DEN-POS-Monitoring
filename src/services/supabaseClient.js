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

// ── Konvensi username → email ───────────────────────────────────────────────
// Supabase Auth memakai EMAIL. Supaya user cukup mengetik "admin" (bukan
// "admin@simpan"), kita bikin email internal dari username. Domain ini TIDAK
// perlu menerima surat — hanya penanda unik di dalam project.
export const USERNAME_DOMAIN = "pos.local";

export function usernameToEmail(username) {
  return `${String(username || "").trim().toLowerCase()}@${USERNAME_DOMAIN}`;
}

export function emailToUsername(email) {
  return String(email || "").split("@")[0];
}
