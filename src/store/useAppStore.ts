import { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  AuthProvider,
  ChatThread,
  CoinTransaction,
  DirectMessage,
  LiveChatMessage,
  LiveStream,
  NotificationItem,
  UserProfile,
  VideoCategory,
  VideoComment,
  VideoPost,
} from '../types';
import {
  BLOCKED_COUNTRY_CODES,
  calculateLevelFromXp,
  GLOBAL_COUNTRIES,
  INITIAL_COMMENTS,
  INITIAL_DMS,
  INITIAL_LIVE_MESSAGES,
  INITIAL_LIVES,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
  INITIAL_USERS,
  INITIAL_VIDEOS,
  VIRTUAL_GIFTS,
} from '../data/seedData';
import { audioEngine } from '../utils/audioEngine';
import { auth, googleProvider } from '../firebase';
import {
  ensureFirestoreUserProfile,
  isBlockedRegion,
  isFounderAccount,
  mapRealtimeUserToProfile,
  publishVideoRealtime,
  purchaseCoinsRealtime,
  sendGiftRealtime,
  sendLiveMessageRealtime,
  startLiveRealtime,
  subscribeLiveMessagesRealtime,
  subscribeLivesRealtime,
  subscribeUserRealtime,
  subscribeVideosRealtime,
  tapLiveLikeRealtime,
  updateLivePkRealtime,
  updateUserProfileRealtime,
} from '../realtime/carsliveRealtime';

const STORAGE_KEY = 'carslive_state_v2';

export interface PersistedState {
  users: UserProfile[];
  currentUserId: string | null;
  videos: VideoPost[];
  comments: VideoComment[];
  likedVideoIds: string[];
  savedVideoIds: string[];
  repostedVideoIds: string[];
  notInterestedVideoIds: string[];
  followingUserIds: string[];
  lives: LiveStream[];
  liveMessages: LiveChatMessage[];
  notifications: NotificationItem[];
  threads: ChatThread[];
  directMessages: DirectMessage[];
  transactions: CoinTransaction[];
}

function loadInitialState(): PersistedState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.videos)) {
          const founderSeed = INITIAL_USERS[0];
          const hasFounder = parsed.users.some((u) => u.id === 'user-founder');
          parsed.users = hasFounder
            ? parsed.users.map((u) => (u.id === 'user-founder' ? { ...u, ...founderSeed } : u))
            : [founderSeed, ...parsed.users];
          return parsed;
        }
      }
    } catch {
      // Fall back to seed data
    }
  }

  return {
    users: INITIAL_USERS,
    currentUserId: null,
    videos: INITIAL_VIDEOS,
    comments: INITIAL_COMMENTS,
    likedVideoIds: [],
    savedVideoIds: [],
    repostedVideoIds: [],
    notInterestedVideoIds: [],
    followingUserIds: ['user-founder'],
    lives: INITIAL_LIVES,
    liveMessages: INITIAL_LIVE_MESSAGES,
    notifications: INITIAL_NOTIFICATIONS,
    threads: INITIAL_THREADS,
    directMessages: INITIAL_DMS,
    transactions: [],
  };
}

