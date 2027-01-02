import { useEffect, useRef, useState } from 'react';
import {
  Apple,
  Baby,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Droplets,
  Fish,
  Flame,
  Milk,
  Package,
  ShoppingBasket,
  Sparkles,
  SprayCan,
  Utensils,
  Wheat,
} from 'lucide-react';
import type { Product } from '../types';
import { formatTaka, toBnNumber } from '../utils/bn';
import { ProductThumb } from './ProductThumb';

interface AisleTheme {
  icon: React.ComponentType<{ className?: string }>;
  fascia: string;
  accentBar: string;
  badgeText: string;
}

const AISLE_THEMES: Record<string, AisleTheme> = {
  'চাল, ডাল ও আটা': {
    icon: Wheat,
    fascia: 'from-[#5C3A1B] via-[#4A2E14] to-[#36200D]',
    accentBar: 'bg-amber-400',
    badgeText: 'text-amber-300',
  },
  'তেল, লবণ ও চিনি': {
    icon: Droplets,
    fascia: 'from-[#7A4B0A] via-[#633C06] to-[#472A03]',
    accentBar: 'bg-yellow-400',
    badgeText: 'text-yellow-200',
  },
  'মসলা, সস ও আচার': {
    icon: Flame,
    fascia: 'from-[#8A1414] via-[#6F0F0F] to-[#4E0909]',
    accentBar: 'bg-orange-400',
    badgeText: 'text-orange-200',
  },
  'দুগ্ধজাত ও ডিম': {
    icon: Milk,
    fascia: 'from-[#1B4B7A] via-[#153C63] to-[#0E2945]',
    accentBar: 'bg-sky-300',
    badgeText: 'text-sky-200',
  },
  'মাছ ও মাংস': {
    icon: Fish,
    fascia: 'from-[#7F1D1D] via-[#6B1515] to-[#450A0A]',
    accentBar: 'bg-rose-400',
    badgeText: 'text-rose-200',
  },
  'শাকসবজি ও ফল': {
    icon: Apple,
    fascia: 'from-[#14532D] via-[#114424] to-[#0B2E18]',
    accentBar: 'bg-emerald-400',
    badgeText: 'text-emerald-200',
  },
  'নুডুলস ও পাস্তা': {
    icon: Utensils,
    fascia: 'from-[#9A3412] via-[#7C2D12] to-[#581C08]',
    accentBar: 'bg-amber-300',
    badgeText: 'text-amber-200',
  },
  'বিস্কুট, বেকারি ও স্নাক্স': {
    icon: Cookie,
    fascia: 'from-[#6D2828] via-[#571E1E] to-[#3B1313]',
    accentBar: 'bg-amber-400',
    badgeText: 'text-amber-200',
  },
  'চা, কফি ও পানীয়': {
    icon: Coffee,
    fascia: 'from-[#064E3B] via-[#063E2F] to-[#042920]',
    accentBar: 'bg-teal-300',
    badgeText: 'text-teal-200',
  },
  'শিশু খাদ্য ও যত্ন': {
    icon: Baby,
    fascia: 'from-[#3B427D] via-[#2F3567] to-[#20244A]',
    accentBar: 'bg-pink-300',
    badgeText: 'text-pink-200',
  },
  'ব্যক্তিগত যত্ন': {
    icon: Sparkles,
    fascia: 'from-[#701A75] via-[#581C66] to-[#3B0F47]',
    accentBar: 'bg-fuchsia-300',
    badgeText: 'text-fuchsia-200',
  },
  'গৃহস্থালি ও ক্লিনিং': {
    icon: SprayCan,
    fascia: 'from-[#134E4A] via-[#0F3F3C] to-[#0A2C2A]',
    accentBar: 'bg-cyan-300',
    badgeText: 'text-cyan-200',
  },
  অন্যান্য: {
    icon: ShoppingBasket,
    fascia: 'from-[#334155] via-[#243041] to-[#17202C]',
    accentBar: 'bg-neutral-300',
    badgeText: 'text-neutral-200',
  },
};

function getAisleTheme(category: string): AisleTheme {
  return (
    AISLE_THEMES[category] ?? {
      icon: Package,
      fascia: 'from-[#262626] via-[#1C1C1C] to-[#121212]',
      accentBar: 'bg-[#DC0015]',
      badgeText: 'text-red-200',
    }
  );
}

