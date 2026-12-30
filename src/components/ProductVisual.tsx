import React, { useState } from 'react';
import { Shirt } from 'lucide-react';

interface ProductVisualProps {
  image?: string;
  visualKey?: string;
  colorHex?: string;
  alt: string;
  className?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  image,
  visualKey,
  colorHex = '#232426',
  alt,
  className = 'w-full h-full object-cover object-top',
}) => {
  const [failed, setFailed] = useState(false);

  if (image && !failed) {
    return (
      <img
        src={image}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  // Bespoke studio architectural garment silhouette cards for secondary catalog items & safe fallback
  const renderGarmentSvg = () => {
    switch (visualKey) {
      case 'tee':
        return (
          <svg viewBox="0 0 220 240" className="w-40 h-44 drop-shadow-sm" aria-label={alt}>
            <path
              d="M66 36 L88 28 C96 38 124 38 132 28 L154 36 L192 64 L176 96 L154 84 L154 206 L66 206 L66 84 L44 96 L28 64 Z"
              fill={colorHex}
              stroke="#111111"
              strokeOpacity="0.18"
              strokeWidth="2"
            />
            <path d="M88 30 C98 44 122 44 132 30" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
            <line x1="66" y1="194" x2="154" y2="194" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="3 3" />
          </svg>
        );
      case 'shirt':
        return (
          <svg viewBox="0 0 220 240" className="w-40 h-44 drop-shadow-sm" aria-label={alt}>
            <path
              d="M68 34 L94 26 L110 42 L126 26 L152 34 L188 62 L172 96 L152 84 L152 204 L68 204 L68 84 L48 96 L32 62 Z"
              fill={colorHex}
              stroke="#111111"
              strokeOpacity="0.2"
              strokeWidth="2"
            />
            <line x1="110" y1="42" x2="110" y2="204" stroke="#111111" strokeOpacity="0.2" strokeWidth="1.5" />
            <circle cx="110" cy="68" r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="110" cy="96" r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="110" cy="124" r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            <circle cx="110" cy="152" r="2.2" fill="#FFFFFF" fillOpacity="0.7" />
            <rect x="76" y="72" width="22" height="24" rx="2" fill="none" stroke="#111111" strokeOpacity="0.18" strokeWidth="1.5" />
          </svg>
        );
      case 'jeans':
      case 'trousers':
        return (
          <svg viewBox="0 0 220 240" className="w-40 h-44 drop-shadow-sm" aria-label={alt}>
            <path
              d="M68 30 L152 30 L164 206 L122 206 L110 100 L98 206 L56 206 Z"
              fill={colorHex}
              stroke="#111111"
              strokeOpacity="0.2"
              strokeWidth="2"
            />
            <line x1="68" y1="44" x2="152" y2="44" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" />
            <line x1="110" y1="30" x2="110" y2="78" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.5" />
            {visualKey === 'trousers' && (
              <>
                <line x1="90" y1="46" x2="86" y2="194" stroke="#111111" strokeOpacity="0.18" strokeWidth="1.5" />
                <line x1="130" y1="46" x2="134" y2="194" stroke="#111111" strokeOpacity="0.18" strokeWidth="1.5" />
              </>
            )}
          </svg>
        );
      case 'top':
        return (
          <svg viewBox="0 0 220 240" className="w-40 h-44 drop-shadow-sm" aria-label={alt}>
            <path
              d="M72 34 L86 34 L90 64 C98 72 122 72 130 64 L134 34 L148 34 L156 108 L148 186 L72 186 L64 108 Z"
              fill={colorHex}
              stroke="#111111"
              strokeOpacity="0.2"
              strokeWidth="2"
            />
            <line x1="88" y1="74" x2="88" y2="184" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" />
            <line x1="110" y1="76" x2="110" y2="184" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" />
            <line x1="132" y1="74" x2="132" y2="184" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.5" />
          </svg>
        );
      default:
        return (
          <div className="flex flex-col items-center gap-2 text-[#57534E]">
            <Shirt className="w-12 h-12 stroke-[1.25]" />
            <span className="text-xs font-medium tracking-wide">{alt}</span>
          </div>
        );
    }
  };

  return (
    <div className="w-full h-full bg-[#EFECE6] flex flex-col items-center justify-center relative overflow-hidden p-6">
      <div
        className="w-36 h-36 rounded-full opacity-20 blur-2xl absolute"
        style={{ backgroundColor: colorHex }}
      />
      <div className="relative z-10 flex flex-col items-center">
        {renderGarmentSvg()}
      </div>
      <span className="mt-2 text-[11px] uppercase tracking-[0.14em] text-[#6B645A] font-medium">
        Style Preview
      </span>
    </div>
  );
};
