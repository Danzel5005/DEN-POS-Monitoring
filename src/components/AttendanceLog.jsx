import { useEffect, useState } from "react";
import { attendanceService } from "../services/attendanceService";

export default function AttendanceLog({ store }) {
  const [rows, setRows] = useState([]);
  const [role, setRole] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    attendanceService.membership(store?.id)
      .then(async (membership) => {
        if (!alive || !membership || !["manager", "admin"].includes(membership.web_role)) return;
        setRole(membership.web_role);
        const data = await attendanceService.report(membership.store_id);
        if (alive) setRows(data);
      })
      .catch((err) => { if (alive) setError(err.message || "Gagal memuat log presensi."); });
    return () => { alive = false; };
  }, [store?.id]);

  if (!role && !error) return null;
  return <section className="attendance-print-area mt-8">
    <style>{`@media print { body * { visibility: hidden !important; } .attendance-print-area, .attendance-print-area * { visibility: visible !important; } .attendance-print-area { position: absolute; inset: 0; width: 100%; padding: 20px; } .attendance-print-area button { display: none !important; } }`}</style>
    <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-gray-900">Log Presensi</h2><p className="text-xs text-gray-500">Maksimal 1.000 catatan terbaru</p></div>
      <button type="button" onClick={() => window.print()} disabled={!rows.length} className="btn">Cetak / Simpan PDF</button></div>
    {error ? <p role="alert" className="notice notice-error">{error}</p> : rows.length ? <div className="panel table-wrap"><table className="table min-w-[700px]"><thead><tr><th>Shift</th><th>Pengguna / Email</th><th>Masuk</th><th>Keluar</th><th>Status</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.attendance_shifts?.shift_num || (row.shift_id ? "-" : "Lokasi mandiri")}</td><td>{row.user_email || row.user_label}</td><td>{new Date(row.checked_in_at).toLocaleString("id-ID")}</td><td>{row.checked_out_at ? new Date(row.checked_out_at).toLocaleString("id-ID") : "Belum presensi keluar"}</td><td>{row.checkout_overwritten ? "Ditutup admin" : row.status === "checked_out" ? "Selesai" : "Sedang bertugas"}</td></tr>)}</tbody></table></div> : <p className="panel empty">Belum ada catatan presensi.</p>}
  </section>;
}