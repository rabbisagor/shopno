interface BrandStyle {
  bg: string;
  fg: string;
  short: string;
}

const BRAND_STYLES: Record<string, BrandStyle> = {
  'তীর': { bg: '#0F5C3E', fg: '#FFFFFF', short: 'ত' },
  'ফ্রেশ': { bg: '#0072BC', fg: '#FFFFFF', short: 'ফ' },
  'প্রাণ': { bg: '#D71920', fg: '#FFFFFF', short: 'প্র' },
  'রূপচাঁদা': { bg: '#E69F00', fg: '#1A1A1A', short: 'র' },
  'রাঁধুনী': { bg: '#B91C1C', fg: '#FFFFFF', short: 'রা' },
  'এসিআই': { bg: '#0E7490', fg: '#FFFFFF', short: 'এ' },
  'আড়ং ডেইরি': { bg: '#166534', fg: '#FFFFFF', short: 'আ' },
  'মিল্ক ভিটা': { bg: '#1D4ED8', fg: '#FFFFFF', short: 'মি' },
  'কাজী ফার্মস': { bg: '#C2410C', fg: '#FFFFFF', short: 'কা' },
  'অলিম্পিক': { bg: '#DC2626', fg: '#FFFFFF', short: 'অ' },
  'ড্যানিশ': { bg: '#9F1239', fg: '#FFFFFF', short: 'ড' },
  'ইফাদ': { bg: '#0369A1', fg: '#FFFFFF', short: 'ই' },
  'ইস্পাহানি': { bg: '#7C2D12', fg: '#FFFFFF', short: 'ই' },
  'মোজো': { bg: '#111827', fg: '#FFFFFF', short: 'মো' },
  'আকিজ': { bg: '#15803D', fg: '#FFFFFF', short: 'আ' },
  'লাক্স': { bg: '#86198F', fg: '#FFFFFF', short: 'লা' },
  'ভিম': { bg: '#CA8A04', fg: '#1A1A1A', short: 'ভি' },
  'হুইল': { bg: '#0284C7', fg: '#FFFFFF', short: 'হু' },
  'মেরিল': { bg: '#BE185D', fg: '#FFFFFF', short: 'মে' },
};

interface BrandMarkProps {
  brand?: string;
}

export function BrandMark({ brand }: BrandMarkProps) {
  if (!brand) return null;
  const style = BRAND_STYLES[brand] ?? {
    bg: '#374151',
    fg: '#FFFFFF',
    short: brand.slice(0, 1),
  };

  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="24" height="24" rx="6" fill={style.bg} />
        <text
          x="12"
          y="16.5"
          textAnchor="middle"
          fill={style.fg}
          fontSize="12"
          fontWeight="700"
          fontFamily="SolaimanLipi, sans-serif"
        >
          {style.short}
        </text>
      </svg>
      <span className="text-xs text-neutral-600 font-medium truncate">{brand}</span>
    </span>
  );
}
