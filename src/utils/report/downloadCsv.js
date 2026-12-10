// Penulisan CSV persis seperti desktop app (doCSV di useHistory.js), tetapi
// lewat browser: desktop menyimpan ke disk via IPC, web memicu unduhan file.
//
// Format isi file TIDAK dibuat di sini — isinya berasal dari src/utils/report/
// csvbuild.js yang merupakan salinan langsung generator desktop, sehingga kolom
// dan urutannya identik dengan ekspor desktop.
export function downloadCsv(filename, content) {
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const safe = String(filename || "laporan").replace(/[\\/:*?"<>|]/g, "-");
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `${safe}_${stamp}.csv`;
  a.click();
  URL.revokeObjectURL(href);
}
