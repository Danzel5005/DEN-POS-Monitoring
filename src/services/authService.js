import { supabase, loginIdentifierToEmail, emailToUsername, supabaseConfigured } from "./supabaseClient";

// ── Auth Supabase (satu project, banyak user) ───────────────────────────────
// User mendaftar sendiri di web-app dengan EMAIL asli. Supabase Auth menangani
// penyimpanan password (hash) & sesi. Akun lama berdomain internal tetap bisa
// login lewat pemetaan di loginIdentifierToEmail.

// Sesi menganggur (tanpa aktivitas) diakhiri setelah 8 jam. Refresh token tetap
// ditangani supabase-js; batas ini mencegah sesi tersimpan hidup tanpa batas di
// komputer bersama (mis. tablet kasir).
const IDLE_KEY = "denpos.last-activity";
const IDLE_LIMIT_MS = 8 * 60 * 60 * 1000;

function touchActivity() {
  try { localStorage.setItem(IDLE_KEY, String(Date.now())); } catch { /* storage penuh/diblokir */ }
}

function idleExpired() {
  try {
    const last = Number(localStorage.getItem(IDLE_KEY) || 0);
    return Boolean(last) && Date.now() - last > IDLE_LIMIT_MS;
  } catch { return false; }
}

export const authService = {
  configured: supabaseConfigured,

  /** Daftar akun baru: email + password (+ nama opsional). */
  async signUp({ email, password, name }) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const mail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) {
      return { ok: false, error: "Masukkan email yang valid." };
    }
    if (String(password || "").length < 6) {
      return { ok: false, error: "Password minimal 6 karakter." };
    }

    const { data, error } = await supabase.auth.signUp({
      email: mail,
      password,
      options: { data: { username: emailToUsername(mail), name: name || emailToUsername(mail) } },
    });
    if (error) return { ok: false, error: error.message };

    // Bila "Confirm email" aktif di dashboard, tidak ada sesi setelah signUp.
    if (!data.session) {
      return {
        ok: true,
        needsEmailConfirmation: true,
        user: normalizeUser(data.user),
      };
    }
    return { ok: true, user: normalizeUser(data.user), session: data.session };
  },

  /** Masuk: email (atau username akun lama) + password. */
  async signIn({ email, password }) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const { data, error } = await supabase.auth.signInWithPassword({
      email: loginIdentifierToEmail(email),
      password,
    });
    if (error) return { ok: false, error: friendlyAuthError(error.message) };
    touchActivity();
    return { ok: true, user: normalizeUser(data.user), session: data.session };
  },

  async signOut() {
    if (!supabase) return;
    try { localStorage.removeItem(IDLE_KEY); } catch { /* abaikan */ }
    await supabase.auth.signOut();
  },

  /**
   * Sesi tersimpan (saat reload). Sesi yang melewati batas menganggur
   * diakhiri di sini supaya halaman tidak dibuka kembali tanpa login.
   */
  async getSession() {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    if (data.session && idleExpired()) {
      await this.signOut();
      return null;
    }
    if (data.session) touchActivity();
    return data.session || null;
  },

  /** Ganti password sendiri (user sudah login). */
  async changePassword(newPassword) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    if (String(newPassword || "").length < 6) {
      return { ok: false, error: "Password minimal 6 karakter." };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  /** Langganan perubahan sesi (login/logout/refresh) — untuk React. */
  onAuthStateChange(callback) {
    if (!supabase) return { unsubscribe: () => {} };
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Setiap aktivitas sesi (termasuk refresh token) menandai pengguna aktif.
      if (session) touchActivity();
      callback(session ? normalizeUser(session.user) : null, session);
    });
    return data.subscription;
  },
};

function normalizeUser(user) {
  if (!user) return null;
  const meta = user.user_metadata || {};
  return {
    id: user.id,
    email: user.email,
    username: meta.username || emailToUsername(user.email),
    name: meta.name || meta.username || emailToUsername(user.email),
    createdAt: user.created_at,
  };
}

function friendlyAuthError(msg) {
  const m = String(msg || "").toLowerCase();
  if (m.includes("invalid login credentials")) return "Username atau password salah.";
  if (m.includes("email not confirmed")) return "Akun belum dikonfirmasi. Cek email konfirmasi.";
  if (m.includes("user already registered")) return "Username sudah dipakai.";
  return msg;
}
