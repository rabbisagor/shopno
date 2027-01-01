import { FormEvent, useState } from 'react';
import { CheckCircle2, Lock, LockOpen, LogOut, Mail, Printer, X } from 'lucide-react';
import { ADMIN_ALERT_EMAIL, useStore } from '../context/StoreContext';
import type { CashSession } from '../types';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';

export function OpenCounterModal({
  open,
  onClose,
  onOpened,
  onLogout,
}: {
  open: boolean;
  onClose?: () => void;
  onOpened: (session: CashSession) => void;
  onLogout?: () => void;
}) {
  const { openCashCounter, logDrawerToggle } = useStore();
  const [floatInput, setFloatInput] = useState('');
  const [drawerOpened, setDrawerOpened] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleOpenDrawer = () => {
    setDrawerOpened(true);
    logDrawerToggle('open', 'ফ্লোট ক্যাশ গণনার জন্য ড্রয়ার খোলা হয়েছে');
  };

  const handleCloseDrawer = () => {
    setDrawerOpened(false);
    logDrawerToggle('close', 'ফ্লোট ক্যাশ গণনা শেষে ড্রয়ার বন্ধ করা হয়েছে');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (floatInput.trim() === '') {
      setError('ফ্লোট ক্যাশের পরিমাণ লিখুন');
      return;
    }
    const num = Number(floatInput);
    if (Number.isNaN(num) || num < 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    if (drawerOpened) {
      logDrawerToggle('close', 'কাউন্টার ওপেন করে ড্রয়ার বন্ধ করা হয়েছে');
    }
    const session = openCashCounter(num);
    setFloatInput('');
    setDrawerOpened(false);
    onOpened(session);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden anim-popup-card-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-200">
          <h2 className="text-base font-bold text-neutral-900">ওপেন ক্যাশড্রয়ার ও ফ্লোট ক্যাশ</h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
            <div className="flex items-center gap-2.5 min-w-0">
              {drawerOpened ? (
                <LockOpen className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <Lock className="w-5 h-5 text-neutral-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs text-neutral-500">ড্রয়ার অবস্থা</div>
                <div className="font-semibold text-neutral-900">
                  {drawerOpened ? 'খোলা আছে' : 'বন্ধ আছে'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={drawerOpened ? handleCloseDrawer : handleOpenDrawer}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                drawerOpened
                  ? 'bg-neutral-900 text-white hover:bg-neutral-800'
                  : 'bg-[#DC0015] text-white hover:bg-[#B80012]'
              }`}
            >
              {drawerOpened ? 'ড্রয়ার বন্ধ' : 'ড্রয়ার ওপেন'}
            </button>
          </div>

          <div>
            <label htmlFor="float-cash-input" className="block text-sm font-medium text-neutral-700 mb-1.5">
              ফ্লোট ক্যাশ (৳)
            </label>
            <input
              id="float-cash-input"
              type="number"
              min={0}
              step="any"
              required
              value={floatInput}
              onChange={(e) => setFloatInput(e.target.value)}
              placeholder="ড্রয়ারে থাকা শুরুর টাকা লিখুন"
              className="w-full px-3.5 py-2.5 text-base rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
            />
          </div>

          {error && (
            <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white font-semibold cursor-pointer transition-colors"
          >
            কাউন্টার ওপেন করে পিওএস-এ যান
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-sm font-medium cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4 text-[#DC0015]" />
              <span>লগআউট</span>
            </button>
          )}

          <p className="text-[11px] text-neutral-500 text-center">
            প্রতিটি ওপেন/ক্লোজ তথ্য সুপার এডমিন প্যানেলে লগ হবে ({ADMIN_ALERT_EMAIL})।
          </p>
        </form>
      </div>
    </div>
  );
}

export function CloseCounterModal({
  open,
  session,
  onClose,
  onClosed,
  onLogout,
}: {
  open: boolean;
  session: CashSession | null;
  onClose: () => void;
  onClosed?: () => void;
  onLogout?: () => void;
}) {
  const { getSessionStats, logDrawerToggle, closeCashCounter } = useStore();
  const [countedInput, setCountedInput] = useState('');
  const [error, setError] = useState('');
  const [closedSummary, setClosedSummary] = useState<{
    expected: number;
    totalSales: number;
    cashSales: number;
    otherSales: number;
    floatCash: number;
    openedAt: string;
    closedAt: string;
    cashierName: string;
    cashierUsername: string;
  } | null>(null);

  if (!open || (!session && !closedSummary)) return null;

  const stats = session ? getSessionStats(session) : null;
  const countedNum = countedInput.trim() === '' ? null : Number(countedInput);
  const diff =
    stats && countedNum !== null && !Number.isNaN(countedNum)
      ? Math.round((countedNum - stats.expectedCash) * 100) / 100
      : null;
  const isTally = diff !== null && Math.abs(diff) <= 0.01;

  const handleCloseModal = () => {
    setCountedInput('');
    setError('');
    setClosedSummary(null);
    onClose();
  };

  const handleDrawerToggle = () => {
    if (!session) return;
    if (session.drawerOpen) {
      logDrawerToggle('close', 'কাউন্টার ক্লোজের সময় ড্রয়ার বন্ধ করা হয়েছে');
    } else {
      logDrawerToggle('open', 'কাউন্টার ক্লোজের জন্য ক্যাশ গণনা করতে ড্রয়ার খোলা হয়েছে');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!session || !stats) return;
    setError('');
    if (countedNum === null || Number.isNaN(countedNum) || countedNum < 0) {
      setError('গণনাকৃত টাকার পরিমাণ লিখুন');
      return;
    }
    const res = closeCashCounter(countedNum);
    if (!res.ok) {
      setError(res.error ?? 'ট্যালি হয়নি, কাউন্টার ক্লোজ করা যাবে না');
      return;
    }
    setClosedSummary({
      expected: stats.expectedCash,
      totalSales: stats.totalSales,
      cashSales: stats.cashSales,
      otherSales: stats.otherSales,
      floatCash: session.floatCash,
      openedAt: session.openedAt,
      closedAt: new Date().toISOString(),
      cashierName: session.cashierName,
      cashierUsername: session.cashierUsername,
    });
    if (onClosed) onClosed();
  };

  const mailHref = closedSummary
    ? `mailto:${ADMIN_ALERT_EMAIL}?subject=${encodeURIComponent(
        `ক্যাশ কাউন্টার ক্লোজ — ${closedSummary.cashierName}`
      )}&body=${encodeURIComponent(
        `ক্যাশিয়ার: ${closedSummary.cashierName} (${closedSummary.cashierUsername})\nফ্লোট ক্যাশ: ৳${closedSummary.floatCash}\nমোট সেলস: ৳${closedSummary.totalSales}\nগণনাকৃত ও ট্যালি ক্যাশ: ৳${closedSummary.expected}\nঅবস্থা: ট্যালি সম্পন্ন ও কাউন্টার ক্লোজ`
      )}`
    : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4 anim-popup-bg-in"
      onClick={handleCloseModal}
    >
      <div
        className={`${
          closedSummary ? 'receipt-print-area ' : ''
        }w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col anim-popup-card-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="no-print flex items-center justify-between px-5 py-4 border-b border-neutral-200 shrink-0">
          <h2 className="text-base font-bold text-neutral-900">ক্যাশ কাউন্টার ক্লোজ</h2>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="বন্ধ করুন"
            className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {closedSummary ? (
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            <div className="text-center space-y-1.5">
              <CheckCircle2 className="no-print w-11 h-11 text-emerald-600 mx-auto" />
              <div className="text-lg font-bold text-neutral-900">কাউন্টার ক্লোজ সম্পন্ন</div>
              <div className="text-xs text-neutral-500">
                স্বপ্ন সুপার শপ · {closedSummary.cashierName} (@{closedSummary.cashierUsername})
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100 text-xs tabular-nums">
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-neutral-500">ওপেন সময়</span>
                <span className="font-medium text-neutral-900">
                  {formatBnDateTime(closedSummary.openedAt)}
                </span>
              </div>
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-neutral-500">ক্লোজ সময়</span>
                <span className="font-medium text-neutral-900">
                  {formatBnDateTime(closedSummary.closedAt)}
                </span>
              </div>
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-neutral-600">ফ্লোট ক্যাশ</span>
                <span className="font-semibold">{formatTaka(closedSummary.floatCash)}</span>
              </div>
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-neutral-600">মোট সেলস</span>
                <span className="font-semibold">{formatTaka(closedSummary.totalSales)}</span>
              </div>
              <div className="px-3.5 py-2 flex justify-between">
                <span className="text-neutral-600">নগদ সেলস</span>
                <span className="font-semibold">{formatTaka(closedSummary.cashSales)}</span>
              </div>
              {closedSummary.otherSales > 0 && (
                <div className="px-3.5 py-2 flex justify-between">
                  <span className="text-neutral-600">ডিজিটাল / কার্ড সেলস</span>
                  <span className="font-semibold">{formatTaka(closedSummary.otherSales)}</span>
                </div>
              )}
              <div className="px-3.5 py-2.5 flex justify-between bg-emerald-50 font-bold text-emerald-900 text-sm">
                <span>ট্যালি ক্যাশ</span>
                <span>{formatTaka(closedSummary.expected)}</span>
              </div>
            </div>

            <div className="no-print flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>সামারি প্রিন্ট করুন</span>
              </button>
              <a
                href={mailHref}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-neutral-300 hover:bg-neutral-50 text-sm font-medium text-neutral-800"
              >
                <Mail className="w-4 h-4 text-[#DC0015]" />
                <span>এডমিনকে ইমেইল পাঠান</span>
              </a>
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold cursor-pointer"
              >
                ঠিক আছে
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-red-200 bg-[#FEF2F2] hover:bg-red-100 text-[#DC0015] text-sm font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট</span>
                </button>
              )}
            </div>
          </div>
        ) : session && stats ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm overflow-y-auto">
            {/* Open Drawer option works while closing */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <div className="flex items-center gap-2.5 min-w-0">
                {session.drawerOpen ? (
                  <LockOpen className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <Lock className="w-5 h-5 text-neutral-500 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs text-neutral-500">ক্যাশ ড্রয়ার</div>
                  <div className="font-semibold text-neutral-900">
                    {session.drawerOpen ? 'খোলা আছে' : 'বন্ধ আছে'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDrawerToggle}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  session.drawerOpen
                    ? 'bg-neutral-900 text-white hover:bg-neutral-800'
                    : 'bg-[#DC0015] text-white hover:bg-[#B80012]'
                }`}
              >
                {session.drawerOpen ? 'ড্রয়ার বন্ধ' : 'ওপেন ড্রয়ার'}
              </button>
            </div>

            {/* Shift Sales Summary */}
            <div className="rounded-xl border border-neutral-200 divide-y divide-neutral-100">
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-neutral-600">ফ্লোট ক্যাশ</span>
                <span className="font-semibold tabular-nums">{formatTaka(session.floatCash)}</span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-neutral-600">
                  মোট সেলস ({toBnNumber(stats.billCount)}টি বিল)
                </span>
                <span className="font-semibold tabular-nums">{formatTaka(stats.totalSales)}</span>
              </div>
              <div className="px-4 py-2.5 flex justify-between">
                <span className="text-neutral-600">নগদ সেলস</span>
                <span className="font-semibold tabular-nums">{formatTaka(stats.cashSales)}</span>
              </div>
              {stats.otherSales > 0 && (
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-neutral-600">বিকাশ / নগদ / কার্ড</span>
                  <span className="font-semibold tabular-nums">{formatTaka(stats.otherSales)}</span>
                </div>
              )}
              <div className="px-4 py-3 flex justify-between bg-[#FEF2F2]">
                <span className="font-bold text-neutral-900">ড্রয়ারে থাকার কথা</span>
                <span className="font-bold text-[#DC0015] tabular-nums text-base">
                  {formatTaka(stats.expectedCash)}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="counted-cash-input"
                className="block text-sm font-medium text-neutral-700 mb-1.5"
              >
                কাউন্ট করে পাওয়া টাকা (৳)
              </label>
              <input
                id="counted-cash-input"
                type="number"
                min={0}
                step="any"
                required
                value={countedInput}
                onChange={(e) => {
                  setCountedInput(e.target.value);
                  setError('');
                }}
                placeholder="হাতে গুনে পাওয়া মোট নগদ টাকা লিখুন"
                className="w-full px-3.5 py-2.5 text-base rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>

            {diff !== null && (
              <div
                className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                  isTally
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-[#FEF2F2] border-[#DC0015]/25 text-[#DC0015]'
                }`}
              >
                {isTally
                  ? 'ট্যালি হয়েছে — এখন কাউন্টার ক্লোজ করা যাবে'
                  : diff < 0
                    ? `ট্যালি হয়নি! ${formatTaka(Math.abs(diff))} কম আছে`
                    : `ট্যালি হয়নি! ${formatTaka(Math.abs(diff))} বেশি আছে`}
              </div>
            )}

            {error && (
              <p className="text-xs text-[#DC0015] bg-[#FEF2F2] border border-[#DC0015]/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={!isTally}
              className={`w-full py-2.5 rounded-lg font-semibold transition-colors ${
                isTally
                  ? 'bg-[#DC0015] hover:bg-[#B80012] text-white cursor-pointer'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }`}
            >
              কাউন্টার ক্লোজ করুন
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
