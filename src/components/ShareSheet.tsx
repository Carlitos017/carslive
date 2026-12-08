import React, { useState } from 'react';
import {
  Check,
  Columns2,
  EyeOff,
  Flag,
  Gauge,
  Link2,
  Repeat2,
  Send,
  X,
} from 'lucide-react';
import { UserProfile, VideoPost } from '../types';

interface ShareSheetProps {
  isOpen: boolean;
  onClose: () => void;
  video: VideoPost | null;
  creator: UserProfile | null;
  users: UserProfile[];
  currentUser: UserProfile | null;
  isReposted: boolean;
  playbackSpeed: number;
  clearDisplay: boolean;
  onToggleRepost: () => void;
  onSendToFriend: (friendId: string) => void;
  onCopyLink: () => void;
  onStartDuet: (video: VideoPost, creator: UserProfile) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleClearDisplay: () => void;
  onNotInterested: () => void;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  isOpen,
  onClose,
  video,
  creator,
  users,
  currentUser,
  isReposted,
  playbackSpeed,
  clearDisplay,
  onToggleRepost,
  onSendToFriend,
  onCopyLink,
  onStartDuet,
  onChangeSpeed,
  onToggleClearDisplay,
  onNotInterested,
}) => {
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen || !video || !creator) return null;

  const friends = users.filter((u) => u.id !== currentUser?.id).slice(0, 6);

  const handleSendFriend = (uid: string) => {
    onSendToFriend(uid);
    setSentIds((prev) => [...prev, uid]);
  };

  const handleCopy = () => {
    onCopyLink();
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1500);
  };

  const speeds = [0.5, 1, 1.5, 2];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl p-4 space-y-5 shadow-2xl pb-safe"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="w-8" />
          <h3 className="font-display text-sm font-bold text-white">Compartir en</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar compartir"
            className="w-8 h-8 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Send to Friends Row */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-zinc-400">Enviar a amigos</p>
          <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
            {friends.map((f) => {
              const sent = sentIds.includes(f.id);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSendFriend(f.id)}
                  className="flex flex-col items-center gap-1.5 w-16 shrink-0"
                >
                  <div className="relative w-12 h-12 rounded-full overflow-hidden bg-[#1E1E1E] border border-white/15 flex items-center justify-center">
                    {f.avatarUrl ? (
                      <img
                        src={f.avatarUrl}
                        alt={f.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-sm font-bold">{f.displayName.charAt(0)}</span>
                    )}
                    <span
                      className={`absolute bottom-0 right-0 w-4 h-4 rounded-full flex items-center justify-center ${
                        sent ? 'bg-[#25F4EE] text-black' : 'bg-[#FE2C55] text-white'
                      }`}
                    >
                      {sent ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : <Send className="w-2.5 h-2.5" />}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-300 truncate w-full text-center">
                    {sent ? 'Enviado' : f.displayName.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* TikTok Action Row 1: Repost, Copy Link, Duet */}
        <div className="grid grid-cols-4 gap-2 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onToggleRepost();
              onClose();
            }}
            className="flex flex-col items-center gap-1.5 py-2"
          >
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center ${
                isReposted ? 'bg-[#FFD700] text-black' : 'bg-[#1E1E1E] text-[#FFD700]'
              }`}
            >
              <Repeat2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] text-zinc-200 text-center">
              {isReposted ? 'Republicado' : 'Republicar'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-col items-center gap-1.5 py-2"
          >
            <div className="w-12 h-12 rounded-full bg-[#25F4EE]/15 text-[#25F4EE] flex items-center justify-center">
              {copiedLink ? <Check className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
            </div>
            <span className="text-[11px] text-zinc-200 text-center">
              {copiedLink ? 'Copiado' : 'Copiar enlace'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onStartDuet(video, creator);
            }}
            className="flex flex-col items-center gap-1.5 py-2"
          >
            <div className="w-12 h-12 rounded-full bg-[#FE2C55]/15 text-[#FE2C55] flex items-center justify-center">
              <Columns2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] text-zinc-200 text-center">Dúo</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleClearDisplay();
              onClose();
            }}
            className="flex flex-col items-center gap-1.5 py-2"
          >
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center ${
                clearDisplay ? 'bg-white text-black' : 'bg-[#1E1E1E] text-white'
              }`}
            >
              <EyeOff className="w-5 h-5" />
            </div>
            <span className="text-[11px] text-zinc-200 text-center">
              {clearDisplay ? 'Mostrar UI' : 'Modo limpio'}
            </span>
          </button>
        </div>

        {/* TikTok Playback Controls & Not Interested */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-zinc-400" />
            <span className="text-xs text-zinc-400 mr-1">Velocidad:</span>
            {speeds.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChangeSpeed(sp)}
                className={`px-2 py-1 rounded-md font-mono-num text-xs font-bold ${
                  playbackSpeed === sp
                    ? 'bg-[#25F4EE] text-black'
                    : 'bg-[#1E1E1E] text-zinc-300'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onNotInterested();
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg bg-[#1E1E1E] text-zinc-300 hover:text-[#FE2C55] text-xs font-medium flex items-center gap-1"
          >
            <Flag className="w-3.5 h-3.5" />
            <span>No me interesa</span>
          </button>
        </div>
      </div>
    </div>
  );
};
