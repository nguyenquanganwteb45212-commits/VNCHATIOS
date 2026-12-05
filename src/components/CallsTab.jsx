// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\CallsTab.jsx
// JavaScript (JSX) / src/components/CallsTab.jsx / Browser / Telegram Recent Calls Tab
import React from 'react';
import { Phone, PhoneIncoming, PhoneMissed, PhoneOutgoing, Video } from 'lucide-react';
import { formatDuration, formatTime } from '../utils/storage';
import { AvatarMedia } from './AvatarMedia';

export default function CallsTab({ dark, calls, onStartCall }) {
  return (
    <div className="lux-bg flex min-h-0 flex-1 flex-col transition-colors duration-300">
      <div className="flex items-center justify-center border-b px-4 pb-2.5 pt-1" style={{ borderColor: 'var(--lux-border)' }}>
        <h1 className="text-[16px] font-extrabold">Cuộc gọi gần đây</h1>
      </div>

      <div className="tele-scroll flex-1 space-y-2 overflow-y-auto px-3 pb-28 pt-2.5">
        {calls.length === 0 ? (
          <div className="py-16 text-center text-[13px] text-slate-400">
            Chưa có lịch sử cuộc gọi nào.
          </div>
        ) : (
          calls.map((c) => (
            <div
              key={c.id}
              className="lux-card flex items-center gap-3 rounded-2xl px-3 py-2.5 transition"
            >
              <AvatarMedia
                media={c.peerAvatarMedia || null}
                initials={c.peerInitials}
                color={c.peerColor}
                className="h-11 w-11 shrink-0 rounded-full text-sm"
              />
              <div className="min-w-0 flex-1">
                <div
                  className={`truncate text-[14.5px] font-semibold ${
                    c.direction === 'missed' ? 'text-rose-500' : ''
                  }`}
                >
                  {c.peerName}
                </div>
                <div className="flex items-center gap-1 text-[12px] text-slate-400">
                  {c.direction === 'missed' ? (
                    <PhoneMissed className="h-3.5 w-3.5 text-rose-500" />
                  ) : c.direction === 'outgoing' ? (
                    <PhoneOutgoing className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <PhoneIncoming className="h-3.5 w-3.5 text-[#3390ec]" />
                  )}
                  <span>
                    {c.direction === 'missed'
                      ? 'Cuộc gọi nhỡ'
                      : `${c.type === 'video' ? 'Video' : c.type === 'screen' ? 'Chia sẻ màn hình' : 'Thoại'} · ${formatDuration(c.durationSec)}`}
                  </span>
                  <span>· {formatTime(c.createdAt)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onStartCall(
                      {
                        id: c.peerId,
                        name: c.peerName,
                        initials: c.peerInitials,
                        avatarMedia: c.peerAvatarMedia || null,
                        color: c.peerColor,
                      },
                      'audio'
                    )
                  }
                  className="rounded-full p-2 text-[#3390ec] hover:bg-[#3390ec]/10"
                >
                  <Phone className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onStartCall(
                      {
                        id: c.peerId,
                        name: c.peerName,
                        initials: c.peerInitials,
                        avatarMedia: c.peerAvatarMedia || null,
                        color: c.peerColor,
                      },
                      'video'
                    )
                  }
                  className="rounded-full p-2 text-[#3390ec] hover:bg-[#3390ec]/10"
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