function ShelfProductItem({
  product,
  onSelect,
  className = '',
}: {
  product: Product;
  onSelect: (p: Product) => void;
  className?: string;
}) {
  const outOfStock = product.stock <= 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      className={`group text-left flex flex-col justify-end cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC0015]/40 rounded-lg ${className}`}
    >
      {/* Product resting upright on the shelf deck */}
      <div className="relative flex flex-col items-center px-2 pt-3 pb-2 flex-1 justify-end">
        {outOfStock && (
          <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded bg-neutral-900/80 text-white text-[10px] font-semibold">
            শেষ
          </span>
        )}

        <div className="w-full h-32 sm:h-36 flex items-end justify-center pb-1">
          <div className="relative w-full h-full flex items-end justify-center transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1.5 group-active:scale-[0.97] gpu-layer">
            <ProductThumb
              src={product.image}
              alt={product.name}
              className="max-w-full max-h-full w-auto h-full rounded-md p-1.5 bg-white shadow-[0_8px_14px_-8px_rgba(0,0,0,0.28)] border border-neutral-200/70"
            />
          </div>
        </div>

        {/* Soft grounding contact shadow right above shelf surface */}
        <div
          aria-hidden="true"
          className="w-3/4 h-2 rounded-full bg-gradient-to-r from-transparent via-black/15 to-transparent blur-[2px] -mt-0.5 transition-transform duration-200 group-hover:scale-90 group-hover:opacity-60"
        />

        {/* Compact product title right on front edge */}
        <div className="w-full mt-2 text-center min-h-[34px] flex flex-col justify-start">
          <h3 className="text-[12px] sm:text-[13px] font-semibold text-neutral-900 line-clamp-2 leading-tight">
            {product.name}
          </h3>
        </div>
      </div>

      {/* Shelf-talker price tag mounted on the rack rail */}
      <div className="mx-1.5 mb-0 rounded-t-md bg-white border border-b-0 border-neutral-300/90 shadow-[0_1px_2px_rgba(0,0,0,0.08)] overflow-hidden">
        <div className="h-1 bg-[#DC0015]" />
        <div className="px-2 py-1 flex items-center justify-between gap-1">
          <span className="text-[13px] sm:text-sm font-bold text-[#DC0015] tabular-nums leading-none">
            {formatTaka(product.price)}
          </span>
          <span className="text-[10px] text-neutral-500 truncate max-w-[64px] leading-none">
            {product.unit}
          </span>
        </div>
      </div>
    </button>
  );
}

function ShelfPlank() {
  return (
    <div aria-hidden="true" className="relative z-10 select-none">
      {/* Top horizontal lip (metallic/laminate supermarket deck) */}
      <div className="h-2.5 bg-gradient-to-b from-[#ECEAE4] via-[#DAD6CD] to-[#C2BDB2] border-t border-white/90" />
      {/* Front fascia shadow edge */}
      <div className="h-2 bg-gradient-to-b from-[#ACA69B] to-[#8C867B] shadow-[0_6px_12px_-4px_rgba(0,0,0,0.28)]" />
    </div>
  );
}

export function CategoryAisleRack({
  aisleNumber,
  category,
  products,
  onSelectProduct,
  onViewAll,
  previewLimit = 14,
}: {
  aisleNumber: number;
  category: string;
  products: Product[];
  onSelectProduct: (p: Product) => void;
  onViewAll: (category: string) => void;
  previewLimit?: number;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const theme = getAisleTheme(category);
  const Icon = theme.icon;

  const shown = products.slice(0, previewLimit);
  const remaining = Math.max(0, products.length - shown.length);

  const scrollRail = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(280, el.clientWidth * 0.72), behavior: 'smooth' });
  };

  return (
    <section
      aria-label={`${category} র‍্যাক`}
      className="rounded-xl overflow-hidden bg-[#F7F6F2] border border-neutral-300/80 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.18)]"
    >
      {/* Gondola Top Signboard / Aisle Fascia */}
      <div
        className={`relative bg-gradient-to-r ${theme.fascia} text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3`}
      >
        <div className={`absolute bottom-0 inset-x-0 h-[3px] ${theme.accentBar}`} />
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white/14 border border-white/25 flex items-center justify-center shrink-0">
            <Icon className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="min-w-0">
            <div className={`text-[11px] font-semibold tracking-wide ${theme.badgeText} tabular-nums`}>
              র‍্যাক {toBnNumber(String(aisleNumber).padStart(2, '0'))} · {toBnNumber(products.length)}টি পণ্য
            </div>
            <h2 className="text-base sm:text-lg font-bold leading-tight truncate text-white">
              {category}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onViewAll(category)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/14 hover:bg-white/24 border border-white/25 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors cursor-pointer shrink-0"
        >
          <span>সব দেখুন</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Recessed Rack Interior with Horizontal Swipeable Shelf */}
      <div className="relative bg-gradient-to-b from-[#ECEAE4] via-[#FBFBF8] to-[#F1EFE9]">
        {/* Subtle vertical pegboard/upright shadows on sides */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/8 to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-2 bg-gradient-to-l from-black/8 to-transparent z-10"
        />

        {/* Desktop Left/Right Shelf Scroll Controls */}
        <button
          type="button"
          onClick={() => scrollRail(-1)}
          aria-label={`${category} বামে সরান`}
          className="hidden md:flex absolute left-2.5 top-[42%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-neutral-300 shadow-md items-center justify-center text-neutral-800 hover:text-[#DC0015] transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => scrollRail(1)}
          aria-label={`${category} ডানে সরান`}
          className="hidden md:flex absolute right-2.5 top-[42%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-neutral-300 shadow-md items-center justify-center text-neutral-800 hover:text-[#DC0015] transition-colors cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Scrollable Products Row Resting Directly on Shelf */}
        <div
          ref={railRef}
          className="flex items-stretch gap-2.5 sm:gap-3.5 overflow-x-auto px-3 sm:px-5 pt-2 pb-0 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {shown.map((product) => (
            <ShelfProductItem
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
              className="w-[144px] sm:w-[168px] lg:w-[180px] shrink-0 snap-start"
            />
          ))}

          {/* End-cap shelf button to open the full aisle */}
          {remaining > 0 && (
            <div className="w-[136px] sm:w-[154px] shrink-0 snap-start flex flex-col justify-end px-1 pt-3 pb-0">
              <button
                type="button"
                onClick={() => onViewAll(category)}
                className="flex-1 min-h-[170px] mb-2 rounded-xl border-2 border-dashed border-neutral-300 hover:border-[#DC0015] bg-white/80 hover:bg-[#FEF2F2]/70 flex flex-col items-center justify-center text-center gap-2 p-3 transition-colors cursor-pointer group"
              >
                <div className="w-10 h-10 rounded-full bg-neutral-100 group-hover:bg-[#DC0015] text-neutral-700 group-hover:text-white flex items-center justify-center transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </div>
                <span className="text-xs sm:text-sm font-bold text-neutral-900 group-hover:text-[#DC0015]">
                  আরও {toBnNumber(remaining)}টি
                </span>
                <span className="text-[11px] text-neutral-500">পুরো র‍্যাক দেখুন</span>
              </button>
            </div>
          )}
        </div>

        {/* Continuous Physical Shelf Plank under the products */}
        <ShelfPlank />
      </div>
    </section>
  );
}

