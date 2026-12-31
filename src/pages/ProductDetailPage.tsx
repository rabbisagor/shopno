import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, PackageOpen } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatTaka, toBnNumber } from '../utils/bn';
import { useSafeBack } from '../utils/navigation';
import { BrandLogo } from '../components/BrandLogo';
import { BrandMark } from '../components/BrandMark';
import { ProductThumb } from '../components/ProductThumb';
import { UserProfileChip } from '../components/UserProfileChip';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { products, user } = useStore();
  const goBack = useSafeBack('/');

  const product = useMemo(
    () => products.find((p) => p.id === id) ?? null,
    [products, id]
  );

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return products.filter(
      (p) => p.id !== product.id && p.category === product.category
    );
  }, [products, product]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900 overflow-x-hidden pt-14 sm:pt-16">
      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={goBack}
              aria-label="ফিরে যান"
              className="inline-flex items-center gap-1.5 p-2 -ml-1 rounded-lg text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="hidden sm:inline text-sm font-medium">ফিরে যান</span>
            </button>
            <Link to="/" className="flex items-center gap-2 whitespace-nowrap min-w-0">
              <BrandLogo size="sm" />
              <span className="text-sm sm:text-base font-bold text-neutral-900 truncate">
                স্বপ্ন সুপার শপ
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!user ? (
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                লগইন
              </Link>
            ) : (
              <>
                {user.role === 'cashier' && (
                  <Link
                    to="/pos"
                    className="px-3 py-1.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    POS
                  </Link>
                )}
                <UserProfileChip user={user} />
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!product ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center">
              <PackageOpen className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h1 className="text-xl font-semibold text-neutral-900">পণ্য পাওয়া যায়নি</h1>
            <button
              type="button"
              onClick={goBack}
              className="px-5 py-2.5 rounded-lg bg-[#DC0015] hover:bg-[#B80012] text-white text-sm font-medium cursor-pointer"
            >
              ফিরে যান
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Product Detail Split */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 items-start">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100">
                <ProductThumb
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full"
                />
              </div>

              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="text-sm text-neutral-500">
                    {product.category || 'সাধারণ'}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 leading-tight">
                    {product.name}
                  </h1>
                  <div className="text-2xl sm:text-3xl font-bold text-[#DC0015] tabular-nums pt-1">
                    {formatTaka(product.price)}
                  </div>
                </div>

                <div className="border-t border-neutral-200 divide-y divide-neutral-100 text-sm">
                  {product.brand && (
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-neutral-500">কোম্পানি</span>
                      <BrandMark brand={product.brand} />
                    </div>
                  )}
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-500">ক্যাটাগরি</span>
                    <span className="font-medium text-neutral-900">
                      {product.category || 'সাধারণ'}
                    </span>
                  </div>
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-500">একক</span>
                    <span className="font-medium text-neutral-900">{product.unit}</span>
                  </div>
                  {product.code && (
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-neutral-500">পণ্য কোড</span>
                      <span className="font-medium text-neutral-900 tabular-nums">
                        {toBnNumber(product.code)}
                      </span>
                    </div>
                  )}
                  <div className="py-3 flex items-center justify-between gap-4">
                    <span className="text-neutral-500">অবস্থা</span>
                    <span
                      className={`font-medium ${
                        product.stock > 0 ? 'text-green-700' : 'text-[#DC0015]'
                      }`}
                    >
                      {product.stock > 0 ? 'স্টকে আছে' : 'স্টক শেষ'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Related Products (horizontal scroll) */}
            {relatedProducts.length > 0 && (
              <section className="space-y-4">
                <div className="pb-2 border-b border-neutral-200">
                  <h2 className="text-lg font-bold text-neutral-900">আরও পণ্য</h2>
                </div>
                <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                  {relatedProducts.map((item) => (
                    <Link
                      key={item.id}
                      to={`/product/${item.id}`}
                      className="w-[34%] sm:w-[155px] md:w-[165px] shrink-0 snap-start flex flex-col border border-neutral-200 rounded-lg bg-white overflow-hidden hover:border-neutral-300 transition-colors"
                    >
                      <div className="aspect-[4/3] w-full bg-neutral-100 overflow-hidden">
                        <ProductThumb
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full"
                        />
                      </div>
                      <div className="p-2 sm:p-2.5 flex flex-col gap-0.5">
                        <h3 className="text-xs sm:text-sm font-semibold text-neutral-900 line-clamp-2 min-h-[2rem] leading-snug">
                          {item.name}
                        </h3>
                        <div className="text-xs sm:text-sm font-bold text-[#DC0015] tabular-nums">
                          {formatTaka(item.price)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-neutral-200 py-5 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-center text-xs text-neutral-500">
          <span>© {toBnNumber(new Date().getFullYear())} স্বপ্ন সুপার শপ</span>
        </div>
      </footer>
    </div>
  );
}
