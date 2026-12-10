import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8");

describe("desktop CSV wiring", () => {
  it("Riwayat mengekspor CSV desktop dari transaksi yang sudah difilter", () => {
    const src = read("../components/RiwayatView.jsx");
    expect(src).toContain("exportRiwayatDesktop(filteredTransactions)");
    expect(src).toContain("Download CSV (Desktop)");
  });

  it("Laporan menyediakan ekspor per item, sales rate, dan metode bayar", () => {
    const src = read("../components/LaporanView.jsx");
    expect(src).toContain("exportLaporanPerMenuDesktop(desktopTrx(), desktopMenu())");
    expect(src).toContain("exportSalesRateDesktop(");
    expect(src).toContain("exportMetodeBayarDesktop(");
  });

  it("service web memakai generator desktop, bukan menyalin ulang rumus", () => {
    const src = read("../services/desktopExport.js");
    expect(src).toContain("../utils/report/csvbuild.js");
    expect(src).toContain("csvByDay(");
    expect(src).toContain("trxRow(");
  });
});
