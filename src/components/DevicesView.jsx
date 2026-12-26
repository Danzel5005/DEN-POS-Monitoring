import { useState, useEffect, useCallback } from "react";
import { deviceService } from "../services/syncService";
import { PageHead } from "./ui";

const STATUS = {
  active: { tone: "tag-ok", label: "Aktif" },
  pending: { tone: "tag-warn", label: "Menunggu" },
  revoked: { tone: "tag-void", label: "Dicabut" },
};

const ACTION_LABEL = {
  pair: "Dipasangkan",
  revoke: "Dicabut",
  activate: "Diaktifkan",
  claim_store: "Cabang diklaim",
  grant_access: "Akses diberikan",
  revoke_access: "Akses dicabut",
};

function Pill({ status }) {
  const s = STATUS[status] || { tone: "", label: status || "-" };
  return <span className={`tag ${s.tone}`}>{s.label}</span>;
}

function fmt(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return iso; }
}

/**
 * Halaman perangkat untuk CABANG AKTIF saja.
 * Tombol pairing hanya muncul untuk admin cabang; server tetap menolak
 * pairing/revoke dari non-admin walau tombolnya dipaksa tampil.
 */
export default function DevicesView({ store, role, onClaimed }) {
  const isAdmin = role === "admin";
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { type: 'ok'|'err', text }
  const [devices, setDevices] = useState([]);
  const [audit, setAudit] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimCode, setClaimCode] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);

  const storeId = store?.id;

  const load = useCallback(async () => {
    if (!storeId) { setDevices([]); setAudit([]); setLoading(false); return; }
    setLoading(true);
    const [list, events] = await Promise.all([
      deviceService.listDevices(storeId),
      isAdmin ? deviceService.listAudit(storeId, 20) : Promise.resolve([]),
    ]);
    setDevices(list);
    setAudit(events);
    setLoading(false);
  }, [storeId, isAdmin]);

  useEffect(() => { setMsg(null); setCode(""); load(); }, [load]);

  const doPair = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const res = await deviceService.pair(code, storeId);
    if (res.ok) {
      setMsg({ type: "ok", text: `Berhasil! Perangkat terhubung ke "${res.storeName || store?.name || "cabang ini"}".` });
      setCode("");
      await load();
    } else {
      setMsg({ type: "err", text: res.error });
    }
    setBusy(false);
  };

  const toggle = async (dev) => {
    const isRevoked = dev.status === "revoked";
    const fn = isRevoked ? deviceService.activateDevice : deviceService.revokeDevice;
    const res = await fn(dev.device_id);
    if (res.ok) { setMsg({ type: "ok", text: isRevoked ? "Perangkat diaktifkan." : "Perangkat dicabut." }); await load(); }
    else setMsg({ type: "err", text: res.error });
  };

  const claim = async (e) => {
    e.preventDefault();
    setClaimBusy(true); setMsg(null);
    const res = await deviceService.claimStore(claimCode);
    if (res.ok) {
      setClaimCode("");
      onClaimed?.();
    } else {
      setMsg({ type: "err", text: res.error });
      setClaimBusy(false);
    }
  };

  const message = msg && <div role="status" className={`notice mt-3 !mb-0 ${msg.type === "ok" ? "" : "notice-error"}`}>{msg.text}</div>;

  if (!storeId) {
    return (
      <div>
        <PageHead title="Belum ada cabang">
          Akun ini belum punya akses ke cabang mana pun. Jika Anda pemilik cabang, masukkan kode cabang dari pemasangan awal aplikasi. Jika bukan, minta admin cabang menambahkan akun Anda.
        </PageHead>
        <div className="panel panel-pad">
          <form onSubmit={claim} className="flex flex-wrap items-end gap-2">
            <label className="field grow basis-[220px]">Kode cabang
              <input className="input" value={claimCode} onChange={(e) => setClaimCode(e.target.value.toUpperCase())} placeholder="Contoh: WARUNG-A" maxLength={40} disabled={claimBusy} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={claimBusy || claimCode.trim().length < 3}>{claimBusy ? "Mengklaim…" : "Klaim cabang"}</button>
          </form>
          <p className="hint">Klaim hanya berhasil untuk cabang yang belum punya admin, supaya cabang berisi data tidak bisa diambil alih.</p>
          {message}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHead title="Perangkat">
        Cabang {store.name}{store.public_id ? `, kode ${store.public_id}` : ""}. Peran Anda: {role || "—"}.
      </PageHead>

      {isAdmin ? (
        <div className="panel panel-pad">
          <form onSubmit={doPair} className="flex flex-wrap items-end gap-2">
            <label className="field grow basis-[220px]">Kode pairing
              <input className="input tracking-widest" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Contoh: 9WMF3J99" maxLength={12} disabled={busy} />
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy || code.trim().length < 4}>{busy ? "Menghubungkan…" : "Hubungkan perangkat"}</button>
          </form>
          <p className="hint">Ambil kode di DEN POS: Pengaturan, lalu Sync Cloud. Berlaku 10 menit, sekali pakai.</p>
          {message}
        </div>
      ) : (
        <div className="notice notice-warn">
          Hanya admin cabang {store.name} yang dapat memasangkan atau mencabut perangkat.
          {message}
        </div>
      )}

      <section className="panel">
        <h2 className="panel-title">Perangkat di cabang ini ({devices.length})</h2>
        {loading ? <div className="empty">Memuat perangkat…</div>
          : devices.length === 0 ? <div className="empty">{isAdmin ? "Belum ada perangkat. Hubungkan lewat kode di atas." : "Belum ada perangkat di cabang ini."}</div>
          : devices.map((d) => (
            <div key={d.device_id} className="row">
              <div className="min-w-0">
                <strong>{d.device_name || "Perangkat POS"}</strong> <Pill status={d.status} />
                <div className="muted text-xs">Terakhir online {fmt(d.last_seen_at)}</div>
                <div className="muted text-xs break-all">{d.device_id}</div>
              </div>
              {isAdmin && (
                <button type="button" onClick={() => toggle(d)} className={`btn ${d.status === "revoked" ? "" : "btn-danger"}`}>
                  {d.status === "revoked" ? "Aktifkan" : "Cabut akses"}
                </button>
              )}
            </div>
          ))}
      </section>

      {isAdmin && audit.length > 0 && (
        <section className="panel">
          <h2 className="panel-title">Riwayat akses</h2>
          {audit.map((e) => (
            <div key={e.id} className="row">
              <span className="break-all">{ACTION_LABEL[e.action] || e.action}{e.device_id ? <span className="muted text-xs"> {e.device_id}</span> : null}</span>
              <span className="muted text-xs">{fmt(e.created_at)}</span>
            </div>
          ))}
        </section>
      )}

      <p className="hint">Perangkat yang dicabut berhenti mengirim data dan ditandai belum terpasang di aplikasi kasir. Satu perangkat hanya terikat satu cabang.</p>
    </div>
  );
}
