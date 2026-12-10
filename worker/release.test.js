import { describe, expect, it } from "vitest";
import { downloadFilename, manifest, metadataOf, validVersion } from "./release.js";

describe("validVersion", () => {
  it("menerima x.y.z dan menolak bentuk lain", () => {
    expect(validVersion("1.5.2")).toBe(true);
    expect(validVersion(" 2.0.0 ")).toBe(true);
    for (const bad of ["1.5", "v1.5.2", "1.5.2.1", "abc", "", null, undefined]) {
      expect(validVersion(bad), String(bad)).toBe(false);
    }
  });
});

describe("manifest", () => {
  it("mengarahkan update ke halaman rilis, bukan file .exe langsung", () => {
    expect(manifest({ version: "1.5.2", notes: "fix", origin: "https://den-pos.example" })).toEqual({
      version: "1.5.2",
      notes: "fix",
      url: "https://den-pos.example/rilis",
    });
  });

  it("catatan kosong menjadi null", () => {
    expect(manifest({ version: "1.0.0", notes: "", origin: "https://x.test" }).notes).toBeNull();
  });
});

describe("metadataOf", () => {
  const head = (customMetadata, size = 1000) => ({ customMetadata, size, uploaded: "2026-12-10T00:00:00.000Z" });

  it("membaca versi dan catatan dari metadata objek .exe", () => {
    expect(metadataOf(head({ version: "1.5.2", notes: "catatan" }))).toEqual({
      version: "1.5.2",
      notes: "catatan",
      size: 1000,
      uploadedAt: "2026-12-10T00:00:00.000Z",
    });
  });

  it("mengembalikan null saat objek tidak ada atau versinya rusak", () => {
    expect(metadataOf(undefined)).toBeNull();
    expect(metadataOf(head({ version: "v1" }))).toBeNull();
    expect(metadataOf(head({}))).toBeNull();
  });
});

describe("downloadFilename", () => {
  it("memakai versi dan tanpa spasi agar aman di header", () => {
    expect(downloadFilename("1.5.2")).toBe("DENPOS-Setup-1.5.2.exe");
  });
});
