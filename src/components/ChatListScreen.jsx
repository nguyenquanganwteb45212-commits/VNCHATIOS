// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\ChatListScreen.jsx
// JavaScript (JSX) / src/components/ChatListScreen.jsx / Browser / VNCHAT Distinct Glass Card Chat List + Animated Badges
import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  Bookmark,
  Bot,
  Check,
  CheckCheck,
  ChevronLeft,
  Crown,
  Image as ImageIcon,
  Lock,
  MailOpen,
  Megaphone,
  MoreHorizontal,
  Pin,
  Play,
  Plus,
  Search,
  SquarePen,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_ACCOUNTS } from '../data/seedData';
import { formatTime } from '../utils/storage';
import { AvatarMedia, getVisibleAvatarMedia } from './AvatarMedia';
import { AccountBadgeCluster, VNChatLogo } from './AnimatedBadges';

const TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'private', label: 'Cá nhân' },
  { id: 'group', label: 'Nhóm' },
  { id: 'channel', label: 'Kênh' },
  { id: 'unread', label: 'Chưa đọc' },
];

export function resolveChatMeta(chat, activeAccount, accounts = DEFAULT_ACCOUNTS) {
  if (chat.type === 'saved') {
    return {
      title: 'Tin nhắn đã lưu',
      initials: '★',
      color: 'from-indigo-500 to-fuchsia-600',
      subtitle: 'Kho lưu trữ cá nhân',
      isSaved: true,
    };
  }
  if (chat.type === 'bot') {
    return {
      title: chat.title || 'VNBot',
      avatarMedia: chat.avatarMedia || { type: 'image', url: '/avatars/vnbot.jpg' },
      initials: chat.initials || '🤖',
      color: chat.color || 'from-violet-500 to-fuchsia-600',
      subtitle: 'bot · bấm lệnh / bên dưới',
      isBot: true,
    };
  }
  if (chat.type === 'private') {
    const otherId = (chat.participants || []).find((id) => id !== activeAccount);
    if (otherId && accounts[otherId]) {
      const other = accounts[otherId];
      const displayTitle =
        other.label && other.label.toLowerCase() !== (other.name || '').toLowerCase()
          ? `${other.name} (${other.label})`
          : other.name;
      return {
        title: displayTitle,
        accountObj: other,
        avatarMedia: getVisibleAvatarMedia(other),
        coverMedia: other.coverMedia || null,
        initials: other.initials,
        color: other.color,
        subtitle: chat.isSecret
          ? `🔐 Bí mật · tự hủy ${chat.selfDestructSec || 15}s`
          : other.status,
        online: true,
        peerId: otherId,
      };
    }
    return {
      title: chat.contactName || 'Người dùng',
      avatarMedia: chat.contactAvatarMedia || null,
      initials: chat.contactInitials || 'U',
      color: chat.contactColor || 'from-slate-500 to-slate-600',
      subtitle: chat.isSecret
        ? `🔐 Bí mật · tự hủy ${chat.selfDestructSec || 15}s`
        : chat.contactStatus || 'trực tuyến',
      online: chat.contactStatus === 'trực tuyến',
      peerId: chat.contactId || chat.id,
    };
  }
  if (chat.type === 'group') {
    return {
      title: chat.title,
      avatarMedia: chat.avatarMedia || { type: 'image', url: '/avatars/community.svg' },
      initials: chat.initials || chat.title.slice(0, 2).toUpperCase(),
      color: chat.color || 'from-indigo-500 to-purple-600',
      subtitle: `${chat.members?.length || 2} thành viên`,
    };
  }
  return {
    title: chat.title,
    avatarMedia: chat.avatarMedia || { type: 'image', url: '/avatars/channel.svg' },
    initials: chat.initials || 'CH',
    color: chat.color || 'from-cyan-500 to-indigo-600',
    subtitle: `${(chat.subscribers || 1000).toLocaleString('vi-VN')} người theo dõi`,
  };
}

