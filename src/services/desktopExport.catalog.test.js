import { describe, expect, it } from "vitest";
import { menuFromTransactions } from "./desktopExport";

describe("menuFromTransactions", () => {
  it("membangun katalog dari item yang muncul di transaksi, tanpa duplikat", () => {
    const trxs = [
      { items: [{ nama: "Kopi", kategori: "minuman", harga: 20000, modal: 8000, qty: 2 }] },
      { items: [{ nama: "Kopi", kategori: "minuman", harga: 20000, modal: 8000, qty: 1 }, { nama: "Roti", kategori: "makanan", harga: 15000, modal: 6000, qty: 1 }] },
    ];
    expect(menuFromTransactions(trxs)).toEqual([
      { nama: "Kopi", kategori: "minuman", harga: 20000, modal: 8000 },
      { nama: "Roti", kategori: "makanan", harga: 15000, modal: 6000 },
    ]);
  });

  it("aman untuk transaksi kosong atau tanpa items", () => {
    expect(menuFromTransactions([])).toEqual([]);
    expect(menuFromTransactions([{ items: [] }, {}])).toEqual([]);
  });

  it("melewati item tanpa nama", () => {
    expect(menuFromTransactions([{ items: [{ harga: 1000 }, { nama: "Teh" }] }])).toHaveLength(1);
  });
});
