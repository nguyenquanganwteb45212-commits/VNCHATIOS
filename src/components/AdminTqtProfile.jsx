// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\AdminTqtProfile.jsx
// JavaScript (JSX) / src/components/AdminTqtProfile.jsx / Browser / Signature TQT STUDIO Day/Night Admin Info Card & Hero (tqtmod.site Aesthetic)
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Bell,
  BellOff,
  Camera,
  ChevronLeft,
  Crown,
  Eye,
  Film,
  Flag,
  Image as ImageIcon,
  Mail,
  Moon,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Video,
} from 'lucide-react';
import { AvatarMedia, CoverMediaBackdrop } from './AvatarMedia';
import { AccountBadgeCluster, AdminCrownBadge } from './AnimatedBadges';

export const TQT_RING_PRESETS = [
  { id: 'neon', label: 'Neon', dotBorder: '#67e8f9', dotGlow: '#22d3ee' },
  { id: 'gold', label: 'Gold', dotBorder: '#fbbf24', dotGlow: '#f59e0b' },
  { id: 'ocean', label: 'Ocean', dotBorder: '#38bdf8', dotGlow: '#0284c7' },
  { id: 'fire', label: 'Fire', dotBorder: '#ff8a00', dotGlow: '#ff4d00' },
  { id: 'plasma', label: 'Plasma', dotBorder: '#e879f9', dotGlow: '#a855f7' },
  { id: 'rainbow', label: 'RGB', dotBorder: '#f43f5e', dotGlow: '#a855f7' },
  { id: 'royal', label: 'Royal', dotBorder: '#c4b5fd', dotGlow: '#fbbf24' },
  { id: 'glitch', label: 'Glitch', dotBorder: '#22d3ee', dotGlow: '#ff2bd6' },
  { id: 'ice', label: 'Ice', dotBorder: '#e0f2fe', dotGlow: '#7dd3fc' },
  { id: 'toxic', label: 'Toxic', dotBorder: '#a3e635', dotGlow: '#65a30d' },
  { id: 'pink', label: 'Pink', dotBorder: '#fb7185', dotGlow: '#f43f5e' },
  { id: 'spark', label: 'Spark', dotBorder: '#ffffff', dotGlow: '#67e8f9' },
];

