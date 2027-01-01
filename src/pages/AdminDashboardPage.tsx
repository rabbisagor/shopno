import { useMemo } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  Calculator,
  ChevronRight,
  Sparkles,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBnDateTime, formatTaka, toBnNumber } from '../utils/bn';
import { AdminHeader } from '../components/AdminHeaderMenu';
import { ProductThumb } from '../components/ProductThumb';

export function AdminDashboardPage() {
  const { user, accounts, products, sales, offers, suppliers } = useStore();

  const summary = useMemo(() => {
    const validSales = sales.filter((s) => !s.refunded);
    const totalRevenue = validSales.reduce((sum, s) => sum + s.total, 0);
    const stockValue = products.reduce((sum, p) => sum + p.price * p.stock, 0);
    const lowStockItems = products.filter((p) => p.stock <= 5);
    const customers = accounts.filter((a) => a.role === 'customer');
    const cashiers = accounts.filter((a) => a.role === 'cashier');
    const activeOffers = offers.filter((o) => o.active);
    const totalSupplierDue = suppliers.reduce((sum, s) => sum + (s.dueAmount || 0), 0);

    return {
      totalRevenue,
      totalSalesCount: validSales.length,
      stockValue,
      lowStockItems,
      customersCount: customers.length,
      cashiersCount: cashiers.length,
      activeOffersCount: activeOffers.length,
      totalOffersCount: offers.length,
      suppliersCount: suppliers.length,
      totalSupplierDue,
    };
  }, [accounts, offers, products, sales, suppliers]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'super_admin') return <Navigate to={user.role === 'cashier' ? '/pos' : '/'} replace />;

  const shortcuts = [
    { to: '/pos', label: 'পিওএস', desc: 'বিলিং ও রিসিট', icon: Calculator },
    { to: '/stock', label: 'স্টক', desc: `${toBnNumber(products.length)}টি পণ্য`, icon: Boxes },
    {
      to: '/customers',
      label: 'কাস্টমার',
      desc: `${toBnNumber(summary.customersCount)} জন সদস্য`,
      icon: Users,
    },
    {
      to: '/cashiers',
      label: 'ক্যাশিয়ার',
      desc: `${toBnNumber(summary.cashiersCount)} জন ক্যাশিয়ার`,
      icon: UserCog,
    },
    {
      to: '/offers',
      label: 'অফার',
      desc: `${toBnNumber(summary.activeOffersCount)}টি চালু`,
      icon: Sparkles,
    },
    {
      to: '/suppliers',
      label: 'সরবরাহকারী',
      desc: `${toBnNumber(summary.suppliersCount)} জন`,
      icon: Truck,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      <AdminHeader title="সামারি" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Primary KPI Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট বিক্রয়</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-[#DC0015] tabular-nums">
              {formatTaka(summary.totalRevenue)}
            </div>
            <div className="text-xs text-neutral-500 mt-1 tabular-nums">
              {toBnNumber(summary.totalSalesCount)}টি বিল
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">মোট স্টক মূল্য</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatTaka(summary.stockValue)}
            </div>
            <div className="text-xs text-neutral-500 mt-1 tabular-nums">
              {toBnNumber(products.length)}টি পণ্য
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">কম স্টক</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold text-[#DC0015] tabular-nums">
              {toBnNumber(summary.lowStockItems.length)}
            </div>
            <div className="text-xs text-neutral-500 mt-1">৫ বা কম আছে</div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5">
            <div className="text-xs sm:text-sm text-neutral-500">সরবরাহকারী বকেয়া</div>
            <div className="mt-1.5 text-xl sm:text-2xl font-bold tabular-nums">
              {formatTaka(summary.totalSupplierDue)}
            </div>
            <div className="text-xs text-neutral-500 mt-1 tabular-nums">
              {toBnNumber(summary.suppliersCount)} জন সরবরাহকারী
            </div>
          </div>
        </section>

        {/* Quick Navigation Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="bg-white border border-neutral-200 rounded-xl p-4 hover:border-neutral-300 transition-colors flex flex-col gap-2"
              >
                <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#DC0015] flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-neutral-900">{item.label}</div>
                  <div className="text-xs text-neutral-500 tabular-nums mt-0.5">{item.desc}</div>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Recent Sales + Low Stock */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900">সাম্প্রতিক বিক্রয়</h2>
              <Link
                to="/pos"
                className="text-xs font-medium text-[#DC0015] inline-flex items-center gap-0.5 hover:underline"
              >
                <span>পিওএস</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {sales.length === 0 ? (
              <div className="p-8 text-center text-sm text-neutral-500">এখনো কোনো বিক্রয় হয়নি</div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {sales.slice(0, 5).map((sale) => (
                  <div
                    key={sale.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 tabular-nums truncate">
                        ইনভয়েস #{sale.invoiceNo}
                        {sale.refunded && (
                          <span className="ml-2 text-xs font-normal text-[#DC0015]">রিফান্ড</span>
                        )}
                      </div>
                      <div className="text-xs text-neutral-500 truncate">
                        {formatBnDateTime(sale.createdAt)} · {sale.cashierUsername}
                      </div>
                    </div>
                    <div
                      className={`font-bold tabular-nums shrink-0 ${
                        sale.refunded ? 'line-through text-neutral-400' : 'text-neutral-900'
                      }`}
                    >
                      {formatTaka(sale.total)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-neutral-900 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#DC0015]" />
                <span>কম স্টক তালিকা</span>
              </h2>
              <Link
                to="/stock"
                className="text-xs font-medium text-[#DC0015] inline-flex items-center gap-0.5 hover:underline"
              >
                <span>স্টক</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {summary.lowStockItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-neutral-500">
                সব পণ্যে পর্যাপ্ত স্টক রয়েছে
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {summary.lowStockItems.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ProductThumb src={p.image} alt={p.name} className="w-10 h-10 rounded-lg" />
                      <div className="min-w-0">
                        <div className="font-medium text-neutral-900 truncate">{p.name}</div>
                        <div className="text-xs text-neutral-500 truncate">{p.category}</div>
                      </div>
                    </div>
                    <div className="font-bold text-[#DC0015] tabular-nums shrink-0">
                      {toBnNumber(p.stock)} {p.unit}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
