// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\ContactsTab.jsx
// JavaScript (JSX) / src/components/ContactsTab.jsx / Browser / Telegram Contacts Tab
import React, { useState } from 'react';
import { Phone, Search, UserPlus, Video } from 'lucide-react';
import { CONTACTS } from '../data/seedData';
import { AvatarMedia, getVisibleAvatarMedia } from './AvatarMedia';
import { AccountBadgeCluster } from './AnimatedBadges';

export default function ContactsTab({ dark, activeAccount, accounts, onOpenDirectChat, onStartCall, onOpenAddAccount }) {
  const [query, setQuery] = useState('');
  const [sortByName, setSortByName] = useState(false);

  const baseIds = new Set(CONTACTS.map((c) => c.id));
  const extraAccounts = Object.values(accounts || {})
    .filter((a) => !baseIds.has(a.id))
    .map((a) => ({ ...a, online: true }));

  const list = [...CONTACTS, ...extraAccounts]
    .filter((c) => c.id !== activeAccount)
    .map((c) => (accounts[c.id] ? { ...c, ...accounts[c.id], online: true } : c))
    .filter((c) => (c.name || '').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sortByName) return (a.name || '').localeCompare(b.name || '', 'vi');
      if (a.online && !b.online) return -1;
      if (!a.online && b.online) return 1;
      return (a.name || '').localeCompare(b.name || '', 'vi');
    });

  return (
    <div className="lux-bg flex min-h-0 flex-1 flex-col transition-colors duration-300">
      <div className="flex items-center justify-between px-4 pb-2 pt-1">
        <button
          type="button"
          onClick={() => setSortByName((v) => !v)}
          className="text-[13px] font-semibold transition hover:opacity-80"
          style={{ color: 'var(--lux-accent)' }}
        >
          {sortByName ? 'A–Z' : 'Trực tuyến'}
        </button>
        <h1 className="text-[16px] font-extrabold">Danh bạ</h1>
        <button
          type="button"
          onClick={() => onOpenAddAccount?.()}
          title="Thêm / Đăng ký tài khoản mới"
          className="rounded-full p-1 transition hover:opacity-80"
          style={{ color: 'var(--lux-accent)' }}
        >
          <UserPlus className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3.5 pb-2.5">
        <div className="lux-card flex items-center gap-2 rounded-2xl px-3.5 py-2">
          <Search className="h-4 w-4" style={{ color: 'var(--lux-accent)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm danh bạ..."
            className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      <div className="tele-scroll flex-1 space-y-1.5 overflow-y-auto px-3 pb-28">
        {list.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <UserPlus className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-[13.5px] font-bold text-slate-400">Chưa có thành viên khác</p>
            <p className="mt-1 text-[11.5px] text-slate-400">
              Danh bạ chính thức chỉ hiển thị các tài khoản thật đã xác minh Email trên Server VNCHAT.
            </p>
          </div>
        ) : (
          list.map((contact) => (
          <div
            key={contact.id}
            onClick={() => onOpenDirectChat(contact)}
            className="lux-card flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 transition"
          >
            <div className="relative shrink-0">
              <AvatarMedia
                media={getVisibleAvatarMedia(contact)}
                initials={contact.initials}
                color={contact.color}
                className="h-11 w-11 rounded-full text-sm"
              />
              {contact.online && (
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 bg-emerald-400 ${
                    dark ? 'border-[#14172b]' : 'border-white'
                  }`}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 truncate text-[14px] font-bold">
                <span className="truncate">
                  {contact.name}
                  {contact.label ? ` (${contact.label})` : ''}
                </span>
                <AccountBadgeCluster account={contact} size={13} />
              </div>
              <div className={`text-[12px] ${contact.online ? 'text-indigo-500' : 'text-slate-400'}`}>
                {contact.status}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartCall(contact, 'audio');
                }}
                className="rounded-full bg-indigo-500/15 p-2 text-indigo-500 hover:bg-indigo-500/25"
                title="Gọi thoại (Mic thật)"
              >
                <Phone className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartCall(contact, 'video');
                }}
                className="rounded-full bg-fuchsia-500/15 p-2 text-fuchsia-500 hover:bg-fuchsia-500/25"
                title="Gọi Video HD (Camera thật)"
              >
                <Video className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))
        )}
      </div>
    </div>
  );
}
