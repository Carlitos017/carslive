import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Columns2,
  Film,
  Gamepad2,
  Music,
  Radio,
  RefreshCw,
  Timer,
  Type,
  Upload,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { UserProfile, VideoCategory, VideoPost } from '../types';
import { GAMING_CATEGORIES, MUSIC_TRACKS } from '../data/seedData';
import { audioEngine } from '../utils/audioEngine';

interface CreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  initialMusicId?: string | null;
  duetTarget?: { video: VideoPost; creator: UserProfile } | null;
  onRequireAuth: () => void;
  onPublishVideo: (payload: {
    caption: string;
    hashtags: string[];
    category: VideoCategory;
    musicId: string;
    posterUrl: string;
    videoUrl?: string;
    duetPosterUrl?: string;
    duetUsername?: string;
    overlayText?: string;
    filterCss?: string;
    durationSec: number;
    isPrivate: boolean;
  }) => void;
  onStartLive: (payload: {
    title: string;
    mode: 'camera' | 'gaming';
    gameCategory?: string;
  }) => void;
}

const FILTERS = [
  { id: 'none', name: 'Normal', css: 'none' },
  { id: 'warm', name: 'Cálido', css: 'sepia(0.25) saturate(1.3) contrast(1.05)' },
  { id: 'cyan', name: 'Cian Neón', css: 'hue-rotate(15deg) saturate(1.4) contrast(1.1)' },
  { id: 'mono', name: 'Noir', css: 'grayscale(1) contrast(1.25)' },
  { id: 'vintage', name: 'Vintage', css: 'sepia(0.45) brightness(0.95) contrast(1.1)' },
];

const CATEGORIES: VideoCategory[] = ['Vlogs', 'Comedia', 'Gaming', 'Música', 'Cocina', 'Deportes'];

