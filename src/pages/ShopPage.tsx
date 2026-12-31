import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageOpen, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { UserProfileChip } from '../components/UserProfileChip';

export function ShopPage() {
  const { products, categories, user } = useStore();

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('সব');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'সব' || p.category === activeCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, search, activeCategory]);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const product of filteredProducts) {
      const key = product.category || 'সাধারণ';
      const list = groups.get(key);
      if (list) {
        list.push(product);
      } else {
        groups.set(key, [product]);
      }
    }
    const ordered: Array<{ category: string; items: Product[] }> = [];
    for (const cat of categories) {
      const items = groups.get(cat);
      if (items && items.length > 0) {
        ordered.push({ category: cat, items });
        groups.delete(cat);
      }
    }
    groups.forEach((items, category) => {
      ordered.push({ category, items });
    });
    return ordered;
  }, [filteredProducts, categories]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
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
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!user ? (
              <Link
                to="/login"
                className="px-4 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                লগইন
              </Link>
            ) : (
              <UserProfileChip user={user} />
            )}
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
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
            <h1 className="text-xl font-semibold text-neutral-900">কোনো পণ্য নেই</h1>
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
          <div className="space-y-8 sm:space-y-10">
            {groupedByCategory.map((group) => (
              <section key={group.category} className="space-y-4">
                <div className="flex items-baseline justify-between gap-4 pb-2 border-b border-neutral-200">
                  <h2 className="text-lg sm:text-xl font-bold text-neutral-900">
                    {group.category}
                  </h2>
                  <span className="text-xs text-neutral-500 tabular-nums shrink-0">
                    {toBnNumber(group.items.length)}টি পণ্য
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-5">
                  {group.items.map((product) => (
                    <article
                      key={product.id}
                      className="flex flex-col border border-neutral-200 rounded-xl bg-white overflow-hidden"
                    >
                      <div className="aspect-[4/3] w-full bg-neutral-100 overflow-hidden">
                        <ProductThumb
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="p-3 sm:p-4 flex flex-col gap-1">
                        <h3 className="text-sm sm:text-base font-semibold text-neutral-900 line-clamp-2">
                          {product.name}
                        </h3>
                        <div className="text-sm sm:text-base font-bold text-[#DC0015] tabular-nums">
                          {formatTaka(product.price)}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200 py-5 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-center text-xs text-neutral-500">
          <span>© {toBnNumber(new Date().getFullYear())} স্বপ্ন সুপার শপ</span>
        </div>
      </footer>
    </div>
  );
}
