import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Radio, Search } from 'lucide-react';
import { MusicTrack, UserProfile, VideoComment, VideoPost } from '../types';
import { VideoPlayer } from './VideoPlayer';
import { CommentsDrawer } from './CommentsDrawer';
import { ShareSheet } from './ShareSheet';
import { SoundModal } from './SoundModal';

interface FeedViewProps {
  videos: VideoPost[];
  users: UserProfile[];
  comments: VideoComment[];
  currentUser: UserProfile | null;
  likedVideoIds: string[];
  savedVideoIds: string[];
  repostedVideoIds: string[];
  notInterestedVideoIds: string[];
  followingUserIds: string[];
  initialVideoId?: string | null;
  onClearInitialVideo: () => void;
  onToggleLike: (videoId: string) => void;
  onToggleSave: (videoId: string) => void;
  onToggleRepost: (videoId: string) => void;
  onMarkNotInterested: (videoId: string) => void;
  onShare: (videoId: string) => void;
  onSendVideoToFriend: (friendId: string, video: VideoPost, creator: UserProfile) => void;
  onStartDuet: (video: VideoPost, creator: UserProfile) => void;
  onUseSound: (trackId: string) => void;
  onToggleFollow: (userId: string) => void;
  onAddComment: (videoId: string, text: string, parentId?: string) => void;
  onToggleCommentLike: (commentId: string) => void;
  onOpenProfile: (userId: string) => void;
  onOpenExploreSearch: (hashtag?: string) => void;
  onOpenLiveDirectory: () => void;
  onRequireAuth: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({
  videos,
  users,
  comments,
  currentUser,
  likedVideoIds,
  savedVideoIds,
  repostedVideoIds,
  notInterestedVideoIds,
  followingUserIds,
  initialVideoId,
  onClearInitialVideo,
  onToggleLike,
  onToggleSave,
  onToggleRepost,
  onMarkNotInterested,
  onShare,
  onSendVideoToFriend,
  onStartDuet,
  onUseSound,
  onToggleFollow,
  onAddComment,
  onToggleCommentLike,
  onOpenProfile,
  onOpenExploreSearch,
  onOpenLiveDirectory,
  onRequireAuth,
}) => {
  const [feedMode, setFeedMode] = useState<'friends' | 'following' | 'foryou'>('foryou');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [clearDisplay, setClearDisplay] = useState(false);

  const [commentsVideoId, setCommentsVideoId] = useState<string | null>(null);
  const [shareVideoId, setShareVideoId] = useState<string | null>(null);
  const [soundModalTrack, setSoundModalTrack] = useState<MusicTrack | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const visibleVideos = videos.filter((v) => {
    if (v.isPrivate && v.creatorId !== currentUser?.id) return false;
    if (notInterestedVideoIds.includes(v.id)) return false;
    if (feedMode === 'following') {
      return followingUserIds.includes(v.creatorId) || v.creatorId === currentUser?.id;
    }
    if (feedMode === 'friends') {
      return followingUserIds.includes(v.creatorId);
    }
    return true;
  });

  useEffect(() => {
    if (!initialVideoId) return;
    const idx = visibleVideos.findIndex((v) => v.id === initialVideoId);
    if (idx >= 0 && containerRef.current) {
      setActiveIndex(idx);
      containerRef.current.scrollTo({
        top: idx * containerRef.current.clientHeight,
        behavior: 'auto',
      });
    }
    onClearInitialVideo();
  }, [initialVideoId, visibleVideos, onClearInitialVideo]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < visibleVideos.length) {
      setActiveIndex(idx);
    }
  };

