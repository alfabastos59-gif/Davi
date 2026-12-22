import React, { useState } from 'react';
import { MedalTier } from '../types/game';

export const PopsicleSvg: React.FC<{ color: string; className?: string }> = ({
  color,
  className = 'w-7 h-7',
}) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <rect x="15" y="24" width="6" height="10" rx="2.5" fill="#E6B47B" stroke="#3B1D08" strokeWidth="2" />
    <rect x="9" y="4" width="18" height="22" rx="8.5" fill={color} stroke="#2B1407" strokeWidth="2.4" />
    <rect x="13" y="8" width="3.5" height="12" rx="1.75" fill="#FFFFFF" fillOpacity="0.48" />
    <line x1="21" y1="9" x2="21" y2="21" stroke="#000000" strokeOpacity="0.14" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const RainbowPopsicleSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 44 48" className={className} aria-hidden="true">
    <defs>
      <clipPath id="rpClip">
        <rect x="11" y="4" width="22" height="29" rx="10.5" />
      </clipPath>
    </defs>
    {/* Wooden stick */}
    <rect x="18" y="31" width="8" height="14" rx="4" fill="#F2BE7E" stroke="#2B1407" strokeWidth="2.8" />
    <rect x="20" y="33" width="2" height="9" rx="1" fill="#FFE4B5" fillOpacity="0.65" />
    {/* Rainbow stripes (pink -> orange -> yellow -> lime -> cyan matching reference!) */}
    <g clipPath="url(#rpClip)">
      <rect x="10" y="3" width="24" height="9.5" fill="#FF2E93" />
      <rect x="10" y="12" width="24" height="5.5" fill="#FF7A2F" />
      <rect x="10" y="17" width="24" height="5.5" fill="#FFE033" />
      <rect x="10" y="22" width="24" height="5.5" fill="#4ADE26" />
      <rect x="10" y="27" width="24" height="7" fill="#00B8FF" />
    </g>
    {/* Crisp outer dark cartoon stroke */}
    <rect x="11" y="4" width="22" height="29" rx="10.5" fill="none" stroke="#2B1407" strokeWidth="3" />
    {/* Glossy specular streak */}
    <rect x="15.2" y="8.5" width="4" height="17" rx="2" fill="#FFFFFF" fillOpacity="0.58" />
  </svg>
);

export const BottleSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <rect x="12" y="3" width="8" height="4" rx="1.5" fill="#0284C7" stroke="#082F49" strokeWidth="1.6" />
    <path
      d="M12 7h8l2.5 5v14a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3V12L12 7z"
      fill="#7DD3FC"
      stroke="#082F49"
      strokeWidth="1.8"
    />
    <rect x="10.2" y="15" width="11.6" height="5" fill="#0EA5E9" />
    <line x1="13" y1="11" x2="13" y2="24" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const CapSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="10.5" fill="#FACC15" stroke="#713F12" strokeWidth="2.2" />
    <circle cx="16" cy="16" r="6.5" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1.4" strokeDasharray="3 2" />
  </svg>
);

export const StrawSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M10 28L18 10L25 7"
      fill="none"
      stroke="#831843"
      strokeWidth="6.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M10 28L18 10L25 7"
      fill="none"
      stroke="#F472B6"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M10 28L18 10L25 7"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.2"
      strokeDasharray="2.5 4.5"
      strokeLinecap="round"
    />
  </svg>
);

export const CoinSvg: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="12" fill="#FACC15" stroke="#78350F" strokeWidth="2.4" />
    <circle cx="16" cy="16" r="8.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.5" />
    <path d="M16 10l1.9 3.9 4.3.6-3.1 3 .7 4.2-3.8-2-3.8 2 .7-4.2-3.1-3 4.3-.6z" fill="#B45309" />
  </svg>
);

