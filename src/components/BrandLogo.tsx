export const LOGO_SRC = '/src/assets/images/shwapno_logo_1798796006937.jpg';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-9 h-9 rounded-xl';

  return (
    <div
      className={`${sizeClass} overflow-hidden shrink-0 bg-[#DC0015] flex items-center justify-center`}
    >
      <img
        src={LOGO_SRC}
        alt="স্বপ্ন সুপার শপ"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover scale-[1.55]"
      />
    </div>
  );
}
