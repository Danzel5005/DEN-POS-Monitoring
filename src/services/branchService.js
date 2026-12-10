import { supabase } from "./supabaseClient";

// Cabang aktif untuk web app. Satu sumber kebenaran untuk seluruh halaman.
// Pilihan disimpan per user di localStorage supaya bertahan saat reload, dan
// WAJIB dihapus saat logout agar akun berikutnya tidak mewarisi cabang lain.
//
// Penyembunyian UI bukan kontrol keamanan: RLS/RPC tetap menolak data cabang
// yang bukan milik user.

const KEY = "denpos.active-store";

const listeners = new Set();
let cached = null;

function readRaw() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "null");
  } catch {
    return null;
  }
}

function writeRaw(value) {
  if (value) localStorage.setItem(KEY, JSON.stringify(value));
  else localStorage.removeItem(KEY);
}

export const branchService = {
  /** Cabang milik user (id, name, public_id, status, web_role). */
  async list() {
    if (!supabase) return [];
    const { data, error } = await supabase.rpc("list_my_stores");
    if (error) throw new Error(error.message || "Gagal memuat daftar cabang.");
    return data || [];
  },

  /**
   * Cabang aktif: pilihan tersimpan bila masih valid, selain itu cabang
   * pertama milik user. `null` = user belum punya cabang aktif.
   * `userId` dipakai agar pilihan tidak terbawa antar akun di browser yang sama.
   */
  async active(userId, stores) {
    const list = stores || await this.list();
    if (!list.length) { this.clear(); return null; }
    const saved = readRaw();
    const match = saved && saved.userId === userId ? list.find((s) => s.id === saved.id) : null;
    cached = match || list[0];
    if (!match) writeRaw({ id: cached.id, userId: userId || null });
    emit();
    return cached;
  },

  /** Pilih cabang lain (harus termasuk cabang yang boleh diakses). */
  select(store, userId) {
    cached = store || null;
    writeRaw(store ? { id: store.id, userId: userId || null } : null);
    emit();
  },

  /** Hapus pilihan saat logout / sesi berganti. */
  clear() {
    cached = null;
    writeRaw(null);
    emit();
  },

  get cached() {
    return cached;
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

function emit() {
  for (const listener of listeners) {
    try { listener(cached); } catch { /* listener rusak tidak boleh memblokir */ }
  }
}
