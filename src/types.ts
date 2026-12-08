export type NavTab = 'feed' | 'explore' | 'create' | 'inbox' | 'profile';

export type VideoCategory = 'Vlogs' | 'Música' | 'Comedia' | 'Gaming' | 'Cocina' | 'Deportes';

export type AuthProvider = 'phone' | 'google' | 'facebook' | 'email';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  style: 'tokyo-lofi' | 'synth-wave' | 'urban-rooftop' | 'kitchen-jazz' | 'esports-pulse' | 'founder-anthem';
  coverColor: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  coverUrl?: string;
  bio: string;
  website?: string;
  countryCode: string;
  countryName: string;
  hideLocation?: boolean;
  countryLocked: boolean;
  verified?: 'none' | 'cyan' | 'gold';
  isVerified?: boolean;
  role?: 'user' | 'founder';
  founderRank?: number | null;
  badgeLabel?: string;
  founderBadge?: string; // e.g. '#1 Fundador'
  donorLevel: number; // 1 to 60
  donorXp: number;
  coins: number;
  creatorEarningsCoins: number; // 90% share from gifts received
  followersCount: number;
  followingCount: number;
  totalLikes: number;
  authProvider: AuthProvider;
  emailOrPhone: string;
  birthYear: number;
  createdAt: number;
  lastNameChangeAt?: number;
  lastUsernameChangeAt?: number;
}

export interface VideoComment {
  id: string;
  videoId: string;
  parentId?: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  donorLevel: number;
  verified?: 'none' | 'cyan' | 'gold';
  founderBadge?: string;
  text: string;
  likes: number;
  likedByMe?: boolean;
  pinned?: boolean;
  creatorLiked?: boolean;
  createdAt: number;
}

export interface VideoPost {
  id: string;
  creatorId: string;
  creatorDisplayName?: string;
  creatorUsername?: string;
  creatorAvatarUrl?: string;
  caption: string;
  hashtags: string[];
  category: VideoCategory;
  musicId: string;
  posterUrl: string;
  videoUrl?: string; // HTTPS MP4/WebM/YouTube/Vimeo or local ObjectURL
  duetPosterUrl?: string; // Split-screen duet original media
  duetUsername?: string;
  overlayText?: string;
  filterCss?: string;
  durationSec: number;
  likesCount: number;
  commentsCount: number;
  savesCount: number;
  sharesCount: number;
  repostsCount?: number;
  viewsCount: number;
  pinned?: boolean;
  isPrivate: boolean;
  createdAt: number;
}

export interface VirtualGift {
  id: string;
  name: string;
  icon: string;
  coins: number;
  tier: 'common' | 'rare' | 'epic' | 'legendary';
  accentColor: string;
}

export interface LiveChatMessage {
  id: string;
  streamId: string;
  userId: string;
  displayName: string;
  username: string;
  donorLevel: number;
  verified?: 'none' | 'cyan' | 'gold';
  founderBadge?: string;
  type?: 'chat' | 'gift' | 'founder_enter';
  text: string;
  giftInfo?: {
    giftName: string;
    giftIcon: string;
    coins: number;
  };
  createdAt: number;
}

export interface LiveStream {
  id: string;
  hostId: string;
  hostDisplayName?: string;
  hostUsername?: string;
  hostAvatarUrl?: string;
  hostVerified?: 'none' | 'cyan' | 'gold';
  hostDonorLevel?: number;
  isRemote?: boolean;
  title: string;
  mode: 'camera' | 'gaming';
  gameCategory?: string;
  coverUrl: string;
  viewersCount: number;
  likesCount: number;
  musicId: string;
  isPkActive: boolean;
  pkOpponentId?: string;
  pkHostScore: number;
  pkOpponentScore: number;
  pkTimeLeftSec: number;
  pkMultiplier: 1 | 2 | 3;
  pkPendingInviteFrom?: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  type: 'follow' | 'like' | 'comment' | 'mention' | 'gift';
  actorId: string;
  actorName: string;
  actorUsername: string;
  actorAvatar: string;
  actorLevel: number;
  targetVideoId?: string;
  text: string;
  read: boolean;
  createdAt: number;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  text: string;
  createdAt: number;
}

export interface ChatThread {
  id: string;
  participantId: string;
  online: boolean;
  unreadCount: number;
  lastMessageAt: number;
}

export interface CoinTransaction {
  id: string;
  type: 'purchase' | 'gift_sent' | 'gift_received' | 'withdrawal';
  coinsDelta: number;
  usdAmount?: number;
  method?: 'Tarjeta' | 'PayPal';
  description: string;
  createdAt: number;
}
