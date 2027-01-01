import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { HeroOffers } from '../components/HeroOffers';

export function ShopPage() {
  const { products, offers } = useStore();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [closingModal, setClosingModal] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!activeProduct) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProductModal();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [activeProduct]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openProductModal = (product: Product) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setClosingModal(false);
    setActiveProduct(product);
  };

  const closeProductModal = () => {
    if (!activeProduct || closingModal) return;
    setClosingModal(true);
    closeTimerRef.current = window.setTimeout(() => {
      setActiveProduct(null);
      setClosingModal(false);
      closeTimerRef.current = null;
    }, 180);
  };

  const activeOffers = useMemo(() => offers.filter((o) => o.active), [offers]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
    );
  }, [products, query]);

  const closeSearch = () => {
    setQuery('');
    setSearchOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      {/* Unified Minimal Public Header: Logo + Brand | Expandable Search Icon */}
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <a
            href="/"
            className={`flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-opacity duration-200 ${
              searchOpen ? 'hidden sm:flex' : 'flex'
            }`}
          >
            <BrandLogo size="sm" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-neutral-900">
              স্বপ্ন সুপার শপ
            </span>
          </a>

          <div
            className={`flex items-center justify-end transition-all duration-300 ease-out ${
              searchOpen ? 'flex-1 sm:flex-none sm:w-80' : 'w-10'
            }`}
          >
            {searchOpen ? (
              <div className="relative flex items-center w-full">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') closeSearch();
                  }}
                  placeholder="পণ্য বা ব্র্যান্ড খুঁজুন..."
                  aria-label="পণ্য খুঁজুন"
                  className="w-full h-10 pl-10 pr-10 text-sm rounded-full border border-neutral-300 bg-neutral-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015] transition-colors"
                />
                <button
                  type="button"
                  onClick={closeSearch}
                  aria-label="সার্চ বন্ধ করুন"
                  className="w-8 h-8 rounded-full absolute right-1 flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/70 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="পণ্য খুঁজুন"
                className="w-10 h-10 rounded-full hover:bg-neutral-100 active:scale-95 text-neutral-800 flex items-center justify-center transition-all cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 120fps Motion-Graphics Hero Offers Section */}
      {!query.trim() && <HeroOffers offers={activeOffers} />}

      {/* Clean Products Grid Only */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
            <p className="text-base font-semibold text-neutral-900">কোনো পণ্য পাওয়া যায়নি</p>
            <p className="text-sm text-neutral-500">অন্য নাম দিয়ে আবার চেষ্টা করুন।</p>
          </div>
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => openProductModal(product)}
                className="group text-left bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col hover:border-neutral-300 active:scale-[0.98] transition-all cursor-pointer"
              >
                <div className="aspect-square sm:aspect-[4/3] w-full overflow-hidden bg-white p-3 sm:p-4 border-b border-neutral-100 flex items-center justify-center">
                  <ProductThumb
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-200 gpu-layer"
                  />
                </div>
                <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-xs text-neutral-500 truncate">
                      {product.brand || product.category}
                      <span aria-hidden="true" className="mx-1">
                        ·
                      </span>
                      {product.unit}
                    </div>
                    <h2 className="text-sm sm:text-base font-semibold text-neutral-900 line-clamp-2 mt-0.5 leading-snug">
                      {product.name}
                    </h2>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-base sm:text-lg font-bold text-[#DC0015] tabular-nums">
                      {formatTaka(product.price)}
                    </span>
                    <span
                      className={`text-xs ${
                        product.stock > 0 ? 'text-neutral-500' : 'text-[#DC0015]'
                      }`}
                    >
                      {product.stock > 0 ? 'উপলব্ধ' : 'স্টক শেষ'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </section>
        )}
      </main>

      {/* Smooth Animated Product Popup Modal (tap anywhere outside to close) */}
      {activeProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeProduct.name}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4 gpu-layer ${
            closingModal ? 'anim-popup-bg-out' : 'anim-popup-bg-in'
          }`}
          onClick={closeProductModal}
        >
          <div
            className={`w-full max-w-md bg-white rounded-2xl border border-neutral-200 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col gpu-layer ${
              closingModal ? 'anim-popup-card-out' : 'anim-popup-card-in'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[4/3] w-full bg-white p-5 border-b border-neutral-100 shrink-0 flex items-center justify-center">
              <ProductThumb
                src={activeProduct.image}
                alt={activeProduct.name}
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                onClick={closeProductModal}
                aria-label="বন্ধ করুন"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto">
              <div>
                <div className="text-xs text-neutral-500">
                  {activeProduct.category}
                  {activeProduct.brand ? ` · ${activeProduct.brand}` : ''}
                </div>
                <h3 className="text-xl font-bold text-neutral-900 mt-1">{activeProduct.name}</h3>
              </div>

              <div className="flex items-baseline justify-between pt-3 border-t border-neutral-100">
                <div className="text-2xl font-bold text-[#DC0015] tabular-nums">
                  {formatTaka(activeProduct.price)}
                  <span className="text-sm font-normal text-neutral-500 ml-1">
                    / {activeProduct.unit}
                  </span>
                </div>
                <div className="text-sm text-neutral-600 tabular-nums">
                  {activeProduct.stock > 0
                    ? `স্টক: ${toBnNumber(activeProduct.stock)}`
                    : 'স্টক শেষ'}
                </div>
              </div>

              <div className="text-xs text-neutral-500 tabular-nums pt-2 border-t border-neutral-100">
                বারকোড: {activeProduct.code}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Minimal Unified Footer */}
      <footer className="border-t border-neutral-200 bg-white mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 text-center text-xs text-neutral-500">
          © ২০২৭ স্বপ্ন সুপার শপ
        </div>
      </footer>
    </div>
  );
}
