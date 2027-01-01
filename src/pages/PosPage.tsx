import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Lock,
  Minus,
  Plus,
  Receipt,
  RotateCcw,
  ScanBarcode,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { normalizePhone, POINTS_PER_TAKA_REDEEM, useStore } from '../context/StoreContext';
import type { DiscountType, PaymentMethod, PosSale, Product } from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { AdminDrawerTrigger } from '../components/AdminHeaderMenu';
import { ReceiptModal } from '../components/ReceiptModal';
import { CloseCounterModal, OpenCounterModal } from '../components/CashCounterModals';
import { AddMemberModal } from '../components/AddMemberModal';

interface BillLine {
  product: Product;
  quantity: number;
}

type PosTab = 'billing' | 'history';

export function PosPage() {
  const {
    user,
    accounts,
    products,
    sales,
    createPosSale,
    refundPosSale,
    getActiveSession,
    logout,
  } = useStore();
  const navigate = useNavigate();
  const barcodeRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<PosTab>('billing');
  const [scanValue, setScanValue] = useState('');
  const [scanMessage, setScanMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [billItems, setBillItems] = useState<BillLine[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [memberUsername, setMemberUsername] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberDropdownOpen, setMemberDropdownOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [redeemInput, setRedeemInput] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [billError, setBillError] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);
  const [refundTarget, setRefundTarget] = useState<PosSale | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [closeCounterOpen, setCloseCounterOpen] = useState(false);

  const activeSession = getActiveSession();
  const needsCounterOpen = user?.role === 'cashier' && !activeSession;

  useEffect(() => {
    if (
      tab === 'billing' &&
      !receiptSale &&
      !refundTarget &&
      !needsCounterOpen &&
      !closeCounterOpen &&
      !addMemberOpen
    ) {
      barcodeRef.current?.focus();
    }
  }, [tab, receiptSale, refundTarget, needsCounterOpen, closeCounterOpen, addMemberOpen]);

  const customerMembers = useMemo(
    () => accounts.filter((a) => a.role === 'customer'),
    [accounts]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const qPhone = normalizePhone(memberSearch);
    if (!q) return customerMembers.slice(0, 8);
    return customerMembers
      .filter((m) => {
        if (m.name.toLowerCase().includes(q)) return true;
        if (m.username.toLowerCase().includes(q)) return true;
        if ((m.email ?? '').toLowerCase().includes(q)) return true;
        if ((m.phone ?? '').toLowerCase().includes(q)) return true;
        if ((m.whatsapp ?? '').toLowerCase().includes(q)) return true;
        if (qPhone && normalizePhone(m.phone).includes(qPhone)) return true;
        return false;
      })
      .slice(0, 8);
  }, [customerMembers, memberSearch]);

  const selectedMember = useMemo(
    () =>
      memberUsername ? accounts.find((a) => a.username === memberUsername) ?? null : null,
    [accounts, memberUsername]
  );

  const suggestions = useMemo(() => {
    const q = scanValue.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, scanValue]);

  const subtotal = useMemo(
    () => billItems.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
    [billItems]
  );

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== 'cashier' && user.role !== 'super_admin') {
    return <Navigate to="/" replace />;
  }

  const rawDiscountNum = Math.max(0, Number(discountInput) || 0);
  const discount =
    discountType === 'percent'
      ? Math.min(subtotal, Math.round(((subtotal * Math.min(100, rawDiscountNum)) / 100) * 100) / 100)
      : Math.min(subtotal, rawDiscountNum);

  const afterDiscount = Math.max(0, subtotal - discount);
  const maxRedeemable = selectedMember
    ? Math.min(
        Math.floor(selectedMember.points / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM,
        Math.floor(afterDiscount) * POINTS_PER_TAKA_REDEEM
      )
    : 0;
  const reqPoints = Math.max(0, Number(redeemInput) || 0);
  const pointsRedeemed =
    selectedMember && reqPoints > 0
      ? Math.min(
          maxRedeemable,
          Math.floor(reqPoints / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM
        )
      : 0;
  const pointsDiscount = pointsRedeemed / POINTS_PER_TAKA_REDEEM;
  const total = Math.max(0, afterDiscount - pointsDiscount);
  const paid = paidInput === '' ? total : Math.max(0, Number(paidInput) || 0);
  const change = Math.max(0, paid - total);

  const addProductToBill = (product: Product) => {
    const live = products.find((p) => p.id === product.id) ?? product;
    if (live.stock <= 0) {
      setScanMessage({ type: 'err', text: `${live.name} — স্টক শেষ` });
      return;
    }
    setBillItems((prev) => {
      const existing = prev.find((i) => i.product.id === live.id);
      if (existing) {
        if (existing.quantity >= live.stock) {
          setScanMessage({ type: 'err', text: `${live.name} — পর্যাপ্ত স্টক নেই` });
          return prev;
        }
        setScanMessage({ type: 'ok', text: `${live.name} যোগ হয়েছে` });
        return prev.map((i) =>
          i.product.id === live.id ? { ...i, product: live, quantity: i.quantity + 1 } : i
        );
      }
      setScanMessage({ type: 'ok', text: `${live.name} যোগ হয়েছে` });
      return [...prev, { product: live, quantity: 1 }];
    });
    setScanValue('');
    barcodeRef.current?.focus();
  };

  const handleScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = scanValue.trim().toLowerCase();
    if (!q) return;
    const exactCode = products.find((p) => p.code.toLowerCase() === q);
    if (exactCode) {
      addProductToBill(exactCode);
      return;
    }
    if (suggestions.length > 0) {
      addProductToBill(suggestions[0]);
      return;
    }
    setScanMessage({ type: 'err', text: 'কোনো পণ্য পাওয়া যায়নি' });
  };

  const updateQty = (productId: string, delta: number) => {
    setBillItems((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const live = products.find((p) => p.id === productId) ?? line.product;
          const next = line.quantity + delta;
          if (next <= 0) return null;
          if (next > live.stock) return line;
          return { ...line, quantity: next };
        })
        .filter((x): x is BillLine => x !== null)
    );
  };

  const completeSale = () => {
    setBillError('');
    if (billItems.length === 0) {
      setBillError('বিলে কোনো পণ্য যোগ করা হয়নি');
      return;
    }
    if (paid < total) {
      setBillError('প্রাপ্ত টাকা সর্বমোটের চেয়ে কম');
      return;
    }
    const sale = createPosSale({
      items: billItems.map((line) => ({
        productId: line.product.id,
        name: line.product.name,
        unit: line.product.unit,
        price: line.product.price,
        quantity: line.quantity,
        total: line.product.price * line.quantity,
      })),
      discount,
      discountType,
      discountInputValue: rawDiscountNum,
      memberUsername: selectedMember?.username,
      pointsRedeemed,
      paid,
      paymentMethod,
    });
    setBillItems([]);
    setDiscountInput('');
    setDiscountType('amount');
    setRedeemInput('');
    setMemberUsername('');
    setMemberSearch('');
    setMemberDropdownOpen(false);
    setPaidInput('');
    setPaymentMethod('cash');
    setScanMessage(null);
    setReceiptSale(sale);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-[108px] sm:pt-16">
      <header className="fixed top-0 inset-x-0 z-30 bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link to={user.role === 'super_admin' ? '/dashboard' : '/pos'} className="shrink-0">
              <BrandLogo size="sm" />
            </Link>
            <h1 className="text-base sm:text-lg font-bold text-neutral-900 truncate">POS</h1>
          </div>

          <div className="hidden sm:flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('billing')}
              className={`px-3.5 py-1.5 text-sm rounded-md whitespace-nowrap cursor-pointer ${
                tab === 'billing'
                  ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              বিলিং
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3.5 py-1.5 text-sm rounded-md whitespace-nowrap cursor-pointer ${
                tab === 'history'
                  ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              বিক্রয় তালিকা ({toBnNumber(sales.length)})
            </button>
          </div>

          <AdminDrawerTrigger />
        </div>

        {/* Dedicated mobile tab bar */}
        <div className="sm:hidden border-t border-neutral-100 px-4 py-2 bg-white">
          <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('billing')}
              className={`py-1.5 text-xs rounded-md cursor-pointer ${
                tab === 'billing'
                  ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                  : 'text-neutral-600'
              }`}
            >
              বিলিং
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`py-1.5 text-xs rounded-md cursor-pointer ${
                tab === 'history'
                  ? 'bg-white text-neutral-900 font-semibold shadow-sm'
                  : 'text-neutral-600'
              }`}
            >
              বিক্রয় তালিকা ({toBnNumber(sales.length)})
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
        {user.role === 'cashier' && activeSession && (
          <div className="bg-white border border-neutral-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="text-neutral-700 tabular-nums">
              ফ্লোট ক্যাশ:{' '}
              <span className="font-bold text-neutral-900">
                {formatTaka(activeSession.floatCash)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCloseCounterOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>কাউন্টার ক্লোজ</span>
            </button>
          </div>
        )}

        {tab === 'billing' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Scan box + Bill list */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-3">
                <div className="text-sm font-semibold text-neutral-900">
                  বারকোড স্ক্যান বা পণ্য খুঁজুন
                </div>
                <form onSubmit={handleScanSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <ScanBarcode className="w-4 h-4 text-[#DC0015] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={barcodeRef}
                      type="text"
                      value={scanValue}
                      onChange={(e) => setScanValue(e.target.value)}
                      placeholder="বারকোড স্ক্যান করুন বা কোড/নাম লিখুন..."
                      className="w-full pl-10 pr-3 py-2.5 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:ring-2 focus:ring-[#DC0015]/20 focus:border-[#DC0015]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                  >
                    যোগ
                  </button>
                </form>

                {suggestions.length > 0 && (
                  <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-100 overflow-hidden">
                    {suggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProductToBill(p)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left text-sm hover:bg-neutral-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-neutral-900 truncate">{p.name}</div>
                          <div className="text-xs text-neutral-500 tabular-nums">
                            {p.code} · স্টক: {toBnNumber(p.stock)} {p.unit}
                          </div>
                        </div>
                        <span className="font-semibold text-[#DC0015] tabular-nums shrink-0">
                          {formatTaka(p.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {scanMessage && (
                  <p
                    className={`text-xs ${
                      scanMessage.type === 'ok' ? 'text-green-700' : 'text-[#DC0015]'
                    }`}
                  >
                    {scanMessage.text}
                  </p>
                )}
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between">
                  <span className="text-sm font-semibold text-neutral-900">বিলের তালিকা</span>
                  {billItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBillItems([])}
                      className="text-xs text-[#DC0015] hover:underline cursor-pointer"
                    >
                      সব মুছুন
                    </button>
                  )}
                </div>

                {billItems.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2 text-neutral-400">
                    <Receipt className="w-8 h-8 mx-auto stroke-[1.5]" />
                    <p className="text-sm text-neutral-500">কোনো পণ্য যোগ করা হয়নি</p>
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {billItems.map((line) => (
                      <div
                        key={line.product.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-neutral-900 truncate">
                            {line.product.name}
                          </div>
                          <div className="text-xs text-neutral-500 tabular-nums">
                            {formatTaka(line.product.price)} / {line.product.unit}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQty(line.product.id, -1)}
                            aria-label="কমান"
                            className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-semibold tabular-nums">
                            {toBnNumber(line.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(line.product.id, 1)}
                            aria-label="বাড়ান"
                            className="w-8 h-8 rounded-lg border border-neutral-200 flex items-center justify-center hover:bg-neutral-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="w-20 text-right font-bold tabular-nums shrink-0">
                          {formatTaka(line.product.price * line.quantity)}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setBillItems((prev) =>
                              prev.filter((i) => i.product.id !== line.product.id)
                            )
                          }
                          aria-label="মুছুন"
                          className="p-1.5 text-neutral-400 hover:text-[#DC0015] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Summary & Checkout */}
            <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-neutral-600">
                    মেম্বারশিপ (১০০০ পয়েন্ট = ৳১)
                  </label>
                  <button
                    type="button"
                    onClick={() => setAddMemberOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC0015] hover:text-[#B80012] cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>নতুন মেম্বার</span>
                  </button>
                </div>

                {selectedMember ? (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] border border-[#DC0015]/25 text-sm">
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 truncate">
                        {selectedMember.name}
                      </div>
                      <div className="text-xs text-neutral-600 tabular-nums truncate">
                        {selectedMember.phone ? `${selectedMember.phone} · ` : ''}
                        {toBnNumber(selectedMember.points)} পয়েন্ট
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMemberUsername('');
                        setMemberSearch('');
                        setRedeemInput('');
                      }}
                      aria-label="মেম্বার বাদ দিন"
                      className="p-1 rounded-md text-neutral-500 hover:text-[#DC0015] hover:bg-white cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={memberSearch}
                      onFocus={() => setMemberDropdownOpen(true)}
                      onBlur={() => {
                        window.setTimeout(() => setMemberDropdownOpen(false), 150);
                      }}
                      onChange={(e) => {
                        setMemberSearch(e.target.value);
                        setMemberDropdownOpen(true);
                      }}
                      placeholder="নাম, ফোন বা ইউজারনেম দিয়ে খুঁজুন..."
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
                    />
                    {memberDropdownOpen && (
                      <div className="absolute z-20 inset-x-0 top-full mt-1 bg-white border border-neutral-200 rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-neutral-100">
                        {filteredMembers.length === 0 ? (
                          <div className="p-3 text-center space-y-2">
                            <p className="text-xs text-neutral-500">কোনো মেম্বার পাওয়া যায়নি</p>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setMemberDropdownOpen(false);
                                setAddMemberOpen(true);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC0015] text-white text-xs font-medium cursor-pointer"
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>নতুন মেম্বার যোগ করুন</span>
                            </button>
                          </div>
                        ) : (
                          filteredMembers.map((m) => (
                            <button
                              key={m.username}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setMemberUsername(m.username);
                                setMemberSearch('');
                                setMemberDropdownOpen(false);
                                setRedeemInput('');
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-neutral-50 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-neutral-900 truncate">
                                  {m.name}
                                </div>
                                <div className="text-xs text-neutral-500 tabular-nums truncate">
                                  {m.phone ? `${m.phone} · ` : ''}@{m.username}
                                </div>
                              </div>
                              <span className="text-xs font-semibold text-[#DC0015] tabular-nums shrink-0">
                                {toBnNumber(m.points)} পয়েন্ট
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}

                {selectedMember && maxRedeemable >= POINTS_PER_TAKA_REDEEM && (
                  <input
                    type="number"
                    min={0}
                    max={maxRedeemable}
                    step={POINTS_PER_TAKA_REDEEM}
                    value={redeemInput}
                    onChange={(e) => setRedeemInput(e.target.value)}
                    placeholder={`রিডিম পয়েন্ট (সর্বোচ্চ ${maxRedeemable})`}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">ছাড়</label>
                  <div className="flex">
                    <input
                      type="number"
                      min={0}
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="০"
                      className="w-full px-3 py-2 text-sm rounded-l-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDiscountType((prev) => (prev === 'amount' ? 'percent' : 'amount'))
                      }
                      className="px-2.5 text-sm font-semibold border border-l-0 border-neutral-300 rounded-r-lg bg-neutral-50 hover:bg-neutral-100 cursor-pointer"
                    >
                      {discountType === 'amount' ? '৳' : '%'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">পেমেন্ট</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                  >
                    <option value="cash">ক্যাশ</option>
                    <option value="bkash">বিকাশ</option>
                    <option value="nagad">নগদ অ্যাপ</option>
                    <option value="card">কার্ড</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-neutral-200 space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-neutral-600">
                  <span>মোট</span>
                  <span>{formatTaka(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>ছাড়</span>
                    <span>-{formatTaka(discount)}</span>
                  </div>
                )}
                {pointsDiscount > 0 && (
                  <div className="flex justify-between text-neutral-600">
                    <span>পয়েন্ট ছাড়</span>
                    <span>-{formatTaka(pointsDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold text-neutral-900 pt-2 border-t border-neutral-100">
                  <span>সর্বমোট</span>
                  <span className="text-[#DC0015]">{formatTaka(total)}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">
                  প্রাপ্ত টাকা
                </label>
                <input
                  type="number"
                  min={0}
                  value={paidInput}
                  onChange={(e) => setPaidInput(e.target.value)}
                  placeholder={String(total)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 tabular-nums focus:outline-none focus:border-[#DC0015]"
                />
                {paidInput !== '' && paid >= total && (
                  <div className="text-xs text-neutral-600 mt-1.5 tabular-nums flex justify-between">
                    <span>ফেরত</span>
                    <span className="font-semibold text-neutral-900">{formatTaka(change)}</span>
                  </div>
                )}
              </div>

              {billError && <p className="text-xs text-[#DC0015]">{billError}</p>}

              <button
                type="button"
                onClick={completeSale}
                className="w-full py-3 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                বিল সম্পন্ন করুন
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {sales.length === 0 ? (
              <div className="p-12 text-center text-sm text-neutral-500">
                এখনো কোনো বিক্রয় রেকর্ড নেই
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-neutral-600">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">ইনভয়েস</th>
                      <th className="text-left font-medium px-4 py-3">সময়</th>
                      <th className="text-left font-medium px-4 py-3">পেমেন্ট</th>
                      <th className="text-right font-medium px-4 py-3">মূল্য</th>
                      <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {sales.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 tabular-nums font-medium whitespace-nowrap">
                          #{toBnNumber(s.invoiceNo)}
                          {s.refunded && (
                            <span className="ml-2 text-xs text-[#DC0015]">রিফান্ডকৃত</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap tabular-nums">
                          {formatBnDateTime(s.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-neutral-700 whitespace-nowrap">
                          {getPaymentMethodLabel(s.paymentMethod)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatTaka(s.total)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setReceiptSale(s)}
                              className="px-2.5 py-1 text-xs rounded-md border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                            >
                              রশিদ
                            </button>
                            {!s.refunded && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundTarget(s);
                                  setRefundReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-red-200 text-[#DC0015] hover:bg-red-50 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>রিফান্ড</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {refundTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setRefundTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-900">রিফান্ড নিশ্চিত করুন</h3>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-neutral-700 tabular-nums">
              ইনভয়েস #{toBnNumber(refundTarget.invoiceNo)} ·{' '}
              <span className="font-bold text-[#DC0015]">{formatTaka(refundTarget.total)}</span>
            </div>
            <input
              type="text"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="কারণ (ঐচ্ছিক)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  refundPosSale(refundTarget.id, refundReason);
                  setRefundTarget(null);
                  setRefundReason('');
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
              >
                রিফান্ড করুন
              </button>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2.5 rounded-lg border border-neutral-300 text-sm text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
      <AddMemberModal
        open={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        onCreated={(uname) => {
          setMemberUsername(uname);
          setMemberSearch('');
          setMemberDropdownOpen(false);
          setRedeemInput('');
          setAddMemberOpen(false);
          setScanMessage({ type: 'ok', text: 'নতুন মেম্বার যোগ ও সিলেক্ট করা হয়েছে' });
        }}
      />
      <OpenCounterModal
        open={needsCounterOpen && !closeCounterOpen}
        onOpened={() => barcodeRef.current?.focus()}
        onLogout={() => {
          logout();
          navigate('/login', { replace: true });
        }}
      />
      <CloseCounterModal
        open={closeCounterOpen}
        session={activeSession}
        onClose={() => setCloseCounterOpen(false)}
        onLogout={() => {
          logout();
          navigate('/login', { replace: true });
        }}
      />
    </div>
  );
}
