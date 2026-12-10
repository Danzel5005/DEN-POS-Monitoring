import { useEffect, useState } from "react";
import { releaseService } from "../services/releaseService";
import { formatDateTime } from "../utils/formatters";

const G = "#1a5c38", W = "#fff", BD = "#e0e0d8", MT = "#888";

// Halaman tersembunyi: tidak ada di NAV, hanya admin yang bisa membukanya.
// Dipakai untuk mengunggah installer DEN POS terbaru ke R2 lewat Worker.
export default function ReleaseView() {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ version: "", notes: "", file: null });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      setLatest(await releaseService.latest());
    } catch (err) {
      setError(err.message || "Gagal memuat info rilis.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const upload = async (e) => {
    e.preventDefault();
    setMsg(null);
    if (!form.file) { setMsg({ type: "err", text: "Pilih file .exe terlebih dahulu." }); return; }
    if (!/^\d+\.\d+\.\d+$/.test(form.version.trim())) {
      setMsg({ type: "err", text: "Versi harus berformat x.y.z (contoh 1.5.3)." });
      return;
    }
    setBusy("upload");
    try {
      await releaseService.upload(form.file, form.version.trim(), form.notes.trim());
      setMsg({ type: "ok", text: `Installer ${form.version.trim()} berhasil diunggah.` });
      setForm({ version: "", notes: "", file: null });
      e.target.reset();
      await load();
    } catch (err) {
      setMsg({ type: "err", text: err.message || "Unggahan gagal." });
    } finally {
      setBusy("");
    }
  };

  const download = async () => {
    setMsg(null);
    setBusy("download");
    try {
      const { blob, name } = await releaseService.download();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = name;
      a.click();
      URL.revokeObjectURL(href);
    } catch (err) {
      setMsg({ type: "err", text: err.message || "Unduhan gagal." });
    } finally {
      setBusy("");
    }
  };

  const input = { width: "100%", padding: "10px 12px", border: `1px solid ${BD}`, borderRadius: 8, fontSize: 13, outline: "none", boxSizing: "border-box" };
  const mb = (bytes) => (bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "-");

  return (
    <div>
      <h1 style={{ color: G, fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Rilis Installer</h1>
      <p style={{ color: MT, fontSize: 13, marginBottom: 16 }}>
        Unggah installer DEN POS terbaru. Aplikasi desktop otomatis menawarkan versi ini saat ada yang lebih baru.
      </p>

      {msg && (
        <div role="alert" style={{ marginBottom: 12, padding: "10px 14px", borderRadius: 8, fontSize: 13, background: msg.type === "ok" ? "#e8f5ee" : "#fef0f0", color: msg.type === "ok" ? G : "#c0392b" }}>
          {msg.text}
        </div>
      )}

      <div style={{ background: W, border: `1px solid ${BD}`, borderRadius: 12, padding: 16, maxWidth: 560, marginBottom: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: G, marginBottom: 10 }}>Versi terpasang di server</div>
        {loading ? (
          <div style={{ color: MT, fontSize: 13 }}>Memuat…</div>
        ) : error ? (
          <div style={{ color: "#c0392b", fontSize: 13 }}>{error}</div>
        ) : !latest ? (
          <div style={{ color: MT, fontSize: 13 }}>Belum ada installer yang diunggah.</div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, marginBottom: 10 }}>
              <span><span style={{ color: MT }}>Versi </span><strong>{latest.version}</strong></span>
              <span><span style={{ color: MT }}>Ukuran </span>{mb(latest.size)}</span>
              <span><span style={{ color: MT }}>Diunggah </span>{formatDateTime(latest.uploadedAt)}</span>
            </div>
            {latest.notes && <p style={{ fontSize: 13, color: "#444", marginBottom: 10 }}>{latest.notes}</p>}
            <button onClick={download} disabled={busy === "download"} style={{ background: G, color: W, border: 0, borderRadius: 8, padding: "9px 14px", fontSize: 13, fontWeight: 700, cursor: busy === "download" ? "default" : "pointer" }}>
              {busy === "download" ? "Mengunduh…" : "Unduh installer"}
            </button>
          </>
        )}
      </div>

      <form onSubmit={upload} style={{ background: W, border: `1px solid ${BD}`, borderRadius: 12, padding: 16, maxWidth: 560, display: "grid", gap: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: G }}>Unggah installer baru</div>
        <div>
          <label style={{ display: "block", fontSize: 12, marginBottom: 4, color: "#555" }}>Versi (x.y.z)</label>
          <input style={input} value={form.version} onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))} placeholder="1.5.3" />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, marginBottom: 4, color: "#555" }}>Catatan rilis (opsional)</label>
          <textarea style={{ ...input, minHeight: 70, resize: "vertical" }} value={form.notes} maxLength={500} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Ringkasan perubahan" />
        </div>
        <div>
          <label style={{ display: "block", fontSize: 12, marginBottom: 4, color: "#555" }}>File installer (.exe, maks 100 MB)</label>
          <input type="file" accept=".exe" onChange={(e) => setForm((f) => ({ ...f, file: e.target.files?.[0] || null }))} style={{ fontSize: 13 }} />
          {form.file && <div style={{ fontSize: 12, color: MT, marginTop: 4 }}>{form.file.name} — {mb(form.file.size)}</div>}
        </div>
        <button type="submit" disabled={busy === "upload"} style={{ background: busy === "upload" ? "#8fae9f" : G, color: W, border: 0, borderRadius: 8, padding: "10px 14px", fontSize: 13, fontWeight: 700, cursor: busy === "upload" ? "default" : "pointer" }}>
          {busy === "upload" ? "Mengunggah…" : "Unggah installer"}
        </button>
      </form>
    </div>
  );
}
