import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { historyService, isVoided } from '../services/syncService';
import { LoadError, Menu, PageHead } from './ui';
import { formatCurrency, formatDate, formatDateTime, formatTime, formatRelativeTime, getPaymentLabel } from '../utils/formatters';
import { exportRiwayatToXlsx } from '../utils/excelExport';
import { exportRiwayatDesktop } from '../services/desktopExport';

const VOID_REASON_LABELS = {
  cancel: "Pembatalan pelanggan",
  refund: "Pengembalian",
  error: "Kesalahan input",
  promotion: "Promo gratis",
  other: "Lainnya"
};

export default function RiwayatView({ user, store }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [filters, setFilters] = useState({ startDate: '', endDate: '', limit: 500 });
  const [search, setSearch] = useState('');
  const [selectedTrx, setSelectedTrx] = useState(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async (showLoading = true) => {
    if (!store?.id) { setData(null); setLoading(false); return; }
    if (showLoading) setLoading(true);
    try {
      const result = await historyService.getRiwayat({ ...filters, storeId: store.id });
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [filters, store?.id]);

  useEffect(() => {
    load(true);
    const interval = setInterval(() => load(false), 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [load]);

  const transactions = data?.data || [];

  // Client-side search filter
  const filteredTransactions = useMemo(() => {
    if (!search.trim()) return transactions;
    const q = search.toLowerCase();
    return transactions.filter(t => {
      return (
        String(t.id || '').toLowerCase().includes(q) ||
        String(t.metodeBayar || '').toLowerCase().includes(q) ||
        String(t.customerNama || t.customer || '').toLowerCase().includes(q) ||
        String(t.total || '').includes(q)
      );
    });
  }, [transactions, search]);

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      await exportRiwayatToXlsx(filteredTransactions, {
        startDate: filters.startDate,
        endDate: filters.endDate,
        search
      });
    } catch (err) {
      console.error('[RiwayatView.export]', err);
      alert('Gagal membuat file Excel: ' + (err?.message || err));
    } finally {
      setExporting(false);
    }
  }, [filteredTransactions, filters.startDate, filters.endDate, search]);

  // CSV format desktop (kolom & urutan identik dengan "Unduh CSV" di DEN POS).
  const handleExportDesktopCsv = useCallback(() => {
    if (!filteredTransactions.length) { alert('Tidak ada transaksi untuk diekspor.'); return; }
    exportRiwayatDesktop(filteredTransactions);
  }, [filteredTransactions]);

  // Kelompokkan per hari (waktu lokal). Data sudah urut dari yang terbaru.
  const days = useMemo(() => {
    const groups = new Map();
    filteredTransactions.forEach((t) => {
      const key = formatDate(t.createdAt || t.occurredAt);
      const group = groups.get(key) || { key, total: 0, rows: [] };
      group.rows.push(t);
      if (!isVoided(t)) group.total += Number(t.total) || 0;
      groups.set(key, group);
    });
    return [...groups.values()];
  }, [filteredTransactions]);

  if (loading) return <div className="empty">Memuat riwayat transaksi…</div>;
  if (error) return <LoadError message={error} onRetry={() => load(true)} />;

  const filtered = Boolean(filters.startDate || filters.endDate || search);

  return (
    <div>
      <PageHead
        title="Riwayat"
        actions={<>
          <button type="button" className="btn" onClick={() => load(false)}>Perbarui</button>
          <Menu label={exporting ? 'Menyiapkan…' : 'Unduh'} buttonClass="btn btn-primary" disabled={exporting || !filteredTransactions.length}>
            <button type="button" onClick={handleExport}>Excel<small>{filteredTransactions.length} transaksi yang tampil</small></button>
            <button type="button" onClick={handleExportDesktopCsv}>Download CSV (Desktop)<small>Kolom sama dengan aplikasi desktop</small></button>
          </Menu>
        </>}
      >
        {filteredTransactions.length} transaksi, diperbarui {formatRelativeTime(lastUpdated)}.
      </PageHead>

      <div className="filters">
        <label className="field">Dari tanggal
          <input className="input" type="date" value={filters.startDate} onChange={(e) => setFilters(prev => ({ ...prev, startDate: e.target.value }))} />
        </label>
        <label className="field">Sampai tanggal
          <input className="input" type="date" value={filters.endDate} onChange={(e) => setFilters(prev => ({ ...prev, endDate: e.target.value }))} />
        </label>
        <label className="field field-grow">Cari
          <input className="input" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nomor, metode, pelanggan" />
        </label>
        {filtered && <button type="button" className="btn" onClick={() => { setFilters({ startDate: '', endDate: '', limit: 500 }); setSearch(''); }}>Reset</button>}
      </div>

      <div className="panel">
        {days.length ? days.map((day) => (
          <section key={day.key}>
            <h2 className="day-head"><span>{day.key}</span><span>{formatCurrency(day.total)}</span></h2>
            {day.rows.map((trx) => <TransactionRow key={trx.trxId || trx.id} transaction={trx} onClick={() => setSelectedTrx(trx)} />)}
          </section>
        )) : (
          <div className="empty">
            <strong>{filtered ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi'}</strong>
            {filtered ? 'Ubah atau reset filter.' : 'Transaksi muncul setelah perangkat kasir tersinkron.'}
          </div>
        )}
      </div>

      {selectedTrx && <TransactionModal transaction={selectedTrx} onClose={() => setSelectedTrx(null)} />}
    </div>
  );
}

// Nomor transaksi. Nomor kembar dari perangkat berbeda diberi akhiran "~xxx" oleh sinkronisasi.
function trxLabel(t) {
  const [base, suffix] = String(t.trxId || t.id || '-').split('~');
  const name = base.startsWith('TRX') ? base : `TRX #${base}`;
  return <>{name}{suffix && <span className="muted">~{suffix}</span>}</>;
}

function voidReason(t) {
  return t.voidReason ? VOID_REASON_LABELS[t.voidReason] || t.voidReason : '';
}

function TransactionRow({ transaction: t, onClick }) {
  const voided = isVoided(t);
  const items = t.items || [];
  const preview = items.slice(0, 3).map((i) => `${i.qty}× ${i.nama || i.name || 'Tanpa nama'}`).join(', ')
    + (items.length > 3 ? `, +${items.length - 3} lagi` : '');
  return (
    <button type="button" className="trx" onClick={onClick}>
      <time>{formatTime(t.createdAt || t.occurredAt)}</time>
      <span>
        <span className="trx-id">
          {trxLabel(t)}
          <span className="tag">{getPaymentLabel(t.metodeBayar, t.metodeBayarLabel)}</span>
          {voided && <span className="tag tag-void">VOID</span>}
        </span>
        <span className="trx-sub">{preview || 'Tanpa item'}</span>
        {voided && voidReason(t) && <span className="trx-sub" style={{ color: 'var(--danger)' }}>{voidReason(t)}</span>}
      </span>
      <span className={`trx-amount ${voided ? 'struck' : ''}`}>{formatCurrency(t.total)}</span>
    </button>
  );
}

function TransactionModal({ transaction: t, onClose }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  const items = t.items || [];
  const voided = isVoided(t);

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-labelledby="trx-title">
      <div className="row">
        <h2 id="trx-title" className="m-0 text-base font-bold">{trxLabel(t)}</h2>
        <button type="button" className="btn" onClick={onClose}>Tutup</button>
      </div>
      {voided && <div className="notice notice-error m-4 mb-0">Transaksi void{voidReason(t) ? `: ${voidReason(t)}` : ''}</div>}
      <dl className="facts px-4 pb-4">
        <div><dt>Waktu</dt><dd className="!text-sm">{formatDateTime(t.createdAt || t.occurredAt)}</dd></div>
        <div><dt>Metode bayar</dt><dd className="!text-sm">{getPaymentLabel(t.metodeBayar, t.metodeBayarLabel)}</dd></div>
        <div><dt>Operator</dt><dd className="!text-sm">{t.shiftInfo?.operator || '-'}</dd></div>
      </dl>
      <div style={{ borderTop: '1px solid var(--line)' }}>
        {items.map((item, idx) => (
          <div key={idx} className="row">
            <div>
              <strong>{item.nama || item.name || 'Tanpa nama'}</strong>
              <div className="muted text-xs">{item.qty} × {formatCurrency(item.harga || item.price || 0)}</div>
            </div>
            <span>{formatCurrency((item.harga || item.price || 0) * (item.qty || 0))}</span>
          </div>
        ))}
      </div>
      <div className="panel-pad" style={{ borderTop: '2px solid var(--ink)' }}>
        {t.subtotal != null && <Line label="Subtotal" value={formatCurrency(t.subtotal)} />}
        <div className="flex justify-between text-lg font-extrabold"><span>Total</span><span className={voided ? 'struck' : ''}>{formatCurrency(t.total)}</span></div>
        {t.bayar != null && Number(t.bayar) !== Number(t.total) && <Line label="Dibayar" value={formatCurrency(t.bayar)} />}
        {Number(t.kembalian) > 0 && <Line label="Kembalian" value={formatCurrency(t.kembalian)} />}
      </div>
    </dialog>
  );
}

function Line({ label, value }) {
  return <div className="flex justify-between text-sm py-1"><span className="muted">{label}</span><span>{value}</span></div>;
}
