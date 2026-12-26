import { useCallback, useEffect, useState } from "react";
import { attendanceService } from "../services/attendanceService";

const ROLE_NAMES = { kasir: "Kasir", bar: "Bar", purchasing: "Purchasing", manager: "Manager", admin: "Admin" };
const ERROR_MESSAGES = {
  OUTSIDE_GEOFENCE: "Lokasi Anda berada di luar batas presensi. Pastikan GPS aktif dan Anda berada dekat perangkat DEN POS.",
  POS_LOCATION_UNAVAILABLE: "DEN POS belum mengirim lokasi. Minta admin membuka shift setelah mengaktifkan lokasi perangkat.",
  SHIFT_NOT_OPEN: "Shift sudah ditutup. Presensi hanya dapat dilakukan saat shift aktif.",
  ALREADY_CHECKED_IN: "Anda sudah presensi masuk pada shift ini.",
  ALREADY_CHECKED_OUT: "Anda sudah presensi keluar pada shift ini.",
  ATTENDANCE_NOT_STARTED: "Anda belum presensi masuk pada shift ini.",
};

function locationError(error) {
  if (error?.code === 1) return "Izin lokasi ditolak. Aktifkan izin Lokasi untuk browser ini di pengaturan perangkat, lalu muat ulang halaman.";
  if (error?.code === 2) return "Lokasi tidak ditemukan. Aktifkan GPS/Layanan Lokasi, matikan mode pesawat, lalu coba di area terbuka.";
  if (error?.code === 3) return "Pencarian lokasi terlalu lama. Pastikan GPS aktif dan coba lagi.";
  return "Perangkat tidak mendukung lokasi atau halaman tidak menggunakan HTTPS. Buka kembali melalui koneksi aman.";
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error(locationError())); return; }
    navigator.geolocation.getCurrentPosition(resolve, (error) => reject(new Error(locationError(error))), {
      enableHighAccuracy: true, timeout: 20000, maximumAge: 0,
    });
  });
}

export default function AttendanceView({ user, store }) {
  const [membership, setMembership] = useState(null);
  const [shifts, setShifts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [radius, setRadius] = useState(20);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const member = await attendanceService.membership(store?.id);
      setMembership(member);
      if (!member) return;
      const [shiftRows, settings] = await Promise.all([
        attendanceService.shifts(member.store_id), attendanceService.settings(member.store_id),
      ]);
      setShifts(shiftRows);
      setRadius(settings.radius_m || 20);
      const openShift = shiftRows.find((shift) => shift.status === "open");
      setSessions(openShift ? await attendanceService.sessions(member.store_id, openShift.id) : []);
    } catch (err) { setError(err.message || "Gagal memuat data presensi."); }
    finally { setLoading(false); }
  }, [store?.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [load]);

  const activeShift = shifts.find((shift) => shift.status === "open");
  const ownSession = sessions.find((session) => session.user_id === user?.id);
  const submitAttendance = async (type) => {
    if (!activeShift || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const position = await getPosition();
      await attendanceService[type](activeShift.id, position);
      setNotice(type === "checkIn" ? "Presensi masuk berhasil dicatat." : "Presensi keluar berhasil dicatat.");
      await load();
    } catch (err) {
      const key = String(err.message || "").match(/[A-Z_]{4,}/)?.[0];
      setError(ERROR_MESSAGES[key] || err.message || "Presensi gagal. Periksa koneksi lalu coba lagi.");
    } finally { setBusy(false); }
  };

  return <section className="max-w-3xl">
    <header className="page-head">
      <div><h1>Presensi</h1></div>
      <button type="button" onClick={load} className="btn" disabled={loading}>Muat ulang</button>
    </header>
    {loading ? <p className="py-10 text-center text-gray-600">Memuat presensi…</p> : !membership ?
      <div className="panel panel-pad"><h2 className="font-bold">Akun belum terhubung ke toko</h2><p className="mt-1 text-sm text-gray-600">Minta admin DEN POS menambahkan akun web-app Anda ke toko yang tersinkron.</p></div> : <>
      <div className="panel panel-pad flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm text-gray-600">{ROLE_NAMES[membership.web_role] || membership.web_role} · {user?.name || user?.username}</p>
          {activeShift ? <p className="mt-1 font-semibold text-green-800">Shift {activeShift.shift_num || "aktif"} · {activeShift.operator_label || "DEN POS"}</p> : <p className="mt-1 font-semibold text-red-700">Belum ada shift aktif dari DEN POS</p>}</div>
        <p className="text-xs text-gray-600">Batas lokasi presensi ditetapkan oleh admin di software DEN POS.</p>
      </div>
      {error && <div role="alert" className="notice notice-error">{error}</div>}
      {notice && <div role="status" className="notice">{notice}</div>}
      {activeShift ? <div className="panel panel-pad">
        <p className="mb-4 text-sm text-gray-700">Jarak maksimum dari perangkat kasir: <b>{activeShift.radius_m || radius} m</b>.</p>
        {!ownSession ? <button onClick={() => submitAttendance("checkIn")} disabled={busy} className="btn btn-primary btn-block">{busy ? "Mencari lokasi…" : "Presensi Masuk"}</button> : ownSession.status === "checked_in" ? <button onClick={() => submitAttendance("checkOut")} disabled={busy} className="btn btn-out btn-block">{busy ? "Mencari lokasi…" : "Presensi Keluar"}</button> : <p className="notice !mb-0 font-semibold">Presensi shift ini selesai{ownSession.status === "overridden" ? " (ditutup oleh admin DEN POS)" : ""}.</p>}
        <p className="mt-3 text-xs text-gray-500">Saat tombol presensi ditekan, browser akan meminta izin lokasi pada perangkat ini. Lokasi hanya digunakan untuk memvalidasi presensi.</p>
      </div> : <div className="panel empty">Presensi tersedia setelah perangkat DEN POS tersinkron membuka shift.</div>}
      <div className="mt-6"><h2 className="mb-3 font-bold text-gray-900">Riwayat shift</h2>{shifts.length ? <div className="panel">{shifts.slice(0, 10).map((shift) => <div key={shift.id} className="row"><span>Shift {shift.shift_num || "-"} · {shift.operator_label || "DEN POS"}</span><span className={shift.status === "open" ? "font-semibold text-green-800" : "text-gray-500"}>{shift.status === "open" ? "Aktif" : "Ditutup"}</span></div>)}</div> : <p className="text-sm text-gray-500">Belum ada shift tersinkron.</p>}</div>
    </>}
  </section>;
}