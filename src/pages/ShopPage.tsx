import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, MapPinOff, RefreshCw, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { haversineKm, parseClientInfo, reverseGeocodeArea } from '../utils/visitorInfo';
import { BrandLogo } from '../components/BrandLogo';
import { ProductThumb } from '../components/ProductThumb';
import { HeroOffers } from '../components/HeroOffers';
import { CategoryAisleRack, MultiTierShelfRack } from '../components/ShopShelfRack';

const VISITOR_SESSION_KEY = 'shopno_home_visitor_log_id';

interface LocationBannerState {
  status: 'pending' | 'tracked' | 'denied' | 'unsupported';
  areaName?: string;
  inDeliveryArea?: boolean;
  distanceKm?: number;
}

export function ShopPage() {
  const {
    products,
    categories,
    offers,
    user,
    accounts,
    visitorLogs,
    deliveryZone,
    recordVisitorLog,
    updateVisitorLog,
  } = useStore();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(48);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [closingModal, setClosingModal] = useState(false);
  const [locState, setLocState] = useState<LocationBannerState>({ status: 'pending' });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const logIdRef = useRef<string | null>(null);
  const trackedRef = useRef(false);

  const memberAccount = useMemo(() => {
    if (!user) return undefined;
    return accounts.find((a) => a.username.toLowerCase() === user.username.toLowerCase());
  }, [accounts, user]);

  const runLocationCheck = useCallback(
    (ensureLog: boolean) => {
      let currentLogId = logIdRef.current;
      if (!currentLogId && typeof window !== 'undefined') {
        currentLogId = window.sessionStorage.getItem(VISITOR_SESSION_KEY);
      }
      if (currentLogId) {
        logIdRef.current = currentLogId;
      }

      const finalizeLog = (patch: {
        locationStatus: 'tracked' | 'denied' | 'unsupported';
        lat?: number;
        lng?: number;
        areaName?: string;
        inDeliveryArea?: boolean;
        distanceKm?: number;
      }) => {
        if (!currentLogId && ensureLog) {
          const client = parseClientInfo();
          const created = recordVisitorLog({
            ...patch,
            customerUsername: user?.username,
            customerName: user?.name,
            phone: memberAccount?.phone,
            browser: client.browser,
            device: client.device,
            os: client.os,
            networkType: client.networkType,
            downlinkMbps: client.downlinkMbps,
            screenSize: client.screenSize,
            language: client.language,
          });
          currentLogId = created.id;
          logIdRef.current = created.id;
          try {
            window.sessionStorage.setItem(VISITOR_SESSION_KEY, created.id);
          } catch {
            // ignore storage errors
          }
        } else if (currentLogId) {
          updateVisitorLog(currentLogId, {
            ...patch,
            ...(user
              ? {
                  customerUsername: user.username,
                  customerName: user.name,
                  phone: memberAccount?.phone,
                }
              : {}),
          });
        }
      };

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setLocState({ status: 'unsupported' });
        finalizeLog({ locationStatus: 'unsupported' });
        return;
      }

      setLocState((prev) => ({ ...prev, status: 'pending' }));

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const distanceKm = haversineKm(
            lat,
            lng,
            deliveryZone.centerLat,
            deliveryZone.centerLng
          );
          const inDeliveryArea = distanceKm <= deliveryZone.radiusKm;
          const coordFallback = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

          setLocState({
            status: 'tracked',
            areaName: coordFallback,
            inDeliveryArea,
            distanceKm,
          });

          const resolvedArea = await Promise.race([
            reverseGeocodeArea(lat, lng),
            new Promise<undefined>((resolve) =>
              window.setTimeout(() => resolve(undefined), 4000)
            ),
          ]);
          const finalArea = resolvedArea || coordFallback;

          setLocState({
            status: 'tracked',
            areaName: finalArea,
            inDeliveryArea,
            distanceKm,
          });

          finalizeLog({
            locationStatus: 'tracked',
            lat,
            lng,
            areaName: finalArea,
            inDeliveryArea,
            distanceKm,
          });
        },
        () => {
          setLocState({ status: 'denied' });
          finalizeLog({ locationStatus: 'denied' });
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
      );
    },
    [
      deliveryZone.centerLat,
      deliveryZone.centerLng,
      deliveryZone.radiusKm,
      memberAccount?.phone,
      recordVisitorLog,
      updateVisitorLog,
      user,
    ]
  );

  useEffect(() => {
    if (trackedRef.current) return;
    trackedRef.current = true;

    let savedId: string | null = null;
    try {
      savedId = window.sessionStorage.getItem(VISITOR_SESSION_KEY);
    } catch {
      savedId = null;
    }

    if (savedId) {
      const existing = visitorLogs.find((v) => v.id === savedId);
      if (existing) {
        logIdRef.current = existing.id;
        if (user && (!existing.customerUsername || !existing.phone)) {
          updateVisitorLog(existing.id, {
            customerUsername: user.username,
            customerName: user.name,
            phone: memberAccount?.phone,
          });
        }
        if (existing.locationStatus === 'tracked' && existing.lat !== undefined && existing.lng !== undefined) {
          const dist = haversineKm(
            existing.lat,
            existing.lng,
            deliveryZone.centerLat,
            deliveryZone.centerLng
          );
          const inside = dist <= deliveryZone.radiusKm;
          setLocState({
            status: 'tracked',
            areaName: existing.areaName || `${existing.lat.toFixed(4)}, ${existing.lng.toFixed(4)}`,
            inDeliveryArea: inside,
            distanceKm: dist,
          });
          if (inside !== existing.inDeliveryArea || dist !== existing.distanceKm) {
            updateVisitorLog(existing.id, { inDeliveryArea: inside, distanceKm: dist });
          }
          return;
        }
        if (existing.locationStatus === 'denied' || existing.locationStatus === 'unsupported') {
          setLocState({ status: existing.locationStatus });
          return;
        }
      } else {
        try {
          window.sessionStorage.removeItem(VISITOR_SESSION_KEY);
        } catch {
          // ignore
        }
      }
    }

    runLocationCheck(true);
  }, [
    deliveryZone.centerLat,
    deliveryZone.centerLng,
    deliveryZone.radiusKm,
    memberAccount?.phone,
    runLocationCheck,
    updateVisitorLog,
    user,
    visitorLogs,
  ]);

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
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [catFilter, products, query]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const groupedRacks = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const list = map.get(p.category);
      if (list) list.push(p);
      else map.set(p.category, [p]);
    }
    const ordered: { category: string; items: Product[] }[] = [];
    for (const cat of categories) {
      const items = map.get(cat);
      if (items && items.length > 0) {
        ordered.push({ category: cat, items });
        map.delete(cat);
      }
    }
    for (const [category, items] of map.entries()) {
      if (items.length > 0) ordered.push({ category, items });
    }
    return ordered;
  }, [categories, products]);

  const selectAisle = (cat: string) => {
    setCatFilter(cat);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    setVisibleCount(48);
  }, [catFilter, query]);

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

      {/* Live Visitor Location & Delivery Area Strip directly below header */}
      <div
        role="status"
        aria-live="polite"
        className={`border-b text-xs sm:text-[13px] transition-colors ${
          locState.status === 'tracked'
            ? locState.inDeliveryArea
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-950'
            : 'bg-white border-neutral-200 text-neutral-700'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-2.5 min-h-[38px]">
          {locState.status === 'pending' && (
            <div className="flex items-center gap-2 min-w-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DC0015] shrink-0" />
              <span className="truncate">আপনার লোকেশন যাচাই করা হচ্ছে...</span>
            </div>
          )}

          {locState.status === 'tracked' && (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin
                  className={`w-3.5 h-3.5 shrink-0 ${
                    locState.inDeliveryArea ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <span className="font-semibold truncate">
                  {locState.areaName || deliveryZone.areaLabel}
                </span>
                <span aria-hidden="true" className="opacity-40 shrink-0">
                  ·
                </span>
                <span className="shrink-0 font-medium">
                  {locState.inDeliveryArea ? 'ডেলিভারি এরিয়ার মধ্যে' : 'ডেলিভারি এরিয়ার বাইরে'}
                </span>
                {typeof locState.distanceKm === 'number' && (
                  <span className="hidden sm:inline opacity-70 tabular-nums shrink-0">
                    ({toBnNumber(locState.distanceKm)} কি.মি.)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => runLocationCheck(true)}
                aria-label="লোকেশন পুনরায় যাচাই করুন"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-black/5 text-[11px] font-medium shrink-0 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                <span className="hidden sm:inline">আপডেট</span>
              </button>
            </>
          )}

          {locState.status === 'denied' && (
            <button
              type="button"
              onClick={() => runLocationCheck(true)}
              className="flex items-center justify-between gap-2 w-full text-left hover:text-[#DC0015] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <MapPinOff className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <span className="truncate">
                  ডেলিভারি এরিয়া দেখতে লোকেশন চালু করতে ট্যাপ করুন
                </span>
              </span>
              <span className="text-[11px] font-semibold text-[#DC0015] shrink-0">চালু করুন</span>
            </button>
          )}

          {locState.status === 'unsupported' && (
            <div className="flex items-center gap-1.5 min-w-0 text-neutral-500">
              <MapPinOff className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">এই ডিভাইসে লোকেশন সেবা উপলব্ধ নয়</span>
            </div>
          )}
        </div>
      </div>

      {/* 120fps Motion-Graphics Hero Offers Section */}
      {!query.trim() && catFilter === 'all' && <HeroOffers offers={activeOffers} />}

      {/* Category-by-Category Super Shop Racks & Shelves */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6">
        {categories.length > 0 && (
          <div
            aria-label="ক্যাটাগরি র‍্যাকসমূহ"
            className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                catFilter === 'all'
                  ? 'bg-[#DC0015] border-[#DC0015] text-white'
                  : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              সব র‍্যাক ({toBnNumber(groupedRacks.length)})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                  catFilter === cat
                    ? 'bg-[#DC0015] border-[#DC0015] text-white'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {!query.trim() && catFilter === 'all' ? (
          groupedRacks.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
              <p className="text-base font-semibold text-neutral-900">কোনো পণ্য পাওয়া যায়নি</p>
            </div>
          ) : (
            <div className="space-y-6 sm:space-y-7">
              {groupedRacks.map((rack, index) => (
                <CategoryAisleRack
                  key={rack.category}
                  aisleNumber={index + 1}
                  category={rack.category}
                  products={rack.items}
                  onSelectProduct={openProductModal}
                  onViewAll={selectAisle}
                />
              ))}
            </div>
          )
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-12 text-center space-y-2">
            <p className="text-base font-semibold text-neutral-900">কোনো পণ্য পাওয়া যায়নি</p>
            <p className="text-sm text-neutral-500">অন্য নাম দিয়ে আবার চেষ্টা করুন।</p>
          </div>
        ) : (
          <>
            <MultiTierShelfRack
              title={query.trim() ? `"${query.trim()}" এর ফলাফল` : catFilter}
              subtitle={`${toBnNumber(filteredProducts.length)}টি পণ্য পাওয়া গেছে`}
              categoryForTheme={catFilter !== 'all' ? catFilter : undefined}
              products={visibleProducts}
              onSelectProduct={openProductModal}
              onBackToAll={() => {
                setCatFilter('all');
                setQuery('');
              }}
            />

            {filteredProducts.length > visibleCount && (
              <div className="pt-1 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 48)}
                  className="px-6 py-2.5 rounded-full bg-white border border-neutral-300 hover:border-[#DC0015] hover:text-[#DC0015] text-sm font-semibold text-neutral-800 transition-colors cursor-pointer"
                >
                  পরের শেল্ফগুলো দেখুন ({toBnNumber(filteredProducts.length - visibleCount)}টি বাকি)
                </button>
                <span className="text-xs text-neutral-500 tabular-nums">
                  দেখানো হচ্ছে {toBnNumber(visibleProducts.length)} /{' '}
                  {toBnNumber(filteredProducts.length)}টি পণ্য
                </span>
              </div>
            )}
          </>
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