export const MedalSvg: React.FC<{ tier: MedalTier; className?: string }> = ({
  tier,
  className = 'w-8 h-8',
}) => {
  const palette: Record<MedalTier, { fill: string; inner: string; stroke: string; ribbon: string }> = {
    gold: { fill: '#FACC15', inner: '#FEF08A', stroke: '#854D0E', ribbon: '#EF4444' },
    silver: { fill: '#CBD5E1', inner: '#F1F5F9', stroke: '#334155', ribbon: '#0284C7' },
    bronze: { fill: '#D97706', inner: '#FDBA74', stroke: '#7C2D12', ribbon: '#10B981' },
    none: { fill: '#334155', inner: '#475569', stroke: '#1E293B', ribbon: '#1E293B' },
  };
  const c = palette[tier];
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      <path d="M11 3h6l3 10h-5L11 3z" fill={c.ribbon} stroke="#0F172A" strokeWidth="1.2" />
      <path d="M25 3h-6l-3 10h5l4-10z" fill={c.ribbon} stroke="#0F172A" strokeWidth="1.2" />
      <circle cx="18" cy="22" r="10.5" fill={c.fill} stroke={c.stroke} strokeWidth="2.2" />
      <circle cx="18" cy="22" r="7" fill={c.inner} />
      {tier !== 'none' && (
        <path
          d="M18 17l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z"
          fill={c.stroke}
        />
      )}
    </svg>
  );
};

export const CrabSvg: React.FC<{ color?: string; className?: string }> = ({
  color = '#EF4444',
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 36 32" className={className} aria-hidden="true">
    <path d="M6 12C3 8 5 3 10 6l-1 4 3 1-3 3z" fill={color} stroke="#450A0A" strokeWidth="1.6" />
    <path d="M30 12c3-4 1-9-4-6l1 4-3 1 3 3z" fill={color} stroke="#450A0A" strokeWidth="1.6" />
    <ellipse cx="18" cy="19" rx="11" ry="8" fill={color} stroke="#450A0A" strokeWidth="2" />
    <circle cx="14" cy="14" r="2.4" fill="#FFFFFF" stroke="#450A0A" strokeWidth="1.2" />
    <circle cx="22" cy="14" r="2.4" fill="#FFFFFF" stroke="#450A0A" strokeWidth="1.2" />
    <circle cx="14.4" cy="14" r="1.1" fill="#0F172A" />
    <circle cx="21.6" cy="14" r="1.1" fill="#0F172A" />
  </svg>
);

interface ArtPortraitProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackText?: string;
}

export const ArtPortrait: React.FC<ArtPortraitProps> = ({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  fallbackText = 'Davi',
}) => {
  const [errored, setErrored] = useState(false);

  return (
    <div className={`relative overflow-hidden bg-[#0B2D52] ${className}`}>
      {!errored ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setErrored(true)}
          className={imgClassName}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center font-display font-bold text-amber-200 text-sm px-2 text-center">
          {fallbackText}
        </div>
      )}
    </div>
  );
};

export const SuperYoyoSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* White string loop curving up */}
    <path
      d="M26 15 C18 4, 38 2, 41 11 C43 16, 35 19, 32 16"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    {/* Spinning cyan aura arcs */}
    <path d="M9 36 A25 25 0 0 1 20 14" fill="none" stroke="#BAE6FD" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M55 30 A25 25 0 0 1 44 52" fill="none" stroke="#FEF08A" strokeWidth="2.6" strokeLinecap="round" />
    {/* Back rim (3D yo-yo feel) */}
    <ellipse cx="36" cy="35" rx="20" ry="21" fill="#0369A1" stroke="#071A38" strokeWidth="3.2" />
    {/* Main blue glossy disc */}
    <circle cx="30" cy="35" r="20.5" fill="#0EA5E9" stroke="#071A38" strokeWidth="3.2" />
    <circle cx="30" cy="35" r="15.5" fill="#E0F2FE" />
    <circle cx="30" cy="35" r="13" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.4" />
    {/* Golden 5-point star */}
    <polygon
      points="30,24 33,31 40.5,31.5 34.8,36.2 36.6,43.5 30,39.5 23.4,43.5 25.2,36.2 19.5,31.5 27,31"
      fill="#FACC15"
      stroke="#78350F"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Specular shine */}
    <ellipse cx="22" cy="24" rx="5.5" ry="2.5" transform="rotate(-32 22 24)" fill="#FFFFFF" opacity="0.55" />
  </svg>
);