function useShelfColumns(): number {
  const [cols, setCols] = useState(() => {
    if (typeof window === 'undefined') return 4;
    if (window.innerWidth >= 1024) return 4;
    if (window.innerWidth >= 640) return 3;
    return 2;
  });

  useEffect(() => {
    const update = () => {
      if (window.innerWidth >= 1024) setCols(4);
      else if (window.innerWidth >= 640) setCols(3);
      else setCols(2);
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return cols;
}

export function MultiTierShelfRack({
  title,
  subtitle,
  categoryForTheme,
  products,
  onSelectProduct,
  onBackToAll,
}: {
  title: string;
  subtitle: string;
  categoryForTheme?: string;
  products: Product[];
  onSelectProduct: (p: Product) => void;
  onBackToAll?: () => void;
}) {
  const cols = useShelfColumns();
  const theme = getAisleTheme(categoryForTheme ?? title);
  const Icon = theme.icon;

  const tiers: Product[][] = [];
  for (let i = 0; i < products.length; i += cols) {
    tiers.push(products.slice(i, i + cols));
  }

  return (
    <section
      aria-label={title}
      className="rounded-xl overflow-hidden bg-[#F7F6F2] border border-neutral-300/80 shadow-[0_8px_22px_-12px_rgba(0,0,0,0.18)]"
    >
      {/* Full Rack Signboard */}
      <div
        className={`relative bg-gradient-to-r ${theme.fascia} text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3`}
      >
        <div className={`absolute bottom-0 inset-x-0 h-[3px] ${theme.accentBar}`} />
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-white/14 border border-white/25 flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className={`text-[11px] font-semibold ${theme.badgeText} tabular-nums`}>
              {subtitle}
            </div>
            <h2 className="text-lg sm:text-xl font-bold leading-tight truncate text-white">
              {title}
            </h2>
          </div>
        </div>

        {onBackToAll && (
          <button
            type="button"
            onClick={onBackToAll}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/14 hover:bg-white/24 border border-white/25 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>সব র‍্যাক</span>
          </button>
        )}
      </div>

      {/* Stacked Multi-Tier Shelves (each row rests cleanly on its own plank) */}
      <div className="divide-y divide-transparent">
        {tiers.map((row, idx) => (
          <div
            key={idx}
            className="relative bg-gradient-to-b from-[#ECEAE4] via-[#FBFBF8] to-[#F1EFE9]"
          >
            <div
              className="grid gap-2.5 sm:gap-4 px-3 sm:px-5 pt-2.5 pb-0"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {row.map((product) => (
                <ShelfProductItem
                  key={product.id}
                  product={product}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
            <ShelfPlank />
          </div>
        ))}
      </div>
    </section>
  );
}
