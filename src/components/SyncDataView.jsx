import { useState, useEffect } from "react";
import { syncDataService, isVoided } from "../services/syncService";
import { getPaymentLabel } from "../utils/formatters";
import { PageHead } from "./ui";

function rupiah(n) {
  return "Rp " + (Number(n) || 0).toLocaleString("id-ID");
}
function fmt(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return iso; }
}

// SyncDataView — transaksi yang tersinkron dari perangkat POS ke cloud.
// RLS di database menjamin user hanya melihat data store miliknya.
export default function SyncDataView({ store }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(100);

  useEffect(() => {
    let alive = true;
    if (!store?.id) { setRows([]); setLoading(false); return undefined; }
    setLoading(true);
    syncDataService.listTransactions({ storeId: store.id, limit }).then((data) => {
      if (alive) { setRows(data); setLoading(false); }
    });
    return () => { alive = false; };
  }, [limit, store?.id]);

  // Transaksi void (termasuk yang dihapus di POS) tidak dihitung sebagai nilai.
  const active = rows.filter((r) => !isVoided(r));
  const total = active.reduce((s, r) => s + (Number(r.total) || 0), 0);
  const voided = rows.length - active.length;

  return (
    <div>
      <PageHead title="Data tersinkron">
        {loading ? "Transaksi yang dikirim otomatis dari perangkat kasir."
          : `${rows.length} transaksi terbaru, total ${rupiah(total)}${voided ? `, ${voided} void tidak dihitung` : ""}.`}
      </PageHead>

      <div className="panel">
        {loading ? (
          <div className="empty">Memuat transaksi tersinkron…</div>
        ) : rows.length === 0 ? (
          <div className="empty"><strong>Belum ada data tersinkron</strong>Hubungkan perangkat di tab Perangkat, lalu tunggu sinkronisasi otomatis (tiap 5 menit).</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Waktu</th><th>No. transaksi</th><th>Pelanggan</th><th>Metode</th><th className="num">Total</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.trxId || i}>
                    <td className="whitespace-nowrap">{fmt(r.occurredAt || r.createdAt)}</td>
                    <td className="whitespace-nowrap">{r.trxId || r.id || "—"} {isVoided(r) && <span className="tag tag-void">VOID</span>}</td>
                    <td>{r.customerNama || r.customerName || r.customer || "—"}</td>
                    <td>{getPaymentLabel(r.metodeBayar || r.metode || r.paymentMethod, r.metodeBayarLabel)}</td>
                    <td className={`num font-bold ${isVoided(r) ? "struck" : ""}`}>{rupiah(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rows.length >= limit && <button type="button" className="btn" onClick={() => setLimit((n) => n + 100)}>Muat 100 lagi</button>}
    </div>
  );
}
