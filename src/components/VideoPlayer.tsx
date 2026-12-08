import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Eye,
  Heart,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MusicTrack, UserProfile, VideoPost } from '../types';
import { formatCompactNumber, MUSIC_TRACKS } from '../data/seedData';
import { audioEngine } from '../utils/audioEngine';
import { FounderPlaque, LevelBadge, VerifiedBadge } from './LevelBadge';

interface VideoPlayerProps {
  video: VideoPost;
  creator: UserProfile;
  isActive: boolean;
  isMuted: boolean;
  playbackSpeed: number;
  clearDisplay: boolean;
  onToggleClearDisplay: () => void;
  onToggleMute: () => void;
  onUnmute: () => void;
  isLiked: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  isSelf: boolean;
  onLike: () => void;
  onDoubleTapLike: () => void;
  onSave: () => void;
  onOpenShare: () => void;
  onFollow: () => void;
  onOpenComments: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenSound: (track: MusicTrack) => void;
  onClickHashtag: (tag: string) => void;
}

interface TapHeart {
  id: number;
  x: number;
  y: number;
}

function parseEmbedSource(
  url: string | undefined,
  muted: boolean
): { kind: 'direct' | 'youtube' | 'vimeo'; src: string } | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,15})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&playsinline=1&controls=0&mute=${
        muted ? 1 : 0
      }&rel=0`,
    };
  }

  const vimeoMatch = trimmed.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    const id = vimeoMatch[1];
    return {
      kind: 'vimeo',
      src: `https://player.vimeo.com/video/${id}?autoplay=1&loop=1&muted=${
        muted ? 1 : 0
      }&background=0`,
    };
  }

  return { kind: 'direct', src: trimmed };
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  video,
  creator,
  isActive,
  isMuted,
  playbackSpeed,
  clearDisplay,
  onToggleClearDisplay,
  onToggleMute,
  onUnmute,
  isLiked,
  isSaved,
  isFollowing,
  isSelf,
  onLike,
  onDoubleTapLike,
  onSave,
  onOpenShare,
  onFollow,
  onOpenComments,
  onOpenProfile,
  onOpenSound,
  onClickHashtag,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [tapHearts, setTapHearts] = useState<TapHeart[]>([]);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const track: MusicTrack =
    MUSIC_TRACKS.find((t) => t.id === video.musicId) || MUSIC_TRACKS[0];

  const parsedSource = parseEmbedSource(video.videoUrl, isMuted);
  const isDirectVideo = parsedSource?.kind === 'direct' && !videoFailed;
  const isEmbedVideo =
    (parsedSource?.kind === 'youtube' || parsedSource?.kind === 'vimeo') && !videoFailed;

  useEffect(() => {
    setVideoFailed(false);
    setImgFailed(false);
  }, [video.id, video.videoUrl, video.posterUrl]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    if (isActive && !isPaused) {
      if (isDirectVideo && videoRef.current) {
        audioEngine.stopLoop();
        videoRef.current.muted = isMuted;
        videoRef.current.volume = 1;
        videoRef.current.playbackRate = playbackSpeed;
        videoRef.current.play().catch(() => {});
      } else if (isEmbedVideo) {
        audioEngine.stopLoop();
      } else {
        audioEngine.playTrack({ ...track, bpm: Math.round(track.bpm * playbackSpeed) });
        audioEngine.setMuted(isMuted);
      }
    } else {
      if (isDirectVideo && videoRef.current) {
        videoRef.current.pause();
      }
      if (!isActive) {
        setProgress(0);
        setIsPaused(false);
      }
    }
  }, [isActive, isPaused, isMuted, playbackSpeed, track, isDirectVideo, isEmbedVideo]);

  useEffect(() => {
    if (!isActive || isPaused || isDirectVideo) return;
    const stepMs = 100;
    const increment = ((stepMs / 1000) * playbackSpeed / Math.max(8, video.durationSec)) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev + increment >= 100 ? 0 : prev + increment));
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [isActive, isPaused, playbackSpeed, isDirectVideo, video.durationSec]);

  const handleVideoTimeUpdate = () => {
    const el = videoRef.current;
    if (!el || !el.duration) return;
    setProgress((el.currentTime / el.duration) * 100);
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const now = Date.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (now - lastTapRef.current < 270) {
      const id = now + Math.random();
      setTapHearts((prev) => [...prev.slice(-6), { id, x, y }]);
      onDoubleTapLike();
      if (isMuted) {
        onUnmute();
      }
      window.setTimeout(() => {
        setTapHearts((prev) => prev.filter((h) => h.id !== id));
      }, 850);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      window.setTimeout(() => {
        if (lastTapRef.current === now) {
          if (isMuted && !isPaused) {
            onUnmute();
            if (isDirectVideo && videoRef.current) {
              videoRef.current.muted = false;
              videoRef.current.volume = 1;
              videoRef.current.play().catch(() => {});
            } else if (!isEmbedVideo) {
              audioEngine.playTrack(track);
              audioEngine.setMuted(false);
            }
            return;
          }

          setIsPaused((p) => {
            const next = !p;
            if (next) {
              audioEngine.stopLoop();
            } else if (!isDirectVideo && !isEmbedVideo) {
              audioEngine.playTrack(track);
              audioEngine.setMuted(isMuted);
            }
            return next;
          });
        }
      }, 275);
    }
  };

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    setProgress(pct);
    if (isDirectVideo && videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = (pct / 100) * videoRef.current.duration;
    }
  };

  const initialLetter = creator.displayName.charAt(0).toUpperCase();
  const currentSec = Math.round((progress / 100) * video.durationSec);

  const renderPosterFallback = () =>
    !imgFailed && video.posterUrl ? (
      <img
        src={video.posterUrl}
        alt={video.caption}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        style={{ filter: video.filterCss || 'none' }}
        className={`w-full h-full object-cover ${
          isActive && !isPaused
            ? video.id.charCodeAt(video.id.length - 1) % 2 === 0
              ? 'animate-ken-burns-a'
              : 'animate-ken-burns-b'
            : ''
        }`}
      />
    ) : (
      <div className="w-full h-full bg-gradient-to-br from-[#121212] via-[#1E1E1E] to-black flex items-center justify-center">
        <span className="text-4xl font-display font-bold text-white/20">CarsLive</span>
      </div>
    );

  return (
    <div
      className="relative w-full h-full bg-black overflow-hidden select-none snap-start shrink-0"
      onClick={handleSurfaceClick}
    >
      {/* Duet Split-Screen or Standard 9:16 Media */}
      {video.duetPosterUrl ? (
        <div className="absolute inset-0 grid grid-cols-2">
          <div className="relative h-full overflow-hidden border-r border-white/15">
            {isDirectVideo && parsedSource ? (
              <video
                ref={videoRef}
                src={parsedSource.src}
                poster={video.posterUrl || undefined}
                loop
                playsInline
                muted={isMuted}
                onError={() => setVideoFailed(true)}
                onTimeUpdate={handleVideoTimeUpdate}
                style={{ filter: video.filterCss || 'none' }}
                className="w-full h-full object-cover"
              />
            ) : (
              renderPosterFallback()
            )}
          </div>
          <div className="relative h-full overflow-hidden">
            <img
              src={video.duetPosterUrl}
              alt={`Dúo con ${video.duetUsername}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover animate-ken-burns-b"
            />
          </div>
        </div>
      ) : isDirectVideo && parsedSource ? (
        <video
          ref={videoRef}
          src={parsedSource.src}
          poster={video.posterUrl || undefined}
          loop
          playsInline
          muted={isMuted}
          onError={() => setVideoFailed(true)}
          onTimeUpdate={handleVideoTimeUpdate}
          style={{ filter: video.filterCss || 'none' }}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : isEmbedVideo && parsedSource ? (
        <div className="absolute inset-0 bg-black">
          {isActive && !isPaused ? (
            <iframe
              key={`${video.id}-${isMuted ? 'm' : 'u'}`}
              src={parsedSource.src}
              title={video.caption}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0 pointer-events-none"
            />
          ) : (
            renderPosterFallback()
          )}
        </div>
      ) : (
        <div className="absolute inset-0">{renderPosterFallback()}</div>
      )}

      {/* Custom Sticker / Text Overlay on Video */}
      {video.overlayText && (
        <div className="pointer-events-none absolute top-1/4 inset-x-6 z-10 flex justify-center">
          <span className="px-4 py-2 rounded-xl bg-black/75 border border-white/20 text-white font-display font-extrabold text-base text-center shadow-xl">
            {video.overlayText}
          </span>
        </div>
      )}

      {/* Contrast scrims */}
      {!clearDisplay && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/65 via-black/25 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
        </>
      )}

      {/* Visible Sound Prompt when Muted */}
      {!clearDisplay && isMuted && isActive && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUnmute();
          }}
          className="absolute top-16 right-3 z-30 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-[#25F4EE]/50 text-xs font-bold text-white flex items-center gap-1.5 shadow-lg animate-pulse"
        >
          <VolumeX className="w-3.5 h-3.5 text-[#FE2C55]" />
          <span>Activar sonido</span>
        </button>
      )}

      {/* Clear Display restore button */}
      {clearDisplay && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleClearDisplay();
          }}
          className="absolute bottom-20 right-4 z-40 px-3 py-2 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5 text-[#25F4EE]" />
          <span>Mostrar UI</span>
        </button>
      )}

      {/* Center Play/Pause indicator */}
      {isPaused && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
          <div className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center border border-white/15">
            <Play className="w-8 h-8 text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {/* Double-tap heart bursts */}
      {tapHearts.map((h) => (
        <div
          key={h.id}
          style={{ left: h.x, top: h.y }}
          className="pointer-events-none absolute z-30 animate-tap-heart"
        >
          <Heart className="w-20 h-20 text-[#FE2C55] fill-[#FE2C55] drop-shadow-[0_0_24px_rgba(254,44,85,0.65)]" />
        </div>
      ))}

      {/* Right vertical action rail */}
      {!clearDisplay && (
        <div
          className="absolute right-3 bottom-20 md:bottom-8 z-20 flex flex-col items-center gap-3.5"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Creator Avatar + Follow */}
          <div className="relative mb-2">
            <button
              type="button"
              onClick={() => onOpenProfile(creator.id)}
              aria-label={`Ver perfil de ${creator.displayName}`}
              className={`w-12 h-12 rounded-full overflow-hidden border-2 flex items-center justify-center bg-[#1E1E1E] transition-transform active:scale-95 ${
                creator.verified === 'gold'
                  ? 'border-[#FFD700] shadow-[0_0_12px_rgba(255,215,0,0.45)]'
                  : 'border-white'
              }`}
            >
              {creator.avatarUrl ? (
                <img
                  src={creator.avatarUrl}
                  alt={creator.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display font-bold text-base text-white">{initialLetter}</span>
              )}
            </button>

            {!isSelf && (
              <button
                type="button"
                onClick={onFollow}
                aria-label={isFollowing ? 'Siguiendo' : 'Seguir creador'}
                className={`absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center border border-black transition-all active:scale-90 ${
                  isFollowing ? 'bg-[#1E1E1E] text-white' : 'bg-[#FE2C55] text-white'
                }`}
              >
                {isFollowing ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 stroke-[3]" />}
              </button>
            )}
          </div>

          {/* Like */}
          <button
            type="button"
            onClick={onLike}
            aria-label="Me gusta"
            className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 active:scale-90 transition-transform"
          >
            <Heart
              className={`w-8 h-8 transition-colors ${
                isLiked ? 'text-[#FE2C55] fill-[#FE2C55]' : 'text-white drop-shadow'
              }`}
            />
            <span className="font-mono-num text-xs font-semibold text-white drop-shadow">
              {formatCompactNumber(video.likesCount)}
            </span>
          </button>

          {/* Comments */}
          <button
            type="button"
            onClick={onOpenComments}
            aria-label="Comentarios"
            className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 active:scale-90 transition-transform"
          >
            <MessageCircle className="w-8 h-8 text-white drop-shadow" />
            <span className="font-mono-num text-xs font-semibold text-white drop-shadow">
              {formatCompactNumber(video.commentsCount)}
            </span>
          </button>

          {/* Save / Bookmark */}
          <button
            type="button"
            onClick={onSave}
            aria-label="Guardar video"
            className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 active:scale-90 transition-transform"
          >
            <Bookmark
              className={`w-8 h-8 transition-colors ${
                isSaved ? 'text-[#FFD700] fill-[#FFD700]' : 'text-white drop-shadow'
              }`}
            />
            <span className="font-mono-num text-xs font-semibold text-white drop-shadow">
              {formatCompactNumber(video.savesCount)}
            </span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Compartir"
            className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 active:scale-90 transition-transform"
          >
            <Share2 className="w-7 h-7 text-white drop-shadow" />
            <span className="font-mono-num text-xs font-semibold text-white drop-shadow">
              {formatCompactNumber(video.sharesCount)}
            </span>
          </button>

          {/* Mute / Unmute */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
            className={`w-10 h-10 rounded-full border flex items-center justify-center text-white backdrop-blur-sm active:scale-90 transition-transform ${
              isMuted
                ? 'bg-[#FE2C55]/25 border-[#FE2C55]/60'
                : 'bg-[#25F4EE]/20 border-[#25F4EE]/60'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-[#FE2C55]" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#25F4EE]" />
            )}
          </button>

          {/* Clickable Spinning Music Disc */}
          <button
            type="button"
            onClick={() => onOpenSound(track)}
            aria-label="Abrir sonido"
            className={`w-11 h-11 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 border-[6px] border-[#1E1E1E] flex items-center justify-center shadow-lg ${
              isActive && !isPaused ? 'animate-spin-slow' : ''
            }`}
          >
            <div className="w-4 h-4 rounded-full" style={{ backgroundColor: track.coverColor }} />
          </button>
        </div>
      )}

      {/* Bottom Left Metadata Overlay */}
      {!clearDisplay && (
        <div
          className="absolute left-4 right-20 bottom-20 md:bottom-7 z-20 flex flex-col gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenProfile(creator.id)}
              className="font-display font-bold text-[15px] text-white hover:underline flex items-center gap-1"
            >
              <span>@{creator.username}</span>
              <VerifiedBadge verified={creator.verified} size="sm" />
            </button>
            {creator.founderBadge && <FounderPlaque label={creator.founderBadge} />}
            <LevelBadge level={creator.donorLevel} size="xs" />
            {playbackSpeed !== 1 && (
              <span className="font-mono-num text-[11px] font-bold text-[#25F4EE]">
                {playbackSpeed}x
              </span>
            )}
          </div>

          {video.duetUsername && (
            <p className="text-xs font-semibold text-[#25F4EE]">
              Dúo con @{video.duetUsername}
            </p>
          )}

          <p className="text-[14px] leading-snug text-zinc-100 line-clamp-3">
            {video.caption}{' '}
            {video.hashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onClickHashtag(tag)}
                className="text-[#25F4EE] font-medium hover:underline mr-1.5"
              >
                #{tag}
              </button>
            ))}
          </p>

          <div className="flex items-center gap-2 text-xs text-zinc-200">
            <Music className="w-3.5 h-3.5 text-[#25F4EE] shrink-0" />
            <button
              type="button"
              onClick={() => onOpenSound(track)}
              className="truncate font-medium hover:underline"
            >
              {track.title} · {track.artist}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className={`ml-1 text-[11px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 ${
                isMuted ? 'text-[#FE2C55]' : 'text-[#25F4EE]'
              }`}
            >
              {isPaused ? <Pause className="w-3 h-3" /> : null}
              {isMuted ? 'Activar audio' : 'Audio activo'}
            </button>
          </div>
        </div>
      )}

      {/* Interactive Scrubbing Progress Bar */}
      <div
        onClick={handleSeekBarClick}
        title={`${currentSec}s / ${video.durationSec}s`}
        className="group absolute inset-x-0 bottom-[64px] md:bottom-0 h-3 flex items-end cursor-pointer z-30"
      >
        <div className="w-full h-[2px] group-hover:h-[5px] bg-white/20 transition-all">
          <div
            className="h-full bg-gradient-to-r from-[#25F4EE] to-[#FE2C55]"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
};
