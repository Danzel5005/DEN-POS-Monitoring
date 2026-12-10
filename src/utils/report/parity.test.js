import { describe, expect, it } from "vitest";
import { trxRow, TRX_HEADER, csvByDay, csvPerMenu } from "./csvbuild.js";

// Transaksi berbentuk payload POS seperti yang tersimpan di synced_transactions.
const trx = {
  id: "TRX-1512251",
  hari: "Senin", tgl: "15", bln: "Desember", thn: "2025",
  jam: "10", mnt: "30", dtk: "00",
  metodeBayar: "cash", subtotal: 50000, discount: 0, service: 0, pajak: 0,
  total: 50000, bayar: 50000, kembalian: 0,
  items: [{ nama: "Kopi Black", kategori: "minuman", harga: 20000, qty: 2, modal: 8000 }],
};

describe("keluaran CSV identik dengan desktop", () => {
  it("header transaksi persis seperti desktop", () => {
    expect(TRX_HEADER).toContain("No.Trx,Hari,Tanggal,Jam,Metode,Nama Item,Kategori");
    expect(TRX_HEADER.endsWith("Status,Alasan Void,Waktu Unduh")).toBe(true);
  });

  it("satu baris per item dengan urutan kolom desktop", () => {
    const row = trxRow(trx, "15-12-2025 10:30:00", [], [])[0];
    const cols = row.split(",");
    expect(cols[0]).toBe("TRX-1512251");
    expect(cols[1]).toBe("Senin");
    expect(cols[5]).toBe('"Kopi Black"');
    expect(cols[7]).toBe("2");
    expect(cols[8]).toBe("20000");
    expect(cols[9]).toBe("8000");
    expect(cols[11]).toBe("16000");  // qty x modal
    expect(cols[cols.length - 1]).toBe("15-12-2025 10:30:00");
  });

  it("file per hari diawali penanda tanggal seperti desktop", () => {
    const out = csvByDay([trx], TRX_HEADER, (t, at) => trxRow(t, at, [], []), "15-12-2025 10:30:00");
    expect(out.startsWith("===== Senin, 15 Desember 2025 =====")).toBe(true);
    expect(out).toContain(TRX_HEADER);
  });

  it("laporan per item memuat ringkasan transaksi", () => {
    const out = csvPerMenu([trx], [{ nama: "Kopi Black", kategori: "minuman", harga: 20000, modal: 8000 }], "15-12-2025 10:30:00");
    expect(out).toContain("RINGKASAN TRANSAKSI");
    expect(out).toContain("Kopi Black");
    expect(out).toContain("Terjual");
  });
});
