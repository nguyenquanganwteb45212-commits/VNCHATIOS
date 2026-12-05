// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\AnimatedBadges.jsx
// JavaScript (JSX) / src/components/AnimatedBadges.jsx / Browser / Animated Badges, Status Icons & VNCHAT App Image Logo
import React, { useId } from 'react';

export function VNChatLogo({ className = 'h-8 w-8' }) {
  return (
    <img
      src="/vnchat-logo.png?v=3"
      alt="VNCHAT"
      className={`rounded-[22%] object-contain shadow-md ${className}`}
    />
  );
}

export const NovaLogo = VNChatLogo;

export function VerifiedBadge({ size = 16 }) {
  const gradId = `ver-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-badge-pop"
      title="Tài khoản chính thức đã xác minh"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 1.8l2.55 2.02 3.24-.32 1.13 3.06 2.86 1.56-.58 3.2 1.8 2.71-2.16 2.43.13 3.25-3.11.96-1.71 2.77-3.17-.75L12 22.2l-3-.71-3.17.75-1.71-2.77-3.11-.96.13-3.25L-.16 12.83l1.8-2.71-.58-3.2 2.86-1.56 1.13-3.06 3.24.32L12 1.8z"
      />
      <path
        d="M8.5 12.3l2.3 2.3 4.8-5.1"
        stroke="white"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function PremiumStarBadge({ size = 16 }) {
  const gradId = `pstar-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-badge-shimmer"
      title="Huy hiệu Premium"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 1.5l2.9 6.6 7.1.7-5.3 4.8 1.6 7-6.3-3.6-6.3 3.6 1.6-7-5.3-4.8 7.1-.7L12 1.5z"
      />
      <path
        d="M12 6.2l1.2 2.8 3 .3-2.2 2 .7 3-2.7-1.6-2.7 1.6.7-3-2.2-2 3-.3L12 6.2z"
        fill="rgba(255,255,255,0.45)"
      />
    </svg>
  );
}

export function AdminCrownBadge({ size = 16 }) {
  const gradId = `crown-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-wiggle"
      title="Huy hiệu Super Admin"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="55%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M3 18h18l1.2-10.2-5.1 3.8L12 4.5 6.9 11.6 1.8 7.8 3 18z"
      />
      <rect x="4" y="19.2" width="16" height="2.2" rx="1.1" fill="#f59e0b" />
    </svg>
  );
}

export function DiamondBadge({ size = 16 }) {
  const gradId = `dia-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-float-fast"
      title="Huy hiệu Kim Cương"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#67e8f9" />
          <stop offset="50%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <polygon points="6,3 18,3 22,9 12,21 2,9" fill={`url(#${gradId})`} />
      <polygon points="12,3 16,9 12,21 8,9" fill="rgba(255,255,255,0.32)" />
    </svg>
  );
}

export function FlameBadge({ size = 16 }) {
  const gradId = `flame-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-jelly"
      title="Huy hiệu Lửa Cháy"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12.8 2.2c.6 3.5-1.5 5.4-1.5 5.4s3.2-.6 4.7 2.5c1.5 3.1.2 8.7-4.5 11.1-4.8 2.4-9.1-1.9-8-7.4.7-3.4 3.5-5.6 3.5-5.6s-.4 2.1.8 2.8c1.1.6 1.9-1.2 2.2-3.4.3-2.2 2.2-5.4 2.8-5.4z"
      />
    </svg>
  );
}

export function BoltBadge({ size = 16 }) {
  const gradId = `bolt-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-wiggle"
      title="Huy hiệu Siêu Tốc"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <path fill={`url(#${gradId})`} d="M13.5 1.8L4 13.4h6.8L9.6 22.2 20 10.6h-6.8l.3-8.8z" />
    </svg>
  );
}

