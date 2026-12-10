// Helper murni endpoint rilis (dites di worker/release.test.js).

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

// Satu objek: versi & catatan disimpan sebagai customMetadata objek .exe,
// sehingga tidak ada manifest terpisah yang bisa tidak sinkron.
export const EXE_KEY = "releases/den-pos-setup.exe";

export function validVersion(value) {
  return /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(value ?? "").trim());
}

export function downloadFilename(version) {
  return `DENPOS-Setup-${version}.exe`;
}

// Manifest dibaca electron/update-check.cjs: butuh version, notes, dan url.
// URL menunjuk halaman rilis tersembunyi (wajib login admin), bukan file .exe.
export function manifest({ version, notes, origin }) {
  return { version, notes: notes || null, url: `${origin}/rilis` };
}

export function metadataOf(head) {
  const meta = head?.customMetadata || {};
  if (!validVersion(meta.version)) return null;
  return { version: meta.version.trim(), notes: meta.notes || null, size: head.size, uploadedAt: head.uploaded };
}
