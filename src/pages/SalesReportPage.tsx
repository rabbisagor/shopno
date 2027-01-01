import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Printer, TrendingDown, TrendingUp } from 'lucide-react';
import { getLocalDateKey, useStore } from '../context/StoreContext';
import type { PaymentMethod, StoreShift } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { ProductThumb } from '../components/ProductThumb';
import { ShiftSummaryModal } from '../components/PrintSummaryModal';

type RangeKey = 'all' | 'today' | 'week' | 'month';

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: 'all', label: 'সব সময়' },
  { key: 'today', label: 'আজ' },
  { key: 'week', label: 'শেষ ৭ দিন' },
  { key: 'month', label: 'এই মাস' },
];

export function SalesReportPage() {
  const { user, sales, products, storeShifts, getShiftSummary } = useStore();
  const [range, setRange] = useState<RangeKey>('all');
  const [printShift, setPrintShift] = useState<StoreShift | null>(null);

  const rangeStartTs = useMemo(() => {
    if (range === 'all') return 0;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (range === 'today') return startOfToday;
    if (range === 'week') return startOfToday - 6 * 86400000;
    if (range === 'month') return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return 0;
  }, [range]);

  const filteredSales = useMemo(() => {
    if (range === 'all') return sales;
    return sales.filter((s) => new Date(s.createdAt).getTime() >= rangeStartTs);
  }, [sales, range, rangeStartTs]);

  const filteredShifts = useMemo(() => {
    if (range === 'all') return storeShifts;
    return storeShifts.filter((sh) => {
      const ts = new Date(sh.openedAt).getTime();
      if (range === 'today') return sh.dateKey === getLocalDateKey();
      return ts >= rangeStartTs;
    });
  }, [storeShifts, range, rangeStartTs]);

  const stats = useMemo(() => {
    const valid = filteredSales.filter((s) => !s.refunded);
    const refunded = filteredSales.filter((s) => s.refunded);
    const revenue = valid.reduce((sum, s) => sum + s.total, 0);
    const totalDiscount = valid.reduce(
      (sum, s) => sum + s.discount + (s.pointsDiscount ?? 0),
      0
    );
    const refundedAmount = refunded.reduce((sum, s) => sum + s.total, 0);

    const byMethod: Record<PaymentMethod, number> = {
      cash: 0,
      bkash: 0,
      nagad: 0,
      card: 0,
    };
    for (const s of valid) {
      byMethod[s.paymentMethod] = (byMethod[s.paymentMethod] ?? 0) + s.total;
    }

    return {
      revenue,
      validCount: valid.length,
      totalDiscount,
      refundedCount: refunded.length,
      refundedAmount,
      byMethod,
    };
  }, [filteredSales]);

  const productRankings = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; image?: string; unit: string; qty: number; revenue: number }
    >();
    for (const p of products) {
      map.set(p.id, {
        id: p.id,
        name: p.name,
        image: p.image,
        unit: p.unit,
        qty: 0,
        revenue: 0,
      });
    }
    for (const s of filteredSales) {
      if (s.refunded) continue;
      for (const item of s.items) {
        const existing = map.get(item.productId);
        if (existing) {
          existing.qty += item.quantity;
          existing.revenue += item.total;
        } else {
          map.set(item.productId, {
            id: item.productId,
            name: item.name,
            unit: item.unit,
            qty: item.quantity,
            revenue: item.total,
          });
        }
      }
    }
    const all = Array.from(map.values());
    const topProducts = all
      .filter((p) => p.qty > 0)
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 6);
    const lowProducts = [...all]
      .sort((a, b) => a.qty - b.qty || a.revenue - b.revenue)
      .slice(0, 6);
    return { topProducts, lowProducts };
  }, [filteredSales, products]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') {
    return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;
  }

  const methods: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'card'];

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="সেলস রিপোর্ট" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Range Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRange(opt.key)}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                range === opt.key
                  ? 'bg-neutral-900 text-white'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট বিক্রয়</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-[#DC0015] tabular-nums">
              {formatTaka(stats.revenue)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট বিল</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {toBnNumber(stats.validCount)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট ছাড়</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatTaka(stats.totalDiscount)}
            </div>
          </div>
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">রিফান্ড</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatTaka(stats.refundedAmount)}
            </div>
            <div className="text-xs text-neutral-500 mt-0.5 tabular-nums">
              {toBnNumber(stats.refundedCount)}টি বিল
            </div>
          </div>
        </section>

        {/* Top Selling & Least Selling Products */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-neutral-900">টপ সেলস প্রোডাক্ট</h2>
            </div>
            {productRankings.topProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-500">
                এই সময়ে কোনো পণ্য বিক্রয় হয়নি
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {productRankings.topProducts.map((p, idx) => (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {toBnNumber(idx + 1)}
                      </span>
                      <ProductThumb src={p.image} alt={p.name} className="w-9 h-9 rounded-lg shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-neutral-900 truncate">{p.name}</div>
                        <div className="text-xs text-neutral-500 tabular-nums">
                          বিক্রয়: {toBnNumber(p.qty)} {p.unit}
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-emerald-700 tabular-nums shrink-0">
                      {formatTaka(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-[#DC0015]" />
              <h2 className="text-sm font-bold text-neutral-900">কম বিক্রিত পণ্য</h2>
            </div>
            {productRankings.lowProducts.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-500">কোনো পণ্য পাওয়া যায়নি</div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {productRankings.lowProducts.map((p) => (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumb src={p.image} alt={p.name} className="w-9 h-9 rounded-lg shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-neutral-900 truncate">{p.name}</div>
                        <div className="text-xs text-neutral-500 tabular-nums">
                          বিক্রয়: {toBnNumber(p.qty)} {p.unit}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-neutral-600 tabular-nums shrink-0">
                      {formatTaka(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Payment Method Breakdown */}
        <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-bold text-neutral-900">পেমেন্ট মাধ্যম অনুযায়ী বিক্রয়</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {methods.map((method) => {
              const amount = stats.byMethod[method];
              const pct = stats.revenue > 0 ? Math.round((amount / stats.revenue) * 100) : 0;
              return (
                <div
                  key={method}
                  className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-neutral-600">
                    <span>{getPaymentMethodLabel(method)}</span>
                    <span className="tabular-nums font-semibold">{toBnNumber(pct)}%</span>
                  </div>
                  <div className="text-base font-bold text-neutral-900 tabular-nums">
                    {formatTaka(amount)}
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-neutral-200 overflow-hidden">
                    <div
                      className="h-full bg-[#DC0015] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Store Shifts Summary in Sales Report */}
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-900">শিফট সামারি</h2>
            <span className="text-xs text-neutral-500 tabular-nums">
              {toBnNumber(filteredShifts.length)}টি
            </span>
          </div>
          {filteredShifts.length === 0 ? (
            <div className="p-8 text-center text-sm text-neutral-500">
              এই সময়ের মধ্যে কোনো শিফট রেকর্ড পাওয়া যায়নি
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 text-xs">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">তারিখ</th>
                    <th className="text-left font-medium px-4 py-3">অবস্থা</th>
                    <th className="text-right font-medium px-4 py-3">বিল</th>
                    <th className="text-right font-medium px-4 py-3">কাউন্টার</th>
                    <th className="text-right font-medium px-4 py-3">মোট সেলস</th>
                    <th className="text-right font-medium px-4 py-3">প্রিন্ট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {filteredShifts.map((sh) => {
                    const live = sh.status === 'open' ? getShiftSummary(sh) : null;
                    const total = sh.status === 'closed' ? sh.totalSales ?? 0 : live?.totalSales ?? 0;
                    const bills = sh.status === 'closed' ? sh.billCount ?? 0 : live?.billCount ?? 0;
                    const counters =
                      sh.status === 'closed'
                        ? sh.counterSessionsCount ?? 0
                        : live?.counterSessionsCount ?? 0;
                    return (
                      <tr key={sh.id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-3 font-semibold whitespace-nowrap">
                          {toBnNumber(sh.dateKey)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                              sh.status === 'open'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}
                          >
                            {sh.status === 'open' ? 'ওপেন' : 'ক্লোজড'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {toBnNumber(bills)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {toBnNumber(counters)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#DC0015] whitespace-nowrap">
                          {formatTaka(total)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setPrintShift(sh)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>প্রিন্ট</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Detailed Sales List */}
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200">
            <h2 className="text-sm font-bold text-neutral-900">বিক্রয় বিবরণী</h2>
          </div>

          {filteredSales.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              এই সময়ের মধ্যে কোনো বিক্রয় পাওয়া যায়নি
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">ইনভয়েস</th>
                    <th className="text-left font-medium px-4 py-3">সময়</th>
                    <th className="text-left font-medium px-4 py-3">ক্যাশিয়ার</th>
                    <th className="text-left font-medium px-4 py-3">ক্রেতা</th>
                    <th className="text-left font-medium px-4 py-3">মাধ্যম</th>
                    <th className="text-right font-medium px-4 py-3">ছাড়</th>
                    <th className="text-right font-medium px-4 py-3">মোট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-neutral-50/70">
                      <td className="px-4 py-3 font-semibold tabular-nums whitespace-nowrap">
                        #{s.invoiceNo}
                        {s.refunded && (
                          <span className="ml-2 text-xs font-normal text-[#DC0015]">রিফান্ড</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                        {formatBnDateTime(s.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                        {s.cashierUsername}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                        {s.memberName || 'সাধারণ ক্রেতা'}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 whitespace-nowrap">
                        {getPaymentMethodLabel(s.paymentMethod)}
                      </td>
                      <td className="px-4 py-3 text-right text-neutral-600 tabular-nums whitespace-nowrap">
                        {formatTaka(s.discount + (s.pointsDiscount ?? 0))}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap ${
                          s.refunded ? 'line-through text-neutral-400' : 'text-neutral-900'
                        }`}
                      >
                        {formatTaka(s.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <ShiftSummaryModal
        shift={printShift}
        summary={printShift ? getShiftSummary(printShift) : null}
        onClose={() => setPrintShift(null)}
      />
    </div>
  );
}
