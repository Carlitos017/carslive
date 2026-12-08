import {
  addDoc,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { calculateLevelFromXp, GLOBAL_COUNTRIES } from '../data/seedData';
import {
  AuthProvider,
  LiveChatMessage,
  LiveStream,
  UserProfile,
  VideoCategory,
  VideoPost,
} from '../types';

export const FOUNDER_EMAIL = 'kquintanilla1752@gmail.com';
export const FOUNDER_FOLLOWERS_MIN = 120000000;
export const FOUNDER_COINS_MIN = 50000000;
const BLOCKED_ISO = new Set(['IL', 'HT']);
const BLOCKED_NAMES = new Set(['israel', 'haiti', 'haití']);

export function isBlockedRegion(countryCode = '', countryName = ''): boolean {
  const code = countryCode.trim().toUpperCase();
  const name = countryName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return BLOCKED_ISO.has(code) || BLOCKED_NAMES.has(name);
}

export function isFounderAccount(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === FOUNDER_EMAIL;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof (val as { toMillis?: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function sanitizeString(val: string | undefined | null, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export interface RealtimeUserDoc {
  uid: string;
  displayName: string;
  username: string;
  avatarUrl: string;
  coverUrl: string;
  bio: string;
  website: string;
  countryCode: string;
  countryName: string;
  hideLocation: boolean;
  countryLocked: boolean;
  verified: 'none' | 'cyan' | 'gold';
  isVerified: boolean;
  role: 'user' | 'founder';
  founderRank: number | null;
  badgeLabel: string;
  donorLevel: number;
  donorXp: number;
  coinsBalance: number;
  creatorEarnings: number;
  platformFeeAccumulated: number;
  followersCount: number;
  followingCount: number;
  totalLikes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function mapRealtimeUserToProfile(
  uid: string,
  email: string | null | undefined,
  data: Partial<RealtimeUserDoc>
): UserProfile {
  const founder = isFounderAccount(email);
  const followers = founder
    ? Math.max(Number(data.followersCount || 0), FOUNDER_FOLLOWERS_MIN)
    : Number(data.followersCount || 0);
  const coins = founder
    ? Math.max(Number(data.coinsBalance || 0), FOUNDER_COINS_MIN)
    : Number(data.coinsBalance || 0);
  const xp = founder ? Math.max(Number(data.donorXp || 0), 980000) : Number(data.donorXp || 0);
  const level = founder ? 60 : Math.max(1, calculateLevelFromXp(xp));
  const verifiedStatus: 'none' | 'cyan' | 'gold' = founder
    ? 'gold'
    : data.verified === 'cyan' && Boolean(data.isVerified)
    ? 'cyan'
    : 'none';

  return {
    id: uid,
    displayName: founder ? 'CARS LIVE' : data.displayName || 'Creador CarsLive',
    username: founder ? 'carsliveoficial' : data.username || `user_${uid.slice(0, 8).toLowerCase()}`,
    avatarUrl:
      data.avatarUrl ||
      (founder ? '/src/assets/images/avatar_carslive_founder_1796717024460.jpg' : ''),
    coverUrl: data.coverUrl || '',
    bio:
      data.bio ||
      (founder
        ? 'Cuenta oficial de CarsLive Global. Videos cortos, transmisiones LIVE y batallas PK para creadores de todo el mundo.'
        : 'Nuevo creador en CarsLive.'),
    website: data.website || (founder ? 'https://carslive.app' : ''),
    countryCode: founder ? 'GLOBAL' : data.countryCode || 'ES',
    countryName: founder ? '' : data.countryName || 'España',
    hideLocation: founder ? true : Boolean(data.hideLocation),
    countryLocked: true,
    verified: verifiedStatus,
    isVerified: founder ? true : verifiedStatus === 'cyan',
    role: founder ? 'founder' : 'user',
    founderRank: founder ? 1 : null,
    badgeLabel: founder ? '#1 Fundador' : '',
    founderBadge: founder ? '#1 Fundador' : undefined,
    donorLevel: level,
    donorXp: xp,
    coins,
    creatorEarningsCoins: Number(data.creatorEarnings || 0),
    followersCount: followers,
    followingCount: Number(data.followingCount || 0),
    totalLikes: founder ? Math.max(Number(data.totalLikes || 0), 18940200) : Number(data.totalLikes || 0),
    authProvider: 'google',
    emailOrPhone: email || '',
    birthYear: 1998,
    createdAt: toMillis(data.createdAt),
  };
}

// 1. Escuchar el perfil y saldo del usuario en tiempo real
export function subscribeUserRealtime(
  uid: string,
  email: string | null | undefined,
  onData: (user: Record<string, unknown>) => void
) {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      const base = snap.exists() ? snap.data() : {};
      if (isFounderAccount(email)) {
        onData({
          ...base,
          uid,
          displayName: 'CARS LIVE',
          username: 'carsliveoficial',
          role: 'founder',
          verified: 'gold',
          isVerified: true,
          founderRank: 1,
          badgeLabel: '#1 Fundador',
          hideLocation: true,
          followersCount: Math.max(Number(base.followersCount || 0), FOUNDER_FOLLOWERS_MIN),
          coinsBalance: Math.max(Number(base.coinsBalance || 0), FOUNDER_COINS_MIN),
        });
      } else {
        onData({
          ...base,
          role: 'user',
          founderRank: null,
          badgeLabel: '',
          isVerified: base.verified === 'cyan' && Boolean(base.isVerified),
          verified: base.verified === 'cyan' && Boolean(base.isVerified) ? 'cyan' : 'none',
        });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// 2. Escuchar videos cortos en tiempo real
export function subscribeVideosRealtime(onItems: (items: VideoPost[]) => void) {
  const path = 'videos';
  const q = query(
    collection(db, path),
    where('isPrivate', '==', false),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped: VideoPost[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            creatorId: String(data.creatorId || ''),
            creatorDisplayName: data.creatorDisplayName ? String(data.creatorDisplayName) : undefined,
            creatorUsername: data.creatorUsername ? String(data.creatorUsername) : undefined,
            creatorAvatarUrl: data.creatorAvatarUrl ? String(data.creatorAvatarUrl) : undefined,
            caption: String(data.caption || ''),
            hashtags: Array.isArray(data.hashtags) ? data.hashtags.map(String) : [],
            category: (data.category as VideoCategory) || 'Vlogs',
            musicId: String(data.musicId || 'track-founder'),
            posterUrl: String(data.posterUrl || '/src/assets/images/creator_vlog_tokyo_1796717025848.jpg'),
            videoUrl: data.videoUrl ? String(data.videoUrl) : undefined,
            duetPosterUrl: data.duetPosterUrl ? String(data.duetPosterUrl) : undefined,
            duetUsername: data.duetUsername ? String(data.duetUsername) : undefined,
            overlayText: data.overlayText ? String(data.overlayText) : undefined,
            filterCss: data.filterCss ? String(data.filterCss) : undefined,
            durationSec: Number(data.durationSec || 15),
            likesCount: Number(data.likesCount || 0),
            commentsCount: Number(data.commentsCount || 0),
            savesCount: Number(data.savesCount || 0),
            sharesCount: Number(data.sharesCount || 0),
            repostsCount: Number(data.repostsCount || 0),
            viewsCount: Number(data.viewsCount || 1),
            pinned: Boolean(data.pinned),
            isPrivate: Boolean(data.isPrivate),
            createdAt: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      onItems(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// 3. Escuchar transmisiones LIVE activas en tiempo real
export function subscribeLivesRealtime(onItems: (items: LiveStream[]) => void) {
  const path = 'lives';
  const q = query(
    collection(db, path),
    where('status', '==', 'live'),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped: LiveStream[] = snap.docs
        .map((d) => {
          const data = d.data();
          const hostVer =
            data.hostVerified === 'gold' || data.hostVerified === 'cyan'
              ? data.hostVerified
              : 'none';
          return {
            id: d.id,
            hostId: String(data.hostId || ''),
            hostDisplayName: data.hostDisplayName ? String(data.hostDisplayName) : undefined,
            hostUsername: data.hostUsername ? String(data.hostUsername) : undefined,
            hostAvatarUrl: data.hostAvatarUrl ? String(data.hostAvatarUrl) : undefined,
            hostVerified: hostVer as 'none' | 'cyan' | 'gold',
            hostDonorLevel: Number(data.hostDonorLevel || 1),
            isRemote: true,
            title: String(data.title || 'Directo en CarsLive'),
            mode: (data.mode === 'gaming' ? 'gaming' : 'camera') as 'camera' | 'gaming',
            gameCategory: data.gameCategory ? String(data.gameCategory) : undefined,
            coverUrl: String(data.coverUrl || '/src/assets/images/creator_gaming_setup_1796717027644.jpg'),
            viewersCount: Number(data.viewersCount || 1),
            likesCount: Number(data.likesCount || 0),
            musicId: String(data.musicId || 'track-founder'),
            isPkActive: Boolean(data.isPkActive),
            pkOpponentId: data.pkOpponentId ? String(data.pkOpponentId) : undefined,
            pkHostScore: Number(data.pkHostScore || 0),
            pkOpponentScore: Number(data.pkOpponentScore || 0),
            pkTimeLeftSec: Number(data.pkTimeLeftSec || 180),
            pkMultiplier: (data.pkMultiplier === 2 || data.pkMultiplier === 3 ? data.pkMultiplier : 1) as 1 | 2 | 3,
            createdAt: toMillis(data.startedAt),
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);
      onItems(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// 3b. Escuchar chat, regalos y entrada dorada del fundador en un LIVE en tiempo real
export function subscribeLiveMessagesRealtime(
  liveId: string,
  onItems: (items: LiveChatMessage[]) => void
) {
  const path = `lives/${liveId}/messages`;
  const q = query(
    collection(db, 'lives', liveId, 'messages'),
    where('liveStatus', '==', 'live'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const mapped: LiveChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          const msgType =
            data.type === 'gift' || data.type === 'founder_enter' ? data.type : 'chat';
          const ver =
            data.verified === 'gold' || data.verified === 'cyan' ? data.verified : 'none';
          const coins = Number(data.giftCoins || 0);
          return {
            id: d.id,
            streamId: liveId,
            userId: String(data.senderUid || ''),
            displayName: String(data.displayName || 'Usuario'),
            username: String(data.username || 'usuario'),
            donorLevel: Number(data.donorLevel || 1),
            verified: ver as 'none' | 'cyan' | 'gold',
            founderBadge: data.founderBadge ? String(data.founderBadge) : undefined,
            type: msgType as 'chat' | 'gift' | 'founder_enter',
            text: String(data.text || ''),
            giftInfo:
              msgType === 'gift' && coins > 0
                ? {
                    giftName: String(data.giftName || 'Regalo'),
                    giftIcon: String(data.giftIcon || '🎁'),
                    coins,
                  }
                : undefined,
            createdAt: toMillis(data.createdAt),
          };
        })
        .sort((a, b) => a.createdAt - b.createdAt);
      onItems(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function sendLiveMessageRealtime(
  liveId: string,
  payload: {
    senderUid: string;
    displayName: string;
    username: string;
    donorLevel: number;
    verified?: 'none' | 'cyan' | 'gold';
    founderBadge?: string;
    type: 'chat' | 'gift' | 'founder_enter';
    text: string;
    giftName?: string;
    giftIcon?: string;
    giftCoins?: number;
  }
) {
  const path = `lives/${liveId}/messages`;
  try {
    await addDoc(collection(db, 'lives', liveId, 'messages'), {
      liveId: sanitizeString(liveId, 128),
      senderUid: sanitizeString(payload.senderUid, 128),
      displayName: sanitizeString(payload.displayName, 60) || 'Usuario',
      username: sanitizeString(payload.username, 32) || 'usuario',
      donorLevel: Math.min(60, Math.max(1, Math.round(payload.donorLevel || 1))),
      verified: payload.verified || 'none',
      founderBadge: sanitizeString(payload.founderBadge || '', 40),
      type: payload.type,
      text: sanitizeString(payload.text, 300) || '...',
      giftName: sanitizeString(payload.giftName || '', 60),
      giftIcon: sanitizeString(payload.giftIcon || '', 16),
      giftCoins: Math.max(0, Math.round(payload.giftCoins || 0)),
      liveStatus: 'live',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// 4. Enviar regalo en tiempo real con reparto 90% creador / 10% plataforma
export async function sendGiftRealtime(params: {
  senderUid: string;
  senderEmail?: string | null;
  senderDisplayName: string;
  senderUsername: string;
  senderLevel: number;
  senderVerified?: 'none' | 'cyan' | 'gold';
  senderFounderBadge?: string;
  creatorUid: string;
  coinsCost: number;
  giftName: string;
  giftIcon: string;
  targetType: 'video' | 'live';
  targetId: string;
  pkSide?: 'host' | 'opponent';
  isRemoteLive?: boolean;
  countryCode?: string;
  countryName?: string;
}) {
  if (isBlockedRegion(params.countryCode, params.countryName)) {
    throw new Error('Operación no disponible en esta región.');
  }
  if (params.coinsCost <= 0 || params.coinsCost > 100000) {
    throw new Error('Monto de regalo inválido.');
  }

  const senderRef = doc(db, 'users', params.senderUid);
  const creatorRef = doc(db, 'users', params.creatorUid);
  const giftRef = doc(collection(db, 'gifts'));
  const path = `users/${params.senderUid}`;

  try {
    await runTransaction(db, async (tx) => {
      const senderSnap = await tx.get(senderRef);
      const creatorSnap =
        params.creatorUid !== params.senderUid ? await tx.get(creatorRef) : senderSnap;

      const senderData = senderSnap.exists() ? senderSnap.data() : {};
      const dbCoins = Number(senderData.coinsBalance || 0);

      if (dbCoins < params.coinsCost) {
        throw new Error('Saldo de monedas insuficiente.');
      }

      const creatorShare = Math.floor(params.coinsCost * 0.9);
      const platformShare = params.coinsCost - creatorShare;
      const nextXp = Number(senderData.donorXp || 0) + params.coinsCost;
      const nextLevel = isFounderAccount(params.senderEmail) ? 60 : calculateLevelFromXp(nextXp);

      if (params.creatorUid === params.senderUid) {
        const curEarn = Number(senderData.creatorEarnings || 0);
        const curFee = Number(senderData.platformFeeAccumulated || 0);
        tx.update(senderRef, {
          coinsBalance: dbCoins - params.coinsCost,
          donorXp: nextXp,
          donorLevel: nextLevel,
          creatorEarnings: curEarn + creatorShare,
          platformFeeAccumulated: curFee + platformShare,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(senderRef, {
          coinsBalance: dbCoins - params.coinsCost,
          donorXp: nextXp,
          donorLevel: nextLevel,
          updatedAt: serverTimestamp(),
        });

        if (creatorSnap.exists()) {
          const creatorData = creatorSnap.data() || {};
          const curEarn = Number(creatorData.creatorEarnings || 0);
          const curFee = Number(creatorData.platformFeeAccumulated || 0);
          tx.update(creatorRef, {
            creatorEarnings: curEarn + creatorShare,
            platformFeeAccumulated: curFee + platformShare,
            updatedAt: serverTimestamp(),
          });
        }
      }

      tx.set(giftRef, {
        senderUid: params.senderUid,
        creatorUid: params.creatorUid,
        giftName: sanitizeString(params.giftName, 60),
        coinsCost: params.coinsCost,
        creatorShare,
        platformShare,
        targetType: params.targetType,
        targetId: sanitizeString(params.targetId, 128),
        createdAt: serverTimestamp(),
      });
    });

    if (params.targetType === 'live' && params.isRemoteLive) {
      const liveRef = doc(db, 'lives', params.targetId);
      const liveSnap = await getDoc(liveRef);
      if (liveSnap.exists() && liveSnap.data().status === 'live') {
        const liveData = liveSnap.data();
        const mult =
          liveData.pkMultiplier === 2 || liveData.pkMultiplier === 3 ? liveData.pkMultiplier : 1;
        const pts = params.coinsCost * (liveData.isPkActive ? mult : 1);
        await updateDoc(liveRef, {
          likesCount: increment(params.coinsCost),
          ...(liveData.isPkActive && params.pkSide === 'opponent'
            ? { pkOpponentScore: increment(pts) }
            : liveData.isPkActive
            ? { pkHostScore: increment(pts) }
            : {}),
          updatedAt: serverTimestamp(),
        });

        await sendLiveMessageRealtime(params.targetId, {
          senderUid: params.senderUid,
          displayName: params.senderDisplayName,
          username: params.senderUsername,
          donorLevel: params.senderLevel,
          verified: params.senderVerified,
          founderBadge: params.senderFounderBadge,
          type: 'gift',
          text: `envió ${params.giftIcon} ${params.giftName}`,
          giftName: params.giftName,
          giftIcon: params.giftIcon,
          giftCoins: params.coinsCost,
        });
      }
    }
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Saldo de monedas insuficiente') ||
        error.message.includes('Operación no disponible'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureFirestoreUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
  countryCode: string;
  birthYear: number;
  authProvider?: AuthProvider;
}) {
  const founder = isFounderAccount(params.email);
  if (!founder && isBlockedRegion(params.countryCode, '')) {
    throw new Error('Servicio no disponible en esta región.');
  }

  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'account');

  try {
    const existingSnap = await getDoc(userRef);
    const country = GLOBAL_COUNTRIES.find((c) => c.code === params.countryCode);

    if (!existingSnap.exists()) {
      const cleanUsername = sanitizeString(
        params.username.toLowerCase().replace(/[^a-z0-9_.]/g, ''),
        32
      );
      const safeUsername =
        cleanUsername.length >= 3 ? cleanUsername : `user_${params.uid.slice(0, 8).toLowerCase()}`;

      const batch = writeBatch(db);
      batch.set(userRef, {
        uid: params.uid,
        displayName: sanitizeString(
          founder ? 'CARS LIVE' : params.displayName || 'Creador CarsLive',
          60
        ),
        username: founder ? 'carsliveoficial' : safeUsername,
        avatarUrl: sanitizeString(
          founder
            ? '/src/assets/images/avatar_carslive_founder_1796717024460.jpg'
            : params.avatarUrl || '',
          50000
        ),
        coverUrl: founder ? '/src/assets/images/creator_vlog_tokyo_1796717025848.jpg' : '',
        bio: sanitizeString(
          founder
            ? 'Cuenta oficial de CarsLive Global. Videos cortos, transmisiones LIVE y batallas PK para creadores de todo el mundo.'
            : 'Nuevo creador en CarsLive.',
          300
        ),
        website: founder ? 'https://carslive.app' : '',
        countryCode: founder ? 'GLOBAL' : params.countryCode,
        countryName: founder ? 'Global' : country?.name || params.countryCode,
        hideLocation: founder,
        countryLocked: true,
        verified: founder ? 'gold' : 'none',
        isVerified: founder,
        role: founder ? 'founder' : 'user',
        founderRank: founder ? 1 : null,
        badgeLabel: founder ? '#1 Fundador' : '',
        donorLevel: founder ? 60 : 1,
        donorXp: founder ? 980000 : 0,
        coinsBalance: founder ? FOUNDER_COINS_MIN : 0,
        creatorEarnings: 0,
        platformFeeAccumulated: 0,
        followersCount: founder ? FOUNDER_FOLLOWERS_MIN : 0,
        followingCount: 0,
        totalLikes: founder ? 18940200 : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(privateRef, {
        uid: params.uid,
        email: sanitizeString(params.email, 160),
        authProvider: params.authProvider || 'google',
        birthYear: Math.min(2010, Math.max(1920, params.birthYear)),
        acceptedTerms: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } else if (founder) {
      const cur = existingSnap.data();
      if (
        cur.displayName !== 'CARS LIVE' ||
        cur.username !== 'carsliveoficial' ||
        cur.role !== 'founder' ||
        cur.verified !== 'gold' ||
        cur.badgeLabel !== '#1 Fundador' ||
        !cur.hideLocation ||
        Number(cur.coinsBalance || 0) < FOUNDER_COINS_MIN ||
        Number(cur.followersCount || 0) < FOUNDER_FOLLOWERS_MIN
      ) {
        await updateDoc(userRef, {
          displayName: 'CARS LIVE',
          username: 'carsliveoficial',
          role: 'founder',
          verified: 'gold',
          isVerified: true,
          founderRank: 1,
          badgeLabel: '#1 Fundador',
          hideLocation: true,
          followersCount: Math.max(Number(cur.followersCount || 0), FOUNDER_FOLLOWERS_MIN),
          coinsBalance: Math.max(Number(cur.coinsBalance || 0), FOUNDER_COINS_MIN),
          donorLevel: 60,
          donorXp: Math.max(Number(cur.donorXp || 0), 980000),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      const cur = existingSnap.data();
      if (
        cur.role !== 'user' ||
        cur.founderRank !== null ||
        (cur.verified !== 'cyan' && (cur.isVerified || cur.badgeLabel !== '' || cur.verified !== 'none'))
      ) {
        await updateDoc(userRef, {
          role: 'user',
          founderRank: null,
          badgeLabel: '',
          verified: 'none',
          isVerified: false,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfileRealtime(
  uid: string,
  updates: {
    displayName: string;
    username: string;
    bio: string;
    website: string;
    avatarUrl: string;
    coverUrl: string;
  }
) {
  const path = `users/${uid}`;
  try {
    const cleanHandle = sanitizeString(
      updates.username.toLowerCase().replace(/[^a-z0-9_.]/g, ''),
      32
    );
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeString(updates.displayName, 60),
      username: cleanHandle.length >= 3 ? cleanHandle : `user_${uid.slice(0, 6).toLowerCase()}`,
      bio: sanitizeString(updates.bio, 300),
      website: sanitizeString(updates.website, 200),
      avatarUrl: sanitizeString(updates.avatarUrl, 50000),
      coverUrl: sanitizeString(updates.coverUrl, 50000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function purchaseCoinsRealtime(
  uid: string,
  coinsToAdd: number,
  usdAmount: number,
  method: 'Tarjeta' | 'PayPal'
) {
  const userRef = doc(db, 'users', uid);
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) throw new Error('Perfil no encontrado.');
      const curCoins = Number(snap.data().coinsBalance || 0);
      tx.update(userRef, {
        coinsBalance: curCoins + coinsToAdd,
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        uid,
        type: 'purchase',
        coinsDelta: coinsToAdd,
        usdAmount,
        method,
        description: sanitizeString(
          `Compra verificada de ${coinsToAdd.toLocaleString()} monedas vía ${method}`,
          200
        ),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function publishVideoRealtime(
  videoId: string,
  payload: {
    creatorId: string;
    creatorDisplayName: string;
    creatorUsername: string;
    creatorAvatarUrl?: string;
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
  }
) {
  const path = `videos/${videoId}`;
  try {
    const safeVideoUrl =
      payload.videoUrl && !payload.videoUrl.startsWith('blob:')
        ? sanitizeString(payload.videoUrl, 2000)
        : '';

    await setDoc(doc(db, 'videos', videoId), {
      creatorId: payload.creatorId,
      creatorDisplayName: sanitizeString(payload.creatorDisplayName, 60) || 'Creador CarsLive',
      creatorUsername: sanitizeString(payload.creatorUsername, 32) || 'usuario',
      creatorAvatarUrl: sanitizeString(payload.creatorAvatarUrl || '', 50000),
      caption: sanitizeString(payload.caption || 'Nuevo clip en CarsLive', 500),
      hashtags: payload.hashtags.slice(0, 10).map((t) => sanitizeString(t, 40)),
      category: payload.category,
      musicId: sanitizeString(payload.musicId, 64),
      posterUrl: sanitizeString(
        payload.posterUrl || '/src/assets/images/creator_vlog_tokyo_1796717025848.jpg',
        50000
      ),
      videoUrl: safeVideoUrl,
      duetPosterUrl: sanitizeString(payload.duetPosterUrl || '', 1000),
      duetUsername: sanitizeString(payload.duetUsername || '', 40),
      overlayText: sanitizeString(payload.overlayText || '', 120),
      filterCss: sanitizeString(payload.filterCss || '', 120),
      durationSec: Math.min(600, Math.max(1, Math.round(payload.durationSec || 15))),
      likesCount: 0,
      commentsCount: 0,
      savesCount: 0,
      sharesCount: 0,
      repostsCount: 0,
      viewsCount: 1,
      pinned: false,
      isPrivate: Boolean(payload.isPrivate),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startLiveRealtime(
  liveId: string,
  payload: {
    hostId: string;
    hostDisplayName: string;
    hostUsername: string;
    hostAvatarUrl?: string;
    hostVerified?: 'none' | 'cyan' | 'gold';
    hostDonorLevel?: number;
    title: string;
    mode: 'camera' | 'gaming';
    gameCategory?: string;
    coverUrl: string;
  }
) {
  const path = `lives/${liveId}`;
  try {
    await setDoc(doc(db, 'lives', liveId), {
      hostId: payload.hostId,
      hostDisplayName: sanitizeString(payload.hostDisplayName, 60) || 'Creador CarsLive',
      hostUsername: sanitizeString(payload.hostUsername, 32) || 'usuario',
      hostAvatarUrl: sanitizeString(payload.hostAvatarUrl || '', 50000),
      hostVerified: payload.hostVerified || 'none',
      hostDonorLevel: Math.min(60, Math.max(1, Math.round(payload.hostDonorLevel || 1))),
      title: sanitizeString(payload.title || 'Directo en CarsLive', 140),
      mode: payload.mode,
      gameCategory: sanitizeString(payload.gameCategory || '', 60),
      coverUrl: sanitizeString(
        payload.coverUrl || '/src/assets/images/creator_gaming_setup_1796717027644.jpg',
        50000
      ),
      status: 'live',
      viewersCount: 1,
      likesCount: 0,
      musicId: 'track-founder',
      isPkActive: false,
      pkOpponentId: 'user-volt',
      pkHostScore: 0,
      pkOpponentScore: 0,
      pkTimeLeftSec: 180,
      pkMultiplier: 1,
      startedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function tapLiveLikeRealtime(liveId: string) {
  const path = `lives/${liveId}`;
  try {
    await updateDoc(doc(db, 'lives', liveId), {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('No document to update')) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function updateLivePkRealtime(
  liveId: string,
  patch: Partial<
    Pick<
      LiveStream,
      'isPkActive' | 'pkOpponentId' | 'pkHostScore' | 'pkOpponentScore' | 'pkTimeLeftSec' | 'pkMultiplier'
    >
  >
) {
  const path = `lives/${liveId}`;
  try {
    await updateDoc(doc(db, 'lives', liveId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('No document to update')) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}
