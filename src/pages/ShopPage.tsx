import { useMemo, useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
  CheckCircle2,
  PackageOpen,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CartItem, OnlineOrder, Product } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { ReceiptModal } from '../components/ReceiptModal';

export function ShopPage() {
  const { products, categories, user, createOnlineOrder } = useStore();

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('সব');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OnlineOrder | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'সব' || p.category === activeCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, search, activeCategory]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const getCartQty = (productId: string) =>
    cart.find((item) => item.product.id === productId)?.quantity ?? 0;

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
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

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const liveStock =
            products.find((p) => p.id === productId)?.stock ?? item.product.stock;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > liveStock) return { ...item, quantity: liveStock };
          return { ...item, quantity: nextQty };
        })
        .filter((x): x is CartItem => x !== null)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleCheckout = (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    if (cart.length === 0) {
      setCheckoutError('কার্ট খালি');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setCheckoutError('সকল তথ্য পূরণ করুন');
      return;
    }
    const order = createOnlineOrder({
      customerName,
      customerPhone,
      customerAddress,
      items: cart.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        unit: item.product.unit,
        price: item.product.price,
        quantity: item.quantity,
        total: item.product.price * item.quantity,
      })),
    });
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCartOpen(false);
    setConfirmedOrder(order);
  };

  const panelLink =
    user?.role === 'super_admin'
      ? { to: '/admin', label: 'অ্যাডমিন' }
      : user?.role === 'cashier'
        ? { to: '/pos', label: 'পিওএস' }
        : { to: '/login', label: 'লগইন' };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <Link
            to="/"
            onClick={() => {
              setActiveCategory('সব');
              setSearch('');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
            <span className="text-lg font-bold tracking-tight text-neutral-900">
              স্বপ্ন সুপার শপ
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600">
            <button
              type="button"
              onClick={() => setActiveCategory('সব')}
              className="hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব পণ্য
            </button>
            <Link
              to={panelLink.to}
              className="hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0"
            >
              {panelLink.label}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to={panelLink.to}
              className="md:hidden px-3 py-2 text-sm font-medium text-neutral-700 hover:text-neutral-900 whitespace-nowrap shrink-0"
            >
              {panelLink.label}
            </Link>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>কার্ট</span>
              {cartCount > 0 && (
                <span className="tabular-nums font-semibold">({toBnNumber(cartCount)})</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {products.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="পণ্য খুঁজুন..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-neutral-200 bg-neutral-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/20 focus:border-[#DC0015] transition-colors"
              />
            </div>

            {categories.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setActiveCategory('সব')}
                  className={`px-3.5 py-2 text-sm rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeCategory === 'সব'
                      ? 'bg-neutral-900 text-white font-medium'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                  }`}
                >
                  সব
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3.5 py-2 text-sm rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-neutral-900 text-white font-medium'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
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
          <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mb-4">
              <PackageOpen className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h1 className="text-xl font-semibold text-neutral-900 mb-5">কোনো পণ্য নেই</h1>
            <Link
              to={panelLink.to}
              className="px-5 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              {user?.role === 'super_admin' ? 'পণ্য যোগ করুন' : 'লগইন'}
            </Link>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="min-h-[45vh] flex flex-col items-center justify-center text-center px-4">
            <p className="text-base text-neutral-600 mb-4">কোনো পণ্য পাওয়া যায়নি</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveCategory('সব');
              }}
              className="px-4 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-800 hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              সব দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filteredProducts.map((product) => {
              const inCartQty = getCartQty(product.id);
              const outOfStock = product.stock <= 0;
              return (
                <article
                  key={product.id}
                  className="flex flex-col border border-neutral-200 rounded-xl bg-white overflow-hidden transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="aspect-[4/3] w-full bg-neutral-100 overflow-hidden">
                    <ProductThumb
                      src={product.image}
                      alt={product.name}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col gap-2">
                    <div className="text-xs text-neutral-500 truncate">
                      {product.category || 'সাধারণ'}
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span>{product.unit}</span>
                    </div>
                    <h2 className="text-sm sm:text-base font-semibold text-neutral-900 line-clamp-2 min-h-[2.5rem]">
                      {product.name}
                    </h2>
                    <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-base font-bold text-neutral-900 tabular-nums">
                          {formatTaka(product.price)}
                        </div>
                        {outOfStock && (
                          <div className="text-xs text-[#DC0015]">স্টক শেষ</div>
                        )}
                      </div>

                      {inCartQty > 0 ? (
                        <div className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, -1)}
                            aria-label="কমান"
                            className="p-2 text-neutral-700 hover:text-neutral-900 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-sm font-semibold tabular-nums text-neutral-900">
                            {toBnNumber(inCartQty)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, 1)}
                            disabled={inCartQty >= product.stock}
                            aria-label="বাড়ান"
                            className="p-2 text-neutral-700 hover:text-neutral-900 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          disabled={outOfStock}
                          className="px-3.5 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] disabled:bg-neutral-200 disabled:text-neutral-500 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        >
                          যোগ করুন
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200 py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs text-neutral-500">
          <span>© {toBnNumber(new Date().getFullYear())} স্বপ্ন সুপার শপ</span>
          <Link to="/login" className="hover:text-neutral-900 transition-colors">
            লগইন
          </Link>
        </div>
      </footer>

      {/* Slide-over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 bg-black/40 cursor-pointer"
          />
          <aside className="relative w-full max-w-md bg-white h-full flex flex-col border-l border-neutral-200 shadow-xl">
            <div className="flex items-center justify-between px-5 h-16 border-b border-neutral-200 shrink-0">
              <h2 className="text-base font-semibold text-neutral-900">
                কার্ট {cartCount > 0 ? `(${toBnNumber(cartCount)})` : ''}
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="বন্ধ করুন"
                className="p-2 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-neutral-500">
                <ShoppingBag className="w-10 h-10 stroke-[1.5] mb-3 text-neutral-300" />
                <p className="text-sm">কার্ট খালি</p>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 px-5">
                  {cart.map((item) => (
                    <div key={item.product.id} className="py-4 flex items-center gap-3">
                      <ProductThumb
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-16 h-16 rounded-lg shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-neutral-900 truncate">
                          {item.product.name}
                        </div>
                        <div className="text-xs text-neutral-500 tabular-nums mt-0.5">
                          {formatTaka(item.product.price)} / {item.product.unit}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-md border border-neutral-200">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, -1)}
                              aria-label="কমান"
                              className="p-1.5 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold tabular-nums">
                              {toBnNumber(item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.product.id, 1)}
                              aria-label="বাড়ান"
                              className="p-1.5 text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold tabular-nums text-neutral-900">
                              {formatTaka(item.product.price * item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.product.id)}
                              aria-label="মুছুন"
                              className="p-1.5 text-neutral-400 hover:text-[#DC0015] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCheckout}
                  className="border-t border-neutral-200 p-5 space-y-3 bg-neutral-50 shrink-0"
                >
                  <div className="flex items-center justify-between text-base font-bold text-neutral-900 pb-1">
                    <span>মোট</span>
                    <span className="tabular-nums">{formatTaka(cartSubtotal)}</span>
                  </div>

                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="নাম"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="মোবাইল নম্বর"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015]"
                  />
                  <textarea
                    required
                    rows={2}
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="ঠিকানা"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:border-[#DC0015] resize-none"
                  />

                  {checkoutError && (
                    <p className="text-xs text-[#DC0015]">{checkoutError}</p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    অর্ডার করুন
                  </button>
                </form>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Order Confirmation */}
      {confirmedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl border border-neutral-200 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-green-50 text-green-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-neutral-900">অর্ডার সম্পন্ন</h2>
              <p className="text-sm text-neutral-600 mt-1 tabular-nums">
                অর্ডার নং: #{toBnNumber(confirmedOrder.orderNo)}
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-2">
              <ReceiptButton order={confirmedOrder} onDone={() => setConfirmedOrder(null)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReceiptButton({ order, onDone }: { order: OnlineOrder; onDone: () => void }) {
  const [showReceipt, setShowReceipt] = useState(false);

  if (showReceipt) {
    return (
      <ReceiptModal
        order={order}
        onClose={() => {
          setShowReceipt(false);
          onDone();
        }}
      />
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowReceipt(true)}
        className="flex-1 py-2.5 px-4 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-sm font-medium cursor-pointer"
      >
        রশিদ
      </button>
      <button
        type="button"
        onClick={onDone}
        className="flex-1 py-2.5 px-4 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
      >
        ঠিক আছে
      </button>
    </>
  );
}
