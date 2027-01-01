import { Link, Navigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Calculator,
  Sparkles,
  Store,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AdminHeader } from '../components/AdminHeaderMenu';

interface DashboardCardItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  orbA: string;
  orbB: string;
  ring: string;
}

const DASHBOARD_CARDS: DashboardCardItem[] = [
  {
    to: '/sales-report',
    label: 'সেলস রিপোর্ট',
    icon: BarChart3,
    bg: 'bg-gradient-to-br from-[#DC0015] via-[#B40011] to-[#6E000A]',
    orbA: 'bg-amber-300/30',
    orbB: 'bg-rose-200/20',
    ring: 'border-white/25',
  },
  {
    to: '/pos',
    label: 'পিওএস',
    icon: Calculator,
    bg: 'bg-gradient-to-br from-neutral-900 via-neutral-800 to-[#4A0B10]',
    orbA: 'bg-[#DC0015]/40',
    orbB: 'bg-amber-300/20',
    ring: 'border-white/20',
  },
  {
    to: '/stock',
    label: 'স্টক',
    icon: Boxes,
    bg: 'bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#042F2E]',
    orbA: 'bg-teal-200/30',
    orbB: 'bg-emerald-300/20',
    ring: 'border-teal-100/25',
  },
  {
    to: '/customers',
    label: 'কাস্টমার',
    icon: Users,
    bg: 'bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#172554]',
    orbA: 'bg-sky-300/30',
    orbB: 'bg-indigo-200/20',
    ring: 'border-sky-100/25',
  },
  {
    to: '/cashiers',
    label: 'ক্যাশিয়ার',
    icon: UserCog,
    bg: 'bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#2E1065]',
    orbA: 'bg-fuchsia-300/25',
    orbB: 'bg-violet-200/20',
    ring: 'border-violet-100/25',
  },
  {
    to: '/offers',
    label: 'অফার',
    icon: Sparkles,
    bg: 'bg-gradient-to-br from-[#EA580C] via-[#C2410C] to-[#7C2D12]',
    orbA: 'bg-yellow-200/35',
    orbB: 'bg-amber-300/20',
    ring: 'border-yellow-100/25',
  },
  {
    to: '/suppliers',
    label: 'সরবরাহকারী',
    icon: Truck,
    bg: 'bg-gradient-to-br from-[#047857] via-[#065F46] to-[#022C22]',
    orbA: 'bg-lime-200/25',
    orbB: 'bg-emerald-300/20',
    ring: 'border-emerald-100/25',
  },
  {
    to: '/',
    label: 'অনলাইন শপ',
    icon: Store,
    bg: 'bg-gradient-to-br from-[#BE123C] via-[#9F1239] to-[#4C0519]',
    orbA: 'bg-pink-200/30',
    orbB: 'bg-amber-200/20',
    ring: 'border-pink-100/25',
  },
];

export function AdminDashboardPage() {
  const { user } = useStore();

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') {
    return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="ড্যাশবোর্ড" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col justify-center">
        <section
          aria-label="ড্যাশবোর্ড মেনু"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
        >
          {DASHBOARD_CARDS.map((card, i) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                style={{ animationDelay: `${i * 55}ms` }}
                className={`group dash-card anim-dash-enter gpu-layer relative overflow-hidden rounded-2xl ${card.bg} text-white aspect-[4/3] sm:aspect-[5/4] p-5 flex flex-col items-center justify-center text-center gap-3.5`}
              >
                {/* Animated 120fps motion-graphics background layer */}
                <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                  <div
                    className={`absolute -top-10 -right-10 w-28 h-28 sm:w-36 sm:h-36 rounded-full ${card.orbA} anim-dash-orb gpu-layer`}
                    style={{ animationDelay: `${i * 0.6}s` }}
                  />
                  <div
                    className={`absolute -bottom-12 -left-10 w-24 h-24 sm:w-32 sm:h-32 rounded-full ${card.orbB} anim-dash-orb-alt gpu-layer`}
                    style={{ animationDelay: `${i * 0.8}s` }}
                  />
                  <div
                    className={`absolute -right-8 -bottom-8 w-28 h-28 sm:w-36 sm:h-36 rounded-full border-2 border-dashed ${card.ring} anim-dash-ring gpu-layer`}
                    style={{ animationDuration: `${20 + (i % 3) * 6}s` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-white to-transparent anim-dash-sheen gpu-layer"
                    style={{ animationDelay: `${i * 0.55}s` }}
                  />
                </div>

                {/* Icon & Label */}
                <div className="relative z-10 w-13 h-13 sm:w-16 sm:h-16 rounded-2xl bg-white/18 border border-white/30 flex items-center justify-center backdrop-blur-[2px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110 group-hover:-rotate-3 gpu-layer">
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