export function useAppStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Persist local UI state
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Realtime Firestore User Subscription
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = subscribeUserRealtime(firebaseUser.uid, firebaseUser.email, (userDoc) => {
      const mapped = mapRealtimeUserToProfile(firebaseUser.uid, firebaseUser.email, userDoc);
      setState((prev) => {
        const exists = prev.users.some((u) => u.id === mapped.id);
        const nextUsers = exists
          ? prev.users.map((u) => (u.id === mapped.id ? { ...u, ...mapped } : u))
          : [mapped, ...prev.users];
        return {
          ...prev,
          users: nextUsers,
          currentUserId: mapped.id,
        };
      });
    });
    return unsub;
  }, [authReady, firebaseUser?.uid, firebaseUser?.email]);

  // Realtime Firestore Videos Subscription (also synthesizes remote creators)
  useEffect(() => {
    if (!authReady) return;
    const unsub = subscribeVideosRealtime((remoteVideos) => {
      if (remoteVideos.length === 0) return;
      setState((prev) => {
        const remoteMap = new Map(remoteVideos.map((v) => [v.id, v]));
        const localOnly = prev.videos.filter((v) => !remoteMap.has(v.id));
        const merged = [...remoteVideos, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);

        const existingUserIds = new Set(prev.users.map((u) => u.id));
        const addedCreators: UserProfile[] = [];
        for (const vid of remoteVideos) {
          if (vid.creatorId && !existingUserIds.has(vid.creatorId)) {
            existingUserIds.add(vid.creatorId);
            addedCreators.push({
              id: vid.creatorId,
              displayName: vid.creatorDisplayName || 'Creador CarsLive',
              username: vid.creatorUsername || `user_${vid.creatorId.slice(0, 6)}`,
              avatarUrl: vid.creatorAvatarUrl || '',
              bio: 'Creador en CarsLive.',
              countryCode: 'GLOBAL',
              countryName: '',
              countryLocked: true,
              verified: 'none',
              isVerified: false,
              role: 'user',
              founderRank: null,
              badgeLabel: '',
              donorLevel: 1,
              donorXp: 0,
              coins: 0,
              creatorEarningsCoins: 0,
              followersCount: 0,
              followingCount: 0,
              totalLikes: 0,
              authProvider: 'google',
              emailOrPhone: '',
              birthYear: 2000,
              createdAt: vid.createdAt,
            });
          }
        }

        return {
          ...prev,
          users: addedCreators.length > 0 ? [...prev.users, ...addedCreators] : prev.users,
          videos: merged,
        };
      });
    });
    return unsub;
  }, [authReady]);

  // Realtime Firestore Lives Subscription (also synthesizes remote hosts)
  useEffect(() => {
    if (!authReady) return;
    const unsub = subscribeLivesRealtime((remoteLives) => {
      if (remoteLives.length === 0) return;
      setState((prev) => {
        const remoteMap = new Map(remoteLives.map((l) => [l.id, l]));
        const localOnly = prev.lives.filter((l) => !remoteMap.has(l.id));
        const merged = [...remoteLives, ...localOnly].sort((a, b) => b.createdAt - a.createdAt);

        const existingUserIds = new Set(prev.users.map((u) => u.id));
        const addedHosts: UserProfile[] = [];
        for (const live of remoteLives) {
          if (live.hostId && !existingUserIds.has(live.hostId)) {
            existingUserIds.add(live.hostId);
            const isGoldHost = live.hostVerified === 'gold';
            addedHosts.push({
              id: live.hostId,
              displayName: live.hostDisplayName || 'Creador en Vivo',
              username: live.hostUsername || `live_${live.hostId.slice(0, 6)}`,
              avatarUrl: live.hostAvatarUrl || live.coverUrl || '',
              bio: 'Transmitiendo en vivo en CarsLive.',
              countryCode: 'GLOBAL',
              countryName: '',
              countryLocked: true,
              verified: live.hostVerified || 'none',
              isVerified: live.hostVerified === 'cyan' || isGoldHost,
              role: isGoldHost ? 'founder' : 'user',
              founderRank: isGoldHost ? 1 : null,
              badgeLabel: isGoldHost ? '#1 Fundador' : '',
              founderBadge: isGoldHost ? '#1 Fundador' : undefined,
              donorLevel: live.hostDonorLevel || 1,
              donorXp: 0,
              coins: 0,
              creatorEarningsCoins: 0,
              followersCount: 0,
              followingCount: 0,
              totalLikes: 0,
              authProvider: 'google',
              emailOrPhone: '',
              birthYear: 2000,
              createdAt: live.createdAt,
            });
          }
        }

        return {
          ...prev,
          users: addedHosts.length > 0 ? [...prev.users, ...addedHosts] : prev.users,
          lives: merged,
        };
      });
    });
    return unsub;
  }, [authReady]);

  const currentUser = state.users.find((u) => u.id === state.currentUserId) || null;

  const getUserById = useCallback(
    (id: string) => state.users.find((u) => u.id === id),
    [state.users]
  );

  const signInWithGoogle = useCallback(
    async (opts?: {
      countryCode?: string;
      birthYear?: number;
    }): Promise<{ ok: boolean; error?: string; blockedRegion?: string }> => {
      const countryCode = opts?.countryCode || 'ES';
      const birthYear = opts?.birthYear || 2000;

      if (isBlockedRegion(countryCode, '')) {
        const country = GLOBAL_COUNTRIES.find((c) => c.code === countryCode);
        return {
          ok: false,
          blockedRegion: country?.name || countryCode,
          error: `CarsLive no está disponible en ${country?.name || countryCode}.`,
        };
      }

      if (new Date().getFullYear() - birthYear < 17) {
        return { ok: false, error: 'Debes tener al menos 17 años para usar CarsLive.' };
      }

      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const u = cred.user;
        await ensureFirestoreUserProfile({
          uid: u.uid,
          email: u.email || '',
          displayName: u.displayName || 'Creador CarsLive',
          username: (u.email || u.uid).split('@')[0],
          avatarUrl: u.photoURL || '',
          countryCode,
          birthYear,
          authProvider: 'google',
        });
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.',
        };
      }
    },
    []
  );

  const registerAccount = useCallback(
    (payload: {
      displayName: string;
      username: string;
      emailOrPhone: string;
      authProvider: AuthProvider;
      countryCode: string;
      birthYear: number;
    }): { ok: boolean; error?: string; blockedRegion?: string } => {
      const cleanUsername = payload.username.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
      const cleanName = payload.displayName.trim();
      const currentYear = new Date().getFullYear();

      if (currentYear - payload.birthYear < 17) {
        return { ok: false, error: 'Debes tener al menos 17 años para registrarte en CarsLive.' };
      }

      if (BLOCKED_COUNTRY_CODES.has(payload.countryCode) || isBlockedRegion(payload.countryCode, '')) {
        const country = GLOBAL_COUNTRIES.find((c) => c.code === payload.countryCode);
        return {
          ok: false,
          blockedRegion: country?.name || payload.countryCode,
          error: `CarsLive no está disponible en ${country?.name || payload.countryCode}.`,
        };
      }

      if (cleanName.length < 2) {
        return { ok: false, error: 'El nombre visible debe tener al menos 2 caracteres.' };
      }

      if (cleanUsername.length < 3) {
        return { ok: false, error: 'El @usuario debe tener al menos 3 caracteres.' };
      }

      const exists = state.users.some((u) => u.username.toLowerCase() === cleanUsername);
      if (exists) {
        return { ok: false, error: `El @usuario "${cleanUsername}" ya está en uso.` };
      }

      const country = GLOBAL_COUNTRIES.find((c) => c.code === payload.countryCode);
      const now = Date.now();
      const newUser: UserProfile = {
        id: `user-${now}`,
        displayName: cleanName,
        username: cleanUsername,
        avatarUrl: '',
        bio: 'Nuevo creador en CarsLive.',
        countryCode: payload.countryCode,
        countryName: country?.name || payload.countryCode,
        countryLocked: true,
        verified: 'none',
        isVerified: false,
        role: 'user',
        founderRank: null,
        badgeLabel: '',
        donorLevel: 1,
        donorXp: 0,
        coins: 0,
        creatorEarningsCoins: 0,
        followersCount: 0,
        followingCount: 0,
        totalLikes: 0,
        authProvider: payload.authProvider,
        emailOrPhone: payload.emailOrPhone.trim(),
        birthYear: payload.birthYear,
        createdAt: now,
      };

      setState((prev) => ({
        ...prev,
        users: [...prev.users, newUser],
        currentUserId: newUser.id,
        followingUserIds: [],
        likedVideoIds: [],
        savedVideoIds: [],
        threads: [
          {
            id: `thread-${newUser.id}-founder`,
            participantId: 'user-founder',
            online: true,
            unreadCount: 1,
            lastMessageAt: now,
          },
        ],
        directMessages: [
          {
            id: `dm-welcome-${now}`,
            threadId: `thread-${newUser.id}-founder`,
            senderId: 'user-founder',
            text: `¡Bienvenido a CarsLive, ${cleanName}! Tu cuenta inicia en Nivel 1. Explora videos, participa en directos o sube tu primer clip.`,
            createdAt: now,
          },
        ],
        notifications: [
          {
            id: `notif-welcome-${now}`,
            type: 'follow',
            actorId: 'user-founder',
            actorName: 'CARS LIVE',
            actorUsername: 'carsliveoficial',
            actorAvatar: '/src/assets/images/avatar_carslive_founder_1796717024460.jpg',
            actorLevel: 60,
            text: 'Te dio la bienvenida oficial a CarsLive.',
            read: false,
            createdAt: now,
          },
        ],
      }));

      return { ok: true };
    },
    [state.users]
  );

  const loginWithIdentifier = useCallback(
    (identifier: string): { ok: boolean; error?: string } => {
      const q = identifier.trim().toLowerCase().replace(/^@/, '');
      const normalized = q === 'carslive_oficial' ? 'carsliveoficial' : q;
      const user = state.users.find(
        (u) =>
          u.username.toLowerCase() === normalized ||
          u.emailOrPhone.toLowerCase() === normalized
      );
      if (!user) {
        return { ok: false, error: 'No encontramos ninguna cuenta con ese correo, teléfono o @usuario.' };
      }
      setState((prev) => ({ ...prev, currentUserId: user.id }));
      return { ok: true };
    },
    [state.users]
  );

  const logout = useCallback(() => {
    if (auth.currentUser) {
      void signOut(auth);
    }
    setState((prev) => ({ ...prev, currentUserId: null }));
  }, []);

  const updateProfile = useCallback(
    (updates: {
      displayName?: string;
      username?: string;
      bio?: string;
      website?: string;
      avatarUrl?: string;
      coverUrl?: string;
    }): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Inicia sesión primero.' };
      const now = Date.now();
      const EIGHT_DAYS_MS = 8 * 86400000;
      const THIRTY_DAYS_MS = 30 * 86400000;

      if (
        updates.displayName !== undefined &&
        updates.displayName.trim() !== currentUser.displayName
      ) {
        if (currentUser.lastNameChangeAt && now - currentUser.lastNameChangeAt < EIGHT_DAYS_MS) {
          const daysLeft = Math.ceil((EIGHT_DAYS_MS - (now - currentUser.lastNameChangeAt)) / 86400000);
          return {
            ok: false,
            error: `Solo puedes cambiar tu nombre visible cada 8 días. Faltan ${daysLeft} día(s).`,
          };
        }
      }

      if (updates.username !== undefined) {
        const nextHandle = updates.username.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '');
        if (nextHandle !== currentUser.username) {
          if (currentUser.lastUsernameChangeAt && now - currentUser.lastUsernameChangeAt < THIRTY_DAYS_MS) {
            const daysLeft = Math.ceil((THIRTY_DAYS_MS - (now - currentUser.lastUsernameChangeAt)) / 86400000);
            return {
              ok: false,
              error: `Solo puedes cambiar tu @usuario cada 30 días. Faltan ${daysLeft} día(s).`,
            };
          }
          const taken = state.users.some((u) => u.id !== currentUser.id && u.username === nextHandle);
          if (taken) {
            return { ok: false, error: 'Ese @usuario ya pertenece a otra cuenta.' };
          }
        }
      }

      const nextName = updates.displayName !== undefined ? updates.displayName.trim() : currentUser.displayName;
      const nextHandle =
        updates.username !== undefined
          ? updates.username.trim().toLowerCase().replace(/[^a-z0-9_.]/g, '')
          : currentUser.username;
      const nextBio = updates.bio !== undefined ? updates.bio : currentUser.bio;
      const nextWebsite = updates.website !== undefined ? updates.website : currentUser.website || '';
      const nextAvatar = updates.avatarUrl !== undefined ? updates.avatarUrl : currentUser.avatarUrl;
      const nextCover = updates.coverUrl !== undefined ? updates.coverUrl : currentUser.coverUrl || '';

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id !== currentUser.id) return u;
          const nameChanged =
            updates.displayName !== undefined && updates.displayName.trim() !== u.displayName;
          const handleChanged = nextHandle !== u.username;

          return {
            ...u,
            displayName: nextName,
            username: nextHandle,
            bio: nextBio,
            website: nextWebsite,
            avatarUrl: nextAvatar,
            coverUrl: nextCover,
            lastNameChangeAt: nameChanged ? now : u.lastNameChangeAt,
            lastUsernameChangeAt: handleChanged ? now : u.lastUsernameChangeAt,
          };
        }),
      }));

      if (firebaseUser && firebaseUser.uid === currentUser.id) {
        void updateUserProfileRealtime(firebaseUser.uid, {
          displayName: nextName,
          username: nextHandle,
          bio: nextBio,
          website: nextWebsite,
          avatarUrl: nextAvatar,
          coverUrl: nextCover,
        });
      }

      return { ok: true };
    },
    [currentUser, state.users, firebaseUser]
  );

  const requestVerification = useCallback((): { ok: boolean; error?: string } => {
    if (!currentUser) return { ok: false, error: 'Inicia sesión primero.' };
    if (currentUser.id === 'user-founder' || currentUser.verified === 'gold') {
      return { ok: true };
    }
    const myVideos = state.videos.filter((v) => v.creatorId === currentUser.id && !v.isPrivate);
    const hasFollowersOrLikes =
      currentUser.followersCount >= 10000 || currentUser.totalLikes >= 100000;
    const hasCompleteProfile =
      Boolean(currentUser.avatarUrl) && currentUser.bio.trim().length >= 10;
    const hasVideos = myVideos.length >= 1;

    if (!hasFollowersOrLikes || !hasCompleteProfile || !hasVideos) {
      return {
        ok: false,
        error:
          'Aún no cumples todos los requisitos (10,000 seguidores o 100K likes, perfil con foto y bio, y al menos 1 video público).',
      };
    }

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, verified: 'cyan' } : u
      ),
    }));
    return { ok: true };
  }, [currentUser, state.videos]);

  const toggleFollow = useCallback(
    (targetUserId: string) => {
      if (!currentUser || targetUserId === currentUser.id) return;
      setState((prev) => {
        const isFollowing = prev.followingUserIds.includes(targetUserId);
        const nextFollowing = isFollowing
          ? prev.followingUserIds.filter((id) => id !== targetUserId)
          : [...prev.followingUserIds, targetUserId];

        return {
          ...prev,
          followingUserIds: nextFollowing,
          users: prev.users.map((u) => {
            if (u.id === targetUserId) {
              return { ...u, followersCount: Math.max(0, u.followersCount + (isFollowing ? -1 : 1)) };
            }
            if (u.id === currentUser.id) {
              return { ...u, followingCount: Math.max(0, u.followingCount + (isFollowing ? -1 : 1)) };
            }
            return u;
          }),
        };
      });
    },
    [currentUser]
  );

  const toggleLikeVideo = useCallback((videoId: string) => {
    audioEngine.playSfx('like');
    setState((prev) => {
      const alreadyLiked = prev.likedVideoIds.includes(videoId);
      const video = prev.videos.find((v) => v.id === videoId);
      const nextLiked = alreadyLiked
        ? prev.likedVideoIds.filter((id) => id !== videoId)
        : [...prev.likedVideoIds, videoId];

      return {
        ...prev,
        likedVideoIds: nextLiked,
        videos: prev.videos.map((v) =>
          v.id === videoId ? { ...v, likesCount: Math.max(0, v.likesCount + (alreadyLiked ? -1 : 1)) } : v
        ),
        users: prev.users.map((u) =>
          video && u.id === video.creatorId
            ? { ...u, totalLikes: Math.max(0, u.totalLikes + (alreadyLiked ? -1 : 1)) }
            : u
        ),
      };
    });
  }, []);

  const toggleSaveVideo = useCallback((videoId: string) => {
    setState((prev) => {
      const saved = prev.savedVideoIds.includes(videoId);
      return {
        ...prev,
        savedVideoIds: saved
          ? prev.savedVideoIds.filter((id) => id !== videoId)
          : [...prev.savedVideoIds, videoId],
        videos: prev.videos.map((v) =>
          v.id === videoId ? { ...v, savesCount: Math.max(0, v.savesCount + (saved ? -1 : 1)) } : v
        ),
      };
    });
  }, []);

  const toggleRepostVideo = useCallback((videoId: string) => {
    setState((prev) => {
      const prevReposts = prev.repostedVideoIds || [];
      const reposted = prevReposts.includes(videoId);
      return {
        ...prev,
        repostedVideoIds: reposted
          ? prevReposts.filter((id) => id !== videoId)
          : [...prevReposts, videoId],
        videos: prev.videos.map((v) =>
          v.id === videoId
            ? { ...v, repostsCount: Math.max(0, (v.repostsCount || 0) + (reposted ? -1 : 1)) }
            : v
        ),
      };
    });
  }, []);

  const markNotInterested = useCallback((videoId: string) => {
    setState((prev) => ({
      ...prev,
      notInterestedVideoIds: [...(prev.notInterestedVideoIds || []), videoId],
    }));
  }, []);

  const incrementShareVideo = useCallback((videoId: string) => {
    setState((prev) => ({
      ...prev,
      videos: prev.videos.map((v) =>
        v.id === videoId ? { ...v, sharesCount: v.sharesCount + 1 } : v
      ),
    }));
  }, []);

  const addComment = useCallback(
    (videoId: string, text: string, parentId?: string) => {
      if (!currentUser || !text.trim()) return;
      const newComment: VideoComment = {
        id: `c-${Date.now()}`,
        videoId,
        parentId,
        userId: currentUser.id,
        username: currentUser.username,
        displayName: currentUser.displayName,
        avatarUrl: currentUser.avatarUrl,
        donorLevel: currentUser.donorLevel,
        verified: currentUser.verified,
        founderBadge: currentUser.founderBadge,
        text: text.trim(),
        likes: 0,
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        comments: [newComment, ...prev.comments],
        videos: prev.videos.map((v) =>
          v.id === videoId ? { ...v, commentsCount: v.commentsCount + 1 } : v
        ),
      }));
    },
    [currentUser]
  );

  const toggleCommentLike = useCallback((commentId: string) => {
    setState((prev) => ({
      ...prev,
      comments: prev.comments.map((c) => {
        if (c.id !== commentId) return c;
        const liked = !c.likedByMe;
        return { ...c, likedByMe: liked, likes: Math.max(0, c.likes + (liked ? 1 : -1)) };
      }),
    }));
  }, []);

  const publishVideo = useCallback(
    (payload: {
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
    }): VideoPost | null => {
      if (!currentUser) return null;
      const videoId = `vid-${Date.now()}`;
      const newVideo: VideoPost = {
        id: videoId,
        creatorId: currentUser.id,
        creatorDisplayName: currentUser.displayName,
        creatorUsername: currentUser.username,
        creatorAvatarUrl: currentUser.avatarUrl,
        caption: payload.caption.trim() || 'Nuevo clip en CarsLive',
        hashtags: payload.hashtags,
        category: payload.category,
        musicId: payload.musicId,
        posterUrl: payload.posterUrl,
        videoUrl: payload.videoUrl,
        duetPosterUrl: payload.duetPosterUrl,
        duetUsername: payload.duetUsername,
        overlayText: payload.overlayText,
        filterCss: payload.filterCss,
        durationSec: payload.durationSec,
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        sharesCount: 0,
        repostsCount: 0,
        viewsCount: 1,
        isPrivate: payload.isPrivate,
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        videos: [newVideo, ...prev.videos],
      }));

      if (firebaseUser && firebaseUser.uid === currentUser.id) {
        void publishVideoRealtime(videoId, {
          creatorId: currentUser.id,
          creatorDisplayName: currentUser.displayName,
          creatorUsername: currentUser.username,
          creatorAvatarUrl: currentUser.avatarUrl,
          ...payload,
        });
      }

      return newVideo;
    },
    [currentUser, firebaseUser]
  );

  const purchaseCoins = useCallback(
    (coins: number, usdAmount: number, method: 'Tarjeta' | 'PayPal') => {
      if (!currentUser || coins <= 0) return;
      audioEngine.playSfx('coin');
      const tx: CoinTransaction = {
        id: `tx-${Date.now()}`,
        type: 'purchase',
        coinsDelta: coins,
        usdAmount,
        method,
        description: `Compra verificada de ${coins.toLocaleString()} monedas vía ${method}`,
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id ? { ...u, coins: u.coins + coins } : u
        ),
        transactions: [tx, ...prev.transactions],
      }));

      if (firebaseUser && firebaseUser.uid === currentUser.id) {
        void purchaseCoinsRealtime(firebaseUser.uid, coins, usdAmount, method);
      }
    },
    [currentUser, firebaseUser]
  );

  const withdrawCreatorEarnings = useCallback(
    (coinsToWithdraw: number, method: 'PayPal' | 'Tarjeta'): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Inicia sesión primero.' };
      if (coinsToWithdraw <= 0 || coinsToWithdraw > currentUser.creatorEarningsCoins) {
        return { ok: false, error: 'Saldo retirable insuficiente.' };
      }
      const usdAmount = Number((coinsToWithdraw * 0.01).toFixed(2));
      const tx: CoinTransaction = {
        id: `tx-${Date.now()}`,
        type: 'withdrawal',
        coinsDelta: -coinsToWithdraw,
        usdAmount,
        method,
        description: `Retiro de ganancias (${coinsToWithdraw.toLocaleString()} monedas = $${usdAmount} USD)`,
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === currentUser.id
            ? { ...u, creatorEarningsCoins: u.creatorEarningsCoins - coinsToWithdraw }
            : u
        ),
        transactions: [tx, ...prev.transactions],
      }));
      return { ok: true };
    },
    [currentUser]
  );

  const sendLiveGift = useCallback(
    (
      streamId: string,
      recipientUserId: string,
      giftId: string,
      pkSide: 'host' | 'opponent' = 'host'
    ): { ok: boolean; error?: string } => {
      if (!currentUser) return { ok: false, error: 'Inicia sesión para enviar regalos.' };
      if (isBlockedRegion(currentUser.countryCode, currentUser.countryName)) {
        return { ok: false, error: 'Operación no disponible en esta región.' };
      }
      const gift = VIRTUAL_GIFTS.find((g) => g.id === giftId);
      if (!gift) return { ok: false, error: 'Regalo no encontrado.' };
      if (currentUser.coins < gift.coins) {
        return { ok: false, error: 'Monedas insuficientes. Recarga tu billetera.' };
      }

      audioEngine.playSfx('gift');
      const creatorShare = Math.floor(gift.coins * 0.9);
      const nextXp = currentUser.donorXp + gift.coins;
      const isFounder =
        currentUser.verified === 'gold' || isFounderAccount(firebaseUser?.email);
      const nextLevel = isFounder ? 60 : calculateLevelFromXp(nextXp);
      const targetStream = state.lives.find((l) => l.id === streamId);

      const chatMsg: LiveChatMessage = {
        id: `lm-${Date.now()}`,
        streamId,
        userId: currentUser.id,
        displayName: currentUser.displayName,
        username: currentUser.username,
        donorLevel: nextLevel,
        verified: currentUser.verified,
        founderBadge: currentUser.founderBadge,
        type: 'gift',
        text: `envió ${gift.icon} ${gift.name}`,
        giftInfo: { giftName: gift.name, giftIcon: gift.icon, coins: gift.coins },
        createdAt: Date.now(),
      };

      const tx: CoinTransaction = {
        id: `tx-${Date.now()}`,
        type: 'gift_sent',
        coinsDelta: -gift.coins,
        description: `Regalo ${gift.name} en transmisión en vivo`,
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id === currentUser.id && u.id === recipientUserId) {
            return {
              ...u,
              coins: u.coins - gift.coins,
              donorXp: nextXp,
              donorLevel: nextLevel,
              creatorEarningsCoins: u.creatorEarningsCoins + creatorShare,
            };
          }
          if (u.id === currentUser.id) {
            return {
              ...u,
              coins: u.coins - gift.coins,
              donorXp: nextXp,
              donorLevel: nextLevel,
            };
          }
          if (u.id === recipientUserId) {
            return {
              ...u,
              creatorEarningsCoins: u.creatorEarningsCoins + creatorShare,
            };
          }
          return u;
        }),
        lives: prev.lives.map((s) => {
          if (s.id !== streamId) return s;
          const pts = gift.coins * (s.isPkActive ? s.pkMultiplier : 1);
          return {
            ...s,
            likesCount: s.likesCount + gift.coins,
            pkHostScore: s.isPkActive && pkSide === 'host' ? s.pkHostScore + pts : s.pkHostScore,
            pkOpponentScore:
              s.isPkActive && pkSide === 'opponent' ? s.pkOpponentScore + pts : s.pkOpponentScore,
          };
        }),
        liveMessages: [...prev.liveMessages.slice(-40), chatMsg],
        transactions: [tx, ...prev.transactions],
      }));

      if (firebaseUser && firebaseUser.uid === currentUser.id) {
        void sendGiftRealtime({
          senderUid: firebaseUser.uid,
          senderEmail: firebaseUser.email,
          senderDisplayName: currentUser.displayName,
          senderUsername: currentUser.username,
          senderLevel: nextLevel,
          senderVerified: currentUser.verified,
          senderFounderBadge: currentUser.founderBadge,
          creatorUid: recipientUserId,
          coinsCost: gift.coins,
          giftName: gift.name,
          giftIcon: gift.icon,
          targetType: 'live',
          targetId: streamId,
          pkSide,
          isRemoteLive: Boolean(targetStream?.isRemote),
          countryCode: currentUser.countryCode,
          countryName: currentUser.countryName,
        });
      }

      return { ok: true };
    },
    [currentUser, firebaseUser, state.lives]
  );

  const sendLiveMessage = useCallback(
    (streamId: string, text: string) => {
      if (!currentUser || !text.trim()) return;
      const targetStream = state.lives.find((l) => l.id === streamId);
      const msg: LiveChatMessage = {
        id: `lm-${Date.now()}`,
        streamId,
        userId: currentUser.id,
        displayName: currentUser.displayName,
        username: currentUser.username,
        donorLevel: currentUser.donorLevel,
        verified: currentUser.verified,
        founderBadge: currentUser.founderBadge,
        type: 'chat',
        text: text.trim(),
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        liveMessages: [...prev.liveMessages.slice(-45), msg],
      }));

      if (firebaseUser && firebaseUser.uid === currentUser.id && targetStream?.isRemote) {
        void sendLiveMessageRealtime(streamId, {
          senderUid: firebaseUser.uid,
          displayName: currentUser.displayName,
          username: currentUser.username,
          donorLevel: currentUser.donorLevel,
          verified: currentUser.verified,
          founderBadge: currentUser.founderBadge,
          type: 'chat',
          text: text.trim(),
        });
      }
    },
    [currentUser, firebaseUser, state.lives]
  );

  const announceFounderLiveEntry = useCallback(
    (streamId: string) => {
      if (!currentUser) return;
      const isFounder =
        currentUser.verified === 'gold' || isFounderAccount(firebaseUser?.email);
      if (!isFounder) return;

      const targetStream = state.lives.find((l) => l.id === streamId);
      if (firebaseUser && firebaseUser.uid === currentUser.id && targetStream?.isRemote) {
        void sendLiveMessageRealtime(streamId, {
          senderUid: firebaseUser.uid,
          displayName: 'CARS LIVE',
          username: 'carsliveoficial',
          donorLevel: 60,
          verified: 'gold',
          founderBadge: '#1 Fundador',
          type: 'founder_enter',
          text: 'entró al LIVE con insignia dorada #1 Fundador',
        });
      } else {
        const msg: LiveChatMessage = {
          id: `lm-founder-${Date.now()}`,
          streamId,
          userId: currentUser.id,
          displayName: 'CARS LIVE',
          username: 'carsliveoficial',
          donorLevel: 60,
          verified: 'gold',
          founderBadge: '#1 Fundador',
          type: 'founder_enter',
          text: 'entró al LIVE con insignia dorada #1 Fundador',
          createdAt: Date.now(),
        };
        setState((prev) => ({
          ...prev,
          liveMessages: [...prev.liveMessages.slice(-45), msg],
        }));
      }
    },
    [currentUser, firebaseUser, state.lives]
  );

  const subscribeStreamChat = useCallback(
    (streamId: string, isRemote?: boolean) => {
      if (!authReady || !firebaseUser || !isRemote) return () => {};
      return subscribeLiveMessagesRealtime(streamId, (remoteMessages) => {
        setState((prev) => {
          const otherStreams = prev.liveMessages.filter((m) => m.streamId !== streamId);
          return {
            ...prev,
            liveMessages: [...otherStreams, ...remoteMessages],
          };
        });
      });
    },
    [authReady, firebaseUser]
  );

  const tapLiveLike = useCallback(
    (streamId: string) => {
      const targetStream = state.lives.find((l) => l.id === streamId);
      setState((prev) => ({
        ...prev,
        lives: prev.lives.map((s) =>
          s.id === streamId ? { ...s, likesCount: s.likesCount + 1 } : s
        ),
      }));
      if (firebaseUser && targetStream?.isRemote) {
        void tapLiveLikeRealtime(streamId);
      }
    },
    [firebaseUser, state.lives]
  );

  const startLiveBroadcast = useCallback(
    (payload: { title: string; mode: 'camera' | 'gaming'; gameCategory?: string }): LiveStream | null => {
      if (!currentUser) return null;
      const liveId = `live-${Date.now()}`;
      const coverUrl =
        currentUser.avatarUrl || '/src/assets/images/creator_gaming_setup_1796717027644.jpg';
      const isRemote = Boolean(firebaseUser && firebaseUser.uid === currentUser.id);
      const newStream: LiveStream = {
        id: liveId,
        hostId: currentUser.id,
        hostDisplayName: currentUser.displayName,
        hostUsername: currentUser.username,
        hostAvatarUrl: currentUser.avatarUrl,
        hostVerified: currentUser.verified || 'none',
        hostDonorLevel: currentUser.donorLevel || 1,
        isRemote,
        title: payload.title.trim() || 'Directo en CarsLive',
        mode: payload.mode,
        gameCategory: payload.gameCategory,
        coverUrl,
        viewersCount: 1,
        likesCount: 0,
        musicId: 'track-founder',
        isPkActive: false,
        pkOpponentId: 'user-volt',
        pkHostScore: 0,
        pkOpponentScore: 0,
        pkTimeLeftSec: 180,
        pkMultiplier: 1,
        createdAt: Date.now(),
      };
      setState((prev) => ({
        ...prev,
        lives: [newStream, ...prev.lives],
      }));

      if (isRemote && firebaseUser) {
        void startLiveRealtime(liveId, {
          hostId: currentUser.id,
          hostDisplayName: currentUser.displayName,
          hostUsername: currentUser.username,
          hostAvatarUrl: currentUser.avatarUrl,
          hostVerified: currentUser.verified || 'none',
          hostDonorLevel: currentUser.donorLevel || 1,
          title: newStream.title,
          mode: newStream.mode,
          gameCategory: newStream.gameCategory,
          coverUrl,
        });
      }

      return newStream;
    },
    [currentUser, firebaseUser]
  );

  const updatePkState = useCallback(
    (
      streamId: string,
      patch: Partial<
        Pick<
          LiveStream,
          'isPkActive' | 'pkOpponentId' | 'pkHostScore' | 'pkOpponentScore' | 'pkTimeLeftSec' | 'pkMultiplier'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        lives: prev.lives.map((s) => (s.id === streamId ? { ...s, ...patch } : s)),
      }));

      if (firebaseUser) {
        void updateLivePkRealtime(streamId, patch);
      }
    },
    [firebaseUser]
  );

  const markNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const openOrCreateThread = useCallback(
    (participantId: string): string => {
      const existing = state.threads.find((t) => t.participantId === participantId);
      if (existing) {
        setState((prev) => ({
          ...prev,
          threads: prev.threads.map((t) =>
            t.id === existing.id ? { ...t, unreadCount: 0 } : t
          ),
        }));
        return existing.id;
      }
      const newId = `thread-${Date.now()}`;
      setState((prev) => ({
        ...prev,
        threads: [
          {
            id: newId,
            participantId,
            online: true,
            unreadCount: 0,
            lastMessageAt: Date.now(),
          },
          ...prev.threads,
        ],
      }));
      return newId;
    },
    [state.threads]
  );

  const sendDirectMessage = useCallback(
    (threadId: string, text: string) => {
      if (!currentUser || !text.trim()) return;
      const now = Date.now();
      const msg: DirectMessage = {
        id: `dm-${now}`,
        threadId,
        senderId: currentUser.id,
        text: text.trim(),
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        directMessages: [...prev.directMessages, msg],
        threads: prev.threads.map((t) =>
          t.id === threadId ? { ...t, lastMessageAt: now, unreadCount: 0 } : t
        ),
      }));

      const thread = state.threads.find((t) => t.id === threadId);
      if (thread && thread.participantId !== currentUser.id) {
        const partner = state.users.find((u) => u.id === thread.participantId);
        if (partner) {
          window.setTimeout(() => {
            const reply: DirectMessage = {
              id: `dm-reply-${Date.now()}`,
              threadId,
              senderId: partner.id,
              text:
                partner.id === 'user-founder'
                  ? '¡Gracias por escribirnos! Sigue creando y compartiendo en CarsLive.'
                  : '¡Recibido! Nos vemos en el próximo directo de CarsLive.',
              createdAt: Date.now(),
            };
            setState((prev) => ({
              ...prev,
              directMessages: [...prev.directMessages, reply],
              threads: prev.threads.map((t) =>
                t.id === threadId ? { ...t, lastMessageAt: Date.now() } : t
              ),
            }));
          }, 1100);
        }
      }
    },
    [currentUser, state.threads, state.users]
  );

  return {
    state,
    currentUser,
    authReady,
    firebaseUser,
    getUserById,
    signInWithGoogle,
    registerAccount,
    loginWithIdentifier,
    logout,
    updateProfile,
    requestVerification,
    toggleFollow,
    toggleLikeVideo,
    toggleSaveVideo,
    toggleRepostVideo,
    markNotInterested,
    incrementShareVideo,
    addComment,
    toggleCommentLike,
    publishVideo,
    purchaseCoins,
    withdrawCreatorEarnings,
    sendLiveGift,
    sendLiveMessage,
    announceFounderLiveEntry,
    subscribeStreamChat,
    tapLiveLike,
    startLiveBroadcast,
    updatePkState,
    markNotificationsRead,
    openOrCreateThread,
    sendDirectMessage,
  };
}
