import { describe, expect, it } from "vitest";
import { emailToUsername, isLegacyInternalEmail, loginIdentifierToEmail } from "./supabaseClient";

describe("loginIdentifierToEmail", () => {
  it("meneruskan email asli apa adanya (dinormalisasi huruf kecil)", () => {
    expect(loginIdentifierToEmail("Budi@Warung.ID")).toBe("budi@warung.id");
    expect(loginIdentifierToEmail("  siti@contoh.co.id ")).toBe("siti@contoh.co.id");
  });

  it("memetakan username akun lama ke domain internal", () => {
    expect(loginIdentifierToEmail("admin")).toBe("admin@pos.local");
    expect(loginIdentifierToEmail("  Admin ")).toBe("admin@pos.local");
  });

  it("string kosong tetap kosong, bukan '@pos.local'", () => {
    expect(loginIdentifierToEmail("")).toBe("");
    expect(loginIdentifierToEmail(null)).toBe("");
  });
});

describe("emailToUsername", () => {
  it("mengambil local-part dari kedua bentuk", () => {
    expect(emailToUsername("budi@warung.id")).toBe("budi");
    expect(emailToUsername("admin@pos.local")).toBe("admin");
    expect(emailToUsername(null)).toBe("");
  });
});

describe("isLegacyInternalEmail", () => {
  it("hanya menandai domain internal lama", () => {
    expect(isLegacyInternalEmail("admin@pos.local")).toBe(true);
    expect(isLegacyInternalEmail("ADMIN@POS.LOCAL")).toBe(true);
    expect(isLegacyInternalEmail("budi@warung.id")).toBe(false);
    expect(isLegacyInternalEmail("")).toBe(false);
  });

  it("tidak salah menandai domain yang mirip", () => {
    expect(isLegacyInternalEmail("admin@pos.local.id")).toBe(false);
    expect(isLegacyInternalEmail("admin@notpos.local")).toBe(false);
  });
});
