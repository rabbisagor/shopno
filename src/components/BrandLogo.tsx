export const LOGO_SRC = '/assets/aistudio/unnamed_247a979a.png';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-9 h-9 rounded-xl';

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      {/* GPU pulse halo ring */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${sizeClass} bg-[#DC0015]/40 anim-logo-halo gpu-layer`}
      />
      {/* Animated logo tile with glossy diagonal sheen */}
      <div
        className={`relative ${sizeClass} overflow-hidden shrink-0 bg-[#DC0015] flex items-center justify-center shadow-sm transition-transform duration-200 hover:scale-105 active:scale-95 anim-logo-tile gpu-layer`}
      >
        <img
          src={LOGO_SRC}
          alt="স্বপ্ন সুপার শপ"
          className="w-full h-full object-cover"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent anim-logo-sheen gpu-layer"
        />
      </div>
    </div>
  );
}
