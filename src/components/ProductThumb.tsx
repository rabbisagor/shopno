import { useState } from 'react';
import { Package } from 'lucide-react';

export function ProductThumb({
  src,
  alt,
  className = 'w-12 h-12 rounded-lg',
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`${className} bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 shrink-0`}
      >
        <Package className="w-5 h-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={`${className} object-contain bg-white shrink-0`}
    />
  );
}
