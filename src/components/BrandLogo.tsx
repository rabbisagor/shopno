export const LOGO_SRC = '/assets/aistudio/unnamed_247a979a.png';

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
        className="w-full h-full object-cover"
      />
    </div>
  );
}
