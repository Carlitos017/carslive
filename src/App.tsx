import React, { useState } from 'react';
import {
  Coins,
  Compass,
  Home,
  MessageSquare,
  Plus,
  Radio,
  User,
} from 'lucide-react';
import { NavTab, UserProfile, VideoPost } from './types';
import { useAppStore } from './store/useAppStore';
import { FeedView } from './components/FeedView';
import { ExploreView } from './components/ExploreView';
import { CreateModal } from './components/CreateModal';
import { InboxView } from './components/InboxView';
import { ProfileView } from './components/ProfileView';
import { LiveView } from './components/LiveView';
import { WalletModal } from './components/WalletModal';
import { AuthModal } from './components/AuthModal';
import { LevelBadge, VerifiedBadge } from './components/LevelBadge';

export default function App() {
  const store = useAppStore();
  const { state, currentUser } = store;

  const [activeTab, setActiveTab] = useState<NavTab>('feed');
  const [showLiveView, setShowLiveView] = useState(false);
  const [selectedLiveId, setSelectedLiveId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  const [exploreQuery, setExploreQuery] = useState('');
  const [feedJumpVideoId, setFeedJumpVideoId] = useState<string | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [createMusicId, setCreateMusicId] = useState<string | null>(null);
  const [duetTarget, setDuetTarget] = useState<{
    video: VideoPost;
    creator: UserProfile;
  } | null>(null);

  const unreadInboxCount =
    state.notifications.filter((n) => !n.read).length +
    state.threads.reduce((acc, t) => acc + t.unreadCount, 0);

  const handleNavigateTab = (tab: NavTab) => {
    if (tab === 'create') {
      setDuetTarget(null);
      setCreateMusicId(null);
      setCreateOpen(true);
      return;
    }
    setShowLiveView(false);
    if (tab === 'profile') {
      setInspectedUserId(null);
    }
    setActiveTab(tab);
  };

  const handleOpenProfile = (userId: string) => {
    setShowLiveView(false);
    setInspectedUserId(userId);
    setActiveTab('profile');
  };

  const handleOpenExploreSearch = (hashtag?: string) => {
    setShowLiveView(false);
    setExploreQuery(hashtag ? `#${hashtag}` : '');
    setActiveTab('explore');
  };

  const handleSelectVideoFromGrid = (videoId: string) => {
    setShowLiveView(false);
    setFeedJumpVideoId(videoId);
    setActiveTab('feed');
  };

  const handleOpenMessage = (userId: string) => {
    const threadId = store.openOrCreateThread(userId);
    setActiveThreadId(threadId);
    setShowLiveView(false);
    setActiveTab('inbox');
  };

  const handleSendVideoToFriend = (
    friendId: string,
    video: VideoPost,
    creator: UserProfile
  ) => {
    const threadId = store.openOrCreateThread(friendId);
    store.sendDirectMessage(
      threadId,
      `Te compartí el video de @${creator.username}: "${video.caption.slice(0, 60)}..."`
    );
    store.incrementShareVideo(video.id);
  };

  const profileToDisplay = inspectedUserId
    ? store.getUserById(inspectedUserId) || null
    : currentUser;

  const recommendedCreators = state.users.filter((u) => u.id !== currentUser?.id).slice(0, 5);

  return (
    <div className="w-full h-[100dvh] bg-black text-white flex overflow-hidden">
      {/* Desktop Left Navigation Rail (TikTok Web Layout) */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col justify-between bg-[#090909] border-r border-white/10 p-5 overflow-y-auto no-scrollbar">
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => handleNavigateTab('feed')}
            className="flex items-center gap-2 text-left"
          >
            <span className="font-display text-2xl font-extrabold tracking-tight text-white">
              Cars<span className="text-[#FE2C55]">Live</span>
            </span>
          </button>

          <nav className="space-y-1">
            <button
              type="button"
              onClick={() => handleNavigateTab('feed')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                !showLiveView && activeTab === 'feed'
                  ? 'bg-[#1E1E1E] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-[#121212]'
              }`}
            >
              <Home className="w-5 h-5" />
              <span>Para ti</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigateTab('explore')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                !showLiveView && activeTab === 'explore'
                  ? 'bg-[#1E1E1E] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-[#121212]'
              }`}
            >
              <Compass className="w-5 h-5" />
              <span>Explorar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowLiveView(true);
                setSelectedLiveId(null);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                showLiveView
                  ? 'bg-[#FE2C55]/15 text-[#FE2C55]'
                  : 'text-zinc-400 hover:text-white hover:bg-[#121212]'
              }`}
            >
              <Radio className="w-5 h-5" />
              <span>LIVE</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavigateTab('inbox')}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                !showLiveView && activeTab === 'inbox'
                  ? 'bg-[#1E1E1E] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-[#121212]'
              }`}
            >
              <span className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5" />
                <span>Bandeja</span>
              </span>
              {currentUser && unreadInboxCount > 0 && (
                <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FE2C55] text-white">
                  {unreadInboxCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNavigateTab('profile')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                !showLiveView && activeTab === 'profile'
                  ? 'bg-[#1E1E1E] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-[#121212]'
              }`}
            >
              <User className="w-5 h-5" />
              <span>Perfil</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => {
              setDuetTarget(null);
              setCreateMusicId(null);
              setCreateOpen(true);
            }}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#25F4EE] via-white to-[#FE2C55] p-[1.5px]"
          >
            <div className="w-full h-full bg-black rounded-[10px] py-2 flex items-center justify-center gap-2 text-sm font-bold text-white hover:bg-[#121212] transition-colors">
              <Plus className="w-4 h-4 text-[#25F4EE]" />
              <span>Subir o LIVE</span>
            </div>
          </button>

          {/* TikTok Sidebar Recommended Accounts */}
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <p className="text-[11px] font-semibold text-zinc-400 px-1">
              Cuentas recomendadas
            </p>
            <div className="space-y-1">
              {recommendedCreators.map((creator) => (
                <button
                  key={creator.id}
                  type="button"
                  onClick={() => handleOpenProfile(creator.id)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#121212] text-left transition-colors"
                >
                  <div
                    className={`w-8 h-8 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0 border ${
                      creator.verified === 'gold' ? 'border-[#FFD700]' : 'border-white/10'
                    }`}
                  >
                    <img
                      src={creator.avatarUrl}
                      alt={creator.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-white truncate">
                        {creator.username}
                      </span>
                      <VerifiedBadge verified={creator.verified} size="xs" />
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate">{creator.displayName}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Account & Wallet Box */}
        <div className="space-y-3 pt-4 border-t border-white/10 mt-4">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() => setWalletOpen(true)}
                className="w-full p-3 rounded-xl bg-[#121212] border border-white/10 hover:border-[#FFD700]/40 flex items-center justify-between text-xs"
              >
                <span className="flex items-center gap-2 font-semibold text-zinc-300">
                  <Coins className="w-4 h-4 text-[#FFD700]" />
                  <span>Billetera</span>
                </span>
                <span className="font-mono-num font-bold text-[#FFD700]">
                  {currentUser.coins.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleNavigateTab('profile')}
                className="w-full flex items-center gap-2.5 text-left"
              >
                <div className="w-9 h-9 rounded-full bg-[#1E1E1E] overflow-hidden flex items-center justify-center shrink-0 border border-white/15">
                  {currentUser.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-bold text-xs">
                      {currentUser.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">
                    {currentUser.displayName}
                  </p>
                  <div className="flex items-center gap-1 mt-0.5">
                    <LevelBadge level={currentUser.donorLevel} size="xs" />
                  </div>
                </div>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="w-full py-3 rounded-xl bg-[#FE2C55] text-white text-xs font-bold hover:opacity-95"
            >
              Iniciar sesión / Registro
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Stage */}
      <main className="flex-1 h-full relative overflow-hidden">
        {showLiveView ? (
          <LiveView
            lives={state.lives}
            users={state.users}
            liveMessages={state.liveMessages}
            currentUser={currentUser}
            followingUserIds={state.followingUserIds}
            selectedStreamId={selectedLiveId}
            onSelectStream={(id) => setSelectedLiveId(id)}
            onToggleFollow={store.toggleFollow}
            onTapLike={store.tapLiveLike}
            onSendMessage={store.sendLiveMessage}
            onSubscribeStreamChat={store.subscribeStreamChat}
            onAnnounceFounderEntry={store.announceFounderLiveEntry}
            onSendGift={store.sendLiveGift}
            onUpdatePkState={store.updatePkState}
            onOpenProfile={handleOpenProfile}
            onOpenWallet={() => setWalletOpen(true)}
            onRequireAuth={() => setAuthOpen(true)}
            onOpenCreateLive={() => {
              setDuetTarget(null);
              setCreateMusicId(null);
              setCreateOpen(true);
            }}
          />
        ) : activeTab === 'feed' ? (
          <FeedView
            videos={state.videos}
            users={state.users}
            comments={state.comments}
            currentUser={currentUser}
            likedVideoIds={state.likedVideoIds}
            savedVideoIds={state.savedVideoIds}
            repostedVideoIds={state.repostedVideoIds || []}
            notInterestedVideoIds={state.notInterestedVideoIds || []}
            followingUserIds={state.followingUserIds}
            initialVideoId={feedJumpVideoId}
            onClearInitialVideo={() => setFeedJumpVideoId(null)}
            onToggleLike={store.toggleLikeVideo}
            onToggleSave={store.toggleSaveVideo}
            onToggleRepost={store.toggleRepostVideo}
            onMarkNotInterested={store.markNotInterested}
            onShare={store.incrementShareVideo}
            onSendVideoToFriend={handleSendVideoToFriend}
            onStartDuet={(video, creator) => {
              setDuetTarget({ video, creator });
              setCreateMusicId(video.musicId);
              setCreateOpen(true);
            }}
            onUseSound={(trackId) => {
              setDuetTarget(null);
              setCreateMusicId(trackId);
              setCreateOpen(true);
            }}
            onToggleFollow={store.toggleFollow}
            onAddComment={store.addComment}
            onToggleCommentLike={store.toggleCommentLike}
            onOpenProfile={handleOpenProfile}
            onOpenExploreSearch={handleOpenExploreSearch}
            onOpenLiveDirectory={() => {
              setSelectedLiveId(null);
              setShowLiveView(true);
            }}
            onRequireAuth={() => setAuthOpen(true)}
          />
        ) : activeTab === 'explore' ? (
          <ExploreView
            videos={state.videos}
            users={state.users}
            initialQuery={exploreQuery}
            onSelectVideo={handleSelectVideoFromGrid}
            onOpenProfile={handleOpenProfile}
          />
        ) : activeTab === 'inbox' ? (
          <InboxView
            currentUser={currentUser}
            users={state.users}
            notifications={state.notifications}
            threads={state.threads}
            directMessages={state.directMessages}
            activeThreadId={activeThreadId}
            onSelectThread={setActiveThreadId}
            onSendMessage={store.sendDirectMessage}
            onMarkAllRead={store.markNotificationsRead}
            onOpenProfile={handleOpenProfile}
            onRequireAuth={() => setAuthOpen(true)}
          />
        ) : (
          <ProfileView
            profileUser={profileToDisplay}
            currentUser={currentUser}
            videos={state.videos}
            savedVideoIds={state.savedVideoIds}
            likedVideoIds={state.likedVideoIds}
            repostedVideoIds={state.repostedVideoIds || []}
            isFollowing={
              profileToDisplay ? state.followingUserIds.includes(profileToDisplay.id) : false
            }
            canGoBack={inspectedUserId !== null}
            onGoBack={() => setInspectedUserId(null)}
            onToggleFollow={store.toggleFollow}
            onOpenMessage={handleOpenMessage}
            onOpenWallet={() => setWalletOpen(true)}
            onOpenAuth={() => setAuthOpen(true)}
            onLogout={store.logout}
            onUpdateProfile={store.updateProfile}
            onRequestVerification={store.requestVerification}
            onSelectVideo={handleSelectVideoFromGrid}
          />
        )}
      </main>

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-black/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center pb-safe">
        <button
          type="button"
          onClick={() => handleNavigateTab('feed')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            !showLiveView && activeTab === 'feed' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium">Inicio</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavigateTab('explore')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            !showLiveView && activeTab === 'explore' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-medium">Explorar</span>
        </button>

        {/* Central TikTok-style + Button */}
        <div className="flex items-center justify-center h-full">
          <button
            type="button"
            onClick={() => {
              setDuetTarget(null);
              setCreateMusicId(null);
              setCreateOpen(true);
            }}
            aria-label="Crear video o emitir LIVE"
            className="relative w-12 h-8 flex items-center justify-center active:scale-95 transition-transform"
          >
            <span className="absolute left-0 w-9 h-8 rounded-lg bg-[#25F4EE]" />
            <span className="absolute right-0 w-9 h-8 rounded-lg bg-[#FE2C55]" />
            <span className="relative z-10 w-10 h-8 rounded-lg bg-white text-black flex items-center justify-center">
              <Plus className="w-5 h-5 stroke-[2.75]" />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleNavigateTab('inbox')}
          className={`relative flex flex-col items-center justify-center gap-0.5 h-full ${
            !showLiveView && activeTab === 'inbox' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[10px] font-medium">Bandeja</span>
          {currentUser && unreadInboxCount > 0 && (
            <span className="absolute top-2 right-4 px-1.5 rounded-full bg-[#FE2C55] text-white font-mono-num text-[9px] font-bold">
              {unreadInboxCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => handleNavigateTab('profile')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full ${
            !showLiveView && activeTab === 'profile' ? 'text-white' : 'text-zinc-500'
          }`}
        >
          <User className="w-5 h-5" />
          <span className="text-[10px] font-medium">Perfil</span>
        </button>
      </nav>

      {/* Modals */}
      <CreateModal
        isOpen={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setDuetTarget(null);
          setCreateMusicId(null);
        }}
        currentUser={currentUser}
        initialMusicId={createMusicId}
        duetTarget={duetTarget}
        onRequireAuth={() => {
          setCreateOpen(false);
          setAuthOpen(true);
        }}
        onPublishVideo={(payload) => {
          const created = store.publishVideo(payload);
          if (created) {
            setFeedJumpVideoId(created.id);
            setShowLiveView(false);
            setActiveTab('feed');
          }
        }}
        onStartLive={(payload) => {
          const createdLive = store.startLiveBroadcast(payload);
          if (createdLive) {
            setSelectedLiveId(createdLive.id);
            setShowLiveView(true);
          }
        }}
      />

      <WalletModal
        isOpen={walletOpen}
        onClose={() => setWalletOpen(false)}
        currentUser={currentUser}
        transactions={state.transactions}
        onPurchaseCoins={store.purchaseCoins}
        onWithdrawEarnings={store.withdrawCreatorEarnings}
        onRequireAuth={() => setAuthOpen(true)}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onRegister={store.registerAccount}
        onLogin={store.loginWithIdentifier}
        onGoogleSignIn={store.signInWithGoogle}
      />
    </div>
  );
}
