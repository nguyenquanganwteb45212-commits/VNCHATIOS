// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\NewGroupModal.jsx
// JavaScript (JSX) / src/components/NewGroupModal.jsx / Browser / Create Group, Channel, or Secret Chat
import React, { useState } from 'react';
import { Check, Lock, Megaphone, Users, X } from 'lucide-react';
import { CONTACTS } from '../data/seedData';
import { AvatarMedia, getVisibleAvatarMedia } from './AvatarMedia';

const COLORS = [
  'from-indigo-500 to-purple-600',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-500',
  'from-sky-500 to-blue-600',
];

const SELF_DESTRUCT_OPTIONS = [
  { sec: 5, label: '5 giây' },
  { sec: 15, label: '15 giây' },
  { sec: 30, label: '30 giây' },
  { sec: 60, label: '1 phút' },
];

export default function NewGroupModal({ dark, activeAccount, accounts, onClose, onCreate }) {
  const baseIds = new Set(CONTACTS.map((c) => c.id));
  const extraAccounts = Object.values(accounts || {})
    .filter((a) => !baseIds.has(a.id))
    .map((a) => ({ ...a, online: true }));

  const availableContacts = [...CONTACTS, ...extraAccounts]
    .filter((c) => c.id !== activeAccount)
    .map((c) =>
      accounts?.[c.id]
        ? {
            ...c,
            ...accounts[c.id],
            name: `${accounts[c.id].name}${accounts[c.id].label ? ` (${accounts[c.id].label})` : ''}`,
          }
        : c
    );

  const [mode, setMode] = useState('group'); // group | channel | secret
  const [title, setTitle] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [secretPeerId, setSecretPeerId] = useState(() => availableContacts[0]?.id || '');
  const [selfDestructSec, setSelfDestructSec] = useState(15);
  const [colorIdx, setColorIdx] = useState(0);

  const toggleMember = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const canSubmit = mode === 'secret' ? Boolean(secretPeerId && availableContacts.length > 0) : title.trim().length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (mode === 'secret') {
      const peer = availableContacts.find((c) => c.id === secretPeerId) || availableContacts[0];
      if (!peer) return;
      onCreate({
        type: 'secret',
        peer,
        selfDestructSec,
      });
      return;
    }
    const members = Array.from(new Set([activeAccount, ...selectedIds]));
    onCreate({
      type: mode,
      title: title.trim(),
      members,
      color: COLORS[colorIdx],
    });
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-black/50 backdrop-blur-[2px]">
      <div
        className={`mt-auto flex max-h-[88%] flex-col rounded-t-3xl shadow-2xl ${
          dark ? 'bg-[#17212b] text-white' : 'bg-white text-slate-900'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-4 py-3 ${
            dark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
          <h3 className="text-[15px] font-semibold">
            {mode === 'group' ? 'Tạo nhóm mới' : mode === 'channel' ? 'Tạo kênh mới' : 'Chat bí mật 🔐'}
          </h3>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="text-[14px] font-semibold text-[#3390ec] disabled:opacity-40"
          >
            Tạo
          </button>
        </div>

        {/* 3-Mode Switch: Group / Channel / Secret */}
        <div className="px-4 pt-3">
          <div className={`grid grid-cols-3 rounded-xl p-1 ${dark ? 'bg-[#0e1621]' : 'bg-slate-100'}`}>
            <button
              type="button"
              onClick={() => setMode('group')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[12px] font-semibold transition ${
                mode === 'group' ? 'bg-[#3390ec] text-white' : 'text-slate-400'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Nhóm</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('channel')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[12px] font-semibold transition ${
                mode === 'channel' ? 'bg-[#3390ec] text-white' : 'text-slate-400'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Kênh</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('secret')}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[12px] font-semibold transition ${
                mode === 'secret' ? 'bg-emerald-500 text-white' : 'text-slate-400'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Bí mật</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {mode !== 'secret' ? (
            <>
              <div className="flex items-center gap-3 px-4 py-3.5">
                <button
                  type="button"
                  onClick={() => setColorIdx((i) => (i + 1) % COLORS.length)}
                  title="Đổi màu đại diện"
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${COLORS[colorIdx]} text-white shadow-md`}
                >
                  {mode === 'group' ? <Users className="h-6 w-6" /> : <Megaphone className="h-6 w-6" />}
                </button>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={mode === 'group' ? 'Nhập tên nhóm...' : 'Nhập tên kênh...'}
                  autoFocus
                  className={`w-full rounded-xl px-3.5 py-2.5 text-[14px] outline-none ${
                    dark
                      ? 'bg-[#242f3d] text-white placeholder-slate-400 focus:ring-2 focus:ring-[#3390ec]'
                      : 'bg-slate-100 text-slate-900 placeholder-slate-500 focus:ring-2 focus:ring-[#3390ec]'
                  }`}
                />
              </div>

              {mode === 'group' ? (
                <>
                  <div className="px-4 pb-2 text-[12px] font-medium uppercase tracking-wider text-slate-400">
                    Chọn thành viên ({selectedIds.length} đã chọn)
                  </div>
                  <div className="tele-scroll flex-1 overflow-y-auto px-2 pb-4">
                    {availableContacts.length === 0 ? (
                      <div className="px-3 py-6 text-center text-[12px] text-slate-400">
                        Chưa có thành viên khác đăng ký trên hệ thống. Bạn vẫn có thể tạo nhóm và mời thêm sau.
                      </div>
                    ) : (
                      availableContacts.map((contact) => {
                      const checked = selectedIds.includes(contact.id);
                      return (
                        <button
                          key={contact.id}
                          type="button"
                          onClick={() => toggleMember(contact.id)}
                          className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                            dark ? 'hover:bg-[#202b36]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <AvatarMedia
                            media={getVisibleAvatarMedia(contact)}
                            initials={contact.initials}
                            color={contact.color}
                            className="h-10 w-10 shrink-0 text-xs"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[14px] font-medium">{contact.name}</div>
                            <div className="text-[12px] text-slate-400">{contact.status}</div>
                          </div>
                          <div
                            className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                              checked
                                ? 'border-[#3390ec] bg-[#3390ec] text-white'
                                : dark
                                ? 'border-slate-600'
                                : 'border-slate-300'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </div>
                        </button>
                      );
                    })
                    )}
                  </div>
                </>
              ) : (
                <div className="px-4 pb-6 text-[13px] leading-relaxed text-slate-400">
                  Kênh giúp bạn phát thông báo tới không giới hạn thành viên đã xác thực trên hệ thống VNCHAT.
                </div>
              )}
            </>
          ) : (
            <div className="tele-scroll flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3.5">
              <div className="rounded-2xl bg-emerald-500/10 p-3 text-[12px] leading-relaxed text-emerald-500">
                🔐 <strong>Chat bí mật</strong> sử dụng mã hóa đầu cuối và <strong>tự động hủy tin nhắn</strong> sau thời gian hẹn giờ!
              </div>

              <div>
                <div className="mb-1.5 text-[11.5px] font-semibold uppercase text-slate-400">
                  Hẹn giờ tự hủy tin nhắn
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SELF_DESTRUCT_OPTIONS.map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => setSelfDestructSec(opt.sec)}
                      className={`rounded-xl py-2 text-[12px] font-semibold transition ${
                        selfDestructSec === opt.sec
                          ? 'bg-emerald-500 text-white'
                          : dark
                          ? 'bg-[#242f3d] text-slate-300'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      🔥 {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11.5px] font-semibold uppercase text-slate-400">
                  Chọn người trò chuyện bí mật
                </div>
                <div className="flex flex-col gap-1">
                  {availableContacts.length === 0 ? (
                    <div className="rounded-xl p-3 text-center text-[12px] text-slate-400">
                      Chưa có thành viên khác để mở Chat bí mật E2EE.
                    </div>
                  ) : (
                    availableContacts.map((contact) => {
                    const active = secretPeerId === contact.id;
                    return (
                      <button
                        key={contact.id}
                        type="button"
                        onClick={() => setSecretPeerId(contact.id)}
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                          active
                            ? 'bg-emerald-500/15 ring-1 ring-emerald-500'
                            : dark
                            ? 'hover:bg-[#202b36]'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <AvatarMedia
                          media={getVisibleAvatarMedia(contact)}
                          initials={contact.initials}
                          color={contact.color}
                          className="h-9 w-9 shrink-0 text-xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-semibold">{contact.name}</div>
                          <div className="text-[11.5px] text-slate-400">{contact.status}</div>
                        </div>
                        {active && <Lock className="h-4 w-4 text-emerald-500" />}
                      </button>
                    );
                  })
                  )}
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
