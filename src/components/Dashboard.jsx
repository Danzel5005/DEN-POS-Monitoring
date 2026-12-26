import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { Menu } from './ui';
import RiwayatView from './RiwayatView';
import DevicesView from './DevicesView';
import SyncDataView from './SyncDataView';
import AccountView from './AccountView';
import AttendanceView from './AttendanceView';
import EmployeeAttendanceView from './EmployeeAttendanceView';
import AttendanceLog from './AttendanceLog';
import { attendanceService } from '../services/attendanceService';
import { branchService } from '../services/branchService';

const LaporanView = lazy(() => import('./LaporanView'));
const StokView = lazy(() => import('./StokView'));
const ReleaseView = lazy(() => import('./ReleaseView'));

// Daftar tab navigasi — satu sumber untuk desktop & mobile.
const NAV = [
  { to: '/presensi', label: 'Presensi', roles: ['kasir', 'bar', 'purchasing', 'manager', 'admin'] },
  { to: '/isi-stok', label: 'Isi Stok', roles: ['purchasing', 'admin'] },
  { to: '/laporan', label: 'Laporan', roles: ['manager', 'admin'] },
  { to: '/kds', label: 'Dapur', roles: ['kasir', 'bar', 'admin'] },
  { to: '/riwayat', label: 'Riwayat', roles: ['manager', 'admin'] },
  { to: '/data-sync', label: 'Data Tersinkron', roles: ['manager', 'admin'] },
  { to: '/perangkat', label: 'Perangkat', roles: ['kasir', 'bar', 'purchasing', 'manager', 'admin'] },
  { to: '/akun', label: 'Akun', roles: ['kasir', 'bar', 'purchasing', 'manager', 'admin'] },
];

export default function Dashboard({ user, onLogout }) {
  const [stores, setStores] = useState([]);
  const [store, setStore] = useState(null);
  const [role, setRole] = useState(null);
  const [reminder, setReminder] = useState("");
  const [storeError, setStoreError] = useState(null);
  const location = useLocation();

  // Daftar cabang + cabang aktif. Dipanggil ulang saat user berganti agar
  // pilihan cabang milik akun lain tidak pernah terbawa.
  const reloadBranches = useCallback(async () => {
    const list = await branchService.list();
    setStores(list);
    const active = await branchService.active(user?.id, list);
    setStore(active);
    setRole(active?.web_role || 'none');
    setStoreError(null);
  }, [user?.id]);

  useEffect(() => {
    let alive = true;
    setRole(null);
    reloadBranches()
      .catch((err) => {
        if (!alive) return;
        setStores([]);
        setStore(null);
        setRole('none');
        setStoreError(err.message || 'Gagal memuat cabang.');
      });
    return () => { alive = false; };
  }, [reloadBranches]);

  const switchStore = (storeId) => {
    const next = stores.find((item) => item.id === storeId) || null;
    branchService.select(next, user?.id);
    setStore(next);
    setRole(next?.web_role || 'none');
  };

  // Di ponsel deretan tab bisa digeser; pastikan tab aktif selalu terlihat.
  useEffect(() => {
    document.querySelector('.tabs [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [location.pathname, role]);

  useEffect(() => attendanceService.subscribeReminders(user?.id, (event) => {
    setReminder(event?.new?.message || "Pengingat: silakan presensi keluar sebelum shift ditutup.");
  }), [user?.id]);
  const allowed = (path) => NAV.find((item) => item.to === path)?.roles.includes(role) ?? false;
  const visibleNav = NAV.filter((item) => ["/presensi", "/perangkat", "/akun"].includes(item.to) || item.roles.includes(role));

  const initial = (user?.name || user?.username || 'U').charAt(0);

  return (
    <div className="min-h-screen">
      <header className="topbar">
        <div className="wrap">
          <div className="topbar-row">
            <div className="brand"><img src="/icons/android-chrome-192x192.png" alt="" width="34" height="34" />DEN POS</div>
            <div className="flex items-center gap-2 min-w-0">
              {stores.length > 1 ? (
                <select value={store?.id || ''} onChange={(event) => switchStore(event.target.value)} aria-label="Pilih cabang aktif">
                  {stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              ) : store ? <span className="topbar-chip truncate">{store.name}</span> : null}
              <Menu label={initial} buttonClass="avatar" aria-label="Menu akun">
                <div className="menu-head">
                  <strong>{user?.name}</strong>
                  <small>{user?.email?.endsWith("@pos.local") ? `@${user?.username}` : user?.email}</small>
                  <small>Peran: {role || '—'}{store ? `, cabang ${store.name}` : ''}</small>
                </div>
                <button type="button" onClick={onLogout}>Keluar dari akun</button>
              </Menu>
            </div>
          </div>
          <nav className="tabs" aria-label="Navigasi utama">
            {visibleNav.map((tab) => <NavLink key={tab.to} to={tab.to}>{tab.label}</NavLink>)}
          </nav>
        </div>
      </header>

      <main className="wrap page">
        {storeError && <div role="alert" className="notice notice-error">{storeError}</div>}
        {reminder && <div role="alert" className="notice notice-warn flex items-start justify-between gap-3"><span>{reminder}</span><button type="button" className="link-btn" onClick={() => setReminder("")}>Tutup</button></div>}
        <Suspense fallback={<div className="empty">Memuat halaman…</div>}>
          {/* Tunggu peran dulu: kalau tidak, muat ulang halaman selalu terlempar ke Presensi. */}
          {role === null ? <div className="empty">Memeriksa akses…</div> :
          <Routes>
            <Route path="presensi" element={<EmployeeAttendanceView user={user} store={store} role={role} />} />
            <Route path="presensi-shift" element={<AttendanceView user={user} store={store} />} />
            <Route path="isi-stok" element={allowed('/isi-stok') ? <StokView user={user} store={store} role={role} /> : <Navigate to="/presensi" replace />} />
            <Route path="laporan" element={allowed('/laporan') ? <><LaporanView user={user} store={store} /><AttendanceLog store={store} /></> : <Navigate to="/presensi" replace />} />
            <Route path="riwayat" element={allowed('/riwayat') ? <RiwayatView user={user} store={store} /> : <Navigate to="/presensi" replace />} />
            <Route path="data-sync" element={allowed('/data-sync') ? <SyncDataView store={store} /> : <Navigate to="/presensi" replace />} />
            <Route path="perangkat" element={<DevicesView store={store} role={role} onClaimed={reloadBranches} />} />
            <Route path="akun" element={<AccountView user={user} />} />
            {/* Halaman tersembunyi: tidak ada di NAV, hanya admin. */}
            <Route path="rilis" element={role === 'admin' ? <ReleaseView /> : <Navigate to="/presensi" replace />} />
            <Route index element={<Navigate to="/presensi" replace />} />
          </Routes>}
        </Suspense>
      </main>
    </div>
  );
}
