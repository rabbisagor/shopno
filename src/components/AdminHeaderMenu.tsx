import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  Calculator,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  Receipt,
  Sparkles,
  Store,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getRoleLabel, toBnNumber } from '../utils/bn';
import { BrandLogo } from './BrandLogo';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  showBadge?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { to: '/sales-report', label: 'সেলস রিপোর্ট', icon: BarChart3, adminOnly: true },
  { to: '/shifts', label: 'শিফট', icon: Clock, adminOnly: true },
  { to: '/pos', label: 'পিওএস', icon: Calculator },
  { to: '/sales-history', label: 'বিক্রয় তালিকা', icon: Receipt },
  { to: '/stock', label: 'স্টক', icon: Boxes },
  { to: '/customers', label: 'কাস্টমার', icon: Users, adminOnly: true },
  { to: '/cashiers', label: 'ক্যাশিয়ার', icon: UserCog, adminOnly: true },
  { to: '/offers', label: 'অফার', icon: Sparkles, adminOnly: true },
  { to: '/suppliers', label: 'সরবরাহকারী', icon: Truck, adminOnly: true },
  { to: '/cash-logs', label: 'ক্যাশ লগ', icon: ClipboardList, adminOnly: true, showBadge: true },
  { to: '/visitors', label: 'ভিজিটর', icon: MapPinned, adminOnly: true },
  { to: '/', label: 'অনলাইন শপ', icon: Store },
];

export function AdminDrawerTrigger() {
  const { user, logout, cashLogs } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isAdmin = user?.role === 'super_admin';
  const unreadLogs = isAdmin ? cashLogs.filter((l) => !l.readByAdmin).length : 0;
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = () => {
    setOpen(false);
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="মেনু খুলুন"
        aria-expanded={open}
        className="relative w-10 h-10 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 active:scale-95 text-neutral-800 flex items-center justify-center transition-transform duration-150 shrink-0 cursor-pointer"
      >
        <Menu className="w-5 h-5" />
        {unreadLogs > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC0015] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {toBnNumber(unreadLogs)}
          </span>
        )}
      </button>

      {/* Backdrop + Right-to-Left 120fps GPU Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-300 ${
          open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!open}
      >
        <div
          className="absolute inset-0 bg-black/45 backdrop-blur-[2px] gpu-layer"
          onClick={() => setOpen(false)}
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="মেনু"
          className="absolute top-0 right-0 bottom-0 w-72 max-w-[84vw] bg-white border-l border-neutral-200 shadow-2xl flex flex-col gpu-layer transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
          }}
        >
          {/* Drawer Header */}
          <div className="h-16 px-4 border-b border-neutral-200 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="sm" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 truncate">
                  {user?.name || 'স্বপ্ন সুপার শপ'}
                </div>
                {user && (
                  <div className="text-[11px] text-neutral-500 truncate">
                    {getRoleLabel(user.role)}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="মেনু বন্ধ করুন"
              className="w-9 h-9 rounded-lg hover:bg-neutral-100 text-neutral-600 hover:text-neutral-900 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer Navigation Items */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-1">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#FEF2F2] text-[#DC0015] font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#DC0015]' : 'text-neutral-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.showBadge && unreadLogs > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC0015] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0">
                      {toBnNumber(unreadLogs)}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Drawer Footer: Logout */}
          <div className="p-3 border-t border-neutral-200 shrink-0">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#DC0015] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>লগআউট</span>
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}

export function AdminHeader({ title }: { title: string }) {
  return (
    <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white border-b border-neutral-200">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/dashboard" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>
          <h1 className="text-base sm:text-lg font-bold text-neutral-900 truncate">{title}</h1>
        </div>
        <AdminDrawerTrigger />
      </div>
    </header>
  );
}
