import { Printer, X } from 'lucide-react';
import type { CashSession, StoreShift } from '../types';
import type { StoreShiftSummary } from '../context/StoreContext';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';

export function CounterCloseSummaryModal({
  session,
  onClose,
}: {
  session: CashSession | null;
  onClose: () => void;
}) {
  if (!session) return null;

  const totalSales = session.totalSales ?? 0;
  const cashSales = session.cashSales ?? 0;
  const otherSales = Math.max(0, totalSales - cashSales);
  const expected = session.expectedCash ?? session.floatCash + cashSales;
  const counted = session.countedCash ?? expected;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={onClose}
    >
      <div
        className="receipt-print-area w-full max-w-[380px] bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] anim-popup-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-4 py-3 border-b border-neutral-200 shrink-0">
          <span className="text-sm font-bold text-neutral-900">ক্যাশ কাউন্টার ক্লোজ সামারি</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="h-1.5 bg-[#DC0015] w-full shrink-0" />

        <div className="p-5 space-y-4 text-sm overflow-y-auto">
          <div className="text-center space-y-1">
            <img
              src="/assets/aistudio/unnamed_247a979a.png"
              alt="স্বপ্ন"
              className="w-11 h-11 rounded-xl object-cover mx-auto border border-neutral-200"
            />
            <div className="text-lg font-bold text-neutral-900">স্বপ্ন সুপার শপ</div>
            <div className="inline-block px-2.5 py-0.5 rounded bg-neutral-100 text-[11px] font-bold text-neutral-700">
              ক্যাশ কাউন্টার ক্লোজ সামারি
            </div>
          </div>

          <div className="border-t border-b border-dashed border-neutral-300 py-2.5 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">ক্যাশিয়ার:</span>
              <span className="font-bold text-neutral-900">
                {session.cashierName} (@{session.cashierUsername})
              </span>
            </div>
            <div className="flex justify-between gap-2 tabular-nums">
              <span className="text-neutral-500">ওপেন সময়:</span>
              <span className="font-medium text-neutral-900">{formatBnDateTime(session.openedAt)}</span>
            </div>
            {session.closedAt && (
              <div className="flex justify-between gap-2 tabular-nums">
                <span className="text-neutral-500">ক্লোজ সময়:</span>
                <span className="font-medium text-neutral-900">
                  {formatBnDateTime(session.closedAt)}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-neutral-600">ফ্লোট ক্যাশ</span>
              <span className="font-semibold text-neutral-900">{formatTaka(session.floatCash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">মোট সেলস</span>
              <span className="font-semibold text-neutral-900">{formatTaka(totalSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">নগদ সেলস</span>
              <span className="font-semibold text-neutral-900">{formatTaka(cashSales)}</span>
            </div>
            {otherSales > 0 && (
              <div className="flex justify-between">
                <span className="text-neutral-600">ডিজিটাল / কার্ড সেলস</span>
                <span className="font-semibold text-neutral-900">{formatTaka(otherSales)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-dashed border-neutral-300">
              <span className="text-neutral-700 font-semibold">ড্রয়ারে থাকার কথা</span>
              <span className="font-bold text-neutral-900">{formatTaka(expected)}</span>
            </div>
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 flex justify-between items-center text-sm font-bold text-emerald-900">
              <span>গণনাকৃত (ট্যালি সম্পন্ন)</span>
              <span>{formatTaka(counted)}</span>
            </div>
          </div>

          <div className="border-t border-dashed border-neutral-300 pt-3 text-center text-[11px] text-neutral-500 space-y-1">
            <div>স্বপ্ন সুপার শপ — কাউন্টার ক্লোজিং রিপোর্ট</div>
            <div>shopno1-eta.vercel.app</div>
          </div>
        </div>

        <div className="no-print p-3.5 border-t border-neutral-200 bg-neutral-50 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ShiftSummaryModal({
  shift,
  summary,
  onClose,
}: {
  shift: StoreShift | null;
  summary: StoreShiftSummary | null;
  onClose: () => void;
}) {
  if (!shift) return null;

  const totalSales = shift.status === 'closed' ? shift.totalSales ?? 0 : summary?.totalSales ?? 0;
  const cashSales = shift.status === 'closed' ? shift.cashSales ?? 0 : summary?.cashSales ?? 0;
  const otherSales = shift.status === 'closed' ? shift.otherSales ?? 0 : summary?.otherSales ?? 0;
  const billCount = shift.status === 'closed' ? shift.billCount ?? 0 : summary?.billCount ?? 0;
  const refundCount =
    shift.status === 'closed' ? shift.refundCount ?? 0 : summary?.refundCount ?? 0;
  const refundAmount =
    shift.status === 'closed' ? shift.refundAmount ?? 0 : summary?.refundAmount ?? 0;
  const counterSessionsCount =
    shift.status === 'closed'
      ? shift.counterSessionsCount ?? 0
      : summary?.counterSessionsCount ?? 0;
  const topProductName = shift.topProductName ?? summary?.topProductName;
  const topProductQty = shift.topProductQty ?? summary?.topProductQty;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={onClose}
    >
      <div
        className="receipt-print-area w-full max-w-[400px] bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] anim-popup-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-4 py-3 border-b border-neutral-200 shrink-0">
          <span className="text-sm font-bold text-neutral-900">সারাদিনের শিফট সামারি</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="h-1.5 bg-[#DC0015] w-full shrink-0" />

        <div className="p-5 space-y-4 text-sm overflow-y-auto">
          <div className="text-center space-y-1">
            <img
              src="/assets/aistudio/unnamed_247a979a.png"
              alt="স্বপ্ন"
              className="w-11 h-11 rounded-xl object-cover mx-auto border border-neutral-200"
            />
            <div className="text-lg font-bold text-neutral-900">স্বপ্ন সুপার শপ</div>
            <div className="inline-block px-2.5 py-0.5 rounded bg-neutral-100 text-[11px] font-bold text-neutral-700">
              দৈনিক শিফট সামারি · {toBnNumber(shift.dateKey)}
            </div>
          </div>

          <div className="border-t border-b border-dashed border-neutral-300 py-2.5 space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">অবস্থা:</span>
              <span
                className={`font-bold ${
                  shift.status === 'closed' ? 'text-neutral-900' : 'text-emerald-700'
                }`}
              >
                {shift.status === 'closed' ? 'শিফট ক্লোজড' : 'শিফট ওপেন আছে'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-neutral-500">ওপেন ({shift.openedBy}):</span>
              <span className="font-medium text-neutral-900">{formatBnDateTime(shift.openedAt)}</span>
            </div>
            {shift.closedAt && (
              <div className="flex justify-between gap-2">
                <span className="text-neutral-500">ক্লোজ ({shift.closedBy}):</span>
                <span className="font-medium text-neutral-900">
                  {formatBnDateTime(shift.closedAt)}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 text-xs tabular-nums">
            <div className="px-3 py-2.5 rounded-lg bg-[#FEF2F2] border border-[#DC0015]/20 flex justify-between items-center text-sm font-bold text-neutral-900">
              <span>মোট সেলস ({toBnNumber(billCount)}টি বিল)</span>
              <span className="text-[#DC0015]">{formatTaka(totalSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">নগদ সেলস</span>
              <span className="font-semibold text-neutral-900">{formatTaka(cashSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">ডিজিটাল / কার্ড সেলস</span>
              <span className="font-semibold text-neutral-900">{formatTaka(otherSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">রিফান্ড ({toBnNumber(refundCount)}টি)</span>
              <span className="font-semibold text-neutral-900">{formatTaka(refundAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-600">ক্যাশ কাউন্টার সেশন</span>
              <span className="font-semibold text-neutral-900">
                {toBnNumber(counterSessionsCount)} বার
              </span>
            </div>
            {topProductName && (
              <div className="pt-2 border-t border-dashed border-neutral-300 flex justify-between gap-2">
                <span className="text-neutral-600 shrink-0">সর্বোচ্চ বিক্রিত পণ্য:</span>
                <span className="font-bold text-neutral-900 text-right">
                  {topProductName} ({toBnNumber(topProductQty ?? 0)})
                </span>
              </div>
            )}
            {shift.note && (
              <div className="pt-2 text-neutral-500">
                <span className="font-semibold text-neutral-700">নোট:</span> {shift.note}
              </div>
            )}
          </div>

          <div className="border-t border-dashed border-neutral-300 pt-3 text-center text-[11px] text-neutral-500 space-y-1">
            <div>স্বপ্ন সুপার শপ — দৈনিক দোকান ক্লোজিং সামারি</div>
            <div>shopno1-eta.vercel.app</div>
          </div>
        </div>

        <div className="no-print p-3.5 border-t border-neutral-200 bg-neutral-50 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
