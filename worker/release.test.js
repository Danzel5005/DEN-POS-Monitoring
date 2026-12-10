import { describe, expect, it } from "vitest";
import { manifestFromRelease, pickInstallerAsset, tagToVersion, usableRelease } from "./release.js";

const release = (over = {}) => ({
  tag_name: "v1.5.2",
  name: "",
  draft: false,
  prerelease: false,
  html_url: "https://github.com/Danzel5005/DEN-POS.production/releases/tag/v1.5.2",
  assets: [{ name: "DEN POS Setup 1.5.2.exe", size: 94_000_000, browser_download_url: "https://example.test/x.exe" }],
  ...over,
});

describe("tagToVersion", () => {
  it("membuang prefix v dan spasi", () => {
    expect(tagToVersion("v1.5.2")).toBe("1.5.2");
    expect(tagToVersion(" 1.5.2 ")).toBe("1.5.2");
    expect(tagToVersion(null)).toBe("");
  });
});

describe("pickInstallerAsset", () => {
  it("memilih .exe setup, bukan blockmap atau arsip lain", () => {
    const assets = [
      { name: "latest.yml" },
      { name: "DEN POS Setup 1.5.2.exe.blockmap" },
      { name: "DEN POS Setup 1.5.2.exe", size: 10 },
    ];
    expect(pickInstallerAsset(assets).name).toBe("DEN POS Setup 1.5.2.exe");
  });

  it("tahan terhadap variasi nama bertitik", () => {
    expect(pickInstallerAsset([{ name: "DEN.POS.Setup.1.5.0.exe" }]).name).toBe("DEN.POS.Setup.1.5.0.exe");
  });

  it("null bila tidak ada .exe atau daftar aset tidak ada", () => {
    expect(pickInstallerAsset([{ name: "notes.txt" }])).toBeNull();
    expect(pickInstallerAsset(undefined)).toBeNull();
  });
});

describe("usableRelease", () => {
  it("menolak draft dan prerelease", () => {
    expect(usableRelease(release())).not.toBeNull();
    expect(usableRelease(release({ draft: true }))).toBeNull();
    expect(usableRelease(release({ prerelease: true }))).toBeNull();
    expect(usableRelease(null)).toBeNull();
  });
});

describe("manifestFromRelease", () => {
  it("mengubah rilis GitHub menjadi manifest update-check", () => {
    const manifest = manifestFromRelease(release({ name: "v1.5.2 New Licensing Update" }));
    expect(manifest.version).toBe("1.5.2");
    expect(manifest.notes).toBe("v1.5.2 New Licensing Update");
    expect(manifest.url).toBe("https://github.com/Danzel5005/DEN-POS.production/releases/tag/v1.5.2");
    expect(manifest.asset.name).toBe("DEN POS Setup 1.5.2.exe");
    expect(manifest.asset.size).toBe(94_000_000);
  });

  it("nama rilis kosong menjadi notes null", () => {
    expect(manifestFromRelease(release({ name: "   " })).notes).toBeNull();
  });

  it("tanpa aset .exe tetap menghasilkan manifest, asset null", () => {
    const manifest = manifestFromRelease(release({ assets: [] }));
    expect(manifest.version).toBe("1.5.2");
    expect(manifest.asset).toBeNull();
  });

  it("null untuk rilis yang tidak bisa diumumkan", () => {
    expect(manifestFromRelease(release({ prerelease: true }))).toBeNull();
  });
});
