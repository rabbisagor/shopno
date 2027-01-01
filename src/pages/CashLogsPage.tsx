import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { CheckCheck, Lock, LockOpen, Mail, Printer } from 'lucide-react';
import { ADMIN_ALERT_EMAIL, useStore } from '../context/StoreContext';
import type { CashEventType, CashSession } from '../types';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { CounterCloseSummaryModal } from '../components/PrintSummaryModal';

const EVENT_META: Record<CashEventType, { label: string; color: string }> = {
  counter_open: {
    label: 'কাউন্টার ওপেন',
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  counter_close: {
    label: 'কাউন্টার ক্লোজ',
    color: 'bg-neutral-900 text-white border-neutral-900',
  },
  drawer_open: {
    label: 'ড্রয়ার ওপেন',
    color: 'bg-[#FEF2F2] text-[#DC0015] border-[#DC0015]/25',
  },
  drawer_close: {
    label: 'ড্রয়ার ক্লোজ',
    color: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  },
};

export function CashLogsPage() {
  const { user, cashSessions, cashLogs, getSessionStats, markAllCashLogsRead } = useStore();
  const [printSession, setPrintSession] = useState<CashSession | null>(null);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') {
    return <Navigate to={user.role === 'cashier' ? '/dashboard' : '/'} replace />;
  }

  const activeSessions = cashSessions.filter((s) => s.status === 'open');
  const closedSessions = cashSessions.filter((s) => s.status === 'closed');
  const unreadCount = cashLogs.filter((l) => !l.readByAdmin).length;

  const buildMailHref = (log: (typeof cashLogs)[number]) => {
    const meta = EVENT_META[log.type];
    const lines = [
      `ইভেন্ট: ${meta.label}`,
      `ক্যাশিয়ার: ${log.cashierName} (${log.cashierUsername})`,
      `সময়: ${formatBnDateTime(log.createdAt)}`,
    ];
    if (log.amount !== undefined) lines.push(`ফ্লোট ক্যাশ: ৳${log.amount}`);
    if (log.totalSales !== undefined) lines.push(`মোট সেলস: ৳${log.totalSales}`);
    if (log.expectedCash !== undefined) lines.push(`থাকার কথা: ৳${log.expectedCash}`);
    if (log.countedCash !== undefined) lines.push(`গণনাকৃত টাকা: ৳${log.countedCash}`);
    if (log.note) lines.push(`নোট: ${log.note}`);
    return `mailto:${ADMIN_ALERT_EMAIL}?subject=${encodeURIComponent(
      `${meta.label} — ${log.cashierName}`
    )}&body=${encodeURIComponent(lines.join('\n'))}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ক্যাশ লগ" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-neutral-600">
            অ্যাডমিন নোটিফিকেশন ইমেইল:{' '}
            <span className="font-semibold text-neutral-900">{ADMIN_ALERT_EMAIL}</span>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllCashLogsRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>সব পঠিত করুন ({toBnNumber(unreadCount)})</span>
            </button>
          )}
        </div>

        {/* Active Cash Counters */}
        {activeSessions.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-neutral-900">চলমান ক্যাশ কাউন্টার</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeSessions.map((s) => {
                const stats = getSessionStats(s);
                return (
                  <div
                    key={s.id}
                    className="bg-white border border-emerald-200 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-neutral-900">{s.cashierName}</div>
                        <div className="text-xs text-neutral-500">
                          ওপেন: {formatBnDateTime(s.openedAt)}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {s.drawerOpen ? (
                          <>
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>ড্রয়ার খোলা</span>
                          </>
                        ) : (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>চলমান</span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-100 text-xs">
                      <div>
                        <div className="text-neutral-500">ফ্লোট</div>
                        <div className="font-bold tabular-nums">{formatTaka(s.floatCash)}</div>
                      </div>
                      <div>
                        <div className="text-neutral-500">মোট সেলস</div>
                        <div className="font-bold tabular-nums">{formatTaka(stats.totalSales)}</div>
                      </div>
                      <div>
                        <div className="text-neutral-500">থাকার কথা</div>
                        <div className="font-bold text-[#DC0015] tabular-nums">
                          {formatTaka(stats.expectedCash)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Closed Cash Counter Summaries (re-printable anytime) */}
        {closedSessions.length > 0 && (
          <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900">ক্লোজড কাউন্টার সামারি</h2>
              <span className="text-xs text-neutral-500 tabular-nums">
                {toBnNumber(closedSessions.length)}টি
              </span>
            </div>
            <div className="divide-y divide-neutral-100">
              {closedSessions.map((cs) => (
                <div
                  key={cs.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-neutral-900">{cs.cashierName}</div>
                    <div className="text-xs text-neutral-500 tabular-nums">
                      {formatBnDateTime(cs.openedAt)} —{' '}
                      {cs.closedAt ? formatBnDateTime(cs.closedAt) : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <div className="text-right">
                      <div className="text-[11px] text-neutral-500">সেলস</div>
                      <div className="font-bold text-[#DC0015]">
                        {formatTaka(cs.totalSales ?? 0)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintSession(cs)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-800 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>প্রিন্ট</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Full Audit Log */}
        <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-neutral-900">সকল ইভেন্ট লগ</h2>
            <span className="text-xs text-neutral-500 tabular-nums">
              মোট {toBnNumber(cashLogs.length)}টি
            </span>
          </div>

          {cashLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              এখনো কোনো কাউন্টার বা ড্রয়ার ইভেন্ট রেকর্ড হয়নি
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {cashLogs.map((log) => {
                const meta = EVENT_META[log.type];
                return (
                  <div
                    key={log.id}
                    className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      !log.readByAdmin ? 'bg-[#FEF2F2]/40' : 'bg-white'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold border ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                        <span className="text-sm font-bold text-neutral-900">
                          {log.cashierName}
                        </span>
                        <span className="text-xs text-neutral-500">
                          {formatBnDateTime(log.createdAt)}
                        </span>
                      </div>

                      <div className="text-xs text-neutral-600 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                        {log.amount !== undefined && (
                          <span>ফ্লোট: {formatTaka(log.amount)}</span>
                        )}
                        {log.totalSales !== undefined && (
                          <span>মোট সেলস: {formatTaka(log.totalSales)}</span>
                        )}
                        {log.expectedCash !== undefined && (
                          <span>থাকার কথা: {formatTaka(log.expectedCash)}</span>
                        )}
                        {log.countedCash !== undefined && (
                          <span>গণনাকৃত: {formatTaka(log.countedCash)}</span>
                        )}
                      </div>

                      {log.note && <div className="text-xs text-neutral-500">{log.note}</div>}
                    </div>

                    <a
                      href={buildMailHref(log)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 text-xs font-medium text-neutral-700 whitespace-nowrap self-start sm:self-center shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#DC0015]" />
                      <span>ইমেইল</span>
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <CounterCloseSummaryModal session={printSession} onClose={() => setPrintSession(null)} />
    </div>
  );
}