  const scrollToIndex = (idx: number) => {
    const el = containerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(visibleVideos.length - 1, idx));
    setActiveIndex(clamped);
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
  };

  const activeComments = comments.filter((c) => c.videoId === commentsVideoId);
  const shareVideo = videos.find((v) => v.id === shareVideoId) || null;
  const shareCreator = shareVideo
    ? users.find((u) => u.id === shareVideo.creatorId) || users[0]
    : null;

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-black">
      {/* Centered 9:16 Video Frame (Borderless TikTok Style) */}
      <div className="relative w-full h-full md:max-w-[430px] overflow-hidden bg-black">
        {/* Top Floating Header Overlay (TikTok layout) */}
        {!clearDisplay && (
          <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-3 pt-3 pb-2 pointer-events-none">
            <button
              type="button"
              onClick={onOpenLiveDirectory}
              className="pointer-events-auto min-h-[38px] px-2.5 rounded-xl bg-black/50 backdrop-blur-md border border-[#FE2C55]/60 text-white text-xs font-bold flex items-center gap-1 hover:bg-[#FE2C55] transition-colors whitespace-nowrap shrink-0"
            >
              <Radio className="w-3.5 h-3.5 text-[#FE2C55]" />
              <span>LIVE</span>
            </button>

            {/* Amigos | Siguiendo | Para ti */}
            <div className="pointer-events-auto flex items-center gap-4">
              {(
                [
                  { id: 'friends', label: 'Amigos' },
                  { id: 'following', label: 'Siguiendo' },
                  { id: 'foryou', label: 'Para ti' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFeedMode(tab.id);
                    setActiveIndex(0);
                  }}
                  className={`relative py-2 text-[13px] font-display font-bold transition-colors whitespace-nowrap ${
                    feedMode === tab.id ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                  {feedMode === tab.id && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-white" />
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onOpenExploreSearch()}
              aria-label="Buscar en CarsLive"
              className="pointer-events-auto min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full bg-black/40 backdrop-blur-md text-white hover:bg-white/15 transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Snap Vertical Scroll Container */}
        {visibleVideos.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center px-8 text-center">
            <p className="font-display text-lg font-bold text-white">
              {feedMode === 'friends'
                ? 'Aún no tienes amigos agregados'
                : 'Aún no sigues a ningún creador'}
            </p>
            <p className="text-sm text-zinc-400 mt-2">
              Explora "Para ti" y sigue a tus creadores favoritos para ver sus nuevos videos aquí.
            </p>
            <button
              type="button"
              onClick={() => setFeedMode('foryou')}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[#FE2C55] text-white text-sm font-semibold"
            >
              Ir a Para ti
            </button>
          </div>
        ) : (
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
          >
            {visibleVideos.map((video, idx) => {
              const creator = users.find((u) => u.id === video.creatorId) || users[0];
              const isLiked = likedVideoIds.includes(video.id);
              const isSaved = savedVideoIds.includes(video.id);
              const isFollowing = followingUserIds.includes(creator.id);
              const isSelf = currentUser?.id === creator.id;

              return (
                <div key={video.id} className="w-full h-full snap-start shrink-0">
                  <VideoPlayer
                    video={video}
                    creator={creator}
                    isActive={idx === activeIndex}
                    isMuted={isMuted}
                    playbackSpeed={playbackSpeed}
                    clearDisplay={clearDisplay}
                    onToggleClearDisplay={() => setClearDisplay((c) => !c)}
                    onToggleMute={() => setIsMuted((m) => !m)}
                    onUnmute={() => setIsMuted(false)}
                    isLiked={isLiked}
                    isSaved={isSaved}
                    isFollowing={isFollowing}
                    isSelf={isSelf}
                    onLike={() => onToggleLike(video.id)}
                    onDoubleTapLike={() => {
                      if (!isLiked) onToggleLike(video.id);
                    }}
                    onSave={() => onToggleSave(video.id)}
                    onOpenShare={() => setShareVideoId(video.id)}
                    onFollow={() => {
                      if (!currentUser) {
                        onRequireAuth();
                        return;
                      }
                      onToggleFollow(creator.id);
                    }}
                    onOpenComments={() => setCommentsVideoId(video.id)}
                    onOpenProfile={onOpenProfile}
                    onOpenSound={(track) => setSoundModalTrack(track)}
                    onClickHashtag={(tag) => onOpenExploreSearch(tag)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Up/Down Quick Controls */}
      {visibleVideos.length > 1 && (
        <div className="hidden md:flex flex-col gap-2 ml-4">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Video anterior"
            className="w-11 h-11 rounded-full bg-[#121212] border border-white/10 text-white disabled:opacity-30 hover:bg-[#1E1E1E] flex items-center justify-center transition-colors"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex === visibleVideos.length - 1}
            aria-label="Siguiente video"
            className="w-11 h-11 rounded-full bg-[#121212] border border-white/10 text-white disabled:opacity-30 hover:bg-[#1E1E1E] flex items-center justify-center transition-colors"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Comments Slide-up Drawer */}
      <CommentsDrawer
        isOpen={commentsVideoId !== null}
        onClose={() => setCommentsVideoId(null)}
        comments={activeComments}
        currentUser={currentUser}
        onAddComment={(txt, parentId) => {
          if (commentsVideoId) onAddComment(commentsVideoId, txt, parentId);
        }}
        onToggleCommentLike={onToggleCommentLike}
        onOpenProfile={onOpenProfile}
        onRequireAuth={onRequireAuth}
      />

      {/* TikTok Share Sheet */}
      <ShareSheet
        isOpen={shareVideoId !== null}
        onClose={() => setShareVideoId(null)}
        video={shareVideo}
        creator={shareCreator}
        users={users}
        currentUser={currentUser}
        isReposted={shareVideo ? repostedVideoIds.includes(shareVideo.id) : false}
        playbackSpeed={playbackSpeed}
        clearDisplay={clearDisplay}
        onToggleRepost={() => {
          if (!currentUser) {
            onRequireAuth();
            return;
          }
          if (shareVideo) onToggleRepost(shareVideo.id);
        }}
        onSendToFriend={(friendId) => {
          if (!currentUser) {
            onRequireAuth();
            return;
          }
          if (shareVideo && shareCreator) {
            onSendVideoToFriend(friendId, shareVideo, shareCreator);
          }
        }}
        onCopyLink={() => {
          if (shareVideo && shareCreator) {
            onShare(shareVideo.id);
            if (navigator.clipboard) {
              navigator.clipboard
                .writeText(`https://carslive.app/@${shareCreator.username}/video/${shareVideo.id}`)
                .catch(() => {});
            }
          }
        }}
        onStartDuet={(vid, cr) => {
          if (!currentUser) {
            onRequireAuth();
            return;
          }
          onStartDuet(vid, cr);
        }}
        onChangeSpeed={(sp) => setPlaybackSpeed(sp)}
        onToggleClearDisplay={() => setClearDisplay((c) => !c)}
        onNotInterested={() => {
          if (shareVideo) onMarkNotInterested(shareVideo.id);
        }}
      />

      {/* TikTok Sound Page Modal */}
      <SoundModal
        track={soundModalTrack}
        videos={videos}
        onClose={() => setSoundModalTrack(null)}
        onUseSound={(trackId) => {
          if (!currentUser) {
            onRequireAuth();
            return;
          }
          onUseSound(trackId);
        }}
        onSelectVideo={(vidId) => {
          const idx = visibleVideos.findIndex((v) => v.id === vidId);
          if (idx >= 0) scrollToIndex(idx);
        }}
      />
    </div>
  );
};
