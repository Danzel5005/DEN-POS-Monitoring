import { useState, useEffect, useCallback } from "react";
import { deviceService } from "../services/syncService";

const G = "#1a5c38", OR = "#e87c2a", W = "#fff", BD = "#e0e0d8", TX = "#1a1a1a", MT = "#888";

const STATUS_STYLE = {
  active: { bg: "#e8f5ee", color: G, label: "Aktif" },
  pending: { bg: "#fff0e8", color: "#c05a00", label: "Menunggu" },
  revoked: { bg: "#ffebee", color: "#d32f2f", label: "Dicabut" },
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
  const s = STATUS_STYLE[status] || { bg: "#eee", color: MT, label: status || "-" };
  return <span style={{ background: s.bg, color: s.color, padding: "3px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{s.label}</span>;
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

  const card = { background: W, border: `1px solid ${BD}`, borderRadius: 12, padding: 16, marginBottom: 16 };

  if (!storeId) {
    return (
      <div style={card}>
        <h1 style={{ color: G, fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Belum Ada Cabang</h1>
        <p style={{ color: MT, fontSize: 13, marginBottom: 12 }}>
          Akun ini belum punya akses ke cabang mana pun. Bila Anda pemilik cabang, masukkan kode cabang dari pemasangan awal aplikasi. Bila bukan, minta admin cabang menambahkan akun Anda.
        </p>
        <form onSubmit={claim} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            value={claimCode}
            onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
            placeholder="Kode cabang (mis. WARUNG-A)"
            maxLength={40}
            style={{ flex: 1, minWidth: 200, padding: "10px 12px", border: `1px solid ${BD}`, borderRadius: 8, fontSize: 16, letterSpacing: 1, fontFamily: "monospace", outline: "none" }}
            disabled={claimBusy}
          />
          <button type="submit" disabled={claimBusy || claimCode.trim().length < 3}
            style={{ padding: "10px 18px", background: claimBusy ? "#aaa" : G, color: W, border: "none", borderRadius: 8, fontWeight: 700, cursor: claimBusy ? "not-allowed" : "pointer", fontSize: 13 }}>
            {claimBusy ? "Mengklaim…" : "Klaim Cabang"}
          </button>
        </form>
        <p style={{ color: MT, fontSize: 11, margin: "8px 0 0" }}>
          Klaim hanya berhasil untuk cabang yang belum punya admin — mencegah pengambilalihan cabang yang sudah berisi data.
        </p>
        {msg && (
          <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, fontSize: 12, background: msg.type === "ok" ? "#e8f5ee" : "#ffebee", color: msg.type === "ok" ? G : "#d32f2f" }}>
            {msg.text}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <h1 style={{ color: G, fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Perangkat Cabang</h1>
      <p style={{ color: MT, fontSize: 13, marginBottom: 16 }}>
        Cabang <strong style={{ color: TX }}>{store.name}</strong>
        {store.public_id ? <> · kode <span style={{ fontFamily: "monospace" }}>{store.public_id}</span></> : null}
        {" "}· peran Anda <strong style={{ color: TX }}>{role || "—"}</strong>
      </p>

      {/* Form pairing — admin cabang saja */}
      {isAdmin ? (
        <div style={card}>
          <form onSubmit={doPair} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Kode pairing (mis. 9WMF3J99)"
              maxLength={12}
              style={{ flex: 1, minWidth: 200, padding: "10px 12px", border: `1px solid ${BD}`, borderRadius: 8, fontSize: 16, letterSpacing: 2, fontFamily: "monospace", outline: "none" }}
              disabled={busy}
            />
            <button type="submit" disabled={busy || code.trim().length < 4}
              style={{ padding: "10px 18px", background: busy ? "#aaa" : G, color: W, border: "none", borderRadius: 8, fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 13 }}>
              {busy ? "Menghubungkan…" : `Hubungkan ke ${store.name}`}
            </button>
          </form>
          <p style={{ color: MT, fontSize: 11, margin: "8px 0 0" }}>
            Kode diambil dari DEN POS → Pengaturan → Sync Cloud. Kode berlaku 10 menit dan hanya bisa dipakai sekali.
          </p>
          {msg && (
            <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, fontSize: 12, background: msg.type === "ok" ? "#e8f5ee" : "#ffebee", color: msg.type === "ok" ? G : "#d32f2f" }}>
              {msg.text}
            </div>
          )}
        </div>
      ) : (
        <div style={{ ...card, background: "#fff8f0", borderColor: OR }}>
          <p style={{ color: "#c05a00", fontSize: 13, margin: 0 }}>
            Hanya admin cabang {store.name} yang dapat memasangkan atau mencabut perangkat.
          </p>
          {msg && <div style={{ marginTop: 10, fontSize: 12, color: msg.type === "ok" ? G : "#d32f2f" }}>{msg.text}</div>}
        </div>
      )}

      {/* Daftar perangkat cabang aktif */}
      <div style={{ ...card, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "12px 16px", borderBottom: `1px solid ${BD}`, fontWeight: 700, color: G, fontSize: 14 }}>
          Perangkat di Cabang Ini ({devices.length})
        </div>
        {loading ? (
          <div style={{ padding: 20, color: MT, fontSize: 13 }}>Memuat…</div>
        ) : devices.length === 0 ? (
          <div style={{ padding: 20, color: MT, fontSize: 13 }}>
            {isAdmin ? "Belum ada perangkat. Hubungkan lewat kode di atas." : "Belum ada perangkat di cabang ini."}
          </div>
        ) : (
          devices.map((d) => (
            <div key={d.device_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 16px", borderTop: `1px solid ${BD}` }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, color: TX, fontSize: 13 }}>{d.device_name || "Perangkat POS"}</div>
                <div style={{ color: MT, fontSize: 11, fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}>{d.device_id}</div>
                <div style={{ color: MT, fontSize: 11 }}>Terakhir online: {fmt(d.last_seen_at)}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Pill status={d.status} />
                {isAdmin && (
                  <button onClick={() => toggle(d)}
                    style={{ padding: "6px 12px", background: W, border: `1px solid ${d.status === "revoked" ? G : "#d32f2f"}`, color: d.status === "revoked" ? G : "#d32f2f", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                    {d.status === "revoked" ? "Aktifkan" : "Cabut"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {isAdmin && audit.length > 0 && (
        <div style={{ ...card, padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${BD}`, fontWeight: 700, color: G, fontSize: 14 }}>Riwayat Akses</div>
          {audit.map((e) => (
            <div key={e.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 16px", borderTop: `1px solid ${BD}`, fontSize: 12 }}>
              <span style={{ color: TX }}>{ACTION_LABEL[e.action] || e.action}
                {e.device_id ? <span style={{ color: MT, fontFamily: "monospace" }}> · {e.device_id}</span> : null}
              </span>
              <span style={{ color: MT, whiteSpace: "nowrap" }}>{fmt(e.created_at)}</span>
            </div>
          ))}
        </div>
      )}

      <p style={{ color: MT, fontSize: 11 }}>
        Perangkat yang dicabut berhenti mengirim data; aplikasi POS menandai perangkat "belum terpasang" otomatis. Satu perangkat hanya terikat satu cabang.
      </p>
    </div>
  );
}
