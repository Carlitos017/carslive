import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Eye,
  Gamepad2,
  Gift,
  Heart,
  Radio,
  Send,
  Swords,
  Zap,
} from 'lucide-react';
import { LiveChatMessage, LiveStream, UserProfile, VirtualGift } from '../types';
import { formatCompactNumber, getLevelTierStyle } from '../data/seedData';
import { FounderPlaque, LevelBadge, VerifiedBadge } from './LevelBadge';
import { GiftPanel } from './GiftPanel';
import { audioEngine } from '../utils/audioEngine';
import { VIRTUAL_GIFTS } from '../data/seedData';

interface LiveViewProps {
  lives: LiveStream[];
  users: UserProfile[];
  liveMessages: LiveChatMessage[];
  currentUser: UserProfile | null;
  followingUserIds: string[];
  selectedStreamId: string | null;
  onSelectStream: (streamId: string | null) => void;
  onToggleFollow: (userId: string) => void;
  onTapLike: (streamId: string) => void;
  onSendMessage: (streamId: string, text: string) => void;
  onSubscribeStreamChat: (streamId: string, isRemote?: boolean) => () => void;
  onAnnounceFounderEntry: (streamId: string) => void;
  onSendGift: (
    streamId: string,
    recipientId: string,
    giftId: string,
    side: 'host' | 'opponent'
  ) => { ok: boolean; error?: string };
  onUpdatePkState: (
    streamId: string,
    patch: Partial<
      Pick<
        LiveStream,
        'isPkActive' | 'pkOpponentId' | 'pkHostScore' | 'pkOpponentScore' | 'pkTimeLeftSec' | 'pkMultiplier'
      >
    >
  ) => void;
  onOpenProfile: (userId: string) => void;
  onOpenWallet: () => void;
  onRequireAuth: () => void;
  onOpenCreateLive: () => void;
}

interface FloatingHeart {
  id: number;
  x: number;
  color: string;
}

interface ActiveGiftBanner {
  id: number;
  senderName: string;
  senderLevel: number;
  giftIcon: string;
  giftName: string;
  coins: number;
  tier: VirtualGift['tier'];
  accentColor: string;
  combo: number;
}

interface GiftParticle {
  id: number;
  icon: string;
  leftPct: number;
  topPct: number;
  delayMs: number;
}

