import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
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

// DEN POS-style colors
const G = "#1a5c38";       // Primary green
const OR = "#e87c2a";      // Secondary orange
const W = "#ffffff";       // White surface
const BG = "#f5f5f0";      // Light gray background
const BD = "#e0e0d8";      // Border
const TX = "#1a1a1a";      // Text primary
const MT = "#888888";      // Text muted

export default function Dashboard({ user, onLogout }) {
  const [showUserMenu, setShowUserMenu] = useState(false);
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

  useEffect(() => attendanceService.subscribeReminders(user?.id, (event) => {
    setReminder(event?.new?.message || "Pengingat: silakan presensi keluar sebelum shift ditutup.");
  }), [user?.id]);
  const allowed = (path) => NAV.find((item) => item.to === path)?.roles.includes(role) ?? false;
  const visibleNav = NAV.filter((item) => ["/presensi", "/perangkat", "/akun"].includes(item.to) || item.roles.includes(role));

  return (
    <div className="min-h-screen" style={{ backgroundColor: BG }}>
      {/* Navigation Bar */}
      <nav style={{ backgroundColor: W, boxShadow: '0 1px 3px rgba(0,0,0,0.1)', borderBottom: `1px solid ${BD}` }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            {/* Logo & Title */}
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <svg className="h-8 w-8" style={{ color: G }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span className="ml-2 text-xl font-bold" style={{ color: G }}>DEN POS Monitor</span>
              </div>
              
              {/* Navigation Tabs */}
              <div className="hidden lg:ml-6 lg:flex lg:space-x-4">
                {visibleNav.map((tab) => (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    className="px-3 py-2 rounded-md text-sm font-medium transition-colors"
                    style={
                      location.pathname.includes(tab.to)
                        ? { backgroundColor: '#e8f5ee', color: G }
                        : { color: '#666' }
                    }
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Cabang aktif + User Menu */}
            <div className="flex items-center space-x-3">
              {stores.length > 1 ? (
                <label className="flex items-center gap-2 text-xs" style={{ color: MT }}>
                  <span className="hidden sm:inline">Cabang</span>
                  <select
                    value={store?.id || ''}
                    onChange={(event) => switchStore(event.target.value)}
                    aria-label="Pilih cabang aktif"
                    className="rounded-lg px-2 py-1 text-sm font-semibold"
                    style={{ border: `1px solid ${BD}`, color: G, backgroundColor: W, maxWidth: 200 }}
                  >
                    {stores.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </label>
              ) : store ? (
                <span className="hidden sm:inline text-xs font-semibold px-2 py-1 rounded" style={{ backgroundColor: '#e8f5ee', color: G }}>
                  {store.name}
                </span>
              ) : null}
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold" style={{ backgroundColor: G }}>
                    {user?.name?.charAt(0) || user?.username?.charAt(0) || 'U'}
                  </div>
                  <span className="text-sm font-medium hidden md:inline" style={{ color: TX }}>
                    {user?.name || user?.username}
                  </span>
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown Menu */}
                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)}></div>
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-1 z-20" style={{ border: `1px solid ${BD}` }}>
                      <div className="px-4 py-2" style={{ borderBottom: `1px solid ${BD}` }}>
                        <p className="text-sm font-medium text-gray-900">{user?.name}</p>
                        <p className="text-xs text-gray-500">{user?.email?.endsWith("@pos.local") ? `@${user?.username}` : user?.email}</p>
                        <span className="inline-block mt-1 px-2 py-1 text-xs font-semibold rounded" style={{ backgroundColor: '#e8f5ee', color: G }}>
                          {(role || '—').toUpperCase()}
                        </span>
                        {store && (
                          <span className="inline-block mt-1 ml-1 px-2 py-1 text-xs font-semibold rounded" style={{ backgroundColor: '#fff0e8', color: '#c05a00' }}>
                            {store.name}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => {
                          onLogout();
                          setShowUserMenu(false);
                        }}
                        className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                      >
                        Logout
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation */}
      <div className="lg:hidden px-4 py-2" style={{ backgroundColor: W, borderBottom: `1px solid ${BD}` }}>
        <div className="mobile-nav" aria-label="Navigasi utama">
          {visibleNav.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className="text-center px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap"
              style={
                location.pathname.includes(tab.to)
                  ? { backgroundColor: '#e8f5ee', color: G }
                  : { color: '#666' }
              }
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main className="dashboard-main max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {storeError && <div role="alert" className="mb-3 border-l-4 border-red-600 bg-red-50 p-4 text-sm text-red-900">{storeError}</div>}
        {reminder && <div role="alert" className="mb-3 flex items-start justify-between gap-3 border-l-4 border-orange-600 bg-orange-50 p-4 text-sm text-orange-950"><span>{reminder}</span><button aria-label="Tutup pengingat presensi" onClick={() => setReminder("")} className="font-bold">Tutup</button></div>}
        <Suspense fallback={<div className="py-12 text-center text-sm text-gray-500">Memuat laporan…</div>}>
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
            <Route path="rilis" element={
              role === 'admin' ? <ReleaseView />
                : role === null ? <div className="py-12 text-center text-sm text-gray-500">Memeriksa akses…</div>
                : <Navigate to="/presensi" replace />
            } />
            <Route index element={<Navigate to="/presensi" replace />} />
          </Routes>
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-sm text-gray-500">
              © 2024 DEN POS Monitoring System
            </p>
            <div className="flex items-center space-x-4 mt-2 md:mt-0">
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="text-sm text-gray-600">Auto-updating every 5 minutes</span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
