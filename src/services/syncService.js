import { supabase } from "./supabaseClient";

// ── Cloud sync service (baca data via RLS + pairing) ────────────────────────
// Semua query di bawah dilindungi RLS di database: user hanya bisa melihat
// store miliknya. Frontend TIDAK perlu (dan tidak boleh) memfilter store_id
// sendiri — backend yang menegakkan.

export const deviceService = {
  /**
   * Pasangkan perangkat dengan kode pairing (mis. "9WMF3J99") ke cabang aktif.
   * RPC `pair_device` memvalidasi bahwa user adalah admin cabang tersebut;
   * desktop tidak bisa dipindah ke cabang lain tanpa dicabut lebih dulu.
   */
  async pair(code, storeId) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const clean = String(code || "").replace(/\s/g, "").toUpperCase();
    if (clean.length < 4) return { ok: false, error: "Kode pairing tidak valid." };
    if (!storeId) return { ok: false, error: "Pilih cabang tujuan terlebih dahulu." };

    const { data, error } = await supabase.rpc("pair_device", { p_code: clean, p_store_id: storeId });
    if (error) {
      const m = String(error.message || "");
      if (m.includes("PAIRING_CODE_INVALID")) return { ok: false, error: "Kode salah atau sudah kedaluwarsa." };
      if (m.includes("PAIRING_CODE_USED")) return { ok: false, error: "Kode sudah dipakai." };
      if (m.includes("DEVICE_ALREADY_PAIRED")) return { ok: false, error: "Perangkat sudah terhubung ke cabang lain. Cabut dulu dari cabang asalnya." };
      if (m.includes("STORE_ACCESS_DENIED")) return { ok: false, error: "Hanya admin cabang ini yang dapat memasangkan perangkat." };
      if (m.includes("STORE_INACTIVE")) return { ok: false, error: "Cabang tidak aktif." };
      if (m.includes("STORE_NOT_FOUND")) return { ok: false, error: "Cabang tidak ditemukan." };
      if (m.includes("AUTH_REQUIRED")) return { ok: false, error: "Anda harus login dulu." };
      return { ok: false, error: m };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, storeId: row?.store_id, storeName: row?.store_name };
  },

  /** Perangkat milik satu cabang (butuh akses ke cabang tersebut). */
  async listDevices(storeId) {
    if (!supabase) return [];
    if (!storeId) return [];
    const { data, error } = await supabase.rpc("list_store_devices", { p_store_id: storeId });
    if (error) {
      console.warn("[deviceService.listDevices]", error.message);
      return [];
    }
    return data || [];
  },

  /**
   * Cabut (revoke) perangkat lewat RPC aman — hanya kolom `status` yang
   * berubah, dan hanya admin cabang (lihat migrasi 0012).
   */
  async revokeDevice(deviceId) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const { error } = await supabase.rpc("revoke_device", { p_device_id: deviceId });
    if (error) return { ok: false, error: friendlyDeviceError(error.message) };
    return { ok: true };
  },

  /** Aktifkan kembali perangkat yang di-revoke (RPC aman). */
  async activateDevice(deviceId) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const { error } = await supabase.rpc("activate_device", { p_device_id: deviceId });
    if (error) return { ok: false, error: friendlyDeviceError(error.message) };
    return { ok: true };
  },

  /**
   * Cabang milik user beserta role web-nya (satu sumber: list_my_stores).
   * Dipakai halaman yang butuh role per cabang; pemilih cabang memakai
   * `branchService` agar pilihan aktif konsisten di seluruh aplikasi.
   */
  async listStores() {
    if (!supabase) return [];
    const { data, error } = await supabase.rpc("list_my_stores");
    if (error) {
      console.warn("[deviceService.listStores]", error.message);
      return [];
    }
    return data || [];
  },

  /** Klaim cabang baru (kode cabang) bila belum punya akses. */
  async claimStore(code) {
    if (!supabase) return { ok: false, error: "Supabase belum dikonfigurasi." };
    const { data, error } = await supabase.rpc("claim_store", { p_code: String(code || "").trim().toUpperCase() });
    if (error) {
      const m = String(error.message || "");
      if (m.includes("STORE_NOT_FOUND")) return { ok: false, error: "Kode cabang tidak ditemukan." };
      if (m.includes("STORE_ALREADY_CLAIMED")) return { ok: false, error: "Cabang ini sudah punya admin. Minta admin menambahkan akun Anda." };
      return { ok: false, error: m };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, storeId: row?.store_id, storeName: row?.store_name };
  },

  /** Riwayat aksi perangkat & akses (admin cabang). */
  async listAudit(storeId, limit = 50) {
    if (!supabase || !storeId) return [];
    const { data, error } = await supabase.from("device_events")
      .select("id, device_id, action, actor_id, detail, created_at")
      .eq("store_id", storeId).order("created_at", { ascending: false }).limit(limit);
    if (error) {
      console.warn("[deviceService.listAudit]", error.message);
      return [];
    }
    return data || [];
  },
};

export const syncDataService = {
  /**
   * Transaksi tersinkron milik SATU cabang.
   * Filter `store_id` wajib di frontend karena tabel bisa berisi banyak cabang
   * untuk user multi-cabang; RLS tetap menjadi batas kerasnya.
   */
  async listTransactions({ storeId, limit = 200 } = {}) {
    if (!supabase || !storeId) return [];
    const { data, error } = await supabase
      .from("synced_transactions")
      .select("trx_id, store_id, device_id, payload, occurred_at, synced_at")
      .eq("store_id", storeId)
      .order("occurred_at", { ascending: false })
      .limit(limit);
    if (error) {
      console.warn("[syncDataService.listTransactions]", error.message);
      return [];
    }
    return (data || []).map((row) => ({
      ...(row.payload || {}),
      trxId: row.trx_id,
      storeId: row.store_id,
      deviceId: row.device_id,
      occurredAt: row.occurred_at,
      syncedAt: row.synced_at,
    }));
  },

  /** Ringkasan cepat: jumlah transaksi & total nilai untuk satu cabang. */
  async summary(storeId) {
    const rows = await this.listTransactions({ storeId, limit: 5000 });
    const total = rows.reduce((s, r) => s + (Number(r.total) || 0), 0);
    return { count: rows.length, total };
  },
};