export const LiveView: React.FC<LiveViewProps> = ({
  lives,
  users,
  liveMessages,
  currentUser,
  followingUserIds,
  selectedStreamId,
  onSelectStream,
  onToggleFollow,
  onTapLike,
  onSendMessage,
  onSubscribeStreamChat,
  onAnnounceFounderEntry,
  onSendGift,
  onUpdatePkState,
  onOpenProfile,
  onOpenWallet,
  onRequireAuth,
  onOpenCreateLive,
}) => {
  const [chatText, setChatText] = useState('');
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [giftPanelOpen, setGiftPanelOpen] = useState(false);
  const [giftBanner, setGiftBanner] = useState<ActiveGiftBanner | null>(null);
  const [giftParticles, setGiftParticles] = useState<GiftParticle[]>([]);
  const [founderEntrance, setFounderEntrance] = useState<{
    id: number;
    name: string;
    badge: string;
  } | null>(null);
  const [pkRequestPending, setPkRequestPending] = useState(false);
  const [pkDurationChoice, setPkDurationChoice] = useState<180 | 300>(180);
  const [pkWinnerModal, setPkWinnerModal] = useState<string | null>(null);

  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const announcedFounderStreamRef = useRef<string | null>(null);
  const seenRemoteMsgIdsRef = useRef<Set<string>>(new Set());

  const activeStream = lives.find((l) => l.id === selectedStreamId) || null;
  const host: UserProfile | null = activeStream
    ? users.find((u) => u.id === activeStream.hostId) || {
        id: activeStream.hostId,
        displayName: activeStream.hostDisplayName || 'Creador en Vivo',
        username: activeStream.hostUsername || `live_${activeStream.hostId.slice(0, 6)}`,
        avatarUrl: activeStream.hostAvatarUrl || activeStream.coverUrl || '',
        bio: 'Transmitiendo en vivo en CarsLive.',
        countryCode: 'GLOBAL',
        countryName: '',
        countryLocked: true,
        verified: activeStream.hostVerified || 'none',
        isVerified: activeStream.hostVerified === 'cyan' || activeStream.hostVerified === 'gold',
        role: activeStream.hostVerified === 'gold' ? 'founder' : 'user',
        founderRank: activeStream.hostVerified === 'gold' ? 1 : null,
        badgeLabel: activeStream.hostVerified === 'gold' ? '#1 Fundador' : '',
        founderBadge: activeStream.hostVerified === 'gold' ? '#1 Fundador' : undefined,
        donorLevel: activeStream.hostDonorLevel || 1,
        donorXp: 0,
        coins: 0,
        creatorEarningsCoins: 0,
        followersCount: 0,
        followingCount: 0,
        totalLikes: 0,
        authProvider: 'google',
        emailOrPhone: '',
        birthYear: 2000,
        createdAt: activeStream.createdAt,
      }
    : null;
  const pkOpponent =
    activeStream && activeStream.pkOpponentId
      ? users.find((u) => u.id === activeStream.pkOpponentId)
      : null;

  const triggerFounderEntranceUi = (name = 'CARS LIVE', badge = '#1 Fundador') => {
    const id = Date.now();
    setFounderEntrance({ id, name, badge });
    window.setTimeout(() => {
      setFounderEntrance((curr) => (curr && curr.id === id ? null : curr));
    }, 4100);
  };

  // Subscribe to real-time Firestore LIVE chat / gifts / founder entrance
  useEffect(() => {
    if (!activeStream) return;
    seenRemoteMsgIdsRef.current = new Set();
    const unsub = onSubscribeStreamChat(activeStream.id, activeStream.isRemote);
    return () => unsub();
  }, [activeStream?.id, activeStream?.isRemote, onSubscribeStreamChat]);

  // Trigger Golden Founder Entrance when kquintanilla1752@gmail.com enters any LIVE stream
  useEffect(() => {
    if (!activeStream || !currentUser) return;
    const isFounder =
      currentUser.verified === 'gold' ||
      currentUser.emailOrPhone?.trim().toLowerCase() === 'kquintanilla1752@gmail.com';
    if (!isFounder) return;
    if (announcedFounderStreamRef.current === activeStream.id) return;
    announcedFounderStreamRef.current = activeStream.id;
    triggerFounderEntranceUi(currentUser.displayName, currentUser.founderBadge || '#1 Fundador');
    onAnnounceFounderEntry(activeStream.id);
  }, [activeStream?.id, currentUser?.id, currentUser?.verified, onAnnounceFounderEntry]);

  // Watch incoming real-time stream messages for remote Founder entrance & remote Gift animations
  useEffect(() => {
    if (!activeStream) return;
    const msgs = liveMessages.filter((m) => m.streamId === activeStream.id);
    if (seenRemoteMsgIdsRef.current.size === 0 && msgs.length > 0) {
      // Seed initial snapshot IDs, except fresh founder_enter within last 6s
      const now = Date.now();
      for (const m of msgs) {
        seenRemoteMsgIdsRef.current.add(m.id);
        if (m.type === 'founder_enter' && now - m.createdAt < 6000) {
          triggerFounderEntranceUi(m.displayName, m.founderBadge || '#1 Fundador');
        }
      }
      return;
    }

    for (const m of msgs) {
      if (seenRemoteMsgIdsRef.current.has(m.id)) continue;
      seenRemoteMsgIdsRef.current.add(m.id);

      if (m.type === 'founder_enter' && m.userId !== currentUser?.id) {
        triggerFounderEntranceUi(m.displayName, m.founderBadge || '#1 Fundador');
      } else if (m.type === 'gift' && m.giftInfo && m.userId !== currentUser?.id) {
        const matchedGift = VIRTUAL_GIFTS.find((g) => g.name === m.giftInfo?.giftName);
        const tier = matchedGift?.tier || (m.giftInfo.coins >= 2000 ? 'legendary' : m.giftInfo.coins >= 250 ? 'epic' : 'rare');
        const accentColor = matchedGift?.accentColor || '#FFD700';
        const bannerId = Date.now();
        setGiftBanner({
          id: bannerId,
          senderName: m.displayName,
          senderLevel: m.donorLevel,
          giftIcon: m.giftInfo.giftIcon,
          giftName: m.giftInfo.giftName,
          coins: m.giftInfo.coins,
          tier,
          accentColor,
          combo: 1,
        });
        const count = tier === 'legendary' ? 18 : tier === 'epic' ? 12 : 8;
        setGiftParticles(
          Array.from({ length: count }).map((_, idx) => ({
            id: bannerId + idx,
            icon: m.giftInfo!.giftIcon,
            leftPct: 10 + ((idx * 17) % 80),
            topPct: 45 + ((idx * 13) % 35),
            delayMs: idx * 55,
          }))
        );
        window.setTimeout(() => {
          setGiftBanner((curr) => (curr && curr.id === bannerId ? null : curr));
          setGiftParticles([]);
        }, 3200);
      }
    }
  }, [activeStream?.id, liveMessages, currentUser?.id]);

  // Attempt live camera preview if current user is the host in camera mode
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (
      activeStream &&
      currentUser &&
      activeStream.hostId === currentUser.id &&
      activeStream.mode === 'camera' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'user' }, audio: false })
        .then((s) => {
          stream = s;
          if (liveVideoRef.current) liveVideoRef.current.srcObject = s;
        })
        .catch(() => {});
    }
    return () => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [activeStream?.id, activeStream?.hostId, activeStream?.mode, currentUser?.id]);

  // Auto-scroll live chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [liveMessages.length, activeStream?.id]);

  // PK Countdown timer + multiplier escalation
  useEffect(() => {
    if (!activeStream || !activeStream.isPkActive) return;

    const timer = window.setInterval(() => {
      if (activeStream.pkTimeLeftSec <= 1) {
        const winnerName =
          activeStream.pkHostScore >= activeStream.pkOpponentScore
            ? host?.displayName || 'Creador A'
            : pkOpponent?.displayName || 'Creador B';
        setPkWinnerModal(winnerName);
        onUpdatePkState(activeStream.id, {
          isPkActive: false,
          pkTimeLeftSec: 0,
        });
      } else {
        const nextSec = activeStream.pkTimeLeftSec - 1;
        const nextMult: 1 | 2 | 3 = nextSec <= 45 ? 3 : nextSec <= 90 ? 2 : activeStream.pkMultiplier;
        onUpdatePkState(activeStream.id, {
          pkTimeLeftSec: nextSec,
          pkMultiplier: nextMult,
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeStream?.id,
    activeStream?.isPkActive,
    activeStream?.pkTimeLeftSec,
    activeStream?.pkHostScore,
    activeStream?.pkOpponentScore,
    activeStream?.pkMultiplier,
    host?.displayName,
    pkOpponent?.displayName,
    onUpdatePkState,
  ]);

  // Directory view when no stream is selected
  if (!activeStream || !host) {
    return (
      <div className="w-full h-full overflow-y-auto bg-black pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto px-4 pt-4 md:pt-6 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Transmisiones LIVE
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Directos globales, Gaming Móvil y Batallas PK 1v1 en tiempo real
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCreateLive}
              className="px-4 py-2.5 rounded-xl bg-[#FE2C55] text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Radio className="w-4 h-4" />
              <span>Emitir LIVE</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {lives.map((stream) => {
              const creator = users.find((u) => u.id === stream.hostId) || {
                id: stream.hostId,
                displayName: stream.hostDisplayName || 'Creador en Vivo',
                username: stream.hostUsername || 'usuario',
                avatarUrl: stream.hostAvatarUrl || stream.coverUrl,
                verified: stream.hostVerified || 'none',
                founderBadge: stream.hostVerified === 'gold' ? '#1 Fundador' : undefined,
              };
              const opp = stream.pkOpponentId
                ? users.find((u) => u.id === stream.pkOpponentId)
                : null;

              return (
                <button
                  key={stream.id}
                  type="button"
                  onClick={() => onSelectStream(stream.id)}
                  className="group relative aspect-[9/14] rounded-2xl overflow-hidden bg-[#121212] border border-white/10 hover:border-[#FE2C55]/60 text-left transition-colors"
                >
                  {stream.isPkActive && opp ? (
                    <div className="absolute inset-0 grid grid-cols-2">
                      <img
                        src={stream.coverUrl}
                        alt={creator.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <img
                        src={opp.avatarUrl || stream.coverUrl}
                        alt={opp.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <img
                      src={stream.coverUrl}
                      alt={stream.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/50" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#FE2C55] text-white text-[11px] font-bold flex items-center gap-1">
                      <Radio className="w-3 h-3" />
                      {stream.isPkActive ? 'PK EN VIVO' : 'EN VIVO'}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-md text-white font-mono-num text-[11px] flex items-center gap-1">
                      <Eye className="w-3 h-3 text-[#25F4EE]" />
                      {formatCompactNumber(stream.viewersCount)}
                    </span>
                  </div>

                  <div className="absolute bottom-3 inset-x-3 space-y-1.5">
                    {stream.mode === 'gaming' && stream.gameCategory && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#25F4EE]">
                        <Gamepad2 className="w-3.5 h-3.5" />
                        <span>{stream.gameCategory}</span>
                      </div>
                    )}
                    <p className="font-display text-sm font-bold text-white line-clamp-2">
                      {stream.title}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-zinc-200 font-medium truncate">
                        {creator.displayName}
                      </span>
                      <VerifiedBadge verified={creator.verified} size="xs" />
                      {creator.founderBadge && <FounderPlaque label={creator.founderBadge} />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const streamMessages = liveMessages.filter((m) => m.streamId === activeStream.id);
  const viewerLevel = currentUser?.donorLevel || 1;
  const heartColor = getLevelTierStyle(viewerLevel).heartColor;

  const totalPkScore = activeStream.pkHostScore + activeStream.pkOpponentScore;
  const hostPercent =
    totalPkScore === 0 ? 50 : Math.min(92, Math.max(8, (activeStream.pkHostScore / totalPkScore) * 100));

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleTapScreen = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const id = Date.now() + Math.random();
    setFloatingHearts((prev) => [...prev.slice(-14), { id, x, color: heartColor }]);
    onTapLike(activeStream.id);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1500);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!chatText.trim()) return;
    onSendMessage(activeStream.id, chatText);
    setChatText('');
  };

  const handleSendGiftAction = (gift: VirtualGift, side: 'host' | 'opponent') => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const targetId =
      side === 'opponent' && activeStream.pkOpponentId
        ? activeStream.pkOpponentId
        : activeStream.hostId;
    const res = onSendGift(activeStream.id, targetId, gift.id, side);
    if (!res.ok) return;

    const nextCombo =
      giftBanner && giftBanner.giftName === gift.name ? giftBanner.combo + 1 : 1;

    setGiftPanelOpen(false);
    setGiftBanner({
      id: Date.now(),
      senderName: currentUser.displayName,
      senderLevel: currentUser.donorLevel,
      giftIcon: gift.icon,
      giftName: gift.name,
      coins: gift.coins,
      tier: gift.tier,
      accentColor: gift.accentColor,
      combo: nextCombo,
    });

    const particleCount = gift.tier === 'legendary' ? 20 : gift.tier === 'epic' ? 14 : 8;
    const particles: GiftParticle[] = Array.from({ length: particleCount }).map((_, idx) => ({
      id: Date.now() + idx,
      icon: gift.icon,
      leftPct: 10 + ((idx * 17) % 80),
      topPct: 45 + ((idx * 13) % 35),
      delayMs: idx * 55,
    }));
    setGiftParticles(particles);

    const duration = gift.tier === 'legendary' || gift.tier === 'epic' ? 3500 : 2500;
    window.setTimeout(() => {
      setGiftBanner((curr) => (curr && Date.now() - curr.id >= duration - 200 ? null : curr));
      setGiftParticles([]);
    }, duration);
  };

  const handleRequestPk = () => {
    audioEngine.playSfx('pk');
    setPkRequestPending(true);
  };

  const handleAcceptMutualPk = () => {
    audioEngine.playSfx('pk');
    setPkRequestPending(false);
    setPkWinnerModal(null);
    const opponent =
      users.find((u) => u.id !== activeStream.hostId && u.id === activeStream.pkOpponentId) ||
      users.find((u) => u.id !== activeStream.hostId) ||
      users[1];
    onUpdatePkState(activeStream.id, {
      isPkActive: true,
      pkOpponentId: opponent.id,
      pkHostScore: 0,
      pkOpponentScore: 0,
      pkTimeLeftSec: pkDurationChoice,
      pkMultiplier: 1,
    });
  };

  return (
    <div className="w-full h-full flex items-center justify-center bg-black">
      <div
        className="relative w-full h-full md:max-w-[440px] overflow-hidden bg-black select-none"
        onClick={handleTapScreen}
      >
        {/* Video / Split-Screen PK Stage */}
        {activeStream.isPkActive && pkOpponent ? (
          <div className="absolute inset-0 grid grid-cols-2">
            {/* Creator A (Host) */}
            <div className="relative h-full border-r border-white/20 overflow-hidden">
              {currentUser && activeStream.hostId === currentUser.id && activeStream.mode === 'camera' ? (
                <video
                  ref={liveVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={activeStream.coverUrl}
                  alt={host.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover animate-ken-burns-a"
                />
              )}
              <div className="absolute bottom-40 left-2 px-2 py-1 rounded bg-black/60 text-[11px] font-bold text-white">
                {host.displayName}
              </div>
            </div>

            {/* Creator B (Opponent) */}
            <div className="relative h-full overflow-hidden">
              <img
                src={pkOpponent.avatarUrl || activeStream.coverUrl}
                alt={pkOpponent.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover animate-ken-burns-b"
              />
              <div className="absolute bottom-40 right-2 px-2 py-1 rounded bg-black/60 text-[11px] font-bold text-white">
                {pkOpponent.displayName}
              </div>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0">
            {currentUser && activeStream.hostId === currentUser.id && activeStream.mode === 'camera' ? (
              <video
                ref={liveVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={activeStream.coverUrl}
                alt={activeStream.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover animate-ken-burns-a"
              />
            )}
          </div>
        )}

        {/* Scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/80 via-black/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />

        {/* Top Header */}
        <div
          className="relative z-20 p-3 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onSelectStream(null)}
              aria-label="Salir del LIVE"
              className="w-9 h-9 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 bg-black/55 backdrop-blur-md rounded-full pr-1.5 pl-1 py-1 border border-white/10 min-w-0">
              <button
                type="button"
                onClick={() => onOpenProfile(host.id)}
                className="flex items-center gap-2 min-w-0"
              >
                <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0">
                  {host.avatarUrl ? (
                    <img
                      src={host.avatarUrl}
                      alt={host.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold flex items-center justify-center h-full">
                      {host.displayName.charAt(0)}
                    </span>
                  )}
                </div>
                <div className="min-w-0 text-left pr-1">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-white truncate max-w-[90px]">
                      {host.displayName}
                    </span>
                    <VerifiedBadge verified={host.verified} size="xs" />
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-zinc-300 font-mono-num">
                    <Heart className="w-2.5 h-2.5 text-[#FE2C55] fill-[#FE2C55]" />
                    <span>{formatCompactNumber(activeStream.likesCount)}</span>
                  </div>
                </div>
              </button>

              {currentUser?.id !== host.id && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onRequireAuth();
                      return;
                    }
                    onToggleFollow(host.id);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                    followingUserIds.includes(host.id)
                      ? 'bg-[#1E1E1E] text-zinc-300'
                      : 'bg-[#FE2C55] text-white'
                  }`}
                >
                  {followingUserIds.includes(host.id) ? 'Siguiendo' : 'Seguir'}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Top Gifters Avatars */}
            <div className="hidden sm:flex items-center -space-x-1.5 mr-1">
              {users
                .filter((u) => u.id !== host.id)
                .slice(0, 3)
                .map((u, i) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => onOpenProfile(u.id)}
                    title={`Top espectador #${i + 1}: ${u.displayName}`}
                    className={`w-6 h-6 rounded-full overflow-hidden border bg-[#1E1E1E] ${
                      i === 0 ? 'border-[#FFD700]' : 'border-white/30'
                    }`}
                  >
                    <img
                      src={u.avatarUrl}
                      alt={u.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
            </div>
            {activeStream.mode === 'gaming' && activeStream.gameCategory && (
              <span className="px-2 py-1 rounded-lg bg-[#25F4EE]/20 border border-[#25F4EE]/40 text-[10px] font-bold text-[#25F4EE] flex items-center gap-1">
                <Gamepad2 className="w-3 h-3" />
                <span className="max-w-[75px] truncate">{activeStream.gameCategory}</span>
              </span>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-black/55 backdrop-blur-md text-white font-mono-num text-xs flex items-center gap-1 border border-white/10">
              <Eye className="w-3.5 h-3.5 text-[#25F4EE]" />
              {formatCompactNumber(activeStream.viewersCount)}
            </span>
          </div>
        </div>

        {/* TikTok Live Goal Bar */}
        {!activeStream.isPkActive && (
          <div
            className="relative z-20 px-3 flex items-center justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/10 text-[11px]">
              <span className="text-[#FFD700] font-bold">Meta LIVE</span>
              <div className="w-20 h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#25F4EE] to-[#FE2C55]"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(12, (activeStream.likesCount % 1000) / 10)
                    )}%`,
                  }}
                />
              </div>
              <span className="font-mono-num text-zinc-300">
                {Math.min(100, Math.round((activeStream.likesCount % 1000) / 10))}%
              </span>
            </div>
          </div>
        )}

        {/* PK Battle Top Scoreboard */}
        {activeStream.isPkActive && pkOpponent && (
          <div
            className="relative z-20 px-3 mt-1 space-y-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs font-mono-num font-bold">
              <span className="text-[#FE2C55]">
                {formatCompactNumber(activeStream.pkHostScore)} pts
              </span>
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-black/75 border border-white/15 text-white">
                <span>PK {formatTimer(activeStream.pkTimeLeftSec)}</span>
                {activeStream.pkMultiplier > 1 && (
                  <span className="text-[#FFD700] flex items-center gap-0.5">
                    <Zap className="w-3 h-3 fill-[#FFD700]" />
                    x{activeStream.pkMultiplier}
                  </span>
                )}
              </div>
              <span className="text-[#25F4EE]">
                {formatCompactNumber(activeStream.pkOpponentScore)} pts
              </span>
            </div>

            <div className="h-2.5 w-full rounded-full overflow-hidden bg-[#25F4EE] flex border border-white/20">
              <div
                className="h-full bg-[#FE2C55] transition-all duration-300"
                style={{ width: `${hostPercent}%` }}
              />
            </div>

            {activeStream.pkMultiplier > 1 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePkState(activeStream.id, {
                      pkMultiplier: activeStream.pkMultiplier === 3 ? 2 : 3,
                    })
                  }
                  className="text-[10px] font-bold text-[#FFD700] bg-black/70 px-2 py-0.5 rounded border border-[#FFD700]/40"
                >
                  Multiplicador x{activeStream.pkMultiplier} activo
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mutual PK Request Modal */}
        {pkRequestPending && (
          <div
            className="absolute inset-x-4 top-28 z-30 bg-[#121212]/95 border border-[#FFD700]/50 rounded-2xl p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-[#FFD700] font-display text-sm font-bold">
              <Swords className="w-4 h-4" />
              <span>Solicitud de Batalla PK (1 vs 1)</span>
            </div>
            <p className="text-xs text-zinc-300">
              Elige la duración y confirma la aceptación mutua para dividir la pantalla en 1 vs 1.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPkDurationChoice(180)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  pkDurationChoice === 180
                    ? 'bg-[#FE2C55] text-white'
                    : 'bg-[#1E1E1E] text-zinc-400'
                }`}
              >
                3 minutos
              </button>
              <button
                type="button"
                onClick={() => setPkDurationChoice(300)}
                className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                  pkDurationChoice === 300
                    ? 'bg-[#FE2C55] text-white'
                    : 'bg-[#1E1E1E] text-zinc-400'
                }`}
              >
                5 minutos
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPkRequestPending(false)}
                className="flex-1 py-2 rounded-xl bg-[#1E1E1E] text-xs font-semibold text-zinc-300"
              >
                Rechazar
              </button>
              <button
                type="button"
                onClick={handleAcceptMutualPk}
                className="flex-1 py-2 rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
              >
                Aceptar PK mutuo
              </button>
            </div>
          </div>
        )}

        {/* PK Winner Celebration */}
        {pkWinnerModal && (
          <div
            className="absolute inset-x-6 top-1/3 z-30 bg-[#121212]/95 border border-[#FFD700] rounded-2xl p-5 text-center space-y-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Crown className="w-10 h-10 text-[#FFD700] fill-[#FFD700] mx-auto" />
            <h3 className="font-display text-lg font-extrabold text-white">
              ¡Victoria para {pkWinnerModal}!
            </h3>
            <p className="text-xs text-zinc-300">
              Corona de batalla PK otorgada al creador con mayor apoyo.
            </p>
            <button
              type="button"
              onClick={() => setPkWinnerModal(null)}
              className="mt-2 px-5 py-2 rounded-xl bg-[#FFD700] text-black text-xs font-bold"
            >
              Continuar directo
            </button>
          </div>
        )}

        {/* Golden Founder Entrance Animation Banner */}
        {founderEntrance && (
          <div className="pointer-events-none absolute inset-x-3 top-28 z-40">
            <div
              key={founderEntrance.id}
              className="animate-founder-entrance relative overflow-hidden rounded-2xl border-2 border-[#FFD700] bg-gradient-to-r from-black/90 via-[#78350F]/85 to-black/90 px-4 py-3 shadow-[0_0_32px_rgba(255,215,0,0.65)] backdrop-blur-md"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#F59E0B] via-[#FFD700] to-[#FEF08A] flex items-center justify-center text-black shadow-[0_0_18px_rgba(255,215,0,0.7)] shrink-0">
                  <Crown className="w-6 h-6 fill-black" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <FounderPlaque label={founderEntrance.badge} />
                    <span className="font-display text-sm font-extrabold bg-gradient-to-r from-[#FEF08A] via-[#FFD700] to-[#F59E0B] bg-clip-text text-transparent truncate">
                      {founderEntrance.name}
                    </span>
                    <VerifiedBadge verified="gold" size="sm" />
                  </div>
                  <p className="text-xs font-bold text-[#FEF08A] mt-0.5">
                    ✨ Entró a la transmisión en vivo
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TikTok Combo Gift Banner + Full-Screen Epic/Legendary Takeover */}
        {giftBanner && (
          <>
            {(giftBanner.tier === 'epic' || giftBanner.tier === 'legendary') && (
              <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px]">
                <div
                  key={giftBanner.id}
                  className="animate-gift-takeover flex flex-col items-center text-center px-6"
                >
                  <div
                    className="w-32 h-32 rounded-full flex items-center justify-center shadow-2xl border-2 mb-3"
                    style={{
                      borderColor: giftBanner.accentColor,
                      background: `radial-gradient(circle, ${giftBanner.accentColor}44 0%, transparent 72%)`,
                    }}
                  >
                    <span className="text-7xl drop-shadow-[0_0_24px_rgba(255,255,255,0.4)]">
                      {giftBanner.giftIcon}
                    </span>
                  </div>
                  <p
                    className="font-display text-2xl font-extrabold tracking-tight drop-shadow"
                    style={{ color: giftBanner.accentColor }}
                  >
                    {giftBanner.giftName}
                  </p>
                  <p className="text-xs font-bold text-white mt-1 bg-black/65 px-3 py-1 rounded-full">
                    {giftBanner.senderName} envió +{giftBanner.coins.toLocaleString()} monedas
                  </p>
                </div>
              </div>
            )}

            {/* Left Sliding TikTok Combo Pill */}
            <div className="pointer-events-none absolute left-3 top-44 z-40">
              <div
                key={`combo-${giftBanner.id}`}
                className="animate-gift-burst flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-full bg-black/80 backdrop-blur-md border shadow-2xl"
                style={{ borderColor: giftBanner.accentColor }}
              >
                <span className="text-3xl leading-none">{giftBanner.giftIcon}</span>
                <div>
                  <div className="flex items-center gap-1">
                    <LevelBadge level={giftBanner.senderLevel} size="xs" />
                    <span className="text-xs font-bold text-white truncate max-w-[110px]">
                      {giftBanner.senderName}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold" style={{ color: giftBanner.accentColor }}>
                    {giftBanner.giftName} (+{giftBanner.coins.toLocaleString()})
                  </p>
                </div>
                <span
                  className="font-mono-num text-xl font-extrabold italic ml-1"
                  style={{ color: giftBanner.accentColor }}
                >
                  x{giftBanner.combo}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Flying Gift Particles */}
        {giftParticles.length > 0 && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
            {giftParticles.map((p) => (
              <span
                key={p.id}
                style={{
                  left: `${p.leftPct}%`,
                  top: `${p.topPct}%`,
                  animationDelay: `${p.delayMs}ms`,
                }}
                className="absolute text-2xl animate-gift-particle"
              >
                {p.icon}
              </span>
            ))}
          </div>
        )}

        {/* Tap-Tap Floating Hearts */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
          {floatingHearts.map((h) => (
            <div
              key={h.id}
              style={{
                left: h.x,
                bottom: '90px',
                color: h.color,
              }}
              className="absolute animate-float-heart"
            >
              <Heart className="w-7 h-7 fill-current drop-shadow" />
            </div>
          ))}
        </div>

        {/* Bottom Chat + Controls */}
        <div
          className="absolute inset-x-0 bottom-0 z-20 p-3 pb-20 md:pb-4 space-y-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Live Chat Overlay */}
          <div
            ref={chatScrollRef}
            className="max-h-44 overflow-y-auto space-y-1.5 pr-12 no-scrollbar"
          >
            {streamMessages.map((msg) => (
              <div
                key={msg.id}
                className={`inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs max-w-full ${
                  msg.type === 'founder_enter'
                    ? 'bg-gradient-to-r from-[#F59E0B]/35 to-[#FFD700]/20 border border-[#FFD700]/70 shadow-[0_0_12px_rgba(255,215,0,0.25)]'
                    : msg.giftInfo
                    ? 'bg-[#FE2C55]/25 border border-[#FE2C55]/40'
                    : 'bg-black/50 backdrop-blur-sm'
                }`}
              >
                <LevelBadge level={msg.donorLevel} size="xs" />
                {msg.founderBadge && <FounderPlaque label={msg.founderBadge} />}
                <span
                  className={`font-bold flex items-center gap-0.5 ${
                    msg.verified === 'gold' ? 'text-[#FEF08A]' : 'text-zinc-200'
                  }`}
                >
                  {msg.displayName}
                  <VerifiedBadge verified={msg.verified} size="xs" />:
                </span>
                <span className="text-white break-words">{msg.text}</span>
              </div>
            ))}
          </div>

          {/* Chat Input + Action Buttons */}
          <div className="flex items-center gap-2">
            <form onSubmit={handleSendChat} className="flex-1 flex items-center gap-1.5">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Comenta en el directo..."
                className="w-full bg-black/60 backdrop-blur-md border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-[#25F4EE]"
              />
              {chatText.trim() && (
                <button
                  type="submit"
                  aria-label="Enviar al chat"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[#25F4EE] text-black flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>

            {!activeStream.isPkActive ? (
              <button
                type="button"
                onClick={handleRequestPk}
                title="Retar a Batalla PK 1v1"
                className="min-h-[40px] px-3 rounded-xl bg-[#1E1E1E] border border-[#25F4EE]/50 text-[#25F4EE] text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Swords className="w-4 h-4" />
                <span>PK</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onUpdatePkState(activeStream.id, {
                    pkMultiplier: activeStream.pkMultiplier === 3 ? 2 : 3,
                  })
                }
                title="Activar multiplicador"
                className="min-h-[40px] px-2.5 rounded-xl bg-[#FFD700]/20 border border-[#FFD700]/60 text-[#FFD700] text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Zap className="w-3.5 h-3.5 fill-[#FFD700]" />
                <span>x{activeStream.pkMultiplier}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setGiftPanelOpen(true)}
              aria-label="Enviar regalo virtual"
              className="min-w-[44px] min-h-[44px] rounded-full bg-gradient-to-tr from-[#FE2C55] to-[#FFD700] text-white flex items-center justify-center shadow-lg shrink-0"
            >
              <Gift className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Gift Panel */}
      <GiftPanel
        isOpen={giftPanelOpen}
        onClose={() => setGiftPanelOpen(false)}
        currentUser={currentUser}
        isPkActive={activeStream.isPkActive}
        hostName={host.displayName}
        opponentName={pkOpponent?.displayName}
        onSendGift={handleSendGiftAction}
        onOpenWallet={() => {
          setGiftPanelOpen(false);
          onOpenWallet();
        }}
        onRequireAuth={() => {
          setGiftPanelOpen(false);
          onRequireAuth();
        }}
      />
    </div>
  );
};