export default function ChatListScreen({
  dark,
  activeAccount,
  accounts,
  chats,
  stories,
  drafts,
  isSuperAdmin = false,
  onOpenAdminPanel,
  onSelectChat,
  onOpenNewGroup,
  onOpenSaved,
  onOpenStory,
  onOpenStoryComposer,
  onTogglePinChat,
  onToggleMuteChat,
  onToggleArchiveChat,
  onMarkChatUnread,
  onDeleteChat,
}) {
  const [activeTab, setActiveTab] = useState('all');
  const [query, setQuery] = useState('');
  const [menuChatId, setMenuChatId] = useState(null);
  const [viewingArchive, setViewingArchive] = useState(false);

  const accessibleChats = useMemo(() => {
    return chats.filter((chat) => {
      if (chat.type === 'saved') return chat.ownerId === activeAccount;
      if (chat.type === 'private') return chat.participants?.includes(activeAccount);
      return true;
    });
  }, [chats, activeAccount]);

  const archivedCount = useMemo(
    () => accessibleChats.filter((c) => c.archived).length,
    [accessibleChats]
  );

  const visibleChats = useMemo(() => {
    const q = query.trim().toLowerCase();

    return accessibleChats
      .filter((chat) => (viewingArchive ? Boolean(chat.archived) : !chat.archived))
      .filter((chat) => {
        if (viewingArchive) return true;
        if (activeTab === 'all') return true;
        if (activeTab === 'private') return chat.type === 'private' || chat.type === 'saved' || chat.type === 'bot';
        if (activeTab === 'unread') {
          return (
            chat.markedUnread ||
            chat.messages.some(
              (m) => m.senderId !== activeAccount && !(m.readBy || []).includes(activeAccount)
            )
          );
        }
        return chat.type === activeTab;
      })
      .filter((chat) => {
        if (!q) return true;
        const meta = resolveChatMeta(chat, activeAccount, accounts);
        if (meta.title.toLowerCase().includes(q)) return true;
        return chat.messages.some((m) => (m.text || '').toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.type === 'saved' && b.type !== 'saved') return -1;
        if (b.type === 'saved' && a.type !== 'saved') return 1;
        if (a.pinned && !b.pinned) return -1;
        if (b.pinned && !a.pinned) return 1;
        const aTime = a.messages[a.messages.length - 1]?.createdAt || 0;
        const bTime = b.messages[b.messages.length - 1]?.createdAt || 0;
        return bTime - aTime;
      });
  }, [accessibleChats, viewingArchive, activeAccount, accounts, activeTab, query]);

  const currentAccountInfo =
    accounts?.[activeAccount] ||
    DEFAULT_ACCOUNTS[activeAccount] ||
    Object.values(accounts || {})[0] ||
    { id: 'guest', name: 'VNCHAT', initials: 'VN', color: 'from-blue-600 to-indigo-700' };

  return (
    <div
      className="lux-bg relative flex min-h-0 flex-1 flex-col transition-colors duration-300"
      onClick={() => setMenuChatId(null)}
    >
      {/* Crisp Editorial VNCHAT Header */}
      <div className="flex items-center justify-between px-4 pb-2 pt-2">
        {viewingArchive ? (
          <button
            type="button"
            onClick={() => setViewingArchive(false)}
            className="flex items-center gap-0.5 text-[13.5px] font-bold"
            style={{ color: 'var(--lux-accent)' }}
          >
            <ChevronLeft className="h-5 w-5" />
            <span>Hộp thư</span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <VNChatLogo className="h-9 w-9 shrink-0 shadow-sm" />
            <div>
              <h1 className="text-[17px] font-extrabold leading-none tracking-tight">
                VNCHAT
              </h1>
              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <span>{currentAccountInfo.name}</span>
                <AccountBadgeCluster account={currentAccountInfo} size={13} />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {!viewingArchive && isSuperAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdminPanel?.()}
              title="Mở Bảng Điều Khiển Super Admin"
              className="flex h-9 items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 text-[11.5px] font-bold text-amber-400 transition active:scale-95"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Admin</span>
            </button>
          )}
          {!viewingArchive && (
            <button
              type="button"
              onClick={onOpenSaved}
              title="Tin nhắn đã lưu"
              className="lux-card flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
              style={{ color: 'var(--lux-accent)' }}
            >
              <Bookmark className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewGroup}
            title="Tạo nhóm / kênh / chat bí mật"
            className="nova-gradient flex h-9 w-9 items-center justify-center rounded-full text-white shadow-sm transition active:scale-95"
          >
            <SquarePen className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Stories Strip (Circular Avatars) */}
      {!viewingArchive && (
        <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto px-4 pb-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenStoryComposer}
            className="flex shrink-0 flex-col items-center gap-1"
          >
            <div className="relative">
              <AvatarMedia
                media={getVisibleAvatarMedia(currentAccountInfo)}
                initials={currentAccountInfo.initials}
                color={currentAccountInfo.color}
                className="h-12 w-12 rounded-full text-xs shadow"
              />
              <span
                className={`nova-gradient absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-white ${
                  dark ? 'border-[#0b0d1a]' : 'border-[#f5f6fc]'
                }`}
              >
                <Plus className="h-3 w-3" strokeWidth={3} />
              </span>
            </div>
            <span className="max-w-[56px] truncate text-[10.5px] font-semibold text-slate-400">
              Đăng tin
            </span>
          </button>

          {stories.map((story, idx) => {
            const viewed = (story.viewedBy || []).includes(activeAccount);
            const authorAcc = accounts[story.authorId];
            const storyMediaType = story.media?.type || null;
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => onOpenStory(idx)}
                className="flex shrink-0 flex-col items-center gap-1"
              >
                <div className="relative">
                  <div
                    className={`rounded-full p-[2px] ${
                      viewed
                        ? dark
                          ? 'bg-slate-700'
                          : 'bg-slate-300'
                        : 'lux-ring'
                    }`}
                  >
                    <AvatarMedia
                      media={getVisibleAvatarMedia(authorAcc) || story.avatarMedia || null}
                      initials={story.initials}
                      color={story.avatarColor}
                      className={`h-11 w-11 rounded-full border-2 text-xs ${
                        dark ? 'border-[#0b0f15]' : 'border-[#f4f6fa]'
                      }`}
                    />
                  </div>
                  {storyMediaType && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border text-white shadow ${
                        storyMediaType === 'video' ? 'bg-[#2e7cf6]' : 'bg-emerald-500'
                      } ${dark ? 'border-[#0b0f15]' : 'border-[#f4f6fa]'}`}
                    >
                      {storyMediaType === 'video' ? (
                        <Play className="ml-[1px] h-2.5 w-2.5 fill-white" />
                      ) : (
                        <ImageIcon className="h-2.5 w-2.5" />
                      )}
                    </span>
                  )}
                </div>
                <span className="max-w-[56px] truncate text-[10.5px] font-semibold">
                  {story.authorName.split(' ').slice(-1)[0]}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Luxury Glass Search Input */}
      <div className="px-4 pb-2">
        <div
          className={`lux-card flex items-center gap-2 rounded-2xl px-3.5 py-2 text-[13.5px] ${
            dark ? 'text-slate-100' : 'text-slate-800'
          }`}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--lux-accent)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm đoạn chat, tin nhắn..."
            className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-slate-400"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="text-slate-400">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Distinct Pill Filter Bar */}
      {!viewingArchive && (
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-4 pb-2.5">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold transition ${
                  isActive
                    ? 'nova-gradient text-white shadow-md'
                    : dark
                    ? 'lux-card text-slate-300 hover:text-white'
                    : 'lux-card text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Elevated Card Chat List (Safe clearance for Bottom Bar) */}
      <div className="tele-scroll flex-1 space-y-1.5 overflow-y-auto px-3 pb-28">
        {!viewingArchive && archivedCount > 0 && activeTab === 'all' && !query && (
          <button
            type="button"
            onClick={() => setViewingArchive(true)}
            className="lux-card flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-500/20 text-slate-400">
              <Archive className="h-4 w-4" />
            </div>
            <div className="flex flex-1 items-center justify-between">
              <div>
                <div className="text-[13.5px] font-bold">Đoạn chat đã lưu trữ</div>
                <div className="text-[11.5px] text-slate-400">{archivedCount} cuộc trò chuyện</div>
              </div>
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-400">
                {archivedCount}
              </span>
            </div>
          </button>
        )}

        {visibleChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Search className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-[13.5px] font-semibold text-slate-400">Không có cuộc trò chuyện nào</p>
          </div>
        ) : (
          visibleChats.map((chat) => {
            const meta = resolveChatMeta(chat, activeAccount, accounts);
            const lastMsg = chat.messages[chat.messages.length - 1];
            const draftKey = `${activeAccount}:${chat.id}`;
            const draftText = drafts?.[draftKey];

            const unreadCount = chat.messages.filter(
              (m) => m.senderId !== activeAccount && !(m.readBy || []).includes(activeAccount)
            ).length;

            const isOwnLast = lastMsg?.senderId === activeAccount;
            const isReadByOther =
              isOwnLast &&
              (chat.type === 'saved' ||
                (lastMsg?.readBy || []).some((id) => id !== activeAccount));

            let previewText = 'Chưa có tin nhắn';
            if (lastMsg) {
              if (lastMsg.isE2EE || lastMsg.e2ee) previewText = '🔐 Tin nhắn mã hóa E2EE';
              else if (lastMsg.premiumGift) previewText = '🎁 Quà tặng VNCHAT Premium';
              else if (lastMsg.sticker) previewText = `${lastMsg.sticker.emoji} Sticker`;
              else if (lastMsg.gif) previewText = `GIF · ${lastMsg.gif.title}`;
              else if (lastMsg.videoNote) previewText = '🎥 Tin nhắn video tròn';
              else if (lastMsg.voice) previewText = '🎤 Tin nhắn thoại';
              else if (lastMsg.poll) previewText = `📊 ${lastMsg.poll.question}`;
              else if (lastMsg.file) previewText = `📎 ${lastMsg.file.name}`;
              else if (lastMsg.location) previewText = `📍 ${lastMsg.location.name}`;
              else if (lastMsg.image && !lastMsg.text) previewText = '🖼️ Hình ảnh';
              else if (lastMsg.image && lastMsg.text) previewText = `🖼️ ${lastMsg.text}`;
              else previewText = (lastMsg.text || '').replace(/(\*\*|~~|\|\||`|\*)/g, '');
            }

            const isMenuOpen = menuChatId === chat.id;

            return (
              <div key={chat.id} className="relative">
                <div
                  onClick={() => onSelectChat(chat.id)}
                  className="lux-card flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition"
                >
                  <div className="relative shrink-0">
                    <AvatarMedia
                      media={meta.avatarMedia}
                      initials={meta.initials}
                      color={meta.color}
                      icon={meta.isSaved ? <Bookmark className="h-5 w-5 fill-white text-white" /> : null}
                      className="h-[46px] w-[46px] rounded-full text-[14px] shadow-sm"
                    />
                    {meta.online && (
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 bg-emerald-400 ${
                          dark ? 'border-[#14172b]' : 'border-white'
                        }`}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1">
                        {chat.isSecret && <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                        {chat.type === 'bot' && <Bot className="h-3.5 w-3.5 shrink-0 text-fuchsia-400" />}
                        {chat.type === 'group' && <Users className="h-3.5 w-3.5 shrink-0 text-indigo-400" />}
                        {chat.type === 'channel' && <Megaphone className="h-3.5 w-3.5 shrink-0 text-pink-500" />}
                        <span
                          className={`truncate text-[14px] font-bold ${
                            chat.isSecret ? 'text-emerald-500' : ''
                          }`}
                        >
                          {meta.title}
                        </span>
                        {meta.accountObj && <AccountBadgeCluster account={meta.accountObj} size={14} />}
                        {chat.muted && <BellOff className="h-3 w-3 shrink-0 text-slate-400" />}
                      </div>

                      <div className="flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
                        {isOwnLast && (
                          <span className={isReadByOther ? 'text-indigo-500' : 'text-slate-400'}>
                            {isReadByOther ? <CheckCheck className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                          </span>
                        )}
                        <span>{lastMsg ? formatTime(lastMsg.createdAt) : ''}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuChatId((prev) => (prev === chat.id ? null : chat.id));
                          }}
                          className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-indigo-500/15"
                        >
                          <MoreHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <p className={`truncate text-[12.5px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {draftText ? (
                          <>
                            <span className="font-semibold text-rose-500">Bản nháp: </span>
                            <span>{draftText}</span>
                          </>
                        ) : (
                          <>
                            {lastMsg && chat.type === 'group' && (
                              <span className="font-semibold text-indigo-500">
                                {lastMsg.senderId === activeAccount ? 'Bạn' : lastMsg.senderName}:{' '}
                              </span>
                            )}
                            {previewText}
                          </>
                        )}
                      </p>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {unreadCount > 0 ? (
                          <span
                            className={`flex h-[19px] min-w-[19px] items-center justify-center rounded-full px-1.5 text-[10.5px] font-bold text-white ${
                              chat.muted ? 'bg-slate-400' : 'nova-gradient'
                            }`}
                          >
                            {unreadCount}
                          </span>
                        ) : chat.markedUnread ? (
                          <span className="nova-gradient h-2.5 w-2.5 rounded-full" />
                        ) : chat.pinned ? (
                          <Pin className="h-3 w-3 rotate-45 text-indigo-400" />
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Chat Quick Menu */}
                {isMenuOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute right-4 top-10 z-40 w-48 rounded-2xl p-1.5 text-[12.5px] font-semibold shadow-xl ring-1 ${
                      dark ? 'bg-[#1a1f36] text-white ring-indigo-500/30' : 'bg-white text-slate-800 ring-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePinChat(chat.id);
                        setMenuChatId(null);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 ${
                        dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{chat.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onMarkChatUnread(chat.id);
                        setMenuChatId(null);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 ${
                        dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                      }`}
                    >
                      <MailOpen className="h-3.5 w-3.5 text-fuchsia-500" />
                      <span>{chat.markedUnread ? 'Đánh dấu đã đọc' : 'Đánh dấu chưa đọc'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleMuteChat(chat.id);
                        setMenuChatId(null);
                      }}
                      className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 ${
                        dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                      }`}
                    >
                      {chat.muted ? <Bell className="h-3.5 w-3.5 text-emerald-500" /> : <BellOff className="h-3.5 w-3.5 text-amber-500" />}
                      <span>{chat.muted ? 'Bật thông báo' : 'Tắt thông báo'}</span>
                    </button>
                    {chat.type !== 'saved' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onToggleArchiveChat(chat.id);
                            setMenuChatId(null);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 ${
                            dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                          }`}
                        >
                          {chat.archived ? <ArchiveRestore className="h-3.5 w-3.5 text-emerald-500" /> : <Archive className="h-3.5 w-3.5 text-slate-400" />}
                          <span>{chat.archived ? 'Bỏ lưu trữ' : 'Lưu trữ đoạn chat'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteChat(chat.id);
                            setMenuChatId(null);
                          }}
                          className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-rose-500 ${
                            dark ? 'hover:bg-white/10' : 'hover:bg-rose-50'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa cuộc trò chuyện</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
