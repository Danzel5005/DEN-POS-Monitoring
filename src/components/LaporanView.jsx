import { useState, useEffect, useCallback } from 'react';
import { reportService, isVoided } from '../services/syncService';
import { LoadError, Menu, PageHead } from './ui';
import { formatCurrency, formatDate, formatNumber, formatRelativeTime, getPaymentLabel } from '../utils/formatters';
import { exportLaporanToXlsx } from '../utils/excelExport';
import { exportLaporanPerMenuDesktop, exportMetodeBayarDesktop, exportSalesRateDesktop } from '../services/desktopExport';

// Urutan warna rekap metode bayar, dari porsi terbesar.
const COLORS = ["#1a5c38", "#e87c2a", "#0a7a7a", "#1a5fb4", "#8a4600", "#8d918a"];

export default function LaporanView({ user, store }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [filters, setFilters] = useState({ startDate: '', endDate: '' });
  const [appliedFilters, setAppliedFilters] = useState({ startDate: '', endDate: '' });
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async (showLoading = true) => {
    if (!store?.id) { setData(null); setLoading(false); return; }
    if (showLoading) setLoading(true);
    try {
      const result = await reportService.getLaporan({ ...appliedFilters, storeId: store.id });
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, store?.id]);

  useEffect(() => {
    load(true);
    const interval = setInterval(() => load(false), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [load]);

  const handleExport = useCallback(async () => {
    if (!data) return;
    setExporting(true);
    try {
      await exportLaporanToXlsx(data, {
        startDate: appliedFilters.startDate,
        endDate: appliedFilters.endDate
      });
    } catch (err) {
      console.error('[LaporanView.export]', err);
      alert('Gagal membuat file Excel: ' + (err?.message || err));
    } finally {
      setExporting(false);
    }
  }, [data, appliedFilters]);

  // CSV format desktop: per item, sales rate, dan rekap metode bayar.
  const desktopTrx = useCallback(() => data?.data?.transactions || [], [data]);
  const desktopMenu = useCallback(() => data?.data?.menu || data?.menu || [], [data]);

  const hasTransactions = (data?.data?.transactions || []).length > 0;

  const refresh = async () => {
    setRefreshing(true);
    try { await load(false); } finally { setRefreshing(false); }
  };

  if (loading) return <div className="empty">Memuat laporan…</div>;
  if (error) return <LoadError message={error} onRetry={() => load(true)} />;

  const summary = data?.summary || {};
  const transactions = data?.data?.transactions || [];
  const topProducts = data?.data?.topProducts || [];

  // Rekap per metode memakai total tagihan (bukan uang yang diserahkan), supaya
  // jumlahnya sama dengan Total pendapatan di atasnya.
  const byMethod = new Map();
  transactions.forEach((t) => {
    if (isVoided(t)) return;
    const name = getPaymentLabel(t.metodeBayar || 'cash', t.metodeBayarLabel);
    byMethod.set(name, (byMethod.get(name) || 0) + (Number(t.total) || 0));
  });
  const methods = [...byMethod].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const methodTotal = methods.reduce((sum, [, value]) => sum + value, 0);
  const color = (i) => COLORS[Math.min(i, COLORS.length - 1)];

  const { startDate, endDate } = appliedFilters;
  const period = startDate && endDate ? `${formatDate(startDate)} sampai ${formatDate(endDate)}`
    : startDate ? `sejak ${formatDate(startDate)}`
    : endDate ? `sampai ${formatDate(endDate)}`
    : 'semua transaksi tersinkron';

  const maxQty = Math.max(1, ...topProducts.map((p) => p.qty));
  const shownProducts = showAll ? topProducts : topProducts.slice(0, 10);

  return (
    <div>
      <PageHead
        title="Laporan"
        actions={<>
          <button type="button" className="btn" onClick={refresh} disabled={refreshing} aria-busy={refreshing}>
            {refreshing ? 'Memperbarui…' : 'Perbarui'}
          </button>
          <Menu label={exporting ? 'Menyiapkan…' : 'Unduh laporan'} buttonClass="btn btn-primary" disabled={!hasTransactions || exporting}>
            <button type="button" onClick={handleExport}>Excel lengkap<small>Ringkasan, transaksi, item, metode bayar</small></button>
            <button type="button" onClick={() => exportLaporanPerMenuDesktop(desktopTrx(), desktopMenu())}>CSV per item<small>Format aplikasi desktop</small></button>
            <button type="button" onClick={() => exportSalesRateDesktop(desktopTrx(), desktopMenu())}>CSV sales rate<small>Format aplikasi desktop</small></button>
            <button type="button" onClick={() => exportMetodeBayarDesktop(desktopTrx())}>CSV metode bayar<small>Format aplikasi desktop</small></button>
          </Menu>
        </>}
      >
        Diperbarui {formatRelativeTime(lastUpdated)}, otomatis tiap 5 menit.
      </PageHead>

      <form className="filters" onSubmit={(e) => { e.preventDefault(); setAppliedFilters({ ...filters }); }}>
        <label className="field">Dari tanggal
          <input className="input" type="date" value={filters.startDate} onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))} />
        </label>
        <label className="field">Sampai tanggal
          <input className="input" type="date" value={filters.endDate} onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))} />
        </label>
        <button type="submit" className="btn btn-primary">Terapkan</button>
        <button type="button" className="btn" onClick={() => { setFilters({ startDate: '', endDate: '' }); setAppliedFilters({ startDate: '', endDate: '' }); }}>Reset</button>
      </form>

      <section className="panel panel-pad" aria-label="Rekap penjualan">
        <p className="muted text-sm m-0">Total pendapatan, {period}</p>
        <p className="total">{formatCurrency(summary.totalRevenue)}</p>
        <dl className="facts">
          <div><dt>Transaksi</dt><dd>{formatNumber(summary.totalTransactions)}</dd></div>
          <div><dt>Rata-rata per transaksi</dt><dd>{formatCurrency(summary.averageOrderValue)}</dd></div>
          <div><dt>Void</dt><dd style={summary.voidedTransactions ? { color: 'var(--danger)' } : undefined}>{formatNumber(summary.voidedTransactions)}</dd></div>
        </dl>
        {methods.length > 0 && <>
          <div className="split" aria-hidden="true">
            {methods.map(([name, value], i) => <span key={name} style={{ flexGrow: value, flexBasis: 0, background: color(i) }} />)}
          </div>
          <ul className="legend" aria-label="Pendapatan per metode bayar">
            {methods.map(([name, value], i) => (
              <li key={name}>
                <i style={{ background: color(i) }} />
                <span>{name}</span>
                <strong>{formatCurrency(value)}</strong>
                <span className="muted text-right">{Math.round((value / methodTotal) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>}
      </section>

      <section className="panel">
        <h2 className="panel-title">Produk terlaris</h2>
        {topProducts.length ? <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Produk</th><th className="num">Terjual</th><th className="num">Pendapatan</th></tr></thead>
              <tbody>
                {shownProducts.map((product, idx) => (
                  <tr key={product.id || idx}>
                    <td style={{ width: '60%' }}>
                      <span className="muted">{idx + 1}.</span> {product.name || 'Tanpa nama'}
                      <span className="meter" aria-hidden="true" style={{ width: `${(product.qty / maxQty) * 100}%` }} />
                    </td>
                    <td className="num">{formatNumber(product.qty)}</td>
                    <td className="num">{formatCurrency(product.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {topProducts.length > 10 && (
            <div className="panel-pad"><button type="button" className="btn" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Tampilkan 10 teratas' : `Tampilkan semua ${topProducts.length} produk`}
            </button></div>
          )}
        </> : <div className="empty"><strong>Belum ada penjualan di periode ini</strong>Ubah rentang tanggal, atau tunggu kasir tersinkron.</div>}
      </section>
    </div>
  );
}