const DAY_MOTES = Array.from({ length: 14 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 7.3 + 4) % 94}%`,
  size: `${4 + (idx % 5) * 1.4}px`,
  duration: `${9 + (idx % 6) * 1.7}s`,
  delay: `${-((idx * 1.35) % 13)}s`,
}));

export function useVietnamClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return useMemo(() => {
    try {
      const hour = Number(
        new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Ho_Chi_Minh',
          hour: '2-digit',
          hourCycle: 'h23',
        }).format(now)
      );
      const greeting =
        hour < 5 || hour >= 22
          ? 'Khuya rồi, nghỉ ngơi nhé'
          : hour < 11
          ? 'Chào buổi sáng'
          : hour < 14
          ? 'Chào buổi trưa'
          : hour < 18
          ? 'Chào buổi chiều'
          : 'Chào buổi tối';
      const time = new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).format(now);
      return { greeting, time, hour };
    } catch {
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      return { greeting: 'Xin chào', time: `${hh}:${mm}:${ss}`, hour: now.getHours() };
    }
  }, [now]);
}

export function TqtVerifiedSvg({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label="Đã xác minh chính chủ"
      className="inline-block shrink-0"
      style={{ filter: 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.58))' }}
    >
      <path
        fill="#10b981"
        d="M12 1.5l2.6 2 3.3-.2 1.2 3.1 2.8 1.8-.9 3.2.9 3.2-2.8 1.8-1.2 3.1-3.3-.2-2.6 2-2.6-2-3.3.2-1.2-3.1-2.8-1.8.9-3.2-.9-3.2 2.8-1.8 1.2-3.1 3.3.2z"
      />
      <path
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.8 12.4l3 3 5.6-6"
      />
    </svg>
  );
}

export function TqtAtmosphereFx({ isDay, flakeCount = 58 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (isDay) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let flakes = [];

    const spawnFlake = (fromTop) => ({
      x: Math.random() * Math.max(1, width),
      y: fromTop ? -10 : Math.random() * Math.max(1, height),
      r: 1 + Math.random() * 2.5,
      v: 0.48 + Math.random() * 1.15,
      p: Math.random() * Math.PI * 2,
      s: 0.38 + Math.random() * 0.78,
    });

    const resize = () => {
      const parent = canvas.parentElement;
      width = Math.max(240, parent?.clientWidth || window.innerWidth);
      height = Math.max(240, parent?.clientHeight || window.innerHeight);
      canvas.width = width;
      canvas.height = height;
      const count = Math.min(flakeCount, Math.max(26, Math.round(width / 7)));
      if (flakes.length === 0) {
        flakes = Array.from({ length: count }, () => spawnFlake(false));
      }
    };

    resize();
    let ro;
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      ro = new ResizeObserver(resize);
      ro.observe(canvas.parentElement);
    }

    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.v;
        f.p += 0.015;
        f.x += Math.sin(f.p) * f.s;
        if (f.y > height + 6) {
          flakes[i] = spawnFlake(true);
          continue;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${(0.34 + f.r / 5.2).toFixed(2)})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [isDay, flakeCount]);

  if (!isDay) {
    return <canvas ref={canvasRef} className="tqt-snow-canvas" aria-hidden="true" />;
  }

  return (
    <div className="tqt-day-fx" aria-hidden="true">
      <div className="tqt-sun">
        <i />
      </div>
      <div className="tqt-cloud c1" />
      <div className="tqt-cloud c2" />
      <div className="tqt-cloud c3" />
      <div className="tqt-motes">
        {DAY_MOTES.map((m) => (
          <i
            key={m.id}
            style={{
              left: m.left,
              animationDuration: m.duration,
              animationDelay: m.delay,
              '--s': m.size,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function TqtAvatarRing({ media, initials, color, fx = 'neon', size = 'lg', badgeSlot = null, onClick }) {
  const safeFx = TQT_RING_PRESETS.some((p) => p.id === fx) ? fx : 'neon';
  return (
    <div
      onClick={onClick}
      className={`tqt-avatar-wrap tqt-fx-${safeFx} ${size === 'sm' ? 'tqt-avatar-sm' : ''} ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <span className="tqt-neon-ring" aria-hidden="true" />
      {safeFx === 'neon' && (
        <svg className="tqt-ring-crack" viewBox="0 0 176 176" aria-hidden="true">
          <path className="glow" d="M38 86 L52 64 L44 98 L62 78 L48 118" />
          <path className="core" d="M38 86 L52 64 L44 98 L62 78 L48 118" />
        </svg>
      )}
      <div className="tqt-avatar-core">
        <AvatarMedia
          media={media}
          initials={initials}
          color={color || 'from-emerald-500 to-cyan-600'}
          className="h-full w-full text-3xl font-extrabold"
        />
      </div>
      {badgeSlot}
    </div>
  );
}

