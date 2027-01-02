import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Calendar, Receipt, RotateCcw, Search, X } from 'lucide-react';
import { getLocalDateKey, useStore } from '../context/StoreContext';
import type { PosSale } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { ReceiptModal } from '../components/ReceiptModal';

type DatePreset = 'today' | 'yesterday' | 'all' | 'custom';

function getOffsetDateKey(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return getLocalDateKey(d);
}

function formatDateHeading(dateKey: string): string {
  const today = getLocalDateKey();
  const yesterday = getOffsetDateKey(-1);
  const base = toBnNumber(dateKey);
  if (dateKey === today) return `আজ (${base})`;
  if (dateKey === yesterday) return `গতকাল (${base})`;
  return base;
}

export function SalesHistoryPage() {
  const { user, sales, refundPosSale } = useStore();

  const todayKey = useMemo(() => getLocalDateKey(), []);
  const yesterdayKey = useMemo(() => getOffsetDateKey(-1), []);

  const [preset, setPreset] = useState<DatePreset>('today');
  const [customDate, setCustomDate] = useState(todayKey);
  const [query, setQuery] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);
  const [refundTarget, setRefundTarget] = useState<PosSale | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const isAdmin = user?.role === 'super_admin';

  const scopedSales = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return sales;
    const uname = user.username.toLowerCase();
    return sales.filter((s) => s.cashierUsername.toLowerCase() === uname);
  }, [isAdmin, sales, user]);

  const activeDateKey =
    preset === 'today'
      ? todayKey
      : preset === 'yesterday'
        ? yesterdayKey
        : preset === 'custom'
          ? customDate
          : null;

  const filteredSales = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedSales.filter((s) => {
      if (activeDateKey && getLocalDateKey(s.createdAt) !== activeDateKey) return false;
      if (!q) return true;
      return (
        s.invoiceNo.toLowerCase().includes(q) ||
        (s.memberName ?? '').toLowerCase().includes(q) ||
        (s.memberPhone ?? '').toLowerCase().includes(q) ||
        (s.cashierName ?? '').toLowerCase().includes(q) ||
        s.items.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [activeDateKey, query, scopedSales]);

  const summary = useMemo(() => {
    const valid = filteredSales.filter((s) => !s.refunded);
    const total = valid.reduce((sum, s) => sum + s.total, 0);
    const cash = valid
      .filter((s) => s.paymentMethod === 'cash')
      .reduce((sum, s) => sum + s.total, 0);
    const other = Math.max(0, total - cash);
    return { count: valid.length, total, cash, other };
  }, [filteredSales]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, PosSale[]>();
    for (const s of filteredSales) {
      const key = getLocalDateKey(s.createdAt);
      const list = map.get(key);
      if (list) list.push(s);
      else map.set(key, [s]);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dateKey, items]) => {
        const dayTotal = items
          .filter((s) => !s.refunded)
          .reduce((sum, s) => sum + s.total, 0);
        return { dateKey, items, dayTotal };
      });
  }, [filteredSales]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'cashier' && user.role !== 'super_admin') {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="বিক্রয় তালিকা" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* Date Filter Controls */}
        <section className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'today', label: 'আজ' },
                  { id: 'yesterday', label: 'গতকাল' },
                  { id: 'all', label: 'সব দিন' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setPreset(chip.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                    preset === chip.id
                      ? 'bg-[#DC0015] border-[#DC0015] text-white'
                      : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {chip.label}
                </button>
              ))}

              <label className="relative inline-flex items-center">
                <Calendar className="w-4 h-4 text-neutral-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="date"
                  value={preset === 'custom' ? customDate : activeDateKey ?? todayKey}
                  onChange={(e) => {
                    if (e.target.value) {
                      setCustomDate(e.target.value);
                      setPreset('custom');
                    }
                  }}
                  aria-label="তারিখ নির্বাচন করুন"
                  className={`h-9 pl-8 pr-2.5 rounded-lg border text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#DC0015] ${
                    preset === 'custom'
                      ? 'border-[#DC0015] bg-[#FEF2F2]/60 text-[#DC0015] font-semibold'
                      : 'border-neutral-300 bg-white text-neutral-700'
                  }`}
                />
              </label>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ইনভয়েস, মেম্বার বা পণ্য..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-neutral-300 bg-white text-sm focus:outline-none focus:border-[#DC0015]"
              />
            </div>
          </div>

          <div className="text-xs text-neutral-500">
            {isAdmin
              ? 'সকল ক্যাশিয়ারের বিক্রয় তালিকা দেখানো হচ্ছে'
              : `ক্যাশিয়ার: ${user.name} — শুধুমাত্র আপনার নিজের বিক্রয় তালিকা`}
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-neutral-500">মোট বিক্রয়</div>
            <div className="text-xl sm:text-2xl font-bold text-[#DC0015] mt-1 tabular-nums">
              {formatTaka(summary.total)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-neutral-500">বিল সংখ্যা</div>
            <div className="text-xl sm:text-2xl font-bold text-neutral-900 mt-1 tabular-nums">
              {toBnNumber(summary.count)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-neutral-500">ক্যাশ</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {formatTaka(summary.cash)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4">
            <div className="text-xs text-neutral-500">বিকাশ/নগদ/কার্ড</div>
            <div className="text-xl sm:text-2xl font-bold text-blue-700 mt-1 tabular-nums">
              {formatTaka(summary.other)}
            </div>
          </div>
        </section>

        {/* Date-wise Grouped Sales */}
        {groupedByDate.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
            <Receipt className="w-8 h-8 mx-auto text-neutral-300 stroke-[1.5]" />
            <p className="text-sm font-semibold text-neutral-800">
              নির্বাচিত তারিখে কোনো বিক্রয় রেকর্ড নেই
            </p>
            <p className="text-xs text-neutral-500">
              অন্য তারিখ নির্বাচন করুন অথবা ‘সব দিন’ ট্যাপ করুন।
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByDate.map((group) => (
              <section
                key={group.dateKey}
                className="bg-white border border-neutral-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-neutral-900 tabular-nums">
                    {formatDateHeading(group.dateKey)}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[#DC0015] tabular-nums">
                    {toBnNumber(group.items.filter((x) => !x.refunded).length)}টি বিল ·{' '}
                    {formatTaka(group.dayTotal)}
                  </div>
                </div>

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-neutral-100 text-xs text-neutral-500">
                      <tr>
                        <th className="text-left font-medium px-4 py-2.5">ইনভয়েস</th>
                        <th className="text-left font-medium px-4 py-2.5">সময়</th>
                        {isAdmin && <th className="text-left font-medium px-4 py-2.5">ক্যাশিয়ার</th>}
                        <th className="text-left font-medium px-4 py-2.5">কাস্টমার</th>
                        <th className="text-left font-medium px-4 py-2.5">পেমেন্ট</th>
                        <th className="text-right font-medium px-4 py-2.5">মূল্য</th>
                        <th className="text-right font-medium px-4 py-2.5">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {group.items.map((s) => (
                        <tr key={s.id} className="hover:bg-neutral-50/70">
                          <td className="px-4 py-3 tabular-nums font-medium whitespace-nowrap">
                            #{toBnNumber(s.invoiceNo)}
                            {s.refunded && (
                              <span className="ml-2 text-xs text-[#DC0015]">রিফান্ডকৃত</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap tabular-nums">
                            {formatBnDateTime(s.createdAt)}
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                              {s.cashierName || s.cashierUsername}
                            </td>
                          )}
                          <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                            {s.memberName || 'অতিথি'}
                          </td>
                          <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                            {getPaymentMethodLabel(s.paymentMethod)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                            {formatTaka(s.total)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setReceiptSale(s)}
                                className="px-2.5 py-1 text-xs rounded-md border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                              >
                                রশিদ
                              </button>
                              {!s.refunded && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRefundTarget(s);
                                    setRefundReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-red-200 text-[#DC0015] hover:bg-red-50 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>রিফান্ড</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-neutral-100">
                  {group.items.map((s) => (
                    <div key={s.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold text-neutral-900 tabular-nums">
                            #{toBnNumber(s.invoiceNo)}
                            {s.refunded && (
                              <span className="ml-2 text-xs font-medium text-[#DC0015]">
                                রিফান্ডকৃত
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-neutral-500 tabular-nums mt-0.5">
                            {formatBnDateTime(s.createdAt)} · {getPaymentMethodLabel(s.paymentMethod)}
                          </div>
                        </div>
                        <div className="text-sm font-bold text-neutral-900 tabular-nums">
                          {formatTaka(s.total)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-neutral-600 truncate">
                          {s.memberName || 'অতিথি'}
                          {isAdmin ? ` · ${s.cashierName || s.cashierUsername}` : ''}
                        </span>
                        <div className="inline-flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setReceiptSale(s)}
                            className="px-2.5 py-1 text-xs rounded-md border border-neutral-300 bg-white cursor-pointer"
                          >
                            রশিদ
                          </button>
                          {!s.refunded && (
                            <button
                              type="button"
                              onClick={() => {
                                setRefundTarget(s);
                                setRefundReason('');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-red-200 text-[#DC0015] bg-white cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>রিফান্ড</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setRefundTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">রিফান্ড নিশ্চিত করুন</h3>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-neutral-700 tabular-nums">
              ইনভয়েস #{toBnNumber(refundTarget.invoiceNo)} ·{' '}
              <span className="font-bold text-[#DC0015]">{formatTaka(refundTarget.total)}</span>
            </div>
            <input
              type="text"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="কারণ (ঐচ্ছিক)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  refundPosSale(refundTarget.id, refundReason);
                  setRefundTarget(null);
                  setRefundReason('');
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
              >
                রিফান্ড করুন
              </button>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
