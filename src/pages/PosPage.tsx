import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  LayoutDashboard,
  Minus,
  Plus,
  Receipt,
  ScanBarcode,
  Search,
  Store,
  Trash2,
  X,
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
  const { user, products, sales, createPosSale } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const goBack = useSafeBack('/');

  const tab: PosTab = searchParams.get('tab') === 'history' ? 'history' : 'billing';
  const setTab = (next: PosTab) => {
    if (next === tab) return;
    setSearchParams(next === 'billing' ? {} : { tab: next }, { replace: false });
  };

  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [query, setQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [scanMessage, setScanMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [billItems, setBillItems] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState('');
  const [paidInput, setPaidInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [billError, setBillError] = useState('');
  const [receiptSale, setReceiptSale] = useState<PosSale | null>(null);

  // Stop camera stream helper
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

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.brand ?? '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, query]);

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
      return;
    }
    addItem(match);
    setQuery('');
    inputRef.current?.focus();
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleLookupAndAdd(query);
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
        setScannerError('এই ব্রাউজারে সরাসরি বারকোড ডিটেক্টর নেই — ম্যানুয়ালি কোড লিখুন');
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
          // ignore transient frame errors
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
      setBillError('পণ্য যোগ করুন');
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
    setScanMessage(null);
    setReceiptSale(sale);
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
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 items-start">
            {/* Barcode Scan + Manual Input ONLY (no product grid shown) */}
            <section className="bg-white border border-neutral-200 rounded-xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={openScanner}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ScanBarcode className="w-5 h-5" />
                  <span>বারকোড স্ক্যান</span>
                </button>

                <form onSubmit={handleManualSubmit} className="relative flex-1 flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={inputRef}
                      type="text"
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="কোড বা নাম লিখুন..."
                      className="w-full pl-10 pr-3.5 py-3 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/20 focus:border-[#DC0015]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-3 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    যোগ
                  </button>
                </form>
              </div>

              {scanMessage && (
                <div
                  className={`text-sm px-3.5 py-2.5 rounded-lg border ${
                    scanMessage.type === 'ok'
                      ? 'bg-green-50 border-green-200 text-green-800'
                      : 'bg-red-50 border-red-200 text-[#DC0015]'
                  }`}
                >
                  {scanMessage.text}
                </div>
              )}

              {/* Live lookup suggestions only when typing */}
              {query.trim() !== '' && (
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
                          setQuery('');
                          inputRef.current?.focus();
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

            {/* Bill Summary */}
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
                      setPaidInput('');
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
                <div className="py-12 px-4 flex flex-col items-center justify-center text-center text-neutral-400">
                  <Receipt className="w-9 h-9 stroke-[1.5] mb-2" />
                  <p className="text-sm">কোনো পণ্য নেই</p>
                </div>
              ) : (
                <div className="max-h-[42vh] overflow-y-auto divide-y divide-neutral-100 px-4">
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

      <ReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />
    </div>
  );
}
