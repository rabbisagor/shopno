import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Calculator,
  ClipboardList,
  Clock,
  Lock,
  LockOpen,
  MapPinned,
  Printer,
  Sparkles,
  Store,
  TrendingUp,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import { getLocalDateKey, useStore } from '../context/StoreContext';
import type { CashSession } from '../types';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { CloseCounterModal, OpenCounterModal } from '../components/CashCounterModals';
import { CounterCloseSummaryModal } from '../components/PrintSummaryModal';
import { ProductThumb } from '../components/ProductThumb';

interface DashboardCardItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  badge?: number;
}

export function AdminDashboardPage() {
  const {
    user,
    cashLogs,
    cashSessions,
    sales,
    products,
    getActiveSession,
    getTodayShift,
  } = useStore();
  const navigate = useNavigate();

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [printSession, setPrintSession] = useState<CashSession | null>(null);

  const liveMetrics = useMemo(() => {
    const todayKey = getLocalDateKey();
    const todayValid = sales.filter(
      (s) => !s.refunded && getLocalDateKey(s.createdAt) === todayKey
    );
    const allValid = sales.filter((s) => !s.refunded);
    const todayRevenue = todayValid.reduce((sum, s) => sum + s.total, 0);
    const todayBills = todayValid.length;
    const totalRevenue = allValid.reduce((sum, s) => sum + s.total, 0);

    const qtyMap = new Map<
      string,
      { id: string; name: string; image?: string; unit: string; qty: number; revenue: number }
    >();
    const sourceSales = todayValid.length > 0 ? todayValid : allValid;
    for (const s of sourceSales) {
      for (const item of s.items) {
        const prod = products.find((p) => p.id === item.productId);
        const existing = qtyMap.get(item.productId);
        if (existing) {
          existing.qty += item.quantity;
          existing.revenue += item.total;
        } else {
          qtyMap.set(item.productId, {
            id: item.productId,
            name: prod?.name ?? item.name,
            image: prod?.image,
            unit: item.unit,
            qty: item.quantity,
            revenue: item.total,
          });
        }
      }
    }
    const topProduct =
      Array.from(qtyMap.values()).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)[0] ?? null;

    return {
      todayRevenue,
      todayBills,
      totalRevenue,
      topProduct,
      topIsToday: todayValid.length > 0,
    };
  }, [products, sales]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'customer') {
    return <Navigate to={`/${user.username}`} replace />;
  }
  if (user.role !== 'super_admin' && user.role !== 'cashier') {
    return <Navigate to="/" replace />;
  }

  const isAdmin = user.role === 'super_admin';
  const unreadLogs = cashLogs.filter((l) => !l.readByAdmin).length;
  const activeSession = getActiveSession();

  if (!isAdmin) {
    // Cashier Dashboard
    const counterOpen = !!activeSession;
    const myClosedSessions = cashSessions.filter(
      (s) => s.status === 'closed' && s.cashierUsername.toLowerCase() === user.username.toLowerCase()
    );

    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
        <AdminHeader title="ড্যাশবোর্ড" />

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-6 sm:pt-5 sm:pb-8 space-y-5">
          <section
            aria-label="ক্যাশিয়ার মেনু"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
          >
            {/* POS */}
            <Link
              to="/pos"
              className="group dash-card gpu-layer relative overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-[#4A0B10] text-white aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3.5"
            >
              <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/30 flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 gpu-layer">
                <Calculator className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                পিওএস
              </span>
            </Link>

            {/* Open Cash Drawer — clickable ONLY until Float Cash is entered */}
            <button
              type="button"
              disabled={counterOpen}
              onClick={() => setOpenModal(true)}
              className={`relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3 transition-all ${
                counterOpen
                  ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed opacity-75'
                  : 'group dash-card gpu-layer bg-gradient-to-br from-[#DC0015] via-[#B40011] to-[#6E000A] text-white cursor-pointer'
              }`}
            >
              <div
                className={`w-13 h-13 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center transition-transform duration-300 ${
                  counterOpen
                    ? 'bg-neutral-300/70 border border-neutral-400/40'
                    : 'bg-white/18 border border-white/30 group-hover:scale-110 group-hover:-rotate-3 gpu-layer'
                }`}
              >
                <LockOpen className="w-6 h-6 sm:w-8 sm:h-8" />
              </div>
              <span className="text-sm sm:text-lg font-bold tracking-tight leading-tight">
                ওপেন ক্যাশড্রয়ার
              </span>
              {counterOpen && (
                <span className="text-[11px] font-medium text-neutral-500">
                  কাউন্টার ওপেন আছে
                </span>
              )}
            </button>

            {/* Close Counter — active when counter is open */}
            <button
              type="button"
              disabled={!counterOpen}
              onClick={() => setCloseModal(true)}
              className={`relative overflow-hidden rounded-2xl aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3 transition-all ${
                !counterOpen
                  ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed opacity-70'
                  : 'group dash-card gpu-layer bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#042F2E] text-white cursor-pointer'
              }`}
            >
              <div
                className={`w-13 h-13 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center transition-transform duration-300 ${
                  !counterOpen
                    ? 'bg-neutral-300/70 border border-neutral-400/40'
                    : 'bg-white/18 border border-white/30 group-hover:scale-110 group-hover:-rotate-3 gpu-layer'
                }`}
              >
                <Lock className="w-6 h-6 sm:w-8 sm:h-8" />
              </div>
              <span className="text-sm sm:text-lg font-bold tracking-tight leading-tight">
                কাউন্টার ক্লোজ
              </span>
            </button>

            {/* Stock */}
            <Link
              to="/stock"
              className="group dash-card gpu-layer relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#172554] text-white aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3.5"
            >
              <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/30 flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 gpu-layer">
                <Boxes className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
              </div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-white">
                স্টক
              </span>
            </Link>
          </section>

          {/* Closed Counter Summaries — allows cashier to reprint anytime later */}
          {myClosedSessions.length > 0 && (
            <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-neutral-900">পূর্বের কাউন্টার সামারি</h2>
                <span className="text-xs text-neutral-500 tabular-nums">
                  {toBnNumber(myClosedSessions.length)}টি
                </span>
              </div>
              <div className="divide-y divide-neutral-100">
                {myClosedSessions.slice(0, 8).map((cs) => (
                  <div
                    key={cs.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="tabular-nums text-neutral-700">
                      <div className="font-semibold text-neutral-900">
                        মোট সেলস: {formatTaka(cs.totalSales ?? 0)}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {formatBnDateTime(cs.openedAt)} —{' '}
                        {cs.closedAt ? formatBnDateTime(cs.closedAt) : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrintSession(cs)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>প্রিন্ট</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        <OpenCounterModal
          open={openModal}
          onClose={() => setOpenModal(false)}
          onOpened={() => {
            setOpenModal(false);
            navigate('/pos');
          }}
        />
        <CloseCounterModal
          open={closeModal}
          session={activeSession}
          onClose={() => setCloseModal(false)}
        />
        <CounterCloseSummaryModal session={printSession} onClose={() => setPrintSession(null)} />
      </div>
    );
  }

  // Super Admin Dashboard
  const todayShift = getTodayShift();
  const adminCards: DashboardCardItem[] = [
    {
      to: '/pos',
      label: 'পিওএস',
      icon: Calculator,
      bg: 'bg-gradient-to-br from-neutral-900 via-neutral-800 to-[#4A0B10]',
    },
    {
      to: '/sales-report',
      label: 'সেলস রিপোর্ট',
      icon: BarChart3,
      bg: 'bg-gradient-to-br from-[#DC0015] via-[#B40011] to-[#6E000A]',
    },
    {
      to: '/shifts',
      label: 'শিফট',
      icon: Clock,
      bg: 'bg-gradient-to-br from-[#B45309] via-[#92400E] to-[#451A03]',
    },
    {
      to: '/stock',
      label: 'স্টক',
      icon: Boxes,
      bg: 'bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#042F2E]',
    },
    {
      to: '/customers',
      label: 'কাস্টমার',
      icon: Users,
      bg: 'bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#172554]',
    },
    {
      to: '/cashiers',
      label: 'ক্যাশিয়ার',
      icon: UserCog,
      bg: 'bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#2E1065]',
    },
    {
      to: '/offers',
      label: 'অফার',
      icon: Sparkles,
      bg: 'bg-gradient-to-br from-[#EA580C] via-[#C2410C] to-[#7C2D12]',
    },
    {
      to: '/suppliers',
      label: 'সরবরাহকারী',
      icon: Truck,
      bg: 'bg-gradient-to-br from-[#047857] via-[#065F46] to-[#022C22]',
    },
    {
      to: '/cash-logs',
      label: 'ক্যাশ লগ',
      icon: ClipboardList,
      bg: 'bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#0F172A]',
      badge: unreadLogs,
    },
    {
      to: '/visitors',
      label: 'ভিজিটর',
      icon: MapPinned,
      bg: 'bg-gradient-to-br from-[#0284C7] via-[#0369A1] to-[#082F49]',
    },
    {
      to: '/',
      label: 'অনলাইন শপ',
      icon: Store,
      bg: 'bg-gradient-to-br from-[#BE123C] via-[#9F1239] to-[#4C0519]',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ড্যাশবোর্ড" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-3 pb-6 sm:pt-4 sm:pb-8 space-y-4 sm:space-y-5">
        {/* Live Sales & Top-Selling Product Hero Section */}
        <section
          aria-label="লাইভ সেলস তথ্য"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-950 via-[#22090C] to-[#7A000B] text-white p-4 sm:p-6 shadow-lg"
        >
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#DC0015]/25 blur-2xl pointer-events-none"
          />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>লাইভ সেলস আপডেট</span>
                </span>
                <Link
                  to="/shifts"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    !todayShift
                      ? 'bg-white/10 text-white/90 border-white/20'
                      : todayShift.status === 'open'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : 'bg-neutral-800 text-neutral-200 border-white/15'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>
                    {!todayShift
                      ? 'শিফট ওপেন করুন'
                      : todayShift.status === 'open'
                        ? 'আজকের শিফট ওপেন'
                        : 'আজকের শিফট ক্লোজড'}
                  </span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-5 tabular-nums">
                <div>
                  <div className="text-[11px] sm:text-xs text-white/70">আজকের সেলস</div>
                  <div className="text-lg sm:text-2xl font-bold text-white leading-tight mt-0.5">
                    {formatTaka(liveMetrics.todayRevenue)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-white/70">আজকের বিল</div>
                  <div className="text-lg sm:text-2xl font-bold text-amber-300 leading-tight mt-0.5">
                    {toBnNumber(liveMetrics.todayBills)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-white/70">মোট সেলস</div>
                  <div className="text-lg sm:text-2xl font-bold text-white leading-tight mt-0.5">
                    {formatTaka(liveMetrics.totalRevenue)}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-xl bg-white/10 border border-white/15 p-3.5 flex items-center gap-3">
                {liveMetrics.topProduct ? (
                  <>
                    <ProductThumb
                      src={liveMetrics.topProduct.image}
                      alt={liveMetrics.topProduct.name}
                      className="w-14 h-14 rounded-xl bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-amber-300 font-semibold">
                        {liveMetrics.topIsToday ? 'আজকের সর্বোচ্চ বিক্রিত পণ্য' : 'সবচেয়ে বেশি বিক্রিত পণ্য'}
                      </div>
                      <div className="text-sm sm:text-base font-bold text-white truncate">
                        {liveMetrics.topProduct.name}
                      </div>
                      <div className="text-xs text-white/80 tabular-nums mt-0.5">
                        {toBnNumber(liveMetrics.topProduct.qty)} {liveMetrics.topProduct.unit} ·{' '}
                        {formatTaka(liveMetrics.topProduct.revenue)}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-2 text-xs text-white/75">
                    এখনো কোনো বিক্রয় হয়নি — বিক্রি শুরু হলে এখানে সর্বোচ্চ বিক্রিত পণ্য দেখাবে।
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Dashboard Menu Cards (static backgrounds) */}
        <section
          aria-label="ড্যাশবোর্ড মেনু"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
        >
          {adminCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className={`group dash-card gpu-layer relative overflow-hidden rounded-2xl ${card.bg} text-white aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3.5`}
              >
                {card.badge !== undefined && card.badge > 0 && (
                  <span className="absolute top-3 right-3 min-w-[24px] h-6 px-1.5 rounded-full bg-[#DC0015] text-white text-xs font-bold flex items-center justify-center tabular-nums">
                    {toBnNumber(card.badge)}
                  </span>
                )}
                <div className="relative z-10 w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/30 flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 gpu-layer">
                  <Icon className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                </div>
                <span className="relative z-10 text-base sm:text-lg font-bold tracking-tight text-white transition-transform duration-200 group-hover:scale-105 gpu-layer">
                  {card.label}
                </span>
              </Link>
            );
          })}
        </section>
      </main>
    </div>
  );
}