export function AdminTqtInfoSheet({
  dark,
  chat,
  meta,
  account,
  sharedPhotos = [],
  isBlocked = false,
  onClose,
  onStartCall,
  onToggleMute,
  onSearchInChat,
  onToggleBlock,
  onReportChat,
  onClearHistory,
  isSelfPreview = false,
}) {
  const [isDay, setIsDay] = useState(() => !dark);
  const [ringFx, setRingFx] = useState(account?.adminRingFx || 'neon');
  const [showFxPicker, setShowFxPicker] = useState(false);
  const clock = useVietnamClock();

  useEffect(() => {
    setRingFx(account?.adminRingFx || 'neon');
  }, [account?.adminRingFx]);

  const canCall = !isSelfPreview && chat && chat.type !== 'saved' && chat.type !== 'channel' && chat.type !== 'bot';
  const coverMedia = meta?.coverMedia || account?.coverMedia || null;
  const avatarMedia = meta?.avatarMedia || account?.avatarMedia || null;
  const displayName = meta?.title || account?.name || 'Tuấn Admin';
  const displayBio =
    account?.bio || 'Quản trị viên chính thức hệ thống VNCHAT · TQT STUDIO · Bảo mật & Hỗ trợ 24/7';

  return (
    <div
      className={`tqt-theme ${isDay ? 'tqt-light' : ''} absolute inset-0 z-40 flex flex-col overflow-hidden`}
    >
      {/* Live Day/Night Atmosphere Layer (Night Falling Snow / Day Breathing Sun + Clouds + Golden Motes) */}
      <TqtAtmosphereFx isDay={isDay} flakeCount={62} />

      {/* Topbar: Back + Vietnam Live Clock + Day/Night Switch */}
      <header
        className="relative z-20 flex items-center justify-between gap-2 px-3.5 pb-2 pt-3"
        style={{ borderBottom: '1px solid color-mix(in srgb, var(--tqt-line) 55%, transparent)' }}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] font-bold transition active:scale-95"
          style={{
            background: 'var(--tqt-surface)',
            border: '1px solid var(--tqt-line)',
            color: 'var(--tqt-fg)',
          }}
        >
          <ChevronLeft className="h-4 w-4" style={{ color: 'var(--tqt-primary)' }} />
          <span>Quay lại</span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-[10.5px] font-semibold" style={{ color: 'var(--tqt-muted)' }}>
            {clock.greeting}
          </p>
          <p
            className="text-[14.5px] font-extrabold tracking-wider"
            style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--tqt-fg)' }}
          >
            {clock.time}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsDay((v) => !v)}
          aria-label={isDay ? 'Chuyển sang chế độ Đêm (Tuyết rơi)' : 'Chuyển sang chế độ Ngày (Nắng mây)'}
          title={isDay ? 'Chế độ Ngày · Chạm để đổi sang Đêm (Tuyết rơi)' : 'Chế độ Đêm · Chạm để đổi sang Ngày (Nắng mây)'}
          className="flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-extrabold transition active:scale-95"
          style={{
            background: 'var(--tqt-surface)',
            border: '1px solid var(--tqt-line)',
            color: 'var(--tqt-fg)',
            boxShadow: isDay ? '0 4px 14px rgba(245, 158, 11, 0.22)' : '0 4px 16px rgba(103, 232, 249, 0.2)',
          }}
        >
          {isDay ? (
            <>
              <Moon className="h-4 w-4 text-indigo-500" />
              <span>Đêm</span>
            </>
          ) : (
            <>
              <Sun className="h-4 w-4 text-amber-300" />
              <span>Ngày</span>
            </>
          )}
        </button>
      </header>

      <div className="tele-scroll relative z-10 flex-1 overflow-y-auto px-3.5 pb-10">
        {/* Hero Card (tqtmod.site signature aurora + optional cover media + epic neon ring) */}
        <section className="tqt-hero relative mt-2 overflow-hidden rounded-[26px] px-4 pb-5 pt-4 text-center">
          {coverMedia?.url && (
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[26px] opacity-40">
              <CoverMediaBackdrop coverMedia={coverMedia} />
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center">
            <div
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.1em]"
              style={{
                background: 'color-mix(in srgb, var(--tqt-primary) 16%, var(--tqt-surface))',
                border: '1px solid color-mix(in srgb, var(--tqt-primary) 42%, var(--tqt-line))',
                color: 'var(--tqt-primary)',
              }}
            >
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              <span>Super Admin · TQT Studio</span>
            </div>

            <TqtAvatarRing
              media={avatarMedia}
              initials={meta?.initials || account?.initials || 'AD'}
              color={meta?.color || account?.color}
              fx={ringFx}
              onClick={() => setShowFxPicker((v) => !v)}
            />

            <p
              className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em]"
              style={{ color: 'var(--tqt-muted)' }}
            >
              Xin chào, mình là
            </p>

            <h1 className="mt-0.5 inline-flex items-center justify-center gap-2 text-[28px] font-extrabold leading-tight tracking-tight">
              <span className="tqt-headline-text">{displayName}</span>
              <TqtVerifiedSvg size={24} />
              <AdminCrownBadge size={20} />
            </h1>

            <p
              className="mt-1.5 max-w-[300px] text-[12.5px] leading-relaxed"
              style={{ color: 'var(--tqt-muted)' }}
            >
              {displayBio}
            </p>

            {/* Quick Ring FX Switcher toggle */}
            <button
              type="button"
              onClick={() => setShowFxPicker((v) => !v)}
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition"
              style={{
                background: 'var(--tqt-surface)',
                border: '1px solid var(--tqt-line)',
                color: 'var(--tqt-accent)',
              }}
            >
              <Sparkles className="h-3 w-3" />
              <span>Hiệu ứng vòng sáng: {TQT_RING_PRESETS.find((x) => x.id === ringFx)?.label || 'Neon'}</span>
            </button>

            {showFxPicker && (
              <div className="mt-2.5 grid w-full grid-cols-4 gap-1.5 rounded-2xl p-2" style={{ background: 'var(--tqt-surface)', border: '1px solid var(--tqt-line)' }}>
                {TQT_RING_PRESETS.map((preset) => {
                  const active = ringFx === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setRingFx(preset.id)}
                      className="flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10.5px] font-bold transition"
                      style={{
                        border: active ? '1px solid #67e8f9' : '1px solid var(--tqt-line)',
                        background: active ? 'color-mix(in srgb, var(--tqt-primary) 16%, var(--tqt-bg-2))' : 'var(--tqt-bg-2)',
                        color: 'var(--tqt-fg)',
                        boxShadow: active ? '0 0 12px rgba(34, 211, 238, 0.35)' : 'none',
                      }}
                    >
                      <span
                        className="block h-5 w-5 rounded-full"
                        style={{
                          border: `2.5px solid ${preset.dotBorder}`,
                          boxShadow: `0 0 8px ${preset.dotGlow}`,
                        }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Shimmer Action Buttons (tqtmod.site tele-btn shine style) */}
            {!isSelfPreview && (
              <div className={`mt-4 grid w-full gap-2.5 ${canCall ? 'grid-cols-2' : 'grid-cols-2'}`}>
                {canCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall?.('audio')}
                      className="tqt-shimmer-btn flex min-h-[46px] items-center justify-center gap-2 rounded-[16px] px-3 text-[13.5px] font-extrabold text-white shadow-lg"
                      style={{
                        background: 'linear-gradient(135deg, #10b981, #059669)',
                        boxShadow: '0 8px 20px rgba(16, 185, 129, 0.32)',
                      }}
                    >
                      <Phone className="h-4 w-4" />
                      <span>Gọi thoại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall?.('video')}
                      className="tqt-shimmer-btn tqt-shimmer-delay flex min-h-[46px] items-center justify-center gap-2 rounded-[16px] px-3 text-[13.5px] font-extrabold text-white shadow-lg"
                      style={{
                        background: 'linear-gradient(135deg, #2aabee, #0068ff)',
                        boxShadow: '0 8px 20px rgba(0, 104, 255, 0.3)',
                      }}
                    >
                      <Video className="h-4 w-4" />
                      <span>Gọi Video</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-[14px] text-[12.5px] font-bold transition active:scale-95"
                  style={{
                    background: 'var(--tqt-surface)',
                    border: '1px solid var(--tqt-line)',
                    color: 'var(--tqt-fg)',
                  }}
                >
                  {chat?.muted ? (
                    <BellOff className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Bell className="h-4 w-4" style={{ color: 'var(--tqt-primary)' }} />
                  )}
                  <span>{chat?.muted ? 'Đã tắt thông báo' : 'Thông báo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onSearchInChat?.();
                  }}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-[14px] text-[12.5px] font-bold transition active:scale-95"
                  style={{
                    background: 'var(--tqt-surface)',
                    border: '1px solid var(--tqt-line)',
                    color: 'var(--tqt-fg)',
                  }}
                >
                  <Search className="h-4 w-4" style={{ color: 'var(--tqt-accent)' }} />
                  <span>Tìm tin nhắn</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 3-Column Official Admin Trust Stats */}
        <div className="tqt-card mt-3 grid grid-cols-3 divide-x rounded-[20px]" style={{ borderColor: 'var(--tqt-line)' }}>
          {[
            { val: 'ROOT', label: 'Chủ sở hữu' },
            { val: '24/7', label: 'Hỗ trợ VIP' },
            { val: '100%', label: 'Chính chủ' },
          ].map((st) => (
            <div
              key={st.label}
              className="py-3 text-center"
              style={{ borderColor: 'var(--tqt-line)' }}
            >
              <strong className="block text-[17px] font-extrabold" style={{ color: 'var(--tqt-primary)' }}>
                {st.val}
              </strong>
              <span className="text-[10.5px] font-semibold" style={{ color: 'var(--tqt-muted)' }}>
                {st.label}
              </span>
            </div>
          ))}
        </div>

        {/* Official Verified Info Card */}
        <div className="tqt-card mt-3 rounded-[22px] p-4">
          <div className="mb-3 flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider"
              style={{
                background: 'color-mix(in srgb, var(--tqt-primary) 15%, transparent)',
                color: 'var(--tqt-primary)',
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Hồ sơ quản trị viên</span>
            </span>
            <span className="text-[11px] font-bold" style={{ color: 'var(--tqt-accent)' }}>
              {isDay ? 'Chế độ Ngày' : 'Chế độ Đêm'}
            </span>
          </div>

          <div className="space-y-2.5 text-[13px]">
            <div
              className="flex items-center justify-between rounded-2xl px-3 py-2.5"
              style={{ background: 'var(--tqt-surface-2)', border: '1px solid var(--tqt-line)' }}
            >
              <div className="flex items-center gap-2.5">
                <Crown className="h-4 w-4 text-amber-400" />
                <span style={{ color: 'var(--tqt-muted)' }}>Chức vụ</span>
              </div>
              <span className="font-extrabold" style={{ color: 'var(--tqt-primary)' }}>
                Super Admin · TQT STUDIO
              </span>
            </div>

            {account?.username && (
              <div
                className="flex items-center justify-between rounded-2xl px-3 py-2.5"
                style={{ background: 'var(--tqt-surface-2)', border: '1px solid var(--tqt-line)' }}
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4" style={{ color: 'var(--tqt-accent)' }} />
                  <span style={{ color: 'var(--tqt-muted)' }}>Định danh</span>
                </div>
                <span className="font-bold">{account.username}</span>
              </div>
            )}

            {(account?.email || account?.phone) && (
              <div
                className="flex items-center justify-between rounded-2xl px-3 py-2.5"
                style={{ background: 'var(--tqt-surface-2)', border: '1px solid var(--tqt-line)' }}
              >
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 text-sky-400" />
                  <span style={{ color: 'var(--tqt-muted)' }}>Liên hệ</span>
                </div>
                <span className="max-w-[190px] truncate font-bold">
                  {account?.phone || account?.email}
                </span>
              </div>
            )}

            <div
              className="flex items-center justify-between rounded-2xl px-3 py-2.5"
              style={{ background: 'var(--tqt-surface-2)', border: '1px solid var(--tqt-line)' }}
            >
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span style={{ color: 'var(--tqt-muted)' }}>Bảo mật</span>
              </div>
              <span className="font-bold text-emerald-400">2FA · E2EE · SHA-256</span>
            </div>
          </div>
        </div>

        {/* Shared Media */}
        {!isSelfPreview && (
          <div className="tqt-card mt-3 rounded-[22px] p-4">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--tqt-primary)' }}>
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Ảnh đã chia sẻ ({sharedPhotos.length})</span>
            </div>
            {sharedPhotos.length === 0 ? (
              <p className="text-[12.5px]" style={{ color: 'var(--tqt-muted)' }}>
                Chưa có hình ảnh nào được gửi trong đoạn chat này.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {sharedPhotos.map((m) => (
                  <img
                    key={m.id}
                    src={m.image}
                    alt="Media"
                    className="aspect-square w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Safety & Chat Management */}
        {!isSelfPreview && chat && (
          <div className="tqt-card mt-3 divide-y rounded-[22px] px-4 py-1" style={{ borderColor: 'var(--tqt-line)' }}>
            {chat.type === 'private' && meta?.peerId && (
              <button
                type="button"
                onClick={onToggleBlock}
                className="flex w-full items-center gap-2.5 py-3 text-[13.5px] font-bold text-amber-500"
              >
                {isBlocked ? <Unlock className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                <span>{isBlocked ? 'Bỏ chặn người dùng này' : 'Chặn người dùng này'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onReportChat?.(displayName);
                onClose?.();
              }}
              className="flex w-full items-center gap-2.5 py-3 text-[13.5px] font-bold text-orange-500"
              style={{ borderColor: 'var(--tqt-line)' }}
            >
              <Flag className="h-4 w-4" />
              <span>Báo cáo nội dung / tài khoản vi phạm</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClearHistory?.();
                onClose?.();
              }}
              className="flex w-full items-center gap-2.5 py-3 text-[13.5px] font-bold text-rose-500"
              style={{ borderColor: 'var(--tqt-line)' }}
            >
              <Trash2 className="h-4 w-4" />
              <span>Xóa toàn bộ lịch sử tin nhắn</span>
            </button>
          </div>
        )}

        <footer className="mt-5 text-center text-[11px]" style={{ color: 'var(--tqt-muted)' }}>
          <p className="font-extrabold tracking-wider" style={{ color: 'var(--tqt-fg)' }}>
            © 2026 VNCHAT · TQT STUDIO
          </p>
          <p className="mt-0.5">Thiết kế hiệu ứng Ngày / Đêm chuẩn TQT</p>
        </footer>
      </div>
    </div>
  );
}

export function AdminTqtSettingsHero({
  dark,
  account,
  avatarMedia,
  editing,
  name,
  bio,
  uploadProgress,
  onSetName,
  onSetBio,
  onToggleEdit,
  onOpenQr,
  onToggleTheme,
  onPickCover,
  onPickAvatar,
  onRemoveMedia,
  onChangeRingFx,
  onPreviewInfoCard,
}) {
  const isDay = !dark;
  const clock = useVietnamClock();
  const [showFxGrid, setShowFxGrid] = useState(false);
  const currentFx = account?.adminRingFx || 'neon';

  return (
    <div
      className={`tqt-theme ${isDay ? 'tqt-light' : ''} tqt-hero relative shrink-0 overflow-hidden rounded-b-[32px] px-4 pb-5 pt-3 shadow-xl`}
      style={{ borderBottom: '1px solid var(--tqt-line)' }}
    >
      {account?.coverMedia?.url && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden opacity-45">
          <CoverMediaBackdrop coverMedia={account.coverMedia} />
        </div>
      )}

      {/* Night Snowfall / Day Sun + Clouds + Golden Motes */}
      <TqtAtmosphereFx isDay={isDay} flakeCount={48} />

      {/* Topbar: Vietnam Clock + Actions */}
      <div className="relative z-10 flex items-center justify-between gap-2 pb-2">
        <div className="min-w-0">
          <p className="truncate text-[10.5px] font-semibold" style={{ color: 'var(--tqt-muted)' }}>
            {clock.greeting}
          </p>
          <p
            className="text-[15px] font-extrabold tracking-wider"
            style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--tqt-fg)' }}
          >
            {clock.time}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenQr}
            title="QR Hồ sơ"
            className="flex h-9 w-9 items-center justify-center rounded-full transition active:scale-95"
            style={{
              background: 'var(--tqt-surface)',
              border: '1px solid var(--tqt-line)',
              color: 'var(--tqt-fg)',
            }}
          >
            <QrCode className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDay ? 'Đang ở chế độ Ngày · Bấm để chuyển Đêm (Tuyết rơi)' : 'Đang ở chế độ Đêm · Bấm để chuyển Ngày (Nắng mây)'}
            className="flex h-9 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-extrabold transition active:scale-95"
            style={{
              background: 'var(--tqt-surface)',
              border: '1px solid var(--tqt-line)',
              color: 'var(--tqt-fg)',
            }}
          >
            {isDay ? (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-500" />
                <span>Đêm</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                <span>Ngày</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleEdit}
            className="flex h-9 items-center rounded-full px-3 text-[11.5px] font-extrabold transition active:scale-95"
            style={{
              background: editing ? 'var(--tqt-primary)' : 'var(--tqt-surface)',
              border: '1px solid var(--tqt-line)',
              color: editing ? 'var(--tqt-on-primary)' : 'var(--tqt-fg)',
            }}
          >
            {editing ? '✓ Lưu' : 'Sửa'}
          </button>
        </div>
      </div>

      {/* Epic TQT Neon Avatar Ring */}
      <div className="relative z-10 flex flex-col items-center">
        <TqtAvatarRing
          media={avatarMedia}
          initials={account?.initials || 'AD'}
          color={account?.color}
          fx={currentFx}
          size="sm"
          badgeSlot={
            <button
              type="button"
              onClick={onPickAvatar}
              title="Đổi Avatar Video / GIF / Ảnh"
              className="absolute bottom-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-black/75 text-white shadow-lg backdrop-blur"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          }
        />

        {/* Quick Media & Aura Controls */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            disabled={Boolean(uploadProgress)}
            onClick={onPickCover}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition disabled:opacity-60"
            style={{
              background: 'var(--tqt-surface)',
              border: '1px solid var(--tqt-line)',
              color: 'var(--tqt-fg)',
            }}
          >
            <Film className="h-3 w-3" style={{ color: 'var(--tqt-accent)' }} />
            <span>
              {uploadProgress?.field === 'coverMedia'
                ? uploadProgress.pct >= 100
                  ? 'Đang tối ưu H.264...'
                  : `Đang tải bìa ${uploadProgress.pct}%...`
                : 'Bìa Video (≤100MB)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowFxGrid((v) => !v)}
            className="flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold transition"
            style={{
              background: 'var(--tqt-surface)',
              border: '1px solid var(--tqt-line)',
              color: 'var(--tqt-primary)',
            }}
          >
            <Sparkles className="h-3 w-3" />
            <span>Vòng: {TQT_RING_PRESETS.find((x) => x.id === currentFx)?.label || 'Neon'}</span>
          </button>

          <button
            type="button"
            onClick={onPreviewInfoCard}
            className="tqt-shimmer-btn flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold text-white"
            style={{ background: 'linear-gradient(135deg, #10b981, #0ea5e9)' }}
          >
            <Eye className="h-3 w-3" />
            <span>Xem Info Admin</span>
          </button>

          {(account?.coverMedia || account?.avatarMedia) && !uploadProgress && (
            <button
              type="button"
              onClick={onRemoveMedia}
              className="flex items-center gap-1 rounded-full bg-rose-500/85 px-2 py-1 text-[10.5px] font-bold text-white"
            >
              <Trash2 className="h-3 w-3" />
              <span>Gỡ</span>
            </button>
          )}
        </div>

        {uploadProgress && (
          <div className="mt-2 h-1.5 w-52 overflow-hidden rounded-full bg-black/25">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-150"
              style={{ width: `${uploadProgress.pct}%` }}
            />
          </div>
        )}

        {showFxGrid && (
          <div
            className="mt-2.5 grid w-full grid-cols-4 gap-1.5 rounded-2xl p-2"
            style={{ background: 'var(--tqt-surface)', border: '1px solid var(--tqt-line)' }}
          >
            {TQT_RING_PRESETS.map((preset) => {
              const active = currentFx === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeRingFx?.(preset.id)}
                  className="flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-bold transition"
                  style={{
                    border: active ? '1px solid #67e8f9' : '1px solid var(--tqt-line)',
                    background: active ? 'color-mix(in srgb, var(--tqt-primary) 16%, var(--tqt-bg-2))' : 'var(--tqt-bg-2)',
                    color: 'var(--tqt-fg)',
                  }}
                >
                  <span
                    className="block h-4 w-4 rounded-full"
                    style={{
                      border: `2.5px solid ${preset.dotBorder}`,
                      boxShadow: `0 0 8px ${preset.dotGlow}`,
                    }}
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {editing ? (
          <div className="mt-3 flex w-full flex-col gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => onSetName(e.target.value)}
              placeholder="Tên hiển thị"
              className="rounded-xl px-3 py-2 text-center text-[14px] font-bold outline-none"
              style={{
                background: 'var(--tqt-surface)',
                border: '1px solid var(--tqt-line)',
                color: 'var(--tqt-fg)',
              }}
            />
            <input
              type="text"
              value={bio}
              onChange={(e) => onSetBio(e.target.value)}
              placeholder="Tiểu sử..."
              className="rounded-xl px-3 py-2 text-center text-[12px] outline-none"
              style={{
                background: 'var(--tqt-surface)',
                border: '1px solid var(--tqt-line)',
                color: 'var(--tqt-fg)',
              }}
            />
          </div>
        ) : (
          <>
            <h2 className="mt-2.5 flex items-center gap-1.5 text-[22px] font-extrabold leading-tight">
              <span className="tqt-headline-text">{account?.name}</span>
              <TqtVerifiedSvg size={20} />
              <AccountBadgeCluster account={account} size={17} />
            </h2>
            <p className="mt-0.5 text-[11.5px] font-semibold" style={{ color: 'var(--tqt-muted)' }}>
              {account?.email || account?.phone} · {account?.username}
            </p>
            {account?.bio && (
              <p className="mt-1 max-w-[300px] text-center text-[11.5px]" style={{ color: 'var(--tqt-muted)' }}>
                {account.bio}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
