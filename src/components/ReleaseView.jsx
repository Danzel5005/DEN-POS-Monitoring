import { useEffect, useState } from "react";
import { PageHead } from "./ui";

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
      <PageHead title="Rilis installer">
        Installer DEN POS terbaru dari GitHub Releases. Aplikasi desktop menawarkannya otomatis saat ada versi lebih baru.
      </PageHead>

      <div className="panel panel-pad max-w-xl">
        {loading ? <p className="muted">Memuat info rilis…</p>
          : error ? <p role="alert" className="notice notice-error !mb-0">{error}</p>
          : !latest ? <p className="muted">Belum ada rilis publik di GitHub.</p>
          : <>
            <p className="text-2xl font-extrabold">Versi {latest.version}</p>
            <p className="muted text-sm mt-1 mb-3 break-all">{[latest.asset?.name, latest.asset?.size ? mb(latest.asset.size) : null].filter(Boolean).join(", ")}</p>
            {latest.notes && <p className="text-sm mb-4">{latest.notes}</p>}
            <a href={download} target="_blank" rel="noreferrer" className="btn btn-primary">Unduh installer</a>
            {!latest.asset && <p className="hint">Aset .exe belum dilampirkan pada rilis ini.</p>}
          </>}
      </div>
    </div>
  );
}