export function HeartGlowBadge({ size = 16 }) {
  const gradId = `heart-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-badge-beat"
      title="Huy hiệu Trái Tim Động"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="50%" stopColor="#ec4899" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      />
    </svg>
  );
}

export function ShieldVipBadge({ size = 16 }) {
  const gradId = `shield-${useId()}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="inline-block shrink-0 animate-badge-pop"
      title="Huy hiệu Bảo Vệ VIP"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 2L4 5.4v6.1c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9V5.4L12 2z"
      />
      <path d="M9 12l2 2 4-4" stroke="white" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export const ANIMATED_BADGE_LIBRARY = [
  { id: 'crown', label: 'Vương miện Admin', type: 'svg', render: (s) => <AdminCrownBadge size={s} />, emoji: '👑', grad: 'from-amber-400 to-rose-500' },
  { id: 'star', label: 'Sao Premium', type: 'svg', render: (s) => <PremiumStarBadge size={s} />, emoji: '⭐', grad: 'from-sky-400 via-purple-500 to-pink-500' },
  { id: 'diamond', label: 'Kim cương TON', type: 'svg', render: (s) => <DiamondBadge size={s} />, emoji: '💎', grad: 'from-cyan-400 to-indigo-600' },
  { id: 'verified', label: 'Tích xanh Chính chủ', type: 'svg', render: (s) => <VerifiedBadge size={s} />, emoji: '✓', grad: 'from-sky-400 to-indigo-500' },
  { id: 'flame', label: 'Ngọn lửa Streak', type: 'svg', render: (s) => <FlameBadge size={s} />, emoji: '🔥', grad: 'from-amber-400 to-red-600' },
  { id: 'bolt', label: 'Tia chớp Boost', type: 'svg', render: (s) => <BoltBadge size={s} />, emoji: '⚡', grad: 'from-yellow-300 via-purple-500 to-cyan-400' },
  { id: 'heart', label: 'Tim Neon', type: 'svg', render: (s) => <HeartGlowBadge size={s} />, emoji: '💖', grad: 'from-rose-400 to-fuchsia-600' },
  { id: 'shield', label: 'Khiên Bảo mật', type: 'svg', render: (s) => <ShieldVipBadge size={s} />, emoji: '🛡️', grad: 'from-emerald-400 to-sky-600' },
  { id: 'rocket', label: 'Tên lửa Vũ trụ', type: 'emoji', emoji: '🚀', anim: 'animate-float-fast', grad: 'from-indigo-500 to-sky-500' },
  { id: 'butterfly', label: 'Bướm Hologram', type: 'emoji', emoji: '🦋', anim: 'animate-wiggle', grad: 'from-cyan-400 to-violet-500' },
  { id: 'unicorn', label: 'Kỳ lân VIP', type: 'emoji', emoji: '🦄', anim: 'animate-jelly', grad: 'from-pink-400 to-purple-600' },
  { id: 'trophy', label: 'Cúp Quán quân', type: 'emoji', emoji: '🏆', anim: 'animate-float-slow', grad: 'from-yellow-400 to-orange-500' },
  { id: 'alien', label: 'Cyber UFO', type: 'emoji', emoji: '🛸', anim: 'animate-float-fast', grad: 'from-emerald-400 to-indigo-600' },
  { id: 'duck', label: 'Vịt Vàng Cổ điển', type: 'emoji', emoji: '🐥', anim: 'animate-jelly', grad: 'from-amber-300 to-yellow-500' },
  { id: 'ghost', label: 'Ẩn danh Bóng ma', type: 'emoji', emoji: '👻', anim: 'animate-float-slow', grad: 'from-slate-500 to-indigo-700' },
  { id: 'rainbow', label: 'Cầu vồng Cực quang', type: 'emoji', emoji: '🌈', anim: 'animate-wiggle', grad: 'from-rose-400 via-amber-300 to-cyan-400' },
];

export function AnimatedStatusBadge({ badgeId, emojiFallback, size = 16 }) {
  const item = ANIMATED_BADGE_LIBRARY.find((b) => b.id === badgeId);
  if (item) {
    if (item.type === 'svg') {
      return item.render(size);
    }
    return (
      <span
        className={`inline-block shrink-0 leading-none ${item.anim || 'animate-jelly'}`}
        style={{ fontSize: `${size}px` }}
        title={item.label}
      >
        {item.emoji}
      </span>
    );
  }
  if (emojiFallback) {
    return (
      <span className="inline-block shrink-0 animate-jelly leading-none" style={{ fontSize: `${size}px` }}>
        {emojiFallback}
      </span>
    );
  }
  return <PremiumStarBadge size={size} />;
}

export function AccountBadgeCluster({ account, size = 15 }) {
  if (!account) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 align-middle">
      {account.verified && <VerifiedBadge size={size} />}
      {(account.role === 'Super Admin' || account.id === 'ADMIN') && <AdminCrownBadge size={size} />}
      {account.premium && (
        <AnimatedStatusBadge
          badgeId={account.badgeId || (account.id === 'ADMIN' ? 'star' : 'diamond')}
          emojiFallback={account.emojiStatus}
          size={size}
        />
      )}
    </span>
  );
}
