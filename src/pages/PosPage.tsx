import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  LayoutDashboard,
  Minus,
  Plus,
  Receipt,
  RotateCcw,
  ScanBarcode,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { POINTS_PER_TAKA_REDEEM, useStore } from '../context/StoreContext';
import type {
  CartItem,
  DiscountType,
  PaymentMethod,
  PosSale,
  Product,
} from '../types';
import {
  formatBnDateTime,
  formatTaka,
  getPaymentMethodLabel,
  toBnNumber,
} from '../utils/bn';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';
import { ReceiptModal } from '../components/ReceiptModal';
import { UserProfileChip } from '../components/UserProfileChip';

type PosTab = 'billing' | 'history';

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface WindowWithBarcodeDetector extends Window {
  BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorInstance;
}

export function PosPage() {
  const { user, authReady, members, products, sales, createPosSale, refundPosSale } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const goBack = useSafeBack('/');

  const tab: PosTab = searchParams.get('tab') === 'history' ? 'history' : 'billing';
  const setTab = (next: PosTab) => {
    if (next === tab) return;
    setSearchParams(next === 'billing' ? {} : { tab: next }, { replace: false });
  };

  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [scanValue, setScanValue] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [scanMessage, setScanMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Membership state
  const [selectedMemberUsername, setSelectedMemberUsername] = useState('');
  const [redeemPointsInput, setRedeemPointsInput] = useState('');

  // Billing & Discount state
  const [billItems, setBillItems] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<DiscountType>('amount');
  const [discountInput, setDiscountInput] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [billError, setBillError] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  // Refund modal state
  const [refundTarget, setRefundTarget] = useState<PosSale | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Auto-focus barcode box whenever returning to billing tab
  useEffect(() => {
    if (tab === 'billing' && !scannerOpen && !receiptSale && !refundTarget) {
      barcodeInputRef.current?.focus();
    }
  }, [tab, scannerOpen, receiptSale, refundTarget]);

  const customerMembers = useMemo(
    () => members.filter((m) => m.role === 'customer'),
    [members]
  );

  const selectedMember = useMemo(
    () =>
      selectedMemberUsername
        ? members.find((m) => m.username === selectedMemberUsername) ?? null
        : null,
    [members, selectedMemberUsername]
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
      .slice(0, 8);
  }, [products, scanValue]);

  const billCount = useMemo(
    () => billItems.reduce((sum, i) => sum + i.quantity, 0),
    [billItems]
  );

  const subtotal = useMemo(
    () => billItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
    [billItems]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 text-neutral-600 text-sm">
        লোড হচ্ছে...
      </div>
    );
  }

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

  // Membership points redemption calculation: 1000 points = ৳1
  const maxRedeemablePoints = selectedMember
    ? Math.min(
        Math.floor(selectedMember.points / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM,
        Math.floor(afterDiscount) * POINTS_PER_TAKA_REDEEM
      )
    : 0;
  const requestedPoints = Math.max(0, Number(redeemPointsInput) || 0);
  const pointsRedeemed =
    selectedMember && requestedPoints > 0
      ? Math.min(
          maxRedeemablePoints,
          Math.floor(requestedPoints / POINTS_PER_TAKA_REDEEM) * POINTS_PER_TAKA_REDEEM
        )
      : 0;
  const pointsDiscount = pointsRedeemed / POINTS_PER_TAKA_REDEEM;

  const total = Math.max(0, afterDiscount - pointsDiscount);
  const paid = paidInput === '' ? total : Math.max(0, Number(paidInput) || 0);
  const change = Math.max(0, paid - total);
  const earnedPointsPreview = selectedMember ? Math.floor(total) : 0;

  const addItem = (product: Product): boolean => {
    const live = products.find((p) => p.id === product.id) ?? product;
    if (live.stock <= 0) {
      setScanMessage({ type: 'err', text: `${live.name} - স্টক শেষ` });
      return false;
    }
    let added = true;
    setBillItems((prev) => {
      const existing = prev.find((i) => i.product.id === live.id);
      if (existing) {
        if (existing.quantity >= live.stock) {
          added = false;
          setScanMessage({ type: 'err', text: `${live.name} - স্টক শেষ` });
          return prev;
        }
        return prev.map((i) =>
          i.product.id === live.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product: live, quantity: 1 }];
    });
    if (added) {
      setScanMessage({ type: 'ok', text: `${live.name} যোগ হয়েছে` });
      setBillError('');
    }
    return added;
  };

  const handleLookupAndAdd = (rawValue: string) => {
    const trimmed = rawValue.trim().toLowerCase();
    if (!trimmed) return;
    const exactCode = products.find((p) => p.code.trim().toLowerCase() === trimmed);
    const exactName = products.find((p) => p.name.trim().toLowerCase() === trimmed);
    const partial = products.find(
      (p) =>
        p.code.toLowerCase().includes(trimmed) ||
        p.name.toLowerCase().includes(trimmed)
    );
    const match = exactCode ?? exactName ?? partial;
    if (!match) {
      setScanMessage({ type: 'err', text: 'পণ্য পাওয়া যায়নি' });
      setScanValue('');
      barcodeInputRef.current?.focus();
      return;
    }
    addItem(match);
    setScanValue('');
    barcodeInputRef.current?.focus();
  };

  const handleScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleLookupAndAdd(scanValue);
  };

  const openScanner = async () => {
    setScannerError('');
    setScannerOpen(true);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScannerError('এই ব্রাউজারে ক্যামেরা স্ক্যান সাপোর্ট নেই');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      const Detector = (window as WindowWithBarcodeDetector).BarcodeDetector;
      if (!Detector) {
        setScannerError('ক্যামেরা ডিটেক্টর সাপোর্ট নেই — বারকোড বক্সে স্ক্যান বা কোড লিখুন');
        return;
      }

      const detector = new Detector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
      });

      scanTimerRef.current = window.setInterval(async () => {
        const v = videoRef.current;
        if (!v || v.readyState < 2) return;
        try {
          const codes = await detector.detect(v);
          const raw = codes[0]?.rawValue?.trim();
          if (raw) {
            stopCamera();
            setScannerOpen(false);
            handleLookupAndAdd(raw);
          }
        } catch {
          // ignore transient frames
        }
      }, 350);
    } catch {
      setScannerError('ক্যামেরা চালু করা যায়নি');
    }
  };

  const closeScanner = () => {
    stopCamera();
    setScannerOpen(false);
    setScannerError('');
    barcodeInputRef.current?.focus();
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

  const completeSale = async () => {
    setBillError('');
    if (billItems.length === 0) {
      setBillError('পণ্য যোগ করুন');
      return;
    }
    if (paid < total) {
      setBillError('প্রাপ্ত টাকা কম');
      return;
    }
    const sale = await createPosSale({
      items: billItems.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unit: item.product.unit,
        price: item.product.price,
        quantity: item.quantity,
        total: item.product.price * item.quantity,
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
    setPaidInput('');
    setRedeemPointsInput('');
    setSelectedMemberUsername('');
    setPaymentMethod('cash');
    setScanMessage(null);
    setReceiptSale(sale);
  };

  const confirmRefund = async () => {
    if (!refundTarget) return;
    await refundPosSale(refundTarget.id, refundReason);
    setRefundTarget(null);
    setRefundReason('');
  };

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
              POS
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
        <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_410px] gap-5 items-start">
            {/* Left column: Barcode scan box + Membership selector */}
            <div className="space-y-4">
              {/* Dedicated Barcode Scan / Manual Input Box */}
              <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-3.5">
                <label
                  htmlFor="pos-barcode-box"
                  className="block text-sm font-semibold text-neutral-900"
                >
                  বারকোড স্ক্যান বক্স
                </label>

                <form onSubmit={handleScanSubmit} className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <ScanBarcode className="w-5 h-5 text-[#DC0015] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="pos-barcode-box"
                      ref={barcodeInputRef}
                      type="text"
                      autoFocus
                      autoComplete="off"
                      value={scanValue}
                      onChange={(e) => setScanValue(e.target.value)}
                      placeholder="স্ক্যান করুন বা কোড/নাম লিখুন..."
                      className="w-full pl-11 pr-3.5 py-3 text-sm rounded-lg border-2 border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                    />
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="submit"
                      className="flex-1 sm:flex-none px-4 py-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                    >
                      যোগ
                    </button>
                    <button
                      type="button"
                      onClick={openScanner}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>ক্যামেরা</span>
                    </button>
                  </div>
                </form>

                {scanMessage && (
                  <div
                    className={`text-sm px-3.5 py-2 rounded-lg border ${
                      scanMessage.type === 'ok'
                        ? 'bg-green-50 border-green-200 text-green-800'
                        : 'bg-red-50 border-red-200 text-[#DC0015]'
                    }`}
                  >
                    {scanMessage.text}
                  </div>
                )}

                {scanValue.trim() !== '' && (
                  <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-100 overflow-hidden">
                    {suggestions.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-neutral-500">
                        পণ্য পাওয়া যায়নি
                      </div>
                    ) : (
                      suggestions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            addItem(item);
                            setScanValue('');
                            barcodeInputRef.current?.focus();
                          }}
                          className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-neutral-50 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-neutral-900 truncate">
                              {item.name}
                            </div>
                            <div className="text-xs text-neutral-500 tabular-nums">
                              {item.code ? `কোড: ${toBnNumber(item.code)}` : ''}
                              {item.code ? ' · ' : ''}
                              স্টক: {toBnNumber(item.stock)}
                            </div>
                          </div>
                          <div className="text-sm font-bold text-[#DC0015] tabular-nums shrink-0">
                            {formatTaka(item.price)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </section>

              {/* Membership Section */}
              <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="pos-member-select"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-900"
                  >
                    <UserCheck className="w-4 h-4 text-neutral-500" />
                    <span>মেম্বারশিপ</span>
                  </label>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {toBnNumber(POINTS_PER_TAKA_REDEEM)} পয়েন্ট = ৳১
                  </span>
                </div>

                <select
                  id="pos-member-select"
                  value={selectedMemberUsername}
                  onChange={(e) => {
                    setSelectedMemberUsername(e.target.value);
                    setRedeemPointsInput('');
                  }}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                >
                  <option value="">সাধারণ ক্রেতা</option>
                  {customerMembers.map((m) => (
                    <option key={m.username} value={m.username}>
                      {m.name} ({m.username}) — {toBnNumber(m.points)} পয়েন্ট
                    </option>
                  ))}
                </select>

                {selectedMember && (
                  <div className="pt-2 border-t border-neutral-100 space-y-3 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-neutral-600">মোট পয়েন্ট</span>
                      <span className="font-semibold text-neutral-900 tabular-nums">
                        {toBnNumber(selectedMember.points)} (
                        {formatTaka(selectedMember.points / POINTS_PER_TAKA_REDEEM)})
                      </span>
                    </div>

                    {maxRedeemablePoints >= POINTS_PER_TAKA_REDEEM && (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          step={POINTS_PER_TAKA_REDEEM}
                          max={maxRedeemablePoints}
                          value={redeemPointsInput}
                          onChange={(e) => setRedeemPointsInput(e.target.value)}
                          placeholder="পয়েন্ট ব্যবহার"
                          className="flex-1 px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:border-[#DC0015]"
                        />
                        <button
                          type="button"
                          onClick={() => setRedeemPointsInput(String(maxRedeemablePoints))}
                          className="px-3 py-2 rounded-lg border border-neutral-300 hover:bg-neutral-50 text-xs font-medium text-neutral-800 whitespace-nowrap cursor-pointer"
                        >
                          সর্বোচ্চ
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-4 text-xs text-green-700 font-medium">
                      <span>এই বিলে অর্জিত পয়েন্ট</span>
                      <span className="tabular-nums">+{toBnNumber(earnedPointsPreview)}</span>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Right column: Bill Summary */}
            <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
              <div className="h-14 px-4 flex items-center justify-between border-b border-neutral-200 shrink-0">
                <h2 className="text-base font-bold text-neutral-900">
                  বিল {billCount > 0 ? `(${toBnNumber(billCount)})` : ''}
                </h2>
                {billItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setBillItems([]);
                      setDiscountInput('');
                      setDiscountType('amount');
                      setPaidInput('');
                      setRedeemPointsInput('');
                      setBillError('');
                      setScanMessage(null);
                    }}
                    className="text-xs text-neutral-500 hover:text-[#DC0015] cursor-pointer"
                  >
                    সব মুছুন
                  </button>
                )}
              </div>

              {billItems.length === 0 ? (
                <div className="py-10 px-4 flex flex-col items-center justify-center text-center text-neutral-400">
                  <Receipt className="w-9 h-9 stroke-[1.5] mb-2" />
                  <p className="text-sm">কোনো পণ্য নেই</p>
                </div>
              ) : (
                <div className="max-h-[40vh] overflow-y-auto divide-y divide-neutral-100 px-4">
                  {billItems.map((item) => (
                    <div
                      key={item.product.id}
                      className="py-3 flex items-center justify-between gap-2"
                    >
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
                {/* Discount with ৳ / % toggle */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-neutral-600">ছাড় / ডিসকাউন্ট</label>
                    <div className="inline-flex rounded-md border border-neutral-300 bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setDiscountType('amount')}
                        className={`px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          discountType === 'amount'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        ৳
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('percent')}
                        className={`px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          discountType === 'percent'
                            ? 'bg-neutral-900 text-white'
                            : 'text-neutral-600 hover:bg-neutral-50'
                        }`}
                      >
                        %
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={discountType === 'percent' ? 100 : undefined}
                    step="any"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder={discountType === 'percent' ? '০%' : '০'}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 bg-white tabular-nums focus:outline-none focus:border-[#DC0015]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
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
                  <div>
                    <label className="block text-xs text-neutral-600 mb-1">
                      প্রাপ্ত টাকা (৳)
                    </label>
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
                </div>

                <div className="space-y-1 text-sm pt-1">
                  <div className="flex justify-between text-neutral-600">
                    <span>উপ-মোট</span>
                    <span className="tabular-nums">{formatTaka(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-neutral-600">
                      <span>
                        ছাড়
                        {discountType === 'percent' && rawDiscountNum > 0
                          ? ` (${toBnNumber(rawDiscountNum)}%)`
                          : ''}
                      </span>
                      <span className="tabular-nums">-{formatTaka(discount)}</span>
                    </div>
                  )}
                  {pointsDiscount > 0 && (
                    <div className="flex justify-between text-green-700">
                      <span>পয়েন্ট ছাড় ({toBnNumber(pointsRedeemed)})</span>
                      <span className="tabular-nums">-{formatTaka(pointsDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-lg font-bold text-neutral-900 pt-1 border-t border-neutral-200">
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
            </section>
          </div>
        </main>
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
                      <th className="text-left font-medium px-4 py-3">মেম্বার</th>
                      <th className="text-left font-medium px-4 py-3">পেমেন্ট</th>
                      <th className="text-right font-medium px-4 py-3">সর্বমোট</th>
                      <th className="text-right font-medium px-4 py-3">অ্যাকশন</th>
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
                          {sale.memberName ? (
                            <div>
                              <div>{sale.memberName}</div>
                              <div className="text-xs text-green-700 tabular-nums">
                                +{toBnNumber(sale.pointsEarned ?? 0)} পয়েন্ট
                              </div>
                            </div>
                          ) : (
                            <span className="text-neutral-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                          <div>{getPaymentMethodLabel(sale.paymentMethod)}</div>
                          {sale.refunded && (
                            <div className="text-xs font-medium text-[#DC0015]">
                              রিফান্ডকৃত
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums whitespace-nowrap">
                          <span className={sale.refunded ? 'line-through text-neutral-400' : ''}>
                            {formatTaka(sale.total)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReceiptSale(sale)}
                              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
                            >
                              রশিদ
                            </button>
                            {!sale.refunded && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRefundTarget(sale);
                                  setRefundReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-red-200 text-[#DC0015] hover:bg-red-50 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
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
            </div>
          )}
        </main>
      )}

      {/* Camera Barcode Scanner Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl overflow-hidden border border-neutral-200">
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200">
              <h2 className="text-base font-semibold text-neutral-900">বারকোড স্ক্যান</h2>
              <button
                type="button"
                onClick={closeScanner}
                aria-label="বন্ধ করুন"
                className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative aspect-[4/3] w-full rounded-lg bg-neutral-900 overflow-hidden">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 h-24 border-2 border-[#DC0015] rounded-lg" />
              </div>
              {scannerError && (
                <p className="text-xs text-[#DC0015] text-center">{scannerError}</p>
              )}
              <button
                type="button"
                onClick={closeScanner}
                className="w-full py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-800 hover:bg-neutral-50 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Confirmation Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-neutral-900">রিফান্ড নিশ্চিত করুন</h2>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                aria-label="বন্ধ করুন"
                className="p-1 text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-neutral-700 space-y-1">
              <div className="tabular-nums">ইনভয়েস: #{toBnNumber(refundTarget.invoiceNo)}</div>
              <div className="font-bold text-[#DC0015] tabular-nums">
                ফেরত মূল্য: {formatTaka(refundTarget.total)}
              </div>
            </div>
            <div>
              <label className="block text-xs text-neutral-600 mb-1">কারণ (ঐচ্ছিক)</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="রিফান্ডের কারণ"
                className="w-full px-3 py-2 text-sm rounded-lg border border-neutral-300 focus:outline-none focus:border-[#DC0015]"
              />
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={confirmRefund}
                className="flex-1 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold cursor-pointer"
              >
                রিফান্ড করুন
              </button>
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="py-2.5 px-4 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-800 hover:bg-neutral-50 cursor-pointer"
              >
                বাতিল
              </button>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
