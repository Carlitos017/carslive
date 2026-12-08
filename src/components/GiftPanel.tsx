import React, { useState } from 'react';
import { Coins, Plus, X } from 'lucide-react';
import { UserProfile, VirtualGift } from '../types';
import { VIRTUAL_GIFTS } from '../data/seedData';
import { LevelBadge } from './LevelBadge';

interface GiftPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  isPkActive: boolean;
  hostName: string;
  opponentName?: string;
  onSendGift: (gift: VirtualGift, side: 'host' | 'opponent') => void;
  onOpenWallet: () => void;
  onRequireAuth: () => void;
}

export const GiftPanel: React.FC<GiftPanelProps> = ({
  isOpen,
  onClose,
  currentUser,
  isPkActive,
  hostName,
  opponentName,
  onSendGift,
  onOpenWallet,
  onRequireAuth,
}) => {
  const [selectedSide, setSelectedSide] = useState<'host' | 'opponent'>('host');
  const [selectedGiftId, setSelectedGiftId] = useState<string>(VIRTUAL_GIFTS[0].id);
  const [tierFilter, setTierFilter] = useState<'all' | 'common' | 'rare' | 'epic' | 'legendary'>('all');

  if (!isOpen) return null;

  const filteredGifts =
    tierFilter === 'all'
      ? VIRTUAL_GIFTS
      : VIRTUAL_GIFTS.filter((g) => g.tier === tierFilter);

  const selectedGift = VIRTUAL_GIFTS.find((g) => g.id === selectedGiftId) || VIRTUAL_GIFTS[0];

  const handleSend = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (currentUser.coins < selectedGift.coins) {
      onOpenWallet();
      return;
    }
    onSendGift(selectedGift, selectedSide);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl p-4 space-y-3.5 shadow-2xl pb-safe"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-bold text-white">Regalos</h3>
            {currentUser && <LevelBadge level={currentUser.donorLevel} size="xs" />}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWallet}
              className="px-3 py-1.5 rounded-lg bg-[#1E1E1E] border border-[#FFD700]/40 text-xs font-bold text-[#FFD700] flex items-center gap-1.5"
            >
              <Coins className="w-3.5 h-3.5" />
              <span className="font-mono-num">
                {currentUser ? currentUser.coins.toLocaleString() : '0'}
              </span>
              <span className="text-[11px] text-white font-semibold ml-0.5 flex items-center gap-0.5">
                <Plus className="w-3 h-3" /> Recargar
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar regalos"
              className="w-8 h-8 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tier Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'common', label: 'Clásicos' },
            { id: 'rare', label: 'Populares' },
            { id: 'epic', label: 'Épicos' },
            { id: 'legendary', label: 'Leyenda' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTierFilter(t.id as typeof tierFilter)}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                tierFilter === t.id
                  ? 'bg-[#FE2C55] text-white'
                  : 'bg-[#1E1E1E] text-zinc-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* PK Target Selector */}
        {isPkActive && opponentName && (
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#1E1E1E] rounded-xl">
            <button
              type="button"
              onClick={() => setSelectedSide('host')}
              className={`py-2 px-3 rounded-lg text-xs font-bold truncate transition-colors ${
                selectedSide === 'host'
                  ? 'bg-[#FE2C55] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Apoyar a {hostName}
            </button>
            <button
              type="button"
              onClick={() => setSelectedSide('opponent')}
              className={`py-2 px-3 rounded-lg text-xs font-bold truncate transition-colors ${
                selectedSide === 'opponent'
                  ? 'bg-[#25F4EE] text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Apoyar a {opponentName}
            </button>
          </div>
        )}

        {/* Full TikTok Gift Grid */}
        <div className="grid grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-0.5">
          {filteredGifts.map((gift) => {
            const active = selectedGiftId === gift.id;
            return (
              <button
                key={gift.id}
                type="button"
                onClick={() => setSelectedGiftId(gift.id)}
                className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition-all ${
                  active
                    ? 'bg-[#1E1E1E] border-[#FE2C55] scale-[1.02]'
                    : 'bg-black/40 border-white/10 hover:bg-[#1E1E1E]'
                }`}
              >
                <span className="text-2xl leading-none">{gift.icon}</span>
                <span className="text-[11px] font-semibold text-white truncate w-full text-center">
                  {gift.name}
                </span>
                <span className="font-mono-num text-[10px] font-bold text-[#FFD700] flex items-center gap-0.5">
                  <Coins className="w-2.5 h-2.5" />
                  {gift.coins.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Send CTA */}
        <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/10">
          <div className="text-[11px] text-zinc-400">
            <span>+{selectedGift.coins.toLocaleString()} pts nivel · 90% creador</span>
          </div>
          <button
            type="button"
            onClick={handleSend}
            className="px-5 py-2.5 rounded-xl bg-[#FE2C55] text-white text-xs font-bold hover:opacity-95 whitespace-nowrap"
          >
            {currentUser && currentUser.coins < selectedGift.coins
              ? 'Comprar monedas'
              : `Enviar ${selectedGift.icon} (${selectedGift.coins.toLocaleString()})`}
          </button>
        </div>
      </div>
    </div>
  );
};
