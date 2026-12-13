import { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface MascotImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackBg?: string;
}

export function MascotImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle = 'Reading Adventure',
  fallbackBg = 'bg-[#FEF3C7]',
}: MascotImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center ${fallbackBg} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-14 h-14 rounded-2xl bg-white/80 flex items-center justify-center mb-3 shadow-sm">
          <Sparkles className="w-7 h-7 text-[#F59E0B]" />
        </div>
        <span className="font-display font-semibold text-base text-[#1E293B]">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