export const CreateModal: React.FC<CreateModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialMusicId,
  duetTarget,
  onRequireAuth,
  onPublishVideo,
  onStartLive,
}) => {
  const [studioTab, setStudioTab] = useState<'camera' | 'gallery' | 'live'>('camera');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraActive, setCameraActive] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState(FILTERS[0]);
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [maxDuration, setMaxDuration] = useState<15 | 60 | 180>(15);
  const [speedMode, setSpeedMode] = useState<0.5 | 1 | 2>(1);
  const [overlayText, setOverlayText] = useState('');
  const [showTextInput, setShowTextInput] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);

  // Ready-to-publish media state
  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | undefined>(undefined);
  const [posterUrl, setPosterUrl] = useState<string>(
    '/src/assets/images/creator_vlog_tokyo_1796717025848.jpg'
  );
  const [externalVideoInput, setExternalVideoInput] = useState('');
  const [externalPosterInput, setExternalPosterInput] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [readyToPublish, setReadyToPublish] = useState(false);

  // Publish metadata
  const [caption, setCaption] = useState('');
  const [hashtagsRaw, setHashtagsRaw] = useState('carslive, viral');
  const [category, setCategory] = useState<VideoCategory>('Vlogs');
  const [musicId, setMusicId] = useState(MUSIC_TRACKS[0].id);
  const [isPrivate, setIsPrivate] = useState(false);

  // LIVE setup state
  const [liveTitle, setLiveTitle] = useState('');
  const [liveMode, setLiveMode] = useState<'camera' | 'gaming'>('camera');
  const [gameCategory, setGameCategory] = useState(GAMING_CATEGORIES[0]);

  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (initialMusicId) {
      setMusicId(initialMusicId);
    }
  }, [initialMusicId]);

  useEffect(() => {
    if (duetTarget) {
      setStudioTab('camera');
      setMusicId(duetTarget.video.musicId);
      setCaption(`Dúo con @${duetTarget.creator.username} `);
      setHashtagsRaw('duo, carslive');
    }
  }, [duetTarget]);

  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setCameraActive(false);
      setIsRecording(false);
      setCountdown(null);
      setRecordElapsed(0);
      setReadyToPublish(false);
      setOverlayText('');
      setShowTextInput(false);
      return;
    }

    if (studioTab === 'camera' && !readyToPublish) {
      startCamera();
    } else if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setCameraActive(false);
    }

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, studioTab, facingMode, readyToPublish]);

  const startCamera = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraActive(false);
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: true,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
    } catch {
      setCameraActive(false);
    }
  };

  useEffect(() => {
    if (!isRecording) return;
    const timer = window.setInterval(() => {
      setRecordElapsed((prev) => {
        if (prev + 1 >= maxDuration) {
          stopRecording();
          return maxDuration;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecording, maxDuration]);

  const beginRecording = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }

    if (timerSec > 0 && countdown === null) {
      setCountdown(timerSec);
      const interval = window.setInterval(() => {
        setCountdown((c) => {
          if (c === null || c <= 1) {
            window.clearInterval(interval);
            startActualRecording();
            return null;
          }
          return c - 1;
        });
      }, 1000);
      return;
    }

    startActualRecording();
  };

  const startActualRecording = () => {
    setRecordElapsed(0);
    setIsRecording(true);
    const track = MUSIC_TRACKS.find((m) => m.id === musicId);
    if (track) audioEngine.playTrack({ ...track, bpm: Math.round(track.bpm * speedMode) }, true);

    if (streamRef.current && typeof MediaRecorder !== 'undefined') {
      try {
        chunksRef.current = [];
        const recorder = new MediaRecorder(streamRef.current);
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          setUploadedVideoUrl(url);
          setReadyToPublish(true);
        };
        recorder.start();
        recorderRef.current = recorder;
      } catch {
        // Fallback to simulated studio capture
      }
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    audioEngine.stopLoop();
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      setUploadedVideoUrl(undefined);
      setPosterUrl('/src/assets/images/creator_dance_urban_1796717026904.jpg');
      setReadyToPublish(true);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUrlError(null);
    setUploadedVideoUrl(url);
    setPreviewMuted(false);
    setReadyToPublish(true);
  };

  const handleExternalVideoUse = () => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const cleanVideo = externalVideoInput.trim();
    const cleanPoster = externalPosterInput.trim();
    if (!cleanVideo.startsWith('https://')) {
      setUrlError('Ingresa una URL HTTPS válida para el video (https://...).');
      return;
    }
    if (cleanPoster && !cleanPoster.startsWith('https://')) {
      setUrlError('La portada externa también debe comenzar con https://.');
      return;
    }
    setUrlError(null);
    setUploadedVideoUrl(cleanVideo);
    setPosterUrl(cleanPoster || '/src/assets/images/creator_vlog_tokyo_1796717025848.jpg');
    setPreviewMuted(false);
    setReadyToPublish(true);
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const parsedTags = hashtagsRaw
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, '').trim().toLowerCase())
      .filter(Boolean);

    onPublishVideo({
      caption: caption.trim() || 'Nuevo clip creado en CarsLive',
      hashtags: parsedTags.length > 0 ? parsedTags : ['carslive'],
      category,
      musicId,
      posterUrl,
      videoUrl: uploadedVideoUrl,
      duetPosterUrl: duetTarget?.video.posterUrl,
      duetUsername: duetTarget?.creator.username,
      overlayText: overlayText.trim() || undefined,
      filterCss: selectedFilter.css,
      durationSec: Math.max(8, recordElapsed || 15),
      isPrivate,
    });
    onClose();
  };

  const handleLaunchLive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    onStartLive({
      title: liveTitle.trim() || `Directo de ${currentUser.displayName}`,
      mode: liveMode,
      gameCategory: liveMode === 'gaming' ? gameCategory : undefined,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-0 md:p-4">
      <div className="relative w-full h-full md:max-w-[460px] md:h-[90dvh] bg-[#121212] md:rounded-3xl md:border md:border-white/10 overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-[#121212] shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar estudio"
            className="min-w-[40px] min-h-[40px] rounded-full bg-[#1E1E1E] text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-1 bg-[#1E1E1E] p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setStudioTab('camera');
                setReadyToPublish(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                studioTab === 'camera' ? 'bg-[#FE2C55] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {duetTarget ? 'Dúo' : 'Cámara'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioTab('gallery');
                setReadyToPublish(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                studioTab === 'gallery' ? 'bg-[#FE2C55] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Galería
            </button>
            <button
              type="button"
              onClick={() => setStudioTab('live')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1 ${
                studioTab === 'live' ? 'bg-[#25F4EE] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              LIVE
            </button>
          </div>

          <div className="w-10" />
        </div>

        {/* Studio Content */}
        {readyToPublish ? (
          <form onSubmit={handlePublish} className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex gap-3 items-start">
              <div className="relative w-24 aspect-[9/16] rounded-xl overflow-hidden bg-black border border-white/15 shrink-0">
                {uploadedVideoUrl ? (
                  uploadedVideoUrl.includes('youtube.com') ||
                  uploadedVideoUrl.includes('youtu.be') ||
                  uploadedVideoUrl.includes('vimeo.com') ? (
                    <img
                      src={posterUrl}
                      alt="Vista previa de video HTTPS"
                      referrerPolicy="no-referrer"
                      style={{ filter: selectedFilter.css }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <video
                        src={uploadedVideoUrl}
                        poster={posterUrl}
                        autoPlay
                        loop
                        muted={previewMuted}
                        playsInline
                        style={{ filter: selectedFilter.css }}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPreviewMuted((m) => !m)}
                        aria-label={previewMuted ? 'Activar sonido' : 'Silenciar vista previa'}
                        className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 border border-white/20 flex items-center justify-center text-white"
                      >
                        {previewMuted ? (
                          <VolumeX className="w-3.5 h-3.5 text-[#FE2C55]" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5 text-[#25F4EE]" />
                        )}
                      </button>
                    </>
                  )
                ) : (
                  <img
                    src={posterUrl}
                    alt="Vista previa"
                    referrerPolicy="no-referrer"
                    style={{ filter: selectedFilter.css }}
                    className="w-full h-full object-cover"
                  />
                )}
                {overlayText && (
                  <span className="absolute top-4 inset-x-1 text-[9px] font-bold text-center bg-black/70 text-white rounded px-1 py-0.5 truncate">
                    {overlayText}
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-2">
                <label className="block text-xs font-semibold text-zinc-300">
                  Descripción del video
                </label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Cuéntale a la comunidad de qué trata tu video..."
                  className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl p-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE] resize-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Texto sobre el video (opcional)
              </label>
              <input
                type="text"
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                placeholder="Ej: ¡Mira hasta el final!"
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Hashtags (separados por espacio o coma)
              </label>
              <input
                type="text"
                value={hashtagsRaw}
                onChange={(e) => setHashtagsRaw(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VideoCategory)}
                  className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Privacidad
                </label>
                <button
                  type="button"
                  onClick={() => setIsPrivate((p) => !p)}
                  className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white text-left flex items-center justify-between"
                >
                  <span>{isPrivate ? 'Solo yo (Privado)' : 'Público'}</span>
                  <Check className="w-4 h-4 text-[#25F4EE]" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Música de fondo
              </label>
              <select
                value={musicId}
                onChange={(e) => setMusicId(e.target.value)}
                className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
              >
                {MUSIC_TRACKS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} — {m.artist}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={() => setReadyToPublish(false)}
                className="flex-1 py-3 rounded-xl bg-[#1E1E1E] text-white text-sm font-semibold"
              >
                Volver
              </button>
              <button
                type="submit"
                className="flex-[2] py-3 rounded-xl bg-[#FE2C55] text-white text-sm font-bold hover:opacity-95"
              >
                Publicar en CarsLive
              </button>
            </div>
          </form>
        ) : studioTab === 'camera' ? (
          <div className="relative flex-1 bg-black overflow-hidden flex flex-col justify-between">
            {/* Viewfinder (Split-screen Duet or Fullscreen Camera) */}
            {duetTarget ? (
              <div className="absolute inset-0 grid grid-cols-2">
                <div className="relative h-full overflow-hidden border-r border-white/20">
                  {cameraActive ? (
                    <video
                      ref={videoPreviewRef}
                      autoPlay
                      muted
                      playsInline
                      style={{ filter: selectedFilter.css }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={posterUrl}
                      alt="Tu cámara"
                      style={{ filter: selectedFilter.css }}
                      className="w-full h-full object-cover opacity-85"
                    />
                  )}
                </div>
                <div className="relative h-full overflow-hidden">
                  <img
                    src={duetTarget.video.posterUrl}
                    alt={duetTarget.creator.username}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-16 right-2 px-2 py-1 rounded bg-black/60 text-[10px] font-bold text-[#25F4EE] flex items-center gap-1">
                    <Columns2 className="w-3 h-3" />
                    @{duetTarget.creator.username}
                  </span>
                </div>
              </div>
            ) : cameraActive ? (
              <video
                ref={videoPreviewRef}
                autoPlay
                muted
                playsInline
                style={{ filter: selectedFilter.css }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0">
                <img
                  src={posterUrl}
                  alt="Simulador de estudio"
                  style={{ filter: selectedFilter.css }}
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/60" />
                <div className="absolute top-16 left-4 right-16 bg-black/60 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 text-xs text-zinc-200 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#25F4EE] shrink-0" />
                  <span>Cámara en modo estudio virtual (permite grabar clips al instante).</span>
                </div>
              </div>
            )}

            {/* Text Sticker Preview */}
            {overlayText && (
              <div className="pointer-events-none absolute top-1/3 inset-x-8 z-20 flex justify-center">
                <span className="px-4 py-2 rounded-xl bg-black/75 border border-white/20 text-white font-display font-bold text-sm text-center">
                  {overlayText}
                </span>
              </div>
            )}

            {/* Countdown overlay */}
            {countdown !== null && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40">
                <span className="font-mono-num text-7xl font-extrabold text-[#25F4EE]">
                  {countdown}
                </span>
              </div>
            )}

            {/* Top studio controls */}
            <div className="relative z-20 p-4 flex items-start justify-between">
              <button
                type="button"
                onClick={() => {
                  const idx = MUSIC_TRACKS.findIndex((m) => m.id === musicId);
                  const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length];
                  setMusicId(next.id);
                }}
                className="px-3 py-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Music className="w-3.5 h-3.5 text-[#25F4EE]" />
                <span className="max-w-[160px] truncate">
                  {MUSIC_TRACKS.find((m) => m.id === musicId)?.title}
                </span>
              </button>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                  className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-center text-white"
                  title="Voltear cámara"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSpeedMode((s) => (s === 1 ? 2 : s === 2 ? 0.5 : 1))}
                  className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-center text-white font-mono-num text-[11px] font-bold"
                  title="Velocidad"
                >
                  {speedMode}x
                </button>
                <button
                  type="button"
                  onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
                  className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/15 flex flex-col items-center justify-center text-white text-[10px] font-bold"
                  title="Temporizador"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>{timerSec === 0 ? 'Off' : `${timerSec}s`}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTextInput((s) => !s)}
                  className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center ${
                    showTextInput || overlayText
                      ? 'bg-[#25F4EE] border-[#25F4EE] text-black'
                      : 'bg-black/60 border-white/15 text-white'
                  }`}
                  title="Añadir texto"
                >
                  <Type className="w-4 h-4" />
                </button>
              </div>
            </div>

            {showTextInput && (
              <div className="relative z-20 mx-4 bg-black/80 backdrop-blur-md border border-white/15 rounded-xl p-2.5 flex gap-2">
                <input
                  type="text"
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                  placeholder="Escribe texto sobre el video..."
                  className="flex-1 bg-transparent text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowTextInput(false)}
                  className="text-xs font-bold text-[#25F4EE]"
                >
                  Listo
                </button>
              </div>
            )}

            {/* Bottom Filters + Record button */}
            <div className="relative z-20 p-4 space-y-4 bg-gradient-to-t from-black via-black/70 to-transparent">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      selectedFilter.id === f.id
                        ? 'bg-[#25F4EE] text-black'
                        : 'bg-black/60 text-zinc-200 border border-white/15'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-center gap-4 text-xs font-semibold">
                {([15, 60, 180] as const).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setMaxDuration(dur)}
                    className={maxDuration === dur ? 'text-white underline' : 'text-zinc-400'}
                  >
                    {dur === 180 ? '3m' : `${dur}s`}
                  </button>
                ))}
                {isRecording && (
                  <span className="font-mono-num text-[#FE2C55]">
                    {recordElapsed}s / {maxDuration}s
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : beginRecording}
                  aria-label={isRecording ? 'Detener grabación' : 'Grabar video'}
                  className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center p-1 transition-transform active:scale-95"
                >
                  <div
                    className={`transition-all ${
                      isRecording
                        ? 'w-8 h-8 rounded-md bg-[#FE2C55]'
                        : 'w-full h-full rounded-full bg-[#FE2C55]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        ) : studioTab === 'gallery' ? (
          <div className="flex-1 p-5 overflow-y-auto flex flex-col justify-center space-y-5">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#1E1E1E] border border-white/10 flex items-center justify-center text-[#25F4EE]">
                <Film className="w-8 h-8" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">
                Publica un video real con sonido
              </h2>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                Pega una URL HTTPS de video real (.mp4, .webm, YouTube o Vimeo) y portada opcional para compartirlo en tiempo real con audio en todos los dispositivos.
              </p>
            </div>

            <div className="bg-[#1E1E1E] border border-white/10 rounded-2xl p-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  URL HTTPS del video (MP4 / WebM / YouTube / Vimeo)
                </label>
                <input
                  type="url"
                  value={externalVideoInput}
                  onChange={(e) => {
                    setExternalVideoInput(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  URL HTTPS de portada / miniatura (opcional)
                </label>
                <input
                  type="url"
                  value={externalPosterInput}
                  onChange={(e) => {
                    setExternalPosterInput(e.target.value);
                    setUrlError(null);
                  }}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE]"
                />
              </div>

              {urlError && (
                <p className="text-xs text-[#FE2C55] font-medium">{urlError}</p>
              )}

              <button
                type="button"
                onClick={handleExternalVideoUse}
                className="w-full py-3 rounded-xl bg-[#25F4EE] text-black text-xs font-extrabold hover:opacity-95"
              >
                Usar video HTTPS con audio
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-zinc-500">
              <div className="flex-1 h-px bg-white/10" />
              <span>o desde tu dispositivo</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <label className="cursor-pointer w-full py-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95">
              <Upload className="w-4 h-4" />
              <span>Elegir video MP4 / WebM / MOV</span>
              <input
                type="file"
                accept="video/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <form onSubmit={handleLaunchLive} className="flex-1 p-5 space-y-5 overflow-y-auto">
            <div className="bg-[#1E1E1E] rounded-2xl p-4 border border-white/10 space-y-3">
              <div className="flex items-center gap-2 text-[#25F4EE] text-xs font-bold">
                <Radio className="w-4 h-4" />
                <span>Configuración de transmisión LIVE</span>
              </div>
              <input
                type="text"
                value={liveTitle}
                onChange={(e) => setLiveTitle(e.target.value)}
                placeholder="Título de tu directo (ej: Charla nocturna y PK)"
                className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE]"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                Modo de emisión
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setLiveMode('camera')}
                  className={`p-4 rounded-2xl border text-left transition-colors ${
                    liveMode === 'camera'
                      ? 'bg-[#FE2C55]/15 border-[#FE2C55] text-white'
                      : 'bg-[#1E1E1E] border-white/10 text-zinc-400'
                  }`}
                >
                  <VideoIcon className="w-5 h-5 mb-2 text-[#FE2C55]" />
                  <p className="text-sm font-bold">Cámara</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Frontal o trasera en vivo</p>
                </button>

                <button
                  type="button"
                  onClick={() => setLiveMode('gaming')}
                  className={`p-4 rounded-2xl border text-left transition-colors ${
                    liveMode === 'gaming'
                      ? 'bg-[#25F4EE]/15 border-[#25F4EE] text-white'
                      : 'bg-[#1E1E1E] border-white/10 text-zinc-400'
                  }`}
                >
                  <Gamepad2 className="w-5 h-5 mb-2 text-[#25F4EE]" />
                  <p className="text-sm font-bold">Gaming Móvil</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Captura y categorías gamer</p>
                </button>
              </div>
            </div>

            {liveMode === 'gaming' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Juego que vas a transmitir
                </label>
                <select
                  value={gameCategory}
                  onChange={(e) => setGameCategory(e.target.value)}
                  className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                >
                  {GAMING_CATEGORIES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FE2C55] to-[#25F4EE] text-black font-display font-extrabold text-sm shadow-lg"
            >
              Emitir LIVE ahora
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
