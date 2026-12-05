// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\ForwardModal.jsx
// JavaScript (JSX) / src/components/ForwardModal.jsx / Browser / Forward Message Sheet
import React from 'react';
import { Bookmark, Forward, X } from 'lucide-react';
import { resolveChatMeta } from './ChatListScreen';
import { AvatarMedia } from './AvatarMedia';

export default function ForwardModal({ dark, chats, activeAccount, accounts, message, onSelectTarget, onClose }) {
  const targets = chats.filter((chat) => {
    if (chat.type === 'saved') return chat.ownerId === activeAccount;
    if (chat.type === 'private') return chat.participants?.includes(activeAccount);
    return true;
  });

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-black/50 backdrop-blur-[2px]">
      <div
        className={`mt-auto flex max-h-[75%] flex-col rounded-t-3xl shadow-2xl ${
          dark ? 'bg-[#17212b] text-white' : 'bg-white text-slate-900'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-4 py-3 ${
            dark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-2">
            <Forward className="h-4 w-4 text-[#3390ec]" />
            <h3 className="text-[15px] font-semibold">Chuyển tiếp tới...</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`mx-4 mt-2.5 truncate rounded-xl px-3 py-2 text-[12px] ${
            dark ? 'bg-[#242f3d] text-slate-300' : 'bg-slate-100 text-slate-600'
          }`}
        >
          “{message.text || (message.isE2EE || message.e2ee ? '🔐 Tin nhắn bí mật' : message.image ? '🖼️ Hình ảnh' : message.voice ? '🎤 Tin nhắn thoại' : message.videoNote ? '🎥 Video tròn' : message.file ? `📎 ${message.file.name}` : 'Tin nhắn')}”
        </div>

        <div className="tele-scroll flex-1 overflow-y-auto p-2">
          {targets.map((chat) => {
            const meta = resolveChatMeta(chat, activeAccount, accounts);
            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelectTarget(chat.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                  dark ? 'hover:bg-[#202b36]' : 'hover:bg-slate-50'
                }`}
              >
                <AvatarMedia
                  media={meta.avatarMedia}
                  initials={meta.initials}
                  color={meta.color}
                  icon={meta.isSaved ? <Bookmark className="h-4 w-4 fill-white text-white" /> : null}
                  className="h-10 w-10 shrink-0 text-xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold">{meta.title}</div>
                  <div className="truncate text-[12px] text-slate-400">{meta.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
