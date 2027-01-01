import { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import type { PaymentMethod } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';

type RangeKey = 'all' | 'today' | 'week' | 'month';

const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: 'all', label: 'সব সময়' },
  { key: 'today', label: 'আজ' },
  { key: 'week', label: 'শেষ ৭ দিন' },
  { key: 'month', label: 'এই মাস' },
];

export function SalesReportPage() {
  const { user, sales } = useStore();
  const [range, setRange] = useState<RangeKey>('all');

  const filteredSales = useMemo(() => {
    if (range === 'all') return sales;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return sales.filter((s) => {
      const ts = new Date(s.createdAt).getTime();
      if (range === 'today') return ts >= startOfToday;
      if (range === 'week') return ts >= startOfToday - 6 * 86400000;
      if (range === 'month') {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        return ts >= startOfMonth;
      }
      return true;
    });
  }, [sales, range]);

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
    </div>
  );
}
