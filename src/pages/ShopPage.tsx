import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { formatTaka, getRoleLabel, toBnNumber } from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';

export function ShopPage() {
  const { user, logout, products, categories } = useStore();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [products, query, selectedCategory]);

  const isStaff = user?.role === 'super_admin' || user?.role === 'cashier';

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 text-neutral-900 pt-16">
      {/* Fixed 3-zone header */}
      <header className="fixed top-0 inset-x-0 z-30 h-16 bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <BrandLogo size="sm" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-neutral-900">
              স্বপ্ন সুপার শপ
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-neutral-600">
            <Link
              to="/"
              className="text-neutral-900 hover:text-[#DC0015] transition-colors whitespace-nowrap shrink-0"
            >
              শপ
            </Link>
            <Link
              to="/pos"
              className="hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0"
            >
              POS
            </Link>
            <Link
              to="/stock"
              className="hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0"
            >
              স্টক
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <span className="hidden md:inline text-xs text-neutral-500 whitespace-nowrap">
                  {user.name} · {getRoleLabel(user.role)}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-sm font-medium text-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                লগইন
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Search + Category filter */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
                অনলাইন শপ
              </h1>
              <p className="text-sm text-neutral-500 mt-0.5 tabular-nums">
                মোট {toBnNumber(filteredProducts.length)}টি পণ্য
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="পণ্য বা ব্র্যান্ড খুঁজুন..."
                className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-neutral-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#DC0015]/15 focus:border-[#DC0015]"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-neutral-900 text-white'
                  : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
              }`}
            >
              সব পণ্য
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-neutral-900 text-white'
                    : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
            <p className="text-base font-semibold text-neutral-900">কোনো পণ্য পাওয়া যায়নি</p>
            <p className="text-sm text-neutral-500">অন্য নাম বা ক্যাটাগরি দিয়ে আবার চেষ্টা করুন।</p>
          </div>
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                onClick={() => setActiveProduct(product)}
                className="group text-left bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col hover:border-neutral-300 transition-colors cursor-pointer"
              >
                <div className="aspect-square sm:aspect-[4/3] w-full overflow-hidden bg-white p-3 sm:p-4 border-b border-neutral-100 flex items-center justify-center">
                  <ProductThumb
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain group-hover:scale-[1.04] transition-transform duration-200"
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

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-neutral-200 overflow-hidden max-h-[90dvh] flex flex-col"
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
                onClick={() => setActiveProduct(null)}
                aria-label="বন্ধ করুন"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white border border-neutral-200 flex items-center justify-center text-neutral-700 cursor-pointer"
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

              <div className="text-xs text-neutral-500 tabular-nums flex items-center justify-between pt-2 border-t border-neutral-100">
                <span>বারকোড: {activeProduct.code}</span>
                {isStaff && (
                  <Link
                    to="/stock"
                    onClick={() => setActiveProduct(null)}
                    className="text-[#DC0015] font-medium hover:underline"
                  >
                    স্টক আপডেট করুন
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean minimal footer */}
      <footer className="border-t border-neutral-200 bg-white mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
          <span>© ২০২৭ স্বপ্ন সুপার শপ</span>
          <div className="flex items-center gap-4">
            <Link to="/pos" className="hover:text-neutral-900">
              POS
            </Link>
            <Link to="/stock" className="hover:text-neutral-900">
              স্টক
            </Link>
            {!user && (
              <Link to="/login" className="hover:text-neutral-900">
                লগইন
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