function friendlyDeviceError(msg) {
  const m = String(msg || "");
  if (m.includes("STORE_ACCESS_DENIED")) return "Hanya admin cabang ini yang dapat melakukannya.";
  if (m.includes("DEVICE_NOT_FOUND")) return "Perangkat tidak ditemukan.";
  if (m.includes("STORE_INACTIVE")) return "Cabang tidak aktif.";
  if (m.includes("AUTH_REQUIRED")) return "Anda harus login dulu.";
  if (m.includes("LAST_ADMIN")) return "Cabang harus selalu punya minimal satu admin.";
  if (m.includes("CANNOT_REVOKE_SELF")) return "Anda tidak dapat mencabut akses Anda sendiri.";
  if (m.includes("USER_NOT_FOUND")) return "Akun pengguna tidak ditemukan.";
  if (m.includes("INVALID_ROLE")) return "Peran tidak valid.";
  return m;
}

// ── Laporan & Riwayat dari data tersinkron (Supabase, dilindungi RLS) ───────
// Menghasilkan BENTUK yang sama dengan backend Express lama supaya komponen
// LaporanView / RiwayatView bisa dipakai tanpa banyak diubah.

export const isVoided = (t) => t?.status === "voided" || t?.voided === true;

function transactionDate(t) {
  return t?.createdAt || t?.occurredAt || t?.date || t?.syncedAt || null;
}

export const reportService = {
  /** Semua transaksi cabang aktif. */
  async _all(storeId) {
    return syncDataService.listTransactions({ storeId, limit: 5000 });
  },

  /**
   * Laporan ringkas: { summary, data: { transactions, topProducts } }
   * (kompatibel dengan LaporanView).
   * Filter opsional:
   *   - days      : hanya N hari terakhir (dipakai dashboard bila perlu)
   *   - startDate : "YYYY-MM-DD" (inklusif)
   *   - endDate   : "YYYY-MM-DD" (inklusif, sampai 23:59:59)
   */
  async getLaporan({ storeId, days, startDate, endDate } = {}) {
    const all = await this._all(storeId);
    let rows = all;
    if (days) {
      const cutoff = Date.now() - days * 86400000;
      rows = all.filter((t) => {
        const d = transactionDate(t);
        return d ? new Date(d).getTime() >= cutoff : true;
      });
    }
    if (startDate) {
      rows = rows.filter((t) => String(transactionDate(t) || "") >= startDate);
    }
    if (endDate) {
      rows = rows.filter((t) => {
        const d = transactionDate(t);
        return d ? String(d) <= `${endDate}T23:59:59` : false;
      });
    }

    const active = rows.filter((t) => !isVoided(t));
    const totalRevenue = active.reduce((s, t) => s + (Number(t.total) || 0), 0);
    const voidedTransactions = rows.filter(isVoided).length;
    const averageOrderValue = active.length ? totalRevenue / active.length : 0;

    // Top produk: agregasi qty + omzet per item.
    const byProduct = new Map();
    for (const t of active) {
      for (const it of t.items || []) {
        const key = it.id ?? it.nama ?? it.name;
        if (key === undefined || key === null) continue;
        const cur = byProduct.get(key) || { id: key, name: it.nama || it.name || String(key), qty: 0, revenue: 0 };
        const qty = Number(it.qty ?? it.baseQty) || 0;
        cur.qty += qty;
        cur.revenue += (Number(it.harga ?? it.price) || 0) * qty;
        byProduct.set(key, cur);
      }
    }
    const topProducts = [...byProduct.values()].sort((a, b) => b.qty - a.qty);

    return {
      summary: { totalRevenue, totalTransactions: active.length, averageOrderValue, voidedTransactions },
      data: { transactions: rows, topProducts },
    };
  },
};

export const historyService = {
  /**
   * Riwayat dengan filter. Bentuk balikan mengikuti backend lama yang dipakai
   * RiwayatView: `{ data: [transaksi...] }` (array, bukan objek).
   */
  async getRiwayat(filters = {}) {
    const { storeId, startDate, endDate, paymentMethod, status, search, limit = 500 } = filters;
    let rows = await syncDataService.listTransactions({ storeId, limit: 5000 });

    if (startDate) rows = rows.filter((t) => (transactionDate(t) || "") >= startDate);
    if (endDate) rows = rows.filter((t) => (transactionDate(t) || "") <= `${endDate}T23:59:59`);
    if (paymentMethod) rows = rows.filter((t) => (t.metodeBayar || t.metode || t.paymentMethod) === paymentMethod);
    if (status === "voided") rows = rows.filter(isVoided);
    else if (status === "completed") rows = rows.filter((t) => !isVoided(t));
    if (search) {
      const q = String(search).toLowerCase();
      rows = rows.filter((t) =>
        String(t.id || t.trxId || "").toLowerCase().includes(q) ||
        String(t.customerName || t.customer || "").toLowerCase().includes(q));
    }

    rows.sort((a, b) => new Date(transactionDate(b) || 0) - new Date(transactionDate(a) || 0));

    return { data: rows.slice(0, limit) };
  },
};
