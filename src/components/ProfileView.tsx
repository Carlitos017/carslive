import React, { useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Edit3,
  Globe,
  Heart,
  Image as ImageIcon,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Play,
  Repeat2,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import { UserProfile, VideoPost } from '../types';
import { formatCompactNumber, getLevelTierStyle } from '../data/seedData';
import { FounderPlaque, LevelBadge, VerifiedBadge } from './LevelBadge';

interface ProfileViewProps {
  profileUser: UserProfile | null;
  currentUser: UserProfile | null;
  videos: VideoPost[];
  savedVideoIds: string[];
  likedVideoIds: string[];
  repostedVideoIds: string[];
  isFollowing: boolean;
  canGoBack: boolean;
  onGoBack: () => void;
  onToggleFollow: (userId: string) => void;
  onOpenMessage: (userId: string) => void;
  onOpenWallet: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onUpdateProfile: (updates: {
    displayName?: string;
    username?: string;
    bio?: string;
    website?: string;
    avatarUrl?: string;
    coverUrl?: string;
  }) => { ok: boolean; error?: string };
  onRequestVerification: () => { ok: boolean; error?: string };
  onSelectVideo: (videoId: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profileUser,
  currentUser,
  videos,
  savedVideoIds,
  likedVideoIds,
  repostedVideoIds,
  isFollowing,
  canGoBack,
  onGoBack,
  onToggleFollow,
  onOpenMessage,
  onOpenWallet,
  onOpenAuth,
  onLogout,
  onUpdateProfile,
  onRequestVerification,
  onSelectVideo,
}) => {
  const [activeTab, setActiveTab] = useState<'public' | 'private' | 'reposted' | 'saved' | 'liked'>('public');
  const [copied, setCopied] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);

  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<string | null>(null);

  if (!profileUser) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-black pb-20">
        <div className="w-16 h-16 rounded-2xl bg-[#121212] border border-white/10 flex items-center justify-center text-[#25F4EE] mb-4">
          <VideoIcon className="w-8 h-8" />
        </div>
        <h2 className="font-display text-xl font-bold text-white">Tu Perfil de CarsLive</h2>
        <p className="text-sm text-zinc-400 mt-1.5 max-w-xs">
          Crea tu cuenta (17+) para publicar videos 9:16, emitir en vivo, subir de nivel del 1 al 60 y gestionar tu billetera.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-5 px-6 py-3 rounded-xl bg-[#FE2C55] text-white text-sm font-bold"
        >
          Iniciar sesión o registrarse
        </button>
      </div>
    );
  }

  const isOwnProfile = currentUser?.id === profileUser.id;
  const publicVideos = videos
    .filter((v) => v.creatorId === profileUser.id && !v.isPrivate)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
  const privateVideos = videos.filter((v) => v.creatorId === profileUser.id && v.isPrivate);
  const repostedVideos = videos.filter((v) => repostedVideoIds.includes(v.id) && !v.isPrivate);
  const savedVideos = videos.filter((v) => savedVideoIds.includes(v.id) && !v.isPrivate);
  const likedVideos = videos.filter((v) => likedVideoIds.includes(v.id) && !v.isPrivate);

  const displayedVideos =
    activeTab === 'public'
      ? publicVideos
      : activeTab === 'private'
      ? privateVideos
      : activeTab === 'reposted'
      ? repostedVideos
      : activeTab === 'saved'
      ? savedVideos
      : likedVideos;

  const tierInfo = getLevelTierStyle(profileUser.donorLevel);

  const handleCopyHandle = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`@${profileUser.username}`).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const openEditModal = () => {
    setEditName(profileUser.displayName);
    setEditUsername(profileUser.username);
    setEditBio(profileUser.bio);
    setEditWebsite(profileUser.website || '');
    setEditAvatarUrl(profileUser.avatarUrl || '');
    setEditCoverUrl(profileUser.coverUrl || '');
    setEditError(null);
    setEditOpen(true);
  };

  const readImageAsDataUrl = (file: File, onLoad: (result: string) => void, maxWidth = 480) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onLoad(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onLoad(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => onLoad(reader.result as string);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    const res = onUpdateProfile({
      displayName: editName,
      username: editUsername,
      bio: editBio,
      website: editWebsite,
      avatarUrl: editAvatarUrl,
      coverUrl: editCoverUrl,
    });
    if (!res.ok) {
      setEditError(res.error || 'No se pudo actualizar el perfil.');
      return;
    }
    setEditOpen(false);
  };

  const isFounderProfile =
    profileUser.verified === 'gold' ||
    profileUser.emailOrPhone?.trim().toLowerCase() === 'kquintanilla1752@gmail.com' ||
    profileUser.founderBadge === '#1 Fundador' ||
    profileUser.founderBadge === '#1';

  const reqFollowersOk =
    profileUser.followersCount >= 10000 || profileUser.totalLikes >= 100000;
  const reqProfileOk =
    Boolean(profileUser.avatarUrl) && profileUser.bio.trim().length >= 10;
  const reqVideosOk = publicVideos.length >= 1;

  return (
    <div className="w-full h-full overflow-y-auto scroll-smooth bg-black pb-24 md:pb-8">
      <div className="max-w-3xl mx-auto px-4 pt-4 md:pt-6 space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            {canGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                aria-label="Volver"
                className="w-9 h-9 rounded-full bg-[#121212] border border-white/10 text-white flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h1
              className={`font-display text-base font-bold truncate ${
                isFounderProfile
                  ? 'bg-gradient-to-r from-[#FEF08A] via-[#FFD700] to-[#F59E0B] bg-clip-text text-transparent'
                  : 'text-white'
              }`}
            >
              {profileUser.displayName}
            </h1>
            <VerifiedBadge verified={isFounderProfile ? 'gold' : profileUser.verified} size="sm" />
            {(profileUser.founderBadge || isFounderProfile) && (
              <FounderPlaque label={profileUser.founderBadge || '#1 Fundador'} />
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isOwnProfile && (
              <>
                {!isFounderProfile && profileUser.verified === 'none' && (
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyFeedback(null);
                      setVerifyOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#121212] border border-[#25F4EE]/40 text-[#25F4EE] text-xs font-bold flex items-center gap-1"
                  >
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Verificar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className={`px-3 py-1.5 rounded-xl bg-[#121212] text-[#FFD700] text-xs font-bold flex items-center gap-1.5 ${
                    isFounderProfile
                      ? 'border border-[#FFD700]/70 shadow-[0_0_16px_rgba(255,215,0,0.22)]'
                      : 'border border-[#FFD700]/40'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{profileUser.coins.toLocaleString()}</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Cerrar sesión"
                  aria-label="Cerrar sesión"
                  className="w-9 h-9 rounded-xl bg-[#121212] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Profile Cover Banner + Overlapping Avatar */}
        <div className="relative">
          <div
            className={`w-full h-32 sm:h-40 rounded-2xl overflow-hidden bg-gradient-to-r from-[#121212] via-[#1E1E1E] to-[#121212] relative ${
              isFounderProfile
                ? 'border border-[#FFD700]/70 shadow-[0_0_28px_rgba(255,215,0,0.2)]'
                : 'border border-white/10'
            }`}
          >
            {profileUser.coverUrl ? (
              <img
                src={profileUser.coverUrl}
                alt={`Portada de ${profileUser.displayName}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className={`w-full h-full ${
                  isFounderProfile
                    ? 'bg-gradient-to-tr from-[#F59E0B]/25 via-[#121212] to-[#FFD700]/25'
                    : 'bg-gradient-to-tr from-[#FE2C55]/15 via-[#121212] to-[#25F4EE]/15'
                }`}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            {isOwnProfile && (
              <button
                type="button"
                onClick={openEditModal}
                className={`absolute top-2.5 right-2.5 px-2.5 py-1.5 rounded-lg bg-black/65 backdrop-blur-md text-[11px] font-semibold flex items-center gap-1 hover:bg-black ${
                  isFounderProfile
                    ? 'border border-[#FFD700]/60 text-[#FEF08A]'
                    : 'border border-white/15 text-white'
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Cambiar portada</span>
              </button>
            )}
          </div>

          {/* Overlapping Avatar */}
          <div className="-mt-12 flex justify-center relative z-10">
            <div
              className={`w-24 h-24 rounded-full overflow-hidden bg-[#1E1E1E] border-[3px] flex items-center justify-center ${
                isFounderProfile
                  ? 'border-[#FFD700] shadow-[0_0_28px_rgba(255,215,0,0.55)] ring-2 ring-[#FEF08A]/40'
                  : profileUser.donorLevel >= 45
                  ? 'border-[#FFD700]'
                  : profileUser.donorLevel >= 25
                  ? 'border-[#25F4EE]'
                  : 'border-black'
              }`}
            >
              {profileUser.avatarUrl ? (
                <img
                  src={profileUser.avatarUrl}
                  alt={profileUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-3xl font-bold text-white">
                  {profileUser.displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Profile Identity */}
        <div className="flex flex-col items-center text-center space-y-2.5 -mt-2">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <LevelBadge level={profileUser.donorLevel} size="sm" showPlaqueTitle />
              {(profileUser.founderBadge || isFounderProfile) && (
                <FounderPlaque label={profileUser.founderBadge || '#1 Fundador'} />
              )}
            </div>

            {tierInfo.plaqueName && (
              <p className="text-[11px] text-zinc-400">
                Insignia desbloqueada:{' '}
                <span className={isFounderProfile ? 'text-[#FFD700] font-semibold' : 'text-white font-semibold'}>
                  {tierInfo.plaqueName}
                </span>
              </p>
            )}

            <button
              type="button"
              onClick={handleCopyHandle}
              className={`inline-flex items-center gap-1.5 text-sm hover:text-white ${
                isFounderProfile ? 'text-[#FEF08A]/90' : 'text-zinc-300'
              }`}
            >
              <span>@{profileUser.username}</span>
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#25F4EE]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-zinc-500" />
              )}
            </button>
            {copied && <p className="text-[11px] text-[#25F4EE]">Usuario copiado</p>}
          </div>

          {/* Stats Row */}
          <div className="flex items-center justify-center gap-8 pt-1">
            <div>
              <p className="font-mono-num text-lg font-extrabold text-white">
                {formatCompactNumber(profileUser.followingCount)}
              </p>
              <p className="text-xs text-zinc-400">Siguiendo</p>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div>
              <p className="font-mono-num text-lg font-extrabold text-white">
                {formatCompactNumber(profileUser.followersCount)}
              </p>
              <p className="text-xs text-zinc-400">Seguidores</p>
            </div>
            <div className="h-6 w-px bg-white/10" />
            <div>
              <p className="font-mono-num text-lg font-extrabold text-white">
                {formatCompactNumber(profileUser.totalLikes)}
              </p>
              <p className="text-xs text-zinc-400">Me gusta</p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            {isOwnProfile ? (
              <>
                <button
                  type="button"
                  onClick={openEditModal}
                  className="px-5 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-zinc-800"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar perfil</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="px-5 py-2.5 rounded-xl bg-[#FE2C55] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Tienda de Monedas</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onOpenAuth();
                      return;
                    }
                    onToggleFollow(profileUser.id);
                  }}
                  className={`px-7 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                    isFollowing
                      ? 'bg-[#1E1E1E] border border-white/15 text-white'
                      : 'bg-[#FE2C55] text-white'
                  }`}
                >
                  {isFollowing ? 'Siguiendo' : 'Seguir'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onOpenAuth();
                      return;
                    }
                    onOpenMessage(profileUser.id);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Mensaje</span>
                </button>
              </>
            )}
          </div>

          {/* Bio & Website (Location completely hidden when hideLocation is true) */}
          <div className="max-w-md space-y-1.5 pt-1">
            <p className="text-sm text-zinc-200 leading-relaxed">{profileUser.bio}</p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400">
              {!profileUser.hideLocation && !isFounderProfile && profileUser.countryName && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {profileUser.countryName}
                </span>
              )}
              {profileUser.website && (
                <a
                  href={profileUser.website}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1 hover:underline ${
                    isFounderProfile ? 'text-[#FFD700]' : 'text-[#25F4EE]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{profileUser.website.replace(/^https?:\/\//, '')}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* TikTok Profile Videos Tabs */}
        <div className="border-t border-white/10">
          <div className="flex items-center justify-around overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('public')}
              className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'public'
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <VideoIcon className="w-4 h-4" />
              <span>Videos ({publicVideos.length})</span>
            </button>

            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setActiveTab('private')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'private'
                    ? 'border-white text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>Privados ({privateVideos.length})</span>
              </button>
            )}

            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setActiveTab('reposted')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'reposted'
                    ? 'border-white text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Repeat2 className="w-4 h-4" />
                <span>Republicados ({repostedVideos.length})</span>
              </button>
            )}

            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setActiveTab('saved')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'saved'
                    ? 'border-white text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>Guardados ({savedVideos.length})</span>
              </button>
            )}

            {isOwnProfile && (
              <button
                type="button"
                onClick={() => setActiveTab('liked')}
                className={`py-3 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  activeTab === 'liked'
                    ? 'border-white text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <Heart className="w-4 h-4" />
                <span>Me gusta ({likedVideos.length})</span>
              </button>
            )}
          </div>

          {displayedVideos.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No hay videos en esta pestaña todavía.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 pt-2">
              {displayedVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => onSelectVideo(vid.id)}
                  className="relative aspect-[9/16] bg-[#121212] rounded-lg overflow-hidden group"
                >
                  {vid.videoUrl ? (
                    <video
                      src={vid.videoUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={vid.posterUrl}
                      alt={vid.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  {vid.pinned && activeTab === 'public' && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#FE2C55] text-[10px] font-bold text-white">
                      Fijado
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 font-mono-num text-[11px] font-bold text-white flex items-center gap-1">
                    <Play className="w-3 h-3 fill-white" />
                    {formatCompactNumber(vid.viewsCount)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal (Photo, Cover, Name 8-day, Username 30-day) */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">Editar perfil</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cover & Avatar Uploads */}
            <div className="space-y-3">
              <div className="relative h-24 rounded-xl overflow-hidden bg-[#1E1E1E] border border-white/10">
                {editCoverUrl ? (
                  <img src={editCoverUrl} alt="Portada" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                    Sin imagen de portada
                  </div>
                )}
                <label className="cursor-pointer absolute inset-0 bg-black/45 flex items-center justify-center gap-1.5 text-xs font-bold text-white hover:bg-black/60 transition-colors">
                  <ImageIcon className="w-4 h-4 text-[#25F4EE]" />
                  <span>Cambiar portada</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) readImageAsDataUrl(file, setEditCoverUrl);
                    }}
                  />
                </label>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-[#1E1E1E] border border-white/15 shrink-0 flex items-center justify-center">
                  {editAvatarUrl ? (
                    <img src={editAvatarUrl} alt="Foto" className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-bold text-lg">{editName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-[#1E1E1E] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5 hover:bg-zinc-800">
                  <Camera className="w-4 h-4 text-[#FE2C55]" />
                  <span>Cambiar foto de perfil</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) readImageAsDataUrl(file, setEditAvatarUrl, 320);
                    }}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Nombre visible (límite: 1 cambio cada 8 días)
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                @usuario (límite: 1 cambio cada 30 días)
              </label>
              <input
                type="text"
                value={editUsername}
                onChange={(e) => setEditUsername(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Biografía</label>
              <textarea
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white resize-none focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Enlace web</label>
              <input
                type="url"
                value={editWebsite}
                onChange={(e) => setEditWebsite(e.target.value)}
                placeholder="https://tusitio.com"
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            {editError && (
              <p className="text-xs text-[#FE2C55] font-medium bg-[#FE2C55]/10 border border-[#FE2C55]/30 p-2.5 rounded-xl">
                {editError}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex-1 py-3 rounded-xl bg-[#1E1E1E] text-xs font-semibold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#FE2C55] text-xs font-bold text-white"
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Verification Requirements Modal */}
      {verifyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="w-full max-w-md bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-[#25F4EE]" />
                <h3 className="font-display text-base font-bold text-white">
                  Requisitos de Verificación
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setVerifyOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Las verificaciones cian se otorgan únicamente a creadores que cumplen todos los requisitos. La insignia dorada y el <strong className="text-[#FFD700]">#1</strong> son exclusivos de la cuenta fundadora.
            </p>

            <div className="space-y-2.5">
              {[
                {
                  label: '10,000 seguidores o 100,000 me gusta totales',
                  ok: reqFollowersOk,
                },
                {
                  label: 'Perfil completo con foto y biografía (mín. 10 caracteres)',
                  ok: reqProfileOk,
                },
                {
                  label: 'Al menos 1 video público publicado en CarsLive',
                  ok: reqVideosOk,
                },
              ].map((req) => (
                <div
                  key={req.label}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                    req.ok
                      ? 'bg-[#25F4EE]/10 border-[#25F4EE]/40 text-white'
                      : 'bg-[#1E1E1E] border-white/10 text-zinc-400'
                  }`}
                >
                  <span>{req.label}</span>
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      req.ok ? 'text-[#25F4EE]' : 'text-zinc-600'
                    }`}
                  />
                </div>
              ))}
            </div>

            {verifyFeedback && (
              <p className="text-xs text-[#FE2C55] font-medium bg-[#FE2C55]/10 border border-[#FE2C55]/30 p-2.5 rounded-xl">
                {verifyFeedback}
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                const res = onRequestVerification();
                if (!res.ok) {
                  setVerifyFeedback(res.error || 'Requisitos pendientes.');
                } else {
                  setVerifyOpen(false);
                }
              }}
              className="w-full py-3 rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
            >
              Solicitar verificación
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
