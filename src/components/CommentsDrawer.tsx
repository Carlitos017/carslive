import React, { useState } from 'react';
import { CornerDownRight, Heart, Pin, Send, X } from 'lucide-react';
import { UserProfile, VideoComment } from '../types';
import { FounderPlaque, LevelBadge, VerifiedBadge } from './LevelBadge';

interface CommentsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  comments: VideoComment[];
  currentUser: UserProfile | null;
  onAddComment: (text: string, parentId?: string) => void;
  onToggleCommentLike: (commentId: string) => void;
  onOpenProfile: (userId: string) => void;
  onRequireAuth: () => void;
}

const QUICK_EMOJIS = ['😂', '🔥', '❤️', '👏', '😮', '😭'];

export const CommentsDrawer: React.FC<CommentsDrawerProps> = ({
  isOpen,
  onClose,
  comments,
  currentUser,
  onAddComment,
  onToggleCommentLike,
  onOpenProfile,
  onRequireAuth,
}) => {
  const [text, setText] = useState('');
  const [replyingTo, setReplyingTo] = useState<VideoComment | null>(null);
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const topLevel = comments
    .filter((c) => !c.parentId)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  const getReplies = (parentId: string) =>
    comments.filter((c) => c.parentId === parentId).sort((a, b) => a.createdAt - b.createdAt);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!text.trim()) return;
    onAddComment(text, replyingTo?.id);
    if (replyingTo) {
      setExpandedParents((prev) => ({ ...prev, [replyingTo.id]: true }));
    }
    setText('');
    setReplyingTo(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] h-[74dvh] md:h-[640px] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Handle + Header */}
        <div className="pt-2.5 pb-3 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="w-8" />
          <div className="flex flex-col items-center">
            <div className="w-10 h-1 bg-zinc-700 rounded-full mb-2 md:hidden" />
            <h3 className="font-display text-sm font-bold text-white">
              Comentarios <span className="font-mono-num text-zinc-400">({comments.length})</span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar comentarios"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-[#1E1E1E] text-zinc-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments list */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {topLevel.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-zinc-400 py-10">
              <p className="text-sm font-medium text-zinc-300">Sé el primero en comentar</p>
              <p className="text-xs text-zinc-500 mt-1">
                Comparte tu opinión con la comunidad de CarsLive.
              </p>
            </div>
          ) : (
            topLevel.map((c) => {
              const replies = getReplies(c.id);
              const isExpanded = !!expandedParents[c.id];

              return (
                <div key={c.id} className="space-y-2.5">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProfile(c.userId);
                      }}
                      className="w-9 h-9 rounded-full overflow-hidden bg-[#1E1E1E] border border-white/10 shrink-0 flex items-center justify-center"
                    >
                      {c.avatarUrl ? (
                        <img
                          src={c.avatarUrl}
                          alt={c.displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-xs font-bold text-white">
                          {c.displayName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProfile(c.userId);
                          }}
                          className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1"
                        >
                          <span>{c.displayName}</span>
                          <VerifiedBadge verified={c.verified} size="xs" />
                        </button>
                        {c.founderBadge && <FounderPlaque label={c.founderBadge} />}
                        <LevelBadge level={c.donorLevel} size="xs" />
                        {c.pinned && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#FE2C55]">
                            <Pin className="w-2.5 h-2.5" />
                            Fijado
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-white mt-0.5 break-words">{c.text}</p>

                      <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-500">
                        <span>
                          {new Date(c.createdAt).toLocaleTimeString('es-ES', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(c)}
                          className="font-semibold text-zinc-400 hover:text-white"
                        >
                          Responder
                        </button>
                        {c.creatorLiked && (
                          <span className="text-[10px] text-[#FE2C55] font-semibold">
                            Le gustó al creador
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleCommentLike(c.id)}
                      className="min-w-[40px] min-h-[40px] flex flex-col items-center justify-center text-zinc-400 hover:text-white shrink-0"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          c.likedByMe ? 'text-[#FE2C55] fill-[#FE2C55]' : ''
                        }`}
                      />
                      <span className="font-mono-num text-[11px] mt-0.5">{c.likes}</span>
                    </button>
                  </div>

                  {/* Nested Replies */}
                  {replies.length > 0 && (
                    <div className="pl-12 space-y-2.5">
                      {!isExpanded ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedParents((prev) => ({ ...prev, [c.id]: true }))
                          }
                          className="text-xs font-semibold text-zinc-400 hover:text-white flex items-center gap-1"
                        >
                          <CornerDownRight className="w-3.5 h-3.5" />
                          <span>Ver {replies.length} respuesta(s)</span>
                        </button>
                      ) : (
                        replies.map((r) => (
                          <div key={r.id} className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenProfile(r.userId);
                              }}
                              className="w-7 h-7 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0 flex items-center justify-center"
                            >
                              {r.avatarUrl ? (
                                <img
                                  src={r.avatarUrl}
                                  alt={r.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[10px] font-bold">
                                  {r.displayName.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="text-xs font-semibold text-zinc-300">
                                  {r.displayName}
                                </span>
                                <VerifiedBadge verified={r.verified} size="xs" />
                                <LevelBadge level={r.donorLevel} size="xs" />
                              </div>
                              <p className="text-xs text-white mt-0.5 break-words">{r.text}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleCommentLike(r.id)}
                              className="flex flex-col items-center text-zinc-400 hover:text-white px-1"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  r.likedByMe ? 'text-[#FE2C55] fill-[#FE2C55]' : ''
                                }`}
                              />
                              <span className="font-mono-num text-[10px]">{r.likes}</span>
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quick Emoji Bar + Reply Banner + Input */}
        <div className="border-t border-white/10 bg-[#121212] shrink-0 pb-safe">
          {replyingTo && (
            <div className="px-4 py-1.5 bg-[#1E1E1E] flex items-center justify-between text-xs text-zinc-300">
              <span>
                Respondiendo a <strong className="text-white">@{replyingTo.username}</strong>
              </span>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="px-4 pt-2 flex items-center justify-between gap-2">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setText((prev) => `${prev}${emoji}`)}
                className="text-lg hover:scale-125 transition-transform"
              >
                {emoji}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                replyingTo
                  ? `Responder a @${replyingTo.username}...`
                  : currentUser
                  ? 'Añadir comentario...'
                  : 'Inicia sesión para comentar...'
              }
              onFocus={() => {
                if (!currentUser) onRequireAuth();
              }}
              className="flex-1 bg-[#1E1E1E] text-white placeholder:text-zinc-500 text-sm rounded-xl px-4 py-2.5 border border-white/10 focus:outline-none focus:border-[#25F4EE]"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label="Enviar comentario"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#FE2C55] disabled:bg-[#1E1E1E] disabled:text-zinc-500 text-white flex items-center justify-center transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
