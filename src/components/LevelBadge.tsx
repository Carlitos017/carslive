import React from 'react';
import { Award, Check, Crown, Gem } from 'lucide-react';
import { getLevelTierStyle } from '../data/seedData';

interface LevelBadgeProps {
  level: number;
  size?: 'xs' | 'sm';
  showPlaqueTitle?: boolean;
}

export const LevelBadge: React.FC<LevelBadgeProps> = ({
  level,
  size = 'xs',
  showPlaqueTitle = false,
}) => {
  const tier = getLevelTierStyle(level);
  return (
    <span
      title={`Nivel de donador ${level}${tier.plaqueName ? ` · ${tier.plaqueName}` : ''}`}
      className={`inline-flex items-center gap-1 rounded border ${tier.bg} ${tier.border} ${tier.text} font-mono-num font-bold leading-none whitespace-nowrap shrink-0 ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
      } ${
        level >= 60
          ? 'shadow-[0_0_14px_rgba(255,215,0,0.6)]'
          : level >= 45
          ? 'shadow-[0_0_10px_rgba(255,215,0,0.45)]'
          : level >= 25
          ? 'shadow-[0_0_10px_rgba(37,244,238,0.45)]'
          : ''
      }`}
    >
      {level >= 60 ? (
        <Crown className={size === 'xs' ? 'w-2.5 h-2.5 text-[#FFD700]' : 'w-3.5 h-3.5 text-[#FFD700]'} />
      ) : level >= 45 ? (
        <Award className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
      ) : level >= 25 ? (
        <Gem className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
      ) : null}
      <span>
        Nv.{level}
        {showPlaqueTitle && tier.plaqueName ? ` · ${tier.plaqueName}` : ''}
      </span>
    </span>
  );
};

interface VerifiedBadgeProps {
  verified?: 'none' | 'cyan' | 'gold';
  size?: 'xs' | 'sm' | 'md';
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({ verified, size = 'sm' }) => {
  if (!verified || verified === 'none') return null;
  const dim = size === 'xs' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const iconDim = size === 'xs' ? 'w-2 h-2' : size === 'sm' ? 'w-2.5 h-2.5' : 'w-3 h-3';

  return (
    <span
      title={
        verified === 'gold'
          ? 'Insignia Dorada Exclusiva del Fundador'
          : 'Cuenta Verificada por Requisitos'
      }
      className={`inline-flex items-center justify-center rounded-full shrink-0 ${dim} ${
        verified === 'gold'
          ? 'bg-gradient-to-tr from-[#D97706] via-[#FFD700] to-[#FEF08A] text-black ring-1 ring-[#FEF08A]/80 shadow-[0_0_16px_rgba(255,215,0,0.85)]'
          : 'bg-[#25F4EE] text-black'
      }`}
    >
      <Check className={`${iconDim} stroke-[3]`} />
    </span>
  );
};

export const FounderPlaque: React.FC<{ label?: string }> = ({ label = '#1 Fundador' }) => (
  <span
    title="Cuenta Fundadora Oficial #1"
    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono-num font-extrabold bg-gradient-to-r from-[#F59E0B] via-[#FFD700] to-[#FEF08A] text-black border border-[#FEF08A] shadow-[0_0_16px_rgba(255,215,0,0.6)] whitespace-nowrap shrink-0"
  >
    <Crown className="w-3 h-3 fill-black" />
    <span>{label || '#1 Fundador'}</span>
  </span>
);
