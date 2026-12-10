// Helper murni endpoint rilis (dites di worker/release.test.js).
//
// Installer TIDAK disimpan di Cloudflare. R2 butuh aktivasi + billing dan
// menggagalkan deploy bila bucket belum ada, jadi file .exe tetap di GitHub
// Releases repo DEN POS production. Worker hanya memetakan rilis GitHub ke
// bentuk manifest yang dibaca electron/update-check.cjs.

export const GITHUB_API = "https://api.github.com";

// Nama aset installer berubah antar-rilis ("DEN POS Setup 1.5.2.exe" vs
// "DEN.POS.Setup.1.5.0.exe"), jadi pencocokan dibuat longgar.
export function pickInstallerAsset(assets = []) {
  const exe = (Array.isArray(assets) ? assets : []).filter((a) => /\.exe$/i.test(a?.name || ""));
  return exe.find((a) => /setup/i.test(a.name)) || exe[0] || null;
}

// Draft dan prerelease tidak boleh diumumkan sebagai update.
export function usableRelease(release) {
  if (!release || release.draft || release.prerelease) return null;
  return typeof release.tag_name === "string" ? release : null;
}

export function tagToVersion(tag) {
  return String(tag || "").trim().replace(/^v/i, "");
}

// Manifest untuk electron/update-check.cjs: version, notes, url. URL menunjuk
// halaman rilis GitHub (publik), bukan file yang disimpan di Cloudflare.
export function manifestFromRelease(release) {
  const usable = usableRelease(release);
  if (!usable) return null;
  const asset = pickInstallerAsset(usable.assets);
  return {
    version: tagToVersion(usable.tag_name),
    notes: typeof usable.name === "string" && usable.name.trim() ? usable.name.trim() : null,
    url: usable.html_url,
    asset: asset ? { name: asset.name, size: asset.size, url: asset.browser_download_url } : null,
  };
}
