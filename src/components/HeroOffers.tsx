import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Offer, OfferTheme } from '../types';

const SLIDE_INTERVAL_MS = 5500;

function toCutoutSrc(src?: string): string | undefined {
  if (!src) return undefined;
  if (src.startsWith('/assets/products/cutouts/')) return src;
  const match = src.match(/^\/assets\/products\/([^/]+)\.(?:webp|jpe?g|png)$/i);
  if (match) return `/assets/products/cutouts/${match[1]}.png`;
  return src;
}

const THEME_STYLES: Record<
  OfferTheme,
  {
    bg: string;
    orbA: string;
    orbB: string;
    burst: string;
    badge: string;
    ring: string;
  }
> = {
  crimson: {
    bg: 'bg-gradient-to-br from-[#DC0015] via-[#B40011] to-[#6E000A]',
    orbA: 'bg-amber-300/25',
    orbB: 'bg-rose-200/20',
    burst: 'bg-amber-300 text-neutral-950',
    badge: 'bg-white/15 text-white border-white/30',
    ring: 'border-white/20',
  },
  dark: {
    bg: 'bg-gradient-to-br from-neutral-950 via-[#22090C] to-[#7A000B]',
    orbA: 'bg-[#DC0015]/35',
    orbB: 'bg-amber-400/20',
    burst: 'bg-[#DC0015] text-white',
    badge: 'bg-amber-400/15 text-amber-200 border-amber-300/35',
    ring: 'border-amber-300/20',
  },
  amber: {
    bg: 'bg-gradient-to-br from-[#D94E00] via-[#B8140B] to-[#6E000A]',
    orbA: 'bg-yellow-200/30',
    orbB: 'bg-white/20',
    burst: 'bg-white text-[#B80012]',
    badge: 'bg-black/20 text-white border-white/25',
    ring: 'border-yellow-200/25',
  },
};

export function HeroOffers({ offers }: { offers: Offer[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const count = offers.length;
  const safeIndex = count > 0 ? index % count : 0;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, safeIndex]);

  if (count === 0) return null;

  const active = offers[safeIndex];
  const style = THEME_STYLES[active.theme] ?? THEME_STYLES.crimson;

  const resolveImg = (raw?: string) => {
    if (!raw) return undefined;
    const cutout = toCutoutSrc(raw);
    if (cutout && !failedSrcs[cutout]) return cutout;
    return raw;
  };

  const imgA = resolveImg(active.images[0]);
  const imgB = resolveImg(active.images[1]);

  const goPrev = () => setIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setIndex((prev) => (prev + 1) % count);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    setPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null && count > 1) {
      const dx = e.changedTouches[0].clientX - touchStartX.current;
      if (Math.abs(dx) > 40) {
        if (dx < 0) goNext();
        else goPrev();
      }
    }
    touchStartX.current = null;
    setPaused(false);
  };

  const handleImgError = (src: string) => {
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <section
      className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label="বিশেষ অফার"
    >
      <div
        className={`relative overflow-hidden rounded-2xl ${style.bg} text-white min-h-[210px] sm:min-h-[250px] md:min-h-[280px] flex items-center gpu-layer`}
      >
        {/* Background Motion-Graphics Geometric Layer (GPU transform/opacity only) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            className={`absolute -top-20 -right-14 w-64 h-64 sm:w-80 sm:h-80 rounded-full ${style.orbA} anim-hero-orb-a gpu-layer`}
          />
          <div
            className={`absolute -bottom-24 -left-16 w-60 h-60 sm:w-72 sm:h-72 rounded-full ${style.orbB} anim-hero-orb-b gpu-layer`}
          />

          <div
            className={`absolute -right-24 top-1/2 -translate-y-1/2 w-[300px] h-[300px] sm:w-[420px] sm:h-[420px] rounded-full border-2 border-dashed ${style.ring} anim-hero-ring gpu-layer`}
          />
          <div
            className={`absolute right-4 sm:right-20 top-1/2 -translate-y-1/2 w-[190px] h-[190px] sm:w-[270px] sm:h-[270px] rounded-full border ${style.ring} anim-hero-ring-rev gpu-layer`}
          />

          <div className="absolute inset-y-0 left-0 w-40 sm:w-56 bg-gradient-to-r from-transparent via-white to-transparent anim-hero-sweep gpu-layer" />

          <div className="absolute top-6 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent anim-hero-kinetic-line gpu-layer" />
          <div
            className="absolute bottom-8 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent anim-hero-kinetic-line gpu-layer"
            style={{ animationDelay: '1.8s' }}
          />
        </div>

        {/* Animated Slide Content */}
        <div
          key={`${active.id}-${safeIndex}`}
          className="relative z-10 w-full px-5 sm:px-9 py-6 sm:py-8 grid grid-cols-12 gap-2 sm:gap-6 items-center"
        >
          {/* Left: Kinetic Typography */}
          <div className="col-span-7 sm:col-span-7 space-y-2 sm:space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2 anim-hero-badge gpu-layer">
              {active.badge && (
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-md border text-[11px] sm:text-xs font-semibold tracking-wide ${style.badge}`}
                >
                  {active.badge}
                </span>
              )}
              {active.highlightText && (
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] sm:text-sm font-extrabold tracking-tight shadow-sm anim-hero-burst gpu-layer ${style.burst}`}
                >
                  {active.highlightText}
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-3xl md:text-4xl font-bold leading-tight tracking-tight text-white anim-hero-title gpu-layer">
              {active.title}
            </h2>

            {active.subtitle && (
              <p className="text-xs sm:text-base text-white/85 leading-snug max-w-md anim-hero-sub gpu-layer line-clamp-2">
                {active.subtitle}
              </p>
            )}
          </div>

          {/* Right: Background-Free Transparent Product Cutouts with White Stroke & Deep Drop Shadow */}
          <div className="col-span-5 sm:col-span-5 relative h-36 sm:h-52 md:h-56 flex items-center justify-center">
            {imgA && (
              <div
                className={`relative z-10 anim-hero-card-a gpu-layer flex items-center justify-center ${
                  imgB
                    ? 'w-24 h-32 sm:w-36 sm:h-44 md:w-40 md:h-48 -mr-5 sm:-mr-8'
                    : 'w-32 h-36 sm:w-44 sm:h-48 md:w-48 md:h-52'
                }`}
              >
                <img
                  src={imgA}
                  alt={active.title}
                  onError={() => handleImgError(imgA)}
                  className="max-w-full max-h-full object-contain hero-cutout-shadow select-none pointer-events-none"
                />
              </div>
            )}
            {imgB && (
              <div className="relative z-20 w-24 h-32 sm:w-36 sm:h-44 md:w-40 md:h-48 mt-4 sm:mt-6 anim-hero-card-b gpu-layer flex items-center justify-center">
                <img
                  src={imgB}
                  alt={active.title}
                  onError={() => handleImgError(imgB)}
                  className="max-w-full max-h-full object-contain hero-cutout-shadow select-none pointer-events-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Controls (only if more than 1 published offer) */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="আগের অফার"
              className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 text-white items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="পরের অফার"
              className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 text-white items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="absolute bottom-2.5 left-5 sm:left-9 z-20 flex items-center gap-1.5">
              {offers.map((offer, i) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`অফার ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    i === safeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>

            {!paused && (
              <div
                key={`prog-${active.id}-${safeIndex}`}
                className="absolute bottom-0 inset-x-0 h-1 bg-white/15 z-20 overflow-hidden"
              >
                <div className="h-full w-full bg-white/80 anim-hero-progress gpu-layer" />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
