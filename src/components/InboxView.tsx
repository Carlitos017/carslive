import React, { useState } from 'react';
import { ArrowLeft, CheckCheck, MessageSquare, Send, UserPlus } from 'lucide-react';
import { ChatThread, DirectMessage, NotificationItem, UserProfile } from '../types';
import { LevelBadge, VerifiedBadge } from './LevelBadge';

interface InboxViewProps {
  currentUser: UserProfile | null;
  users: UserProfile[];
  notifications: NotificationItem[];
  threads: ChatThread[];
  directMessages: DirectMessage[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string | null) => void;
  onSendMessage: (threadId: string, text: string) => void;
  onMarkAllRead: () => void;
  onOpenProfile: (userId: string) => void;
  onRequireAuth: () => void;
}

export const InboxView: React.FC<InboxViewProps> = ({
  currentUser,
  users,
  notifications,
  threads,
  directMessages,
  activeThreadId,
  onSelectThread,
  onSendMessage,
  onMarkAllRead,
  onOpenProfile,
  onRequireAuth,
}) => {
  const [tab, setTab] = useState<'activity' | 'messages'>('messages');
  const [notifFilter, setNotifFilter] = useState<'all' | 'follow' | 'like' | 'comment'>('all');
  const [msgText, setMsgText] = useState('');

  if (!currentUser) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-6 text-center bg-black pb-20">
        <div className="w-16 h-16 rounded-2xl bg-[#121212] border border-white/10 flex items-center justify-center text-[#FE2C55] mb-4">
          <MessageSquare className="w-8 h-8" />
        </div>
        <h2 className="font-display text-xl font-bold text-white">Bandeja de Entrada</h2>
        <p className="text-sm text-zinc-400 mt-1.5 max-w-xs">
          Inicia sesión o crea tu cuenta para recibir notificaciones y chatear en privado con otros creadores.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="mt-5 px-6 py-3 rounded-xl bg-[#FE2C55] text-white text-sm font-bold"
        >
          Iniciar sesión o registrarse
        </button>
      </div>
    );
  }

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activePartner = activeThread
    ? users.find((u) => u.id === activeThread.participantId)
    : null;
  const threadMessages = activeThread
    ? directMessages.filter((m) => m.threadId === activeThread.id)
    : [];

  const filteredNotifications = notifications.filter((n) =>
    notifFilter === 'all' ? true : n.type === notifFilter
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !msgText.trim()) return;
    onSendMessage(activeThread.id, msgText);
    setMsgText('');
  };

  if (activeThread && activePartner) {
    return (
      <div className="w-full h-full flex flex-col bg-black pb-16 md:pb-0">
        {/* Chat Header */}
        <div className="px-4 py-3 bg-[#121212] border-b border-white/10 flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onSelectThread(null)}
            aria-label="Volver a mensajes"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-[#1E1E1E] text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenProfile(activePartner.id)}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
          >
            <div className="relative w-10 h-10 rounded-full overflow-hidden bg-[#1E1E1E] border border-white/15 shrink-0 flex items-center justify-center">
              {activePartner.avatarUrl ? (
                <img
                  src={activePartner.avatarUrl}
                  alt={activePartner.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-bold text-sm text-white">
                  {activePartner.displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-white truncate">
                  {activePartner.displayName}
                </span>
                <VerifiedBadge verified={activePartner.verified} size="xs" />
                <LevelBadge level={activePartner.donorLevel} size="xs" />
              </div>
              <p className="text-[11px] text-zinc-400">
                {activeThread.online ? 'En línea ahora' : `@${activePartner.username}`}
              </p>
            </div>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {threadMessages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              Envía el primer mensaje a @{activePartner.username}
            </div>
          ) : (
            threadMessages.map((m) => {
              const isMine = m.senderId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                      isMine
                        ? 'bg-[#FE2C55] text-white rounded-br-sm'
                        : 'bg-[#121212] border border-white/10 text-zinc-100 rounded-bl-sm'
                    }`}
                  >
                    <p className="break-words">{m.text}</p>
                    <p
                      className={`text-[10px] mt-1 ${
                        isMine ? 'text-white/75 text-right' : 'text-zinc-500'
                      }`}
                    >
                      {new Date(m.createdAt).toLocaleTimeString('es-ES', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Chat Input */}
        <form
          onSubmit={handleSend}
          className="p-3 bg-[#121212] border-t border-white/10 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={msgText}
            onChange={(e) => setMsgText(e.target.value)}
            placeholder="Escribe un mensaje directo..."
            className="flex-1 bg-[#1E1E1E] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#25F4EE]"
          />
          <button
            type="submit"
            disabled={!msgText.trim()}
            aria-label="Enviar mensaje"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#25F4EE] text-black disabled:bg-[#1E1E1E] disabled:text-zinc-500 flex items-center justify-center"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full h-full overflow-y-auto bg-black pb-24 md:pb-8">
      <div className="max-w-3xl mx-auto px-4 pt-4 md:pt-6 space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-white">Bandeja de Entrada</h1>
          {tab === 'activity' && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs text-[#25F4EE] font-semibold flex items-center gap-1"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Marcar leídas</span>
            </button>
          )}
        </div>

        {/* Switch Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#121212] border border-white/10 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`py-2.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'messages' ? 'bg-[#1E1E1E] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Mensajes Directos
          </button>
          <button
            type="button"
            onClick={() => setTab('activity')}
            className={`py-2.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'activity' ? 'bg-[#1E1E1E] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Actividad ({notifications.filter((n) => !n.read).length})
          </button>
        </div>

        {tab === 'messages' ? (
          <div className="space-y-2">
            {threads.map((thread) => {
              const partner = users.find((u) => u.id === thread.participantId);
              if (!partner) return null;
              const msgs = directMessages.filter((m) => m.threadId === thread.id);
              const lastMsg = msgs[msgs.length - 1];

              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className="w-full flex items-center gap-3 p-3.5 rounded-2xl bg-[#121212] border border-white/10 hover:bg-[#1E1E1E] text-left transition-colors"
                >
                  <div className="relative w-12 h-12 rounded-full overflow-hidden bg-[#1E1E1E] border border-white/15 shrink-0 flex items-center justify-center">
                    {partner.avatarUrl ? (
                      <img
                        src={partner.avatarUrl}
                        alt={partner.displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-bold text-base text-white">
                        {partner.displayName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-white truncate">
                        {partner.displayName}
                      </span>
                      <VerifiedBadge verified={partner.verified} size="xs" />
                      <LevelBadge level={partner.donorLevel} size="xs" />
                    </div>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">
                      {lastMsg ? lastMsg.text : `Toca para chatear con @${partner.username}`}
                    </p>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-[11px] text-zinc-500">
                      {thread.online ? 'En línea' : 'Desconectado'}
                    </p>
                    {thread.unreadCount > 0 && (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#FE2C55] text-white font-mono-num text-[10px] font-bold">
                        {thread.unreadCount}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'Todas' },
                { id: 'follow', label: 'Seguidores' },
                { id: 'like', label: 'Me gusta' },
                { id: 'comment', label: 'Comentarios' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setNotifFilter(f.id as typeof notifFilter)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    notifFilter === f.id
                      ? 'bg-[#FE2C55] text-white'
                      : 'bg-[#121212] text-zinc-400 border border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border ${
                    n.read
                      ? 'bg-[#121212] border-white/10'
                      : 'bg-[#1E1E1E] border-[#FE2C55]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(n.actorId)}
                    className="w-11 h-11 rounded-full overflow-hidden bg-[#1E1E1E] shrink-0 flex items-center justify-center"
                  >
                    {n.actorAvatar ? (
                      <img
                        src={n.actorAvatar}
                        alt={n.actorName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <UserPlus className="w-5 h-5 text-white" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(n.actorId)}
                        className="text-sm font-bold text-white hover:underline truncate"
                      >
                        {n.actorName}
                      </button>
                      <LevelBadge level={n.actorLevel} size="xs" />
                    </div>
                    <p className="text-xs text-zinc-300 mt-0.5">{n.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
