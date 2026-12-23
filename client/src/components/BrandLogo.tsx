import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, subtitle, size = 'md' }) => {
  const circleSize = size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const letterSize = size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-2xl';
  const wordSize = size === 'lg' ? 'text-lg tracking-[0.28em]' : size === 'sm' ? 'text-xs tracking-[0.22em]' : 'text-sm tracking-[0.26em]';

  return (
    <div className="inline-flex items-center gap-3 select-none group">
      <div
        className={`${circleSize} relative rounded-full border-2 border-white/90 bg-[#141D26] flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:border-[#00B8D9]`}
      >
        <span
          className={`${letterSize} font-serif leading-none text-white/95 group-hover:text-[#3FDBFD] transition-colors`}
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          P
        </span>
        <span className="absolute -inset-1 rounded-full border border-[#2A92A9]/40 pointer-events-none" />
      </div>
      {!compact && (
        <div className="flex flex-col">
          <span className={`${wordSize} font-medium text-white uppercase leading-tight`}>
            POLIGRAFPLAST
          </span>
          {subtitle && (
            <span className="text-[10px] tracking-[0.14em] uppercase text-[#7FB8C7] mt-0.5 leading-tight">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/* Subtle repeating PoligrafPlast circular monogram watermark (inspired by DNPA's geometric brand watermark) */
export const BrandWatermark: React.FC<{ dark?: boolean; className?: string }> = ({
  dark = true,
  className = '',
}) => {
  const stroke = dark ? 'rgba(255,255,255,0.05)' : 'rgba(13,20,28,0.05)';
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 220 220"
      fill="none"
    >
      <circle cx="110" cy="110" r="96" stroke={stroke} strokeWidth="2" strokeDasharray="14 8" />
      <circle cx="110" cy="110" r="70" stroke={stroke} strokeWidth="2" />
      <text
        x="110"
        y="138"
        textAnchor="middle"
        fill={stroke}
        fontSize="84"
        fontFamily="Georgia, serif"
      >
        P
      </text>
    </svg>
  );
};
