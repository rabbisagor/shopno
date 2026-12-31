export const LOGO_SRC = '/assets/aistudio/unnamed_247a979a.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 rounded-md',
  md: 'w-9 h-9 rounded-lg',
  lg: 'w-14 h-14 rounded-xl',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <img
      src={LOGO_SRC}
      alt="স্বপ্ন সুপার শপ"
      className={`${SIZE_MAP[size]} object-cover shrink-0 select-none ${className}`}
    />
  );
}
