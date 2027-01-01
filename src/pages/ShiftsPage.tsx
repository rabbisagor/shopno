import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CheckCircle2, Clock, DoorClosed, DoorOpen, Printer } from 'lucide-react';
import { getLocalDateKey, useStore } from '../context/StoreContext';
import type { StoreShift } from '../types';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { ShiftSummaryModal } from '../components/PrintSummaryModal';

export function ShiftsPage() {
  const {
    user,
    storeShifts,
    getTodayShift,
    getShiftSummary,
    openStoreShift,
    closeStoreShift,
  } = useStore();

  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [printShift, setPrintShift] = useState<StoreShift | null>(null);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') {
    return <Navigate to={user.role === 'cashier' ? '/dashboard' : '/'} replace />;
  }

  const todayKey = getLocalDateKey();
  const todayShift = getTodayShift();
  const todaySummary = todayShift ? getShiftSummary(todayShift) : null;

  const handleOpenShift = () => {
    setError('');
    setFeedback('');
    const res = openStoreShift(note);
    if (!res.ok) {
      setError(res.error ?? 'শিফট ওপেন করা যায়নি');
      return;
    }
    setNote('');
    setFeedback('আজকের শিফট ওপেন করা হয়েছে।');
  };

  const handleCloseShift = () => {
    setError('');
    setFeedback('');
    const res = closeStoreShift(note);
    if (!res.ok || !res.shift) {
      setError(res.error ?? 'শিফট ক্লোজ করা যায়নি');
      return;
    }
    setNote('');
    setFeedback('আজকের শিফট ক্লোজ সম্পন্ন হয়েছে। নিচে সামারি প্রিন্ট করতে পারবেন।');
    setPrintShift(res.shift);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="শিফট" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Today's Store Shift Control */}
        <section className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#DC0015]" />
                <h2 className="text-lg font-bold text-neutral-900">
                  আজকের দোকান শিফট ({toBnNumber(todayKey)})
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-neutral-500">
                একদিনে একবারই দোকান শিফট ওপেন ও ক্লোজ করা যাবে। তবে ক্যাশ কাউন্টার একাধিকবার ওপেন/ক্লোজ করা যাবে।
              </p>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                !todayShift
                  ? 'bg-neutral-100 text-neutral-600 border-neutral-200'
                  : todayShift.status === 'open'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-neutral-900 text-white border-neutral-900'
              }`}
            >
              {!todayShift
                ? 'এখনো ওপেন হয়নি'
                : todayShift.status === 'open'
                  ? 'শিফট ওপেন আছে'
                  : 'শিফট ক্লোজড'}
            </span>
          </div>

          {todayShift && todaySummary && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="rounded-xl bg-[#FEF2F2] border border-[#DC0015]/20 p-4">
                <div className="text-xs text-neutral-600">সারাদিনের মোট সেলস</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-[#DC0015] tabular-nums">
                  {formatTaka(
                    todayShift.status === 'closed'
                      ? todayShift.totalSales ?? todaySummary.totalSales
                      : todaySummary.totalSales
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4">
                <div className="text-xs text-neutral-600">মোট বিল</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-neutral-900 tabular-nums">
                  {toBnNumber(
                    todayShift.status === 'closed'
                      ? todayShift.billCount ?? todaySummary.billCount
                      : todaySummary.billCount
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4">
                <div className="text-xs text-neutral-600">ক্যাশ কাউন্টার সেশন</div>
                <div className="mt-1 text-xl sm:text-2xl font-bold text-neutral-900 tabular-nums">
                  {toBnNumber(
                    todayShift.status === 'closed'
                      ? todayShift.counterSessionsCount ?? todaySummary.counterSessionsCount
                      : todaySummary.counterSessionsCount
                  )}{' '}
                  বার
                </div>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4">
                <div className="text-xs text-neutral-600">সর্বোচ্চ বিক্রিত পণ্য</div>
                <div className="mt-1 text-sm font-bold text-neutral-900 truncate">
                  {todayShift.topProductName || todaySummary.topProductName || '—'}
                </div>
                {(todayShift.topProductQty ?? todaySummary.topProductQty) ? (
                  <div className="text-xs text-neutral-500 tabular-nums mt-0.5">
                    {toBnNumber(todayShift.topProductQty ?? todaySummary.topProductQty ?? 0)} পিস
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {(!todayShift || todayShift.status === 'open') && (
            <div className="space-y-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="শিফট নোট (ঐচ্ছিক)"
                className="w-full max-w-md px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
              />
              <div className="flex flex-wrap gap-2.5">
                {!todayShift ? (
                  <button
                    type="button"
                    onClick={handleOpenShift}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold cursor-pointer transition-colors"
                  >
                    <DoorOpen className="w-5 h-5" />
                    <span>শিফট ওপেন করুন (দোকান খোলা)</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCloseShift}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-bold cursor-pointer transition-colors"
                    >
                      <DoorClosed className="w-5 h-5" />
                      <span>শিফট ক্লোজ করুন (দোকান বন্ধ)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintShift(todayShift)}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-semibold cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>লাইভ সামারি প্রিন্ট</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {todayShift?.status === 'closed' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-100 border border-neutral-200 px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-neutral-700">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>আজকের শিফট সম্পন্ন হয়েছে। আগামীকাল নতুন শিফট ওপেন করা যাবে।</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintShift(todayShift)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>সামারি প্রিন্ট</span>
              </button>
            </div>
          )}

          {error && (
            <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {feedback && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {feedback}
            </p>
          )}
        </section>

        {/* Historical Shifts Table */}
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-900">সকল শিফট রেকর্ড</h2>
            <span className="text-xs text-neutral-500 tabular-nums">
              {toBnNumber(storeShifts.length)}টি
            </span>
          </div>

          {storeShifts.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              এখনো কোনো শিফট রেকর্ড নেই
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600 text-xs">
                  <tr>
                    <th className="text-left font-semibold px-4 py-3">তারিখ</th>
                    <th className="text-left font-semibold px-4 py-3">ওপেন</th>
                    <th className="text-left font-semibold px-4 py-3">ক্লোজ</th>
                    <th className="text-right font-semibold px-4 py-3">বিল</th>
                    <th className="text-right font-semibold px-4 py-3">মোট সেলস</th>
                    <th className="text-right font-semibold px-4 py-3">অবস্থা</th>
                    <th className="text-right font-semibold px-4 py-3">প্রিন্ট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 tabular-nums">
                  {storeShifts.map((shift) => {
                    const live = shift.status === 'open' ? getShiftSummary(shift) : null;
                    const total = shift.status === 'closed' ? shift.totalSales ?? 0 : live?.totalSales ?? 0;
                    const bills = shift.status === 'closed' ? shift.billCount ?? 0 : live?.billCount ?? 0;
                    return (
                      <tr key={shift.id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-3 font-bold whitespace-nowrap">
                          {toBnNumber(shift.dateKey)}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap">
                          {formatBnDateTime(shift.openedAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap">
                          {shift.closedAt ? formatBnDateTime(shift.closedAt) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {toBnNumber(bills)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#DC0015] whitespace-nowrap">
                          {formatTaka(total)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                              shift.status === 'open'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}
                          >
                            {shift.status === 'open' ? 'ওপেন' : 'ক্লোজড'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setPrintShift(shift)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>সামারি</span>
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
      </main>

      <ShiftSummaryModal
        shift={printShift}
        summary={printShift ? getShiftSummary(printShift) : null}
        onClose={() => setPrintShift(null)}
      />
    </div>
  );
}
