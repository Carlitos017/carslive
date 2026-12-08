import React, { useState } from 'react';
import { Music, Pause, Play, Video as VideoIcon, X } from 'lucide-react';
import { MusicTrack, VideoPost } from '../types';
import { formatCompactNumber } from '../data/seedData';
import { audioEngine } from '../utils/audioEngine';

interface SoundModalProps {
  track: MusicTrack | null;
  videos: VideoPost[];
  onClose: () => void;
  onUseSound: (trackId: string) => void;
  onSelectVideo: (videoId: string) => void;
}

export const SoundModal: React.FC<SoundModalProps> = ({
  track,
  videos,
  onClose,
  onUseSound,
  onSelectVideo,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);

  if (!track) return null;

  const matchingVideos = videos.filter((v) => !v.isPrivate && v.musicId === track.id);

  const togglePlay = () => {
    if (isPlaying) {
      audioEngine.stopLoop();
      setIsPlaying(false);
    } else {
      audioEngine.playTrack(track, true);
      setIsPlaying(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88dvh] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <span className="font-display text-sm font-bold text-white">Sonido original</span>
          <button
            type="button"
            onClick={() => {
              audioEngine.stopLoop();
              onClose();
            }}
            aria-label="Cerrar sonido"
            className="w-8 h-8 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Sound Header */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={togglePlay}
              className="relative w-24 h-24 rounded-2xl flex items-center justify-center shrink-0 text-black shadow-lg"
              style={{ backgroundColor: track.coverColor }}
            >
              <Music className="w-8 h-8 opacity-40" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 rounded-2xl">
                {isPlaying ? (
                  <Pause className="w-8 h-8 text-white fill-white" />
                ) : (
                  <Play className="w-8 h-8 text-white fill-white ml-1" />
                )}
              </div>
            </button>

            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-display text-lg font-extrabold text-white truncate">
                {track.title}
              </h2>
              <p className="text-xs text-zinc-400">{track.artist}</p>
              <p className="font-mono-num text-xs text-zinc-300 pt-1">
                {matchingVideos.length} videos · {track.bpm} BPM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.stopLoop();
              onClose();
              onUseSound(track.id);
            }}
            className="w-full py-3 rounded-xl bg-[#FE2C55] text-white text-sm font-bold flex items-center justify-center gap-2"
          >
            <VideoIcon className="w-4 h-4" />
            <span>Usar este sonido</span>
          </button>

          {/* Videos using this sound */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-zinc-400">Videos con este sonido</p>
            <div className="grid grid-cols-3 gap-2">
              {matchingVideos.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    audioEngine.stopLoop();
                    onClose();
                    onSelectVideo(v.id);
                  }}
                  className="relative aspect-[9/16] rounded-xl overflow-hidden bg-black border border-white/10"
                >
                  {v.videoUrl ? (
                    <video src={v.videoUrl} muted playsInline className="w-full h-full object-cover" />
                  ) : (
                    <img
                      src={v.posterUrl}
                      alt={v.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute bottom-1.5 left-1.5 font-mono-num text-[10px] font-bold text-white flex items-center gap-0.5 drop-shadow">
                    <Play className="w-2.5 h-2.5 fill-white" />
                    {formatCompactNumber(v.viewsCount)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
