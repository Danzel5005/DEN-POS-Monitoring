// Ekspor CSV format DEN POS desktop untuk web app.
//
// Isi file dibuat oleh src/utils/report/csvbuild.js — salinan langsung generator
// desktop — sehingga kolom, urutan, pemisah ribuan, dan baris ringkasan identik
// dengan "Unduh CSV" di aplikasi desktop. Yang berbeda hanya tujuannya: desktop
// menulis ke disk lewat IPC, browser memicu unduhan.
//
// Data transaksi di Supabase adalah payload transaksi utuh dari POS, jadi
// generator desktop bisa dipakai tanpa transformasi bentuk apa pun.
import { csvByDay, trxRow, trxHeaderWith, TRX_HEADER, csvPerMenu, csvSalesRate, csvMetodeBayar, csvLaporan } from "../utils/report/csvbuild.js";
import { downloadCsv } from "../utils/report/downloadCsv.js";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

// Sama dengan getNow() di desktop (src/utilities/receipt.js), format "Waktu Unduh".
export function desktopNow(date = new Date()) {
  return {
    timestamp: date.toISOString(),
    hari: HARI[date.getDay()],
    tgl: String(date.getDate()).padStart(2, "0"),
    bln: BULAN[date.getMonth()],
    blnNum: String(date.getMonth() + 1).padStart(2, "0"),
    thn: String(date.getFullYear()),
    jam: String(date.getHours()).padStart(2, "0"),
    mnt: String(date.getMinutes()).padStart(2, "0"),
    dtk: String(date.getSeconds()).padStart(2, "0"),
  };
}

// "Waktu Unduh" pada desktop: `${tgl}-${blnNum}-${thn} ${jam}:${mnt}:${dtk}`.
export function downloadStamp(date = new Date()) {
  const t = desktopNow(date);
  return `${t.tgl}-${t.blnNum}-${t.thn} ${t.jam}:${t.mnt}:${t.dtk}`;
}

/**
 * Riwayat transaksi, satu file per hari, persis seperti desktop.
 * @param {Array} trxs payload transaksi tersinkron
 * @param {{ categories?: Array, paymentMethods?: Array, receiptAdditionals?: Array }} meta
 */
export function exportRiwayatDesktop(trxs = [], meta = {}) {
  const at = downloadStamp();
  const extra = Array.isArray(meta.receiptAdditionals) ? meta.receiptAdditionals : [];
  const extraFields = extra.filter((f) => f && f.category === "receipt" && f.visible !== false);
  const content = csvByDay(
    trxs,
    trxHeaderWith(extraFields),
    (t, stamp) => trxRow(t, stamp, meta.categories || [], meta.paymentMethods || [], null, extraFields),
    at,
    extraFields,
  );
  downloadCsv("Transaksi", content || TRX_HEADER);
  return { count: trxs.length, empty: !content };
}

// csvPerMenu desktop mengiterasi KATALOG menu (semua menu termasuk yang belum
// terjual), sedangkan web app tidak menyimpan katalog di sisi browser. Katalog
// diturunkan dari item yang muncul di transaksi periode ini supaya kolom dan
// format tetap sama; menu yang belum pernah terjual tidak bisa diketahui web.
export function menuFromTransactions(trxs = []) {
  const seen = new Map();
  for (const t of trxs) {
    for (const item of t?.items || []) {
      const nama = item?.nama;
      if (!nama || seen.has(nama)) continue;
      seen.set(nama, { nama, kategori: item.kategori || "", harga: Number(item.harga) || 0, modal: Number(item.modal) || 0 });
    }
  }
  return [...seen.values()];
}

/** Laporan penjualan per menu (format desktop "CSV Per Item"). */
export function exportLaporanPerMenuDesktop(trxs = [], menu = [], meta = {}) {
  const at = downloadStamp();
  // Menu eksplisit (bila ada) diutamakan; kalau kosong, turunkan dari transaksi.
  const catalog = menu.length ? menu : menuFromTransactions(trxs);
  const content = csvPerMenu(trxs, catalog, at, meta.categories || [], meta.categoryTags || null, meta.hppForItem || null);
  downloadCsv("Laporan_Per_Item", content);
}

/** Laporan ringkas harian (format desktop "CSV Laporan"). */
export function exportLaporanRingkasDesktop(trxs = [], meta = {}) {
  const at = downloadStamp();
  const content = csvLaporan(trxs, at, meta);
  downloadCsv("Laporan", content);
}

/** Sales rate (format desktop). */
export function exportSalesRateDesktop(trxs = [], menu = [], meta = {}) {
  const at = downloadStamp();
  const content = csvSalesRate(trxs, menu, at, meta.hppForItem || null, meta.categories || [], meta.categoryTags || null);
  downloadCsv("Sales_Rate", content);
}

/** Rekap metode bayar (format desktop). */
export function exportMetodeBayarDesktop(trxs = [], meta = {}) {
  const at = downloadStamp();
  const content = csvMetodeBayar(trxs, at, meta.paymentMethods || []);
  downloadCsv("Metode_Bayar", content);
}
