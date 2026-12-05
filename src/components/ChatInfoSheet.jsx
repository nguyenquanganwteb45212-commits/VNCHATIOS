// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\ChatInfoSheet.jsx
// JavaScript (JSX) / src/components/ChatInfoSheet.jsx / Browser / Telegram Chat Profile & Shared Media Sheet
import React from 'react';
import {
  Ban,
  Bell,
  BellOff,
  Bookmark,
  ChevronLeft,
  Flag,
  Image as ImageIcon,
  Phone,
  Search,
  Trash2,
  Unlock,
  Users,
  Video,
} from 'lucide-react';
import { CONTACTS } from '../data/seedData';
import { resolveChatMeta } from './ChatListScreen';
import { AvatarMedia, CoverMediaBackdrop, getVisibleAvatarMedia } from './AvatarMedia';
import { AdminTqtInfoSheet } from './AdminTqtProfile';

export default function ChatInfoSheet({
  dark,
  chat,
  activeAccount,
  accounts,
  onClose,
  onToggleMute,
  onClearHistory,
  onStartCall,
  onSearchInChat,
  isBlocked,
  onToggleBlock,
  onReportChat,
}) {
  const meta = resolveChatMeta(chat, activeAccount, accounts);
  const sharedPhotos = chat.messages.filter((m) => m.image);
  const targetAccount = meta.accountObj || (meta.peerId ? accounts?.[meta.peerId] : null);
  const isAdminProfile =
    chat.type === 'private' &&
    Boolean(
      targetAccount &&
        (targetAccount.id === 'ADMIN' ||
          targetAccount.role === 'Super Admin' ||
          targetAccount.isSoleOwnerAdmin)
    );

  if (isAdminProfile) {
    return (
      <AdminTqtInfoSheet
        dark={dark}
        chat={chat}
        meta={meta}
        account={targetAccount}
        sharedPhotos={sharedPhotos}
        isBlocked={isBlocked}
        onClose={onClose}
        onStartCall={onStartCall}
        onToggleMute={onToggleMute}
        onSearchInChat={onSearchInChat}
        onToggleBlock={onToggleBlock}
        onReportChat={onReportChat}
        onClearHistory={onClearHistory}
      />
    );
  }
  const membersList = (chat.members || chat.participants || []).map((id) => {
    if (accounts[id]) return accounts[id];
    return CONTACTS.find((c) => c.id === id) || { id, name: id, initials: id, color: 'from-slate-500 to-slate-600', status: 'thành viên' };
  });

  return (
    <div
      className={`lux-bg absolute inset-0 z-40 flex flex-col transition-colors duration-300 ${
        dark ? 'text-white' : 'text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between px-2 py-2.5 ${
          dark ? 'bg-[#17212b]' : 'bg-white'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-0.5 rounded-full px-2 py-1 text-[14px] font-medium text-[#3390ec]"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Quay lại</span>
        </button>
        <span className="text-[15px] font-semibold">Thông tin</span>
        <div className="w-16" />
      </div>

      <div className="tele-scroll flex-1 overflow-y-auto pb-6">
        {/* Hero */}
        <div
          className={`relative flex flex-col items-center overflow-hidden px-4 pb-5 pt-4 ${
            meta.coverMedia?.url
              ? 'aurora-hero min-h-[224px] justify-center text-white'
              : dark
              ? 'bg-[#17212b]'
              : 'bg-white'
          }`}
        >
          <CoverMediaBackdrop coverMedia={meta.coverMedia} />
          <div className="relative z-10 flex flex-col items-center w-full">
            <AvatarMedia
              media={meta.avatarMedia}
              initials={meta.initials}
              color={meta.color}
              icon={meta.isSaved ? <Bookmark className="h-8 w-8 fill-white" /> : null}
              className="h-20 w-20 text-2xl shadow-md ring-2 ring-white/40"
            />
            <h2 className="mt-3 text-[18px] font-bold drop-shadow">{meta.title}</h2>
            <p className={`text-[13px] ${meta.coverMedia?.url ? 'text-white/90 drop-shadow' : meta.online ? 'text-[#3390ec]' : 'text-slate-400'}`}>
              {meta.subtitle}
            </p>

          {/* Action Buttons Row */}
          {(() => {
            const canCall = chat.type !== 'saved' && chat.type !== 'channel' && chat.type !== 'bot';
            const btnStyle = meta.coverMedia?.url
              ? 'border border-white/20 bg-black/35 text-white backdrop-blur-md hover:bg-black/45'
              : dark
              ? 'bg-[#202b36] hover:bg-[#263544]'
              : 'bg-slate-100 hover:bg-slate-200';
            const iconTone = meta.coverMedia?.url ? 'text-white' : 'text-[#3390ec]';
            return (
              <div className={`mt-4 grid w-full gap-2 ${canCall ? 'grid-cols-4' : 'grid-cols-2'}`}>
                {canCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall('audio')}
                      className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-medium transition ${btnStyle}`}
                    >
                      <Phone className={`h-4 w-4 ${iconTone}`} />
                      <span>Gọi thoại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall('video')}
                      className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-medium transition ${btnStyle}`}
                    >
                      <Video className={`h-4 w-4 ${iconTone}`} />
                      <span>Video</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-medium transition ${btnStyle}`}
                >
                  {chat.muted ? (
                    <BellOff className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Bell className={`h-4 w-4 ${iconTone}`} />
                  )}
                  <span>{chat.muted ? 'Đã tắt' : 'Thông báo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSearchInChat();
                  }}
                  className={`flex flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] font-medium transition ${btnStyle}`}
                >
                  <Search className={`h-4 w-4 ${iconTone}`} />
                  <span>Tìm kiếm</span>
                </button>
              </div>
            );
          })()}
          </div>
        </div>

        {/* Members (for groups) */}
        {chat.type === 'group' && (
          <div className={`mt-3 px-4 py-3 ${dark ? 'bg-[#17212b]' : 'bg-white'}`}>
            <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase text-[#3390ec]">
              <Users className="h-3.5 w-3.5" />
              <span>Thành viên ({membersList.length})</span>
            </div>
            <div className="flex flex-col gap-2">
              {membersList.map((member) => (
                <div key={member.id} className="flex items-center gap-2.5">
                  <AvatarMedia
                    media={getVisibleAvatarMedia(member)}
                    initials={member.initials}
                    color={member.color}
                    className="h-9 w-9 shrink-0 text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-medium">{member.name}</div>
                    <div className="text-[11.5px] text-slate-400">{member.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Shared Media */}
        <div className={`mt-3 px-4 py-3 ${dark ? 'bg-[#17212b]' : 'bg-white'}`}>
          <div className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold uppercase text-[#3390ec]">
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Ảnh đã chia sẻ ({sharedPhotos.length})</span>
          </div>
          {sharedPhotos.length === 0 ? (
            <p className="text-[12.5px] text-slate-400">Chưa có hình ảnh nào được gửi trong đoạn chat này.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {sharedPhotos.map((m) => (
                <img
                  key={m.id}
                  src={m.image}
                  alt="Media"
                  className="aspect-square w-full rounded-lg object-cover"
                />
              ))}
            </div>
          )}
        </div>

        {/* Safety & Danger Zone (App Store / CH Play UGC Compliance) */}
        <div className={`mt-3 divide-y px-4 py-1 ${dark ? 'divide-slate-800 bg-[#17212b]' : 'divide-slate-100 bg-white'}`}>
          {chat.type === 'private' && meta.peerId && (
            <button
              type="button"
              onClick={onToggleBlock}
              className="flex w-full items-center gap-2.5 py-2.5 text-[14px] font-semibold text-amber-500"
            >
              {isBlocked ? <Unlock className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
              <span>{isBlocked ? 'Bỏ chặn người dùng này' : 'Chặn người dùng này'}</span>
            </button>
          )}

          {chat.type !== 'saved' && (
            <button
              type="button"
              onClick={() => {
                onReportChat?.(meta.title);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 py-2.5 text-[14px] font-semibold text-orange-500"
            >
              <Flag className="h-4 w-4" />
              <span>Báo cáo nội dung / tài khoản vi phạm</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClearHistory();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 py-2.5 text-[14px] font-medium text-rose-500"
          >
            <Trash2 className="h-4 w-4" />
            <span>Xóa toàn bộ lịch sử tin nhắn</span>
          </button>
        </div>
      </div>
    </div>
  );
}
