import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Calculator,
  ClipboardList,
  Lock,
  LockOpen,
  Sparkles,
  Store,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { CloseCounterModal, OpenCounterModal } from '../components/CashCounterModals';
import { CustomerDashboardView } from '../components/CustomerDashboardView';

interface DashboardCardItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  badge?: number;
}

export function AdminDashboardPage() {
  const { user, cashLogs, getActiveSession } = useStore();
  const navigate = useNavigate();

  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'customer') {
    return <CustomerDashboardView />;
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

    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
        <AdminHeader title="ড্যাশবোর্ড" />

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-6 sm:pt-5 sm:pb-8">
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
      </div>
    );
  }

  // Super Admin Dashboard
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
      to: '/',
      label: 'অনলাইন শপ',
      icon: Store,
      bg: 'bg-gradient-to-br from-[#BE123C] via-[#9F1239] to-[#4C0519]',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ড্যাশবোর্ড" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-6 sm:pt-5 sm:pb-8">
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
