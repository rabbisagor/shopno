import { useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  LayoutDashboard,
  Minus,
  Plus,
  Receipt,
  Search,
  Store,
  Trash2,
  X,
  PackageOpen,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CartItem, PaymentMethod, PosSale, Product } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { ReceiptModal } from '../components/ReceiptModal';
import { UserProfileChip } from '../components/UserProfileChip';

type PosTab = 'billing' | 'history';

export function PosPage() {
  const { user, products, categories, sales, createPosSale } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const goBack = useSafeBack('/');

  const tab: PosTab = searchParams.get('tab') === 'history' ? 'history' : 'billing';
  const setTab = (next: PosTab) => {
    if (next === tab) return;
    setSearchParams(next === 'billing' ? {} : { tab: next }, { replace: false });
  };
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('সব');
  const [billItems, setBillItems] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [mobileBillOpen, setMobileBillOpen] = useState(false);
  const [billError, setBillError] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'সব' || p.category === activeCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, search, activeCategory]);

  const billCount = useMemo(
    () => billItems.reduce((sum, i) => sum + i.quantity, 0),
    [billItems]
  );

  const subtotal = useMemo(
    () => billItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [billItems]
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const discount = Math.max(0, Math.min(subtotal, Number(discountInput) || 0));
  const total = Math.max(0, subtotal - discount);
  const paid = paidInput === '' ? total : Math.max(0, Number(paidInput) || 0);
  const change = Math.max(0, paid - total);

  const addItem = (product: Product) => {
    if (product.stock <= 0) return;
    setBillError('');
    setBillItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setBillItems((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const liveStock =
            products.find((p) => p.id === productId)?.stock ?? item.product.stock;
          const next = item.quantity + delta;
          if (next <= 0) return null;
          if (next > liveStock) return { ...item, quantity: liveStock };
          return { ...item, quantity: next };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const removeItem = (productId: string) => {
    setBillItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const completeSale = () => {
    setBillError('');
    if (billItems.length === 0) {
      setBillError('পণ্য নির্বাচন করুন');
      return;
    }
    if (paid < total) {
      setBillError('প্রাপ্ত টাকা কম');
      return;
    }
    const sale = createPosSale({
      items: billItems.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unit: item.product.unit,
        price: item.product.price,
        quantity: item.quantity,
        total: item.product.price * item.quantity,
      })),
      discount,
      paid,
      paymentMethod,
    });
    setBillItems([]);
    setDiscountInput('');
    setPaidInput('');
    setPaymentMethod('cash');
    setMobileBillOpen(false);
    setReceiptSale(sale);
  };

  const billPanelContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 shrink-0">
        <h2 className="text-base font-bold text-neutral-900">
          বিল {billCount > 0 ? `(${toBnNumber(billCount)})` : ''}
        </h2>
        <div className="flex items-center gap-2">
          {billItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBillItems([]);
                setDiscountInput('');
                setPaidInput('');
                setBillError('');
              }}
              className="text-xs text-neutral-500 hover:text-[#DC0015] cursor-pointer"
            >
              মুছুন
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileBillOpen(false)}
            aria-label="বন্ধ করুন"
            className="lg:hidden p-1.5 text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {billItems.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-neutral-400">
          <Receipt className="w-10 h-10 stroke-[1.5] mb-2" />
          <p className="text-sm">কোনো পণ্য নেই</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 px-4">
          {billItems.map((item) => (
            <div key={item.product.id} className="py-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-neutral-900 truncate">
                  {item.product.name}
                </div>
                <div className="text-xs text-neutral-500 tabular-nums">
                  {formatTaka(item.product.price)} / {item.product.unit}
                </div>
              </div>
              <div className="inline-flex items-center rounded-md border border-neutral-200 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, -1)}
                  aria-label="কমান"
                  className="p-1.5 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-xs font-semibold tabular-nums">
                  {toBnNumber(item.quantity)}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, 1)}
                  aria-label="বাড়ান"
                  className="p-1.5 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-sm font-semibold tabular-nums w-16 text-right shrink-0">
                {formatTaka(item.product.price * item.quantity)}
              </div>
              <button
                type="button"
                onClick={() => removeItem(item.product.id)}
                aria-label="বাদ দিন"
                className="p-1 text-neutral-400 hover:text-[#DC0015] cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="border-t border-neutral-200 p-4 space-y-3 bg-neutral-50 shrink-0">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs text-neutral-600 mb-1">ছাড় (৳)</label>
            <input
              type="number"
              min="0"
              step="any"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="০"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:border-[#DC0015]"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-600 mb-1">পেমেন্ট</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-2.5 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
            >
              <option value="cash">নগদ</option>
              <option value="bkash">বিকাশ</option>
              <option value="nagad">নগদ অ্যাপ</option>
              <option value="card">কার্ড</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs text-neutral-600 mb-1">প্রাপ্ত টাকা (৳)</label>
          <input
            type="number"
            min="0"
            step="any"
            value={paidInput}
            onChange={(e) => setPaidInput(e.target.value)}
            placeholder={String(total)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:border-[#DC0015]"
          />
        </div>

        <div className="space-y-1 text-sm pt-1">
          <div className="flex justify-between text-neutral-600">
            <span>উপ-মোট</span>
            <span className="tabular-nums">{formatTaka(subtotal)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-neutral-900">
            <span>সর্বমোট</span>
            <span className="tabular-nums">{formatTaka(total)}</span>
          </div>
          <div className="flex justify-between text-xs text-neutral-600">
            <span>ফেরত</span>
            <span className="tabular-nums font-medium">{formatTaka(change)}</span>
          </div>
        </div>

        {billError && <p className="text-xs text-[#DC0015]">{billError}</p>}

        <button
          type="button"
          onClick={completeSale}
          className="w-full py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          বিল সম্পন্ন করুন
        </button>
      </div>
    </div>
  );

  const tabSwitcher = (fullWidth = false) => (
    <div
      className={`flex items-center gap-1 p-1 bg-neutral-100 rounded-lg ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => setTab('billing')}
        className={`${fullWidth ? 'flex-1' : ''} px-3 py-1.5 text-xs sm:text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          tab === 'billing'
            ? 'bg-white text-neutral-900 font-medium shadow-sm'
            : 'text-neutral-600 hover:text-neutral-900'
        }`}
      >
        বিলিং
      </button>
      <button
        type="button"
        onClick={() => setTab('history')}
        className={`${fullWidth ? 'flex-1' : ''} px-3 py-1.5 text-xs sm:text-sm rounded-md transition-colors whitespace-nowrap cursor-pointer ${
          tab === 'history'
            ? 'bg-white text-neutral-900 font-medium shadow-sm'
            : 'text-neutral-600 hover:text-neutral-900'
        }`}
      >
        বিক্রয় তালিকা
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 overflow-x-hidden pt-[108px] sm:pt-16">
      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-30 bg-white border-b border-neutral-200">
        <div className="h-14 sm:h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 max-w-full">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="ফিরে যান"
              className="p-2 -ml-1 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <BrandLogo size="sm" />
            <span className="font-bold text-sm sm:text-base text-neutral-900 whitespace-nowrap">
              পিওএস
            </span>
          </div>

          <div className="hidden sm:flex items-center">{tabSwitcher(false)}</div>

          <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink-0">
            {user.role === 'super_admin' && (
              <Link
                to="/admin"
                aria-label="অ্যাডমিন"
                className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg shrink-0"
              >
                <LayoutDashboard className="w-4 h-4" />
              </Link>
            )}
            <Link
              to="/"
              aria-label="শপ"
              className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg shrink-0"
            >
              <Store className="w-4 h-4" />
            </Link>
            <UserProfileChip user={user} />
          </div>
        </div>

        {/* Mobile tab bar */}
        <div className="sm:hidden px-3 pb-2.5 pt-1 border-t border-neutral-100">
          {tabSwitcher(true)}
        </div>
      </header>

      {/* Main */}
      {tab === 'billing' ? (
        <div className="flex-1 flex min-h-0">
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto pb-24 lg:pb-6">
            {products.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="নাম বা কোড লিখুন..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-[#DC0015]"
                  />
                </div>
                {categories.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    <button
                      type="button"
                      onClick={() => setActiveCategory('সব')}
                      className={`px-3 py-2 text-xs sm:text-sm rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                        activeCategory === 'সব'
                          ? 'bg-neutral-900 text-white font-medium'
                          : 'bg-white border border-neutral-200 text-neutral-700'
                      }`}
                    >
                      সব
                    </button>
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className={`px-3 py-2 text-xs sm:text-sm rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                          activeCategory === cat
                            ? 'bg-neutral-900 text-white font-medium'
                            : 'bg-white border border-neutral-200 text-neutral-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {products.length === 0 ? (
              <div className="min-h-[55vh] flex flex-col items-center justify-center text-center text-neutral-500">
                <PackageOpen className="w-12 h-12 stroke-[1.5] text-neutral-300 mb-3" />
                <p className="text-base font-medium text-neutral-700">কোনো পণ্য নেই</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="min-h-[40vh] flex items-center justify-center text-neutral-500">
                কোনো পণ্য পাওয়া যায়নি
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {filteredProducts.map((product) => {
                  const outOfStock = product.stock <= 0;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addItem(product)}
                      className="text-left bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col hover:border-[#DC0015] disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      <div className="aspect-[4/3] w-full bg-neutral-100 overflow-hidden">
                        <ProductThumb
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="p-3 flex-1 flex flex-col gap-1">
                        <div className="text-sm font-semibold text-neutral-900 line-clamp-1">
                          {product.name}
                        </div>
                        <div className="mt-auto flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-sm text-neutral-900 tabular-nums">
                            {formatTaka(product.price)}
                          </span>
                          <span
                            className={`tabular-nums ${
                              outOfStock ? 'text-[#DC0015]' : 'text-neutral-500'
                            }`}
                          >
                            {outOfStock ? 'স্টক শেষ' : toBnNumber(product.stock)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Bill Sidebar */}
          <aside className="hidden lg:block w-96 border-l border-neutral-200 h-[calc(100vh-4rem)] sticky top-16 shrink-0">
            {billPanelContent}
          </aside>

          {/* Mobile Sticky Bill Bar */}
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 p-3 bg-white border-t border-neutral-200">
            <button
              type="button"
              onClick={() => setMobileBillOpen(true)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold flex items-center justify-between cursor-pointer"
            >
              <span>বিল ({toBnNumber(billCount)})</span>
              <span className="tabular-nums">{formatTaka(total)}</span>
            </button>
          </div>

          {/* Mobile Bill Sheet */}
          {mobileBillOpen && (
            <div className="lg:hidden fixed inset-0 z-40 flex justify-end">
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setMobileBillOpen(false)}
                className="fixed inset-0 bg-black/40 cursor-pointer"
              />
              <div className="relative w-full max-w-md h-full bg-white shadow-xl">
                {billPanelContent}
              </div>
            </div>
          )}
        </div>
      ) : (
        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto">
          {sales.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center text-neutral-600">
              কোনো বিক্রয় তথ্য নেই
            </div>
          ) : (
            <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">ইনভয়েস</th>
                      <th className="text-left font-medium px-4 py-3">পেমেন্ট</th>
                      <th className="text-right font-medium px-4 py-3">সর্বমোট</th>
                      <th className="text-right font-medium px-4 py-3">রশিদ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {sales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-medium tabular-nums">
                            #{toBnNumber(sale.invoiceNo)}
                          </div>
                          <div className="text-xs text-neutral-500 tabular-nums">
                            {formatBnDateTime(sale.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                          {getPaymentMethodLabel(sale.paymentMethod)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                          {formatTaka(sale.total)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setReceiptSale(sale)}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                          >
                            দেখুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      )}

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
