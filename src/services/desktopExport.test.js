import { describe, expect, it, vi, beforeEach } from "vitest";
import { downloadStamp, desktopNow } from "./desktopExport";

// "Waktu Unduh" harus sama bentuknya dengan desktop: "15-01-2025 10:00:00".
describe("desktopNow / downloadStamp", () => {
  const date = new Date(2025, 0, 15, 10, 0, 0); // 15 Jan 2025 10:00:00 waktu lokal

  it("memakai nama hari dan bulan berbahasa Indonesia seperti desktop", () => {
    const t = desktopNow(date);
    expect(t.hari).toBe("Rabu");
    expect(t.bln).toBe("Januari");
    expect(t.tgl).toBe("15");
    expect(t.thn).toBe("2025");
  });

  it("memformat Waktu Unduh seperti doCSV desktop", () => {
    expect(downloadStamp(date)).toBe("15-01-2025 10:00:00");
  });

  it("memberi nol di depan untuk tanggal/jam satu digit", () => {
    expect(downloadStamp(new Date(2025, 2, 3, 4, 5, 6))).toBe("03-03-2025 04:05:06");
  });
});
