import { useEffect, useState } from "react";

const G = "#1a5c38", W = "#fff", BD = "#e0e0d8", MT = "#888";
const GITHUB_REPO = "Danzel5005/DEN-POS.production";

// Halaman tersembunyi (tidak ada di NAV, hanya admin): menampilkan installer
// terbaru dan tautan unduhannya. File .exe tinggal di GitHub Releases, jadi
// halaman ini tidak menyimpan atau mentransfer file apa pun.
export default function ReleaseView() {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/releases/latest.json", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 404) return null;
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => { if (alive) setLatest(data); })
      .catch((err) => { if (alive) setError(err.message || "Gagal memuat info rilis."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const mb = (bytes) => (bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : "-");
  const download = latest?.asset?.url || latest?.url || `https://github.com/${GITHUB_REPO}/releases/latest`;

  return (
    <div>
      <h1 style={{ color: G, fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Rilis Installer</h1>
      <p style={{ color: MT, fontSize: 13, marginBottom: 16 }}>
        Installer DEN POS terbaru dari GitHub Releases. Aplikasi desktop otomatis menawarkan versi ini saat ada yang lebih baru.
      </p>

      <div style={{ background: W, border: `1px solid ${BD}`, borderRadius: 12, padding: 16, maxWidth: 560 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: G, marginBottom: 10 }}>Versi terbaru</div>
        {loading ? (
          <div style={{ color: MT, fontSize: 13 }}>Memuat…</div>
        ) : error ? (
          <div role="alert" style={{ color: "#c0392b", fontSize: 13 }}>{error}</div>
        ) : !latest ? (
          <div style={{ color: MT, fontSize: 13 }}>Belum ada rilis publik di GitHub.</div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, marginBottom: 10 }}>
              <span><span style={{ color: MT }}>Versi </span><strong>{latest.version}</strong></span>
              {latest.asset?.size ? <span><span style={{ color: MT }}>Ukuran </span>{mb(latest.asset.size)}</span> : null}
              {latest.asset?.name ? <span style={{ color: MT }}>{latest.asset.name}</span> : null}
            </div>
            {latest.notes && <p style={{ fontSize: 13, color: "#444", marginBottom: 10 }}>{latest.notes}</p>}
            <a href={download} target="_blank" rel="noreferrer" style={{ display: "inline-block", background: G, color: W, borderRadius: 8, padding: "9px 14px", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>
              Unduh installer
            </a>
            {!latest.asset && <div style={{ color: MT, fontSize: 12, marginTop: 8 }}>Aset .exe belum dilampirkan pada rilis ini.</div>}
          </>
        )}
      </div>
    </div>
  );
}
