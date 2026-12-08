import React, { useEffect, useState } from 'react';
import { Flame, Heart, Music, Play, Search, Volume2, X } from 'lucide-react';
import { UserProfile, VideoCategory, VideoPost } from '../types';
import { formatCompactNumber, MUSIC_TRACKS } from '../data/seedData';
import { FounderPlaque, LevelBadge, VerifiedBadge } from './LevelBadge';
import { audioEngine } from '../utils/audioEngine';

interface ExploreViewProps {
  videos: VideoPost[];
  users: UserProfile[];
  initialQuery?: string;
  onSelectVideo: (videoId: string) => void;
  onOpenProfile: (userId: string) => void;
}

const CATEGORIES: Array<'Todos' | VideoCategory> = [
  'Todos',
  'Gaming',
  'Comedia',
  'Música',
  'Vlogs',
  'Cocina',
  'Deportes',
];

const CHALLENGES = [
  { tag: 'carslive', label: '#CarsLiveGlobal', views: '42.8M vistas', desc: 'Reto oficial de bienvenida mundial' },
  { tag: 'tokio', label: '#NochesDeTokio', views: '18.4M vistas', desc: 'Vlogs nocturnos en 9:16' },
  { tag: 'ramen', label: '#RecetaEn60s', views: '11.2M vistas', desc: 'Cocina rápida paso a paso' },
  { tag: 'gaming', label: '#BatallaPK', views: '29.6M vistas', desc: 'Mejores jugadas y directos 1v1' },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  videos,
  users,
  initialQuery = '',
  onSelectVideo,
  onOpenProfile,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | VideoCategory>('Todos');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);

  useEffect(() => {
    if (initialQuery) setQuery(initialQuery);
  }, [initialQuery]);

  const cleanQ = query.trim().toLowerCase().replace(/^[@#]/, '');

  const matchingUsers = users.filter((u) => {
    if (!cleanQ) return true;
    return (
      u.displayName.toLowerCase().includes(cleanQ) ||
      u.username.toLowerCase().includes(cleanQ)
    );
  });

  const matchingTracks = MUSIC_TRACKS.filter((t) => {
    if (!cleanQ) return true;
    return (
      t.title.toLowerCase().includes(cleanQ) ||
      t.artist.toLowerCase().includes(cleanQ)
    );
  });

  const matchingVideos = videos.filter((v) => {
    if (v.isPrivate) return false;
    if (selectedCategory !== 'Todos' && v.category !== selectedCategory) return false;
    if (!cleanQ) return true;

    const creator = users.find((u) => u.id === v.creatorId);
    const track = MUSIC_TRACKS.find((m) => m.id === v.musicId);
    return (
      v.caption.toLowerCase().includes(cleanQ) ||
      v.hashtags.some((h) => h.toLowerCase().includes(cleanQ)) ||
      (creator &&
        (creator.username.toLowerCase().includes(cleanQ) ||
          creator.displayName.toLowerCase().includes(cleanQ))) ||
      (track && track.title.toLowerCase().includes(cleanQ))
    );
  });

  const handleToggleTrackPreview = (trackId: string) => {
    const track = MUSIC_TRACKS.find((t) => t.id === trackId);
    if (!track) return;
    if (playingTrackId === trackId) {
      audioEngine.stopLoop();
      setPlayingTrackId(null);
    } else {
      audioEngine.playTrack(track, true);
      setPlayingTrackId(trackId);
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-black pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto px-4 pt-4 md:pt-6 space-y-6">
        {/* Search Header */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">
              Explorar y Tendencias
            </h1>
            <span className="text-xs text-zinc-400 font-mono-num">
              {matchingVideos.length} clips
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar usuarios, #hashtags, sonidos o temas..."
              className="w-full bg-[#121212] border border-white/10 rounded-xl pl-10 pr-10 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category filter bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-white text-black'
                      : 'bg-[#121212] text-zinc-300 border border-white/10 hover:bg-[#1E1E1E]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* TikTok Hashtag Challenges */}
        {!cleanQ && (
          <section className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-zinc-300 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#FE2C55]" />
              <span>Retos y Hashtags virales</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {CHALLENGES.map((ch) => (
                <button
                  key={ch.tag}
                  type="button"
                  onClick={() => setQuery(`#${ch.tag}`)}
                  className="p-3.5 rounded-2xl bg-[#121212] border border-white/10 hover:border-[#25F4EE]/50 text-left transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#25F4EE]">
                      {ch.label}
                    </span>
                    <span className="font-mono-num text-[11px] text-zinc-400">{ch.views}</span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1 line-clamp-1">{ch.desc}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Creators Carousel */}
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-zinc-300">
            Creadores destacados
          </h2>
          {matchingUsers.length === 0 ? (
            <p className="text-xs text-zinc-500 py-2">No se encontraron creadores.</p>
          ) : (
            <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
              {matchingUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onOpenProfile(u.id)}
                  className="w-44 shrink-0 bg-[#121212] border border-white/10 hover:border-white/25 rounded-2xl p-3.5 text-left transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-11 h-11 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0 flex items-center justify-center border ${
                        u.verified === 'gold' ? 'border-[#FFD700]' : 'border-white/15'
                      }`}
                    >
                      {u.avatarUrl ? (
                        <img
                          src={u.avatarUrl}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-bold text-sm text-white">
                          {u.displayName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-white truncate">
                          {u.displayName}
                        </span>
                        <VerifiedBadge verified={u.verified} size="xs" />
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate">@{u.username}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1">
                    {u.founderBadge ? (
                      <FounderPlaque label={u.founderBadge} />
                    ) : (
                      <LevelBadge level={u.donorLevel} size="xs" />
                    )}
                    <span className="font-mono-num text-[11px] text-zinc-400">
                      {formatCompactNumber(u.followersCount)} seg.
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Trending Sounds */}
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-zinc-300">
            Sonidos en tendencia
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {matchingTracks.map((track) => {
              const isPlaying = playingTrackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleToggleTrackPreview(track.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                    isPlaying
                      ? 'bg-[#1E1E1E] border-[#25F4EE]/60'
                      : 'bg-[#121212] border-white/10 hover:bg-[#1E1E1E]'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 text-black"
                    style={{ backgroundColor: track.coverColor }}
                  >
                    {isPlaying ? <Volume2 className="w-5 h-5" /> : <Music className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">{track.title}</p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {track.artist} · <span className="font-mono-num">{track.bpm} BPM</span>
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#25F4EE] whitespace-nowrap">
                    {isPlaying ? 'Pausar' : 'Escuchar'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Trending Videos Grid (TikTok Explore Card Anatomy) */}
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-zinc-300">
            Videos populares
          </h2>
          {matchingVideos.length === 0 ? (
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold text-white">Sin resultados para "{query}"</p>
              <p className="text-xs text-zinc-400 mt-1">
                Prueba otra categoría o limpia el buscador.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {matchingVideos.map((vid) => {
                const creator = users.find((u) => u.id === vid.creatorId);
                return (
                  <div
                    key={vid.id}
                    className="group bg-[#121212] border border-white/10 rounded-2xl overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVideo(vid.id)}
                      className="relative aspect-[9/16] bg-black overflow-hidden text-left"
                    >
                      {vid.videoUrl &&
                      !vid.videoUrl.includes('youtube.com') &&
                      !vid.videoUrl.includes('youtu.be') &&
                      !vid.videoUrl.includes('vimeo.com') ? (
                        <video
                          src={vid.videoUrl}
                          poster={vid.posterUrl}
                          muted
                          playsInline
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <img
                          src={vid.posterUrl}
                          alt={vid.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-medium text-white/90">
                        <span>{vid.category}</span>
                        {vid.videoUrl && (
                          <span className="px-1.5 py-0.5 rounded bg-black/65 text-[#25F4EE] text-[10px] font-bold flex items-center gap-0.5">
                            <Volume2 className="w-2.5 h-2.5" />
                            Audio
                          </span>
                        )}
                      </div>
                      <span className="absolute bottom-2.5 left-2.5 font-mono-num text-[11px] font-bold text-white flex items-center gap-1">
                        <Play className="w-3 h-3 fill-white" />
                        {formatCompactNumber(vid.viewsCount)}
                      </span>
                    </button>

                    <div className="p-2.5 space-y-2">
                      <p className="text-xs font-medium text-zinc-100 line-clamp-2 leading-snug">
                        {vid.caption}
                      </p>
                      {creator && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <button
                            type="button"
                            onClick={() => onOpenProfile(creator.id)}
                            className="flex items-center gap-1.5 min-w-0 hover:text-white"
                          >
                            <div className="w-5 h-5 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0">
                              {creator.avatarUrl ? (
                                <img
                                  src={creator.avatarUrl}
                                  alt={creator.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[9px] font-bold flex items-center justify-center h-full">
                                  {creator.displayName.charAt(0)}
                                </span>
                              )}
                            </div>
                            <span className="truncate">{creator.username}</span>
                          </button>
                          <span className="font-mono-num flex items-center gap-0.5 shrink-0">
                            <Heart className="w-3 h-3" />
                            {formatCompactNumber(vid.likesCount)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
