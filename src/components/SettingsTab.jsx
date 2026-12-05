// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\SettingsTab.jsx
// JavaScript (JSX) / src/components/SettingsTab.jsx / Browser / VNCHAT Designer Settings + Full 16 Animated Telegram Badges
import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Crown,
  EyeOff,
  Film,
  Flame,
  Gift,
  Lock,
  LogOut,
  Moon,
  Palette,
  QrCode,
  Scale,
  Shield,
  Sparkles,
  Star,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  Wallet,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { LUXURY_THEMES, PREMIUM_ACCENTS, WALLPAPERS } from '../data/seedData';
import { readAndCompressImage } from '../utils/storage';
import { uploadMediaFileToServer } from '../utils/api';
import { AvatarMedia, CoverMediaBackdrop, getVisibleAvatarMedia } from './AvatarMedia';
import { AdminTqtInfoSheet, AdminTqtSettingsHero } from './AdminTqtProfile';
import {
  AccountBadgeCluster,
  ANIMATED_BADGE_LIBRARY,
  AnimatedStatusBadge,
  VNChatLogo,
} from './AnimatedBadges';

const DESIGNER_STICKERS = [
  { id: 'ds-1', emoji: '🚀', label: 'Siêu tốc', anim: 'animate-float-fast', grad: 'from-indigo-500 via-violet-500 to-sky-500' },
  { id: 'ds-2', emoji: '🦄', label: 'Hologram', anim: 'animate-jelly', grad: 'from-fuchsia-500 via-purple-500 to-pink-500' },
  { id: 'ds-3', emoji: '🔥', label: 'Cháy phố', anim: 'animate-wiggle', grad: 'from-amber-400 via-orange-500 to-rose-600' },
  { id: 'ds-4', emoji: '💎', label: 'Kim cương', anim: 'animate-float-slow', grad: 'from-cyan-400 via-indigo-500 to-purple-600' },
  { id: 'ds-5', emoji: '👑', label: 'Hoàng gia', anim: 'animate-jelly', grad: 'from-yellow-400 via-amber-500 to-orange-500' },
  { id: 'ds-6', emoji: '⚡', label: 'Cyber Neon', anim: 'animate-wiggle', grad: 'from-violet-600 via-fuchsia-500 to-cyan-400' },
];

const APP_ICONS = [
  { id: 'vnchat', name: 'VNCHAT Gốc', grad: 'from-rose-500 via-purple-500 to-indigo-600', badge: '★' },
  { id: 'cyber', name: 'Neon Cyber', grad: 'from-fuchsia-500 via-purple-600 to-cyan-400', badge: '⚡' },
  { id: 'gold', name: 'Hoàng Gia', grad: 'from-amber-300 via-yellow-500 to-orange-600', badge: '👑' },
  { id: 'aurora', name: 'Ngọc Bích', grad: 'from-emerald-400 via-teal-500 to-indigo-600', badge: '💎' },
  { id: 'midnight', name: 'Vũ Trụ', grad: 'from-slate-800 via-indigo-900 to-fuchsia-700', badge: '🌙' },
];

export default function SettingsTab({
  dark,
  luxTheme = 'champagne',
  activeAccount,
  account,
  isSuperAdmin = false,
  wallpaper,
  soundEnabled,
  onToggleTheme,
  onChangeLuxTheme,
  onChangeWallpaper,
  onToggleSound,
  onUpdateProfile,
  onOpenSaved,
  onOpenPremium,
  onGiftPremium,
  onOpenSecurity,
  onOpenLegalSafety,
  onOpenAdminPanel,
  onLogout,
  onNotify,
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(account.name);
  const [bio, setBio] = useState(account.bio || '');
  const [selectedIcon, setSelectedIcon] = useState('vnchat');
  const [motionFx, setMotionFx] = useState(false);
  const [autoStickers, setAutoStickers] = useState(true);
  const [neonBorders, setNeonBorders] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState(null);
  const [showProfileQr, setShowProfileQr] = useState(false);
  const [showAdminInfoPreview, setShowAdminInfoPreview] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null); // { field, pct } | null

  const avatarFileRef = useRef(null);
  const coverFileRef = useRef(null);
  const burstTimerRef = useRef(null);

  const isPremium = Boolean(account.premium);

  useEffect(() => {
    setEditing(false);
    setName(account.name || '');
    setBio(account.bio || '');
  }, [activeAccount, account.name, account.bio]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    };
  }, []);

  const triggerStickerBurst = (emoji) => {
    setBurstEmoji(emoji);
    if (burstTimerRef.current) clearTimeout(burstTimerRef.current);
    burstTimerRef.current = setTimeout(() => setBurstEmoji(null), 1700);
  };

  const handleMediaFilePick = (targetField) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const MAX_BYTES = 100 * 1024 * 1024; // 100 MB
    if (file.size > MAX_BYTES) {
      onNotify?.('⚠️ Tệp vượt quá 100MB! Vui lòng chọn Video/GIF từ 100MB trở xuống.');
      return;
    }

    const lowerName = (file.name || '').toLowerCase();
    const isVideo =
      file.type.startsWith('video/') ||
      lowerName.endsWith('.mp4') ||
      lowerName.endsWith('.mov') ||
      lowerName.endsWith('.m4v') ||
      lowerName.endsWith('.webm');
    const isGif = file.type === 'image/gif' || lowerName.endsWith('.gif');
    const mediaType = isVideo ? 'video' : isGif ? 'gif' : 'image';

    if (targetField === 'avatarMedia' && (isVideo || isGif) && !isPremium) {
      onOpenPremium();
      return;
    }

    if (mediaType === 'image' && file.size <= 1.5 * 1024 * 1024) {
      try {
        const compressed = await readAndCompressImage(file, targetField === 'coverMedia' ? 1280 : 512, 0.84);
        onUpdateProfile(activeAccount, {
          [targetField]: { type: 'image', url: compressed, name: file.name },
        });
        triggerStickerBurst('✨');
      } catch {
        onNotify?.('🚫 Không thể xử lý ảnh này');
      }
      return;
    }

    // Stream Video (up to 100 MB) / GIF / HD Image directly to Server with auto H.264 universal transcode + poster!
    try {
      setUploadProgress({ field: targetField, pct: 1 });
      const uploaded = await uploadMediaFileToServer(file, {
        targetField,
        onProgress: (pct) => setUploadProgress({ field: targetField, pct }),
      });
      onUpdateProfile(activeAccount, {
        [targetField]: {
          type: uploaded.mediaType || mediaType,
          url: uploaded.url,
          posterUrl: uploaded.posterUrl || null,
          name: file.name,
          size: uploaded.size,
        },
      });
      triggerStickerBurst(isVideo ? '🎬' : '✨');
      onNotify?.(
        `✅ Đã tải lên ${isVideo ? 'Video bìa HD (chuẩn H.264 mọi thiết bị)' : 'tệp'} (${(
          (uploaded.size || file.size) /
          (1024 * 1024)
        ).toFixed(1)} MB) thành công!`
      );
    } catch (err) {
      onNotify?.(`🚫 ${err.message || 'Tải tệp lên Server thất bại!'}`);
    } finally {
      setUploadProgress(null);
    }
  };

  const saveProfile = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const initials =
      trimmed
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || account.initials;
    onUpdateProfile(activeAccount, { name: trimmed, bio: bio.trim(), initials });
    setEditing(false);
  };

  return (
    <div className="lux-bg relative flex min-h-0 flex-1 flex-col overflow-hidden transition-colors duration-300">
      {/* Interactive Fullscreen Sticker Burst FX */}
      {burstEmoji && (
        <div className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
          {Array.from({ length: 14 }).map((_, idx) => (
            <span
              key={idx}
              className="animate-effect-particle absolute bottom-20 text-[30px]"
              style={{
                left: `${10 + ((idx * 19) % 80)}%`,
                animationDelay: `${(idx % 4) * 0.1}s`,
              }}
            >
              {burstEmoji}
            </span>
          ))}
        </div>
      )}

      {/* Hidden File Inputs shared by Admin & Standard Hero */}
      <input
        ref={avatarFileRef}
        type="file"
        accept={isPremium ? 'video/mp4,video/webm,video/quicktime,image/gif,image/*' : 'image/png,image/jpeg,image/webp'}
        onChange={handleMediaFilePick('avatarMedia')}
        className="hidden"
      />
      <input
        ref={coverFileRef}
        type="file"
        accept="video/*,image/gif,image/*"
        onChange={handleMediaFilePick('coverMedia')}
        className="hidden"
      />

      {showAdminInfoPreview && isSuperAdmin && (
        <AdminTqtInfoSheet
          dark={dark}
          account={account}
          meta={{
            title: account.name,
            initials: account.initials,
            color: account.color,
            avatarMedia: getVisibleAvatarMedia(account),
            coverMedia: account.coverMedia || null,
          }}
          isSelfPreview
          onClose={() => setShowAdminInfoPreview(false)}
        />
      )}

      <div className="tele-scroll min-h-0 flex-1 overflow-y-auto pb-28">
      {/* Super Admin Signature TQT Day/Night Hero OR Standard Aurora Profile Hero */}
      {isSuperAdmin ? (
        <AdminTqtSettingsHero
          dark={dark}
          account={account}
          avatarMedia={getVisibleAvatarMedia(account)}
          editing={editing}
          name={name}
          bio={bio}
          uploadProgress={uploadProgress}
          onSetName={setName}
          onSetBio={setBio}
          onToggleEdit={() => {
            if (editing) saveProfile();
            else {
              setName(account.name);
              setBio(account.bio || '');
              setEditing(true);
            }
          }}
          onOpenQr={() => setShowProfileQr(true)}
          onToggleTheme={onToggleTheme}
          onPickCover={() => coverFileRef.current?.click()}
          onPickAvatar={() => avatarFileRef.current?.click()}
          onRemoveMedia={() => onUpdateProfile(activeAccount, { coverMedia: null, avatarMedia: null })}
          onChangeRingFx={(fxId) => {
            onUpdateProfile(activeAccount, { adminRingFx: fxId });
            triggerStickerBurst('✨');
          }}
          onPreviewInfoCard={() => setShowAdminInfoPreview(true)}
        />
      ) : (
      <div className="aurora-hero relative shrink-0 overflow-hidden rounded-b-[30px] px-4 pb-5 pt-3 text-white shadow-xl">
        <CoverMediaBackdrop coverMedia={account.coverMedia} />

        {motionFx && (
          <>
            <span className="animate-float-slow pointer-events-none absolute left-5 top-12 text-[18px] opacity-80">✨</span>
            <span className="animate-float-fast pointer-events-none absolute right-7 top-14 text-[20px] opacity-85">
              {account.emojiStatus || '💎'}
            </span>
            <span className="animate-wiggle pointer-events-none absolute bottom-10 left-8 text-[16px] opacity-75">⭐</span>
            <span className="animate-jelly pointer-events-none absolute bottom-12 right-9 text-[18px] opacity-80">🚀</span>
          </>
        )}

        <div className="relative z-10 flex items-center justify-between pb-2">
          <button
            type="button"
            onClick={() => setShowProfileQr(true)}
            className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11.5px] font-bold backdrop-blur hover:bg-white/30"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR Hồ sơ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (editing) saveProfile();
              else {
                setName(account.name);
                setBio(account.bio || '');
                setEditing(true);
              }
            }}
            className="rounded-full bg-white/20 px-3 py-1 text-[12px] font-bold backdrop-blur hover:bg-white/30"
          >
            {editing ? '✓ Lưu' : 'Sửa hồ sơ'}
          </button>
        </div>

        {/* Spinning Neon Circular Avatar Ring */}
        <div className="relative z-10 mt-1 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            <div
              className={`absolute -inset-[4px] rounded-full bg-gradient-to-tr from-yellow-300 via-pink-500 to-cyan-300 ${
                motionFx ? 'animate-spin-slow' : ''
              }`}
            />
            <AvatarMedia
              media={getVisibleAvatarMedia(account)}
              initials={account.initials}
              color={account.color}
              className="relative h-[84px] w-[84px] rounded-full border-[3px] border-white text-2xl font-extrabold shadow-2xl"
            />
            <button
              type="button"
              onClick={() => avatarFileRef.current?.click()}
              title={isPremium ? 'Đổi Avatar Video / GIF / Ảnh' : 'Đổi Ảnh đại diện (Premium mở khóa Video/GIF)'}
              className={`absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-black/70 text-white backdrop-blur ${
                motionFx ? 'animate-jelly' : ''
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => coverFileRef.current?.click()}
              className="flex items-center gap-1 rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur hover:bg-black/55 disabled:opacity-60"
            >
              <Film className="h-3 w-3 text-cyan-300" />
              <span>
                {uploadProgress?.field === 'coverMedia'
                  ? uploadProgress.pct >= 100
                    ? 'Đang tối ưu H.264...'
                    : `Đang tải bìa ${uploadProgress.pct}%...`
                  : 'Bìa Video / GIF (≤100MB)'}
              </span>
            </button>
            <button
              type="button"
              disabled={Boolean(uploadProgress)}
              onClick={() => {
                if (!isPremium) {
                  onOpenPremium();
                  return;
                }
                avatarFileRef.current?.click();
              }}
              className="flex items-center gap-1 rounded-full border border-white/20 bg-black/40 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur hover:bg-black/55 disabled:opacity-60"
            >
              <Camera className="h-3 w-3 text-pink-300" />
              <span>
                {uploadProgress?.field === 'avatarMedia'
                  ? uploadProgress.pct >= 100
                    ? 'Đang tối ưu H.264...'
                    : `Đang tải ${uploadProgress.pct}%...`
                  : 'Avatar Video / GIF'}
              </span>
              {!isPremium && <Lock className="h-2.5 w-2.5 text-amber-300" />}
            </button>
            {(account.coverMedia || account.avatarMedia) && !uploadProgress && (
              <button
                type="button"
                onClick={() => onUpdateProfile(activeAccount, { coverMedia: null, avatarMedia: null })}
                className="flex items-center gap-1 rounded-full bg-rose-500/85 px-2 py-1 text-[10.5px] font-bold text-white"
              >
                <Trash2 className="h-3 w-3" />
                <span>Gỡ</span>
              </button>
            )}
          </div>
          {uploadProgress && (
            <div className="mt-2 h-1.5 w-52 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-150"
                style={{ width: `${uploadProgress.pct}%` }}
              />
            </div>
          )}

          {editing ? (
            <div className="mt-3 flex w-full flex-col gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tên hiển thị"
                className="rounded-xl bg-white/20 px-3 py-2 text-center text-[14px] font-bold text-white placeholder-white/70 outline-none backdrop-blur"
              />
              <input
                type="text"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tiểu sử..."
                className="rounded-xl bg-white/20 px-3 py-2 text-center text-[12px] text-white placeholder-white/70 outline-none backdrop-blur"
              />
            </div>
          ) : (
            <>
              <h2 className="mt-2.5 flex items-center gap-1.5 text-[19px] font-extrabold drop-shadow">
                <span>{account.name}</span>
                <AccountBadgeCluster account={account} size={17} />
              </h2>
              <p className="text-[12px] text-white/85">
                {account.email || account.phone} · {account.username}
              </p>
              {account.bio && <p className="mt-1 text-center text-[11.5px] text-white/90">{account.bio}</p>}
            </>
          )}
        </div>
      </div>
      )}

      {/* Shimmering VNCHAT Store (VIP + Official Wallet Balance) */}
      <div className="mt-3 space-y-2 px-3">
        <button
          type="button"
          onClick={() => {
            triggerStickerBurst('⭐');
            onOpenPremium();
          }}
          className={`premium-gradient shimmer-card relative flex w-full items-center justify-between overflow-hidden rounded-2xl px-4 py-3.5 text-left text-white shadow-xl transition active:scale-[0.98] ${
            neonBorders ? 'neon-glow' : ''
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-white/25 backdrop-blur ${
                motionFx ? 'animate-jelly' : ''
              }`}
            >
              <Star className="h-6 w-6 fill-white text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[15px] font-extrabold">
                <span>VNCHAT Store & VIP</span>
                <span className="rounded bg-white/25 px-1.5 py-0.5 text-[9.5px]">
                  {isPremium ? 'VIP' : 'STORE'}
                </span>
              </div>
              <div className="text-[11.5px] text-white/90">
                Ví: {Number(account.balanceVnd || 0).toLocaleString('vi-VN')}đ · Đồng bộ App Store & CH Play
              </div>
            </div>
          </div>
          <Wallet className={`h-5 w-5 shrink-0 ${motionFx ? 'animate-wiggle' : ''}`} />
        </button>
      </div>

      {/* Luxury Theme Collection Selector */}
      <div className="lux-card mx-3 mt-3 rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase" style={{ color: 'var(--lux-accent)' }}>
            <Sparkles className="h-4 w-4" />
            <span>Bộ Sưu Tập Theme Sang Trọng</span>
          </div>
          <span className="lux-accent-pill rounded-full px-2 py-0.5 text-[10px] font-bold">
            Luxury Glass
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {LUXURY_THEMES.map((lt) => {
            const active = luxTheme === lt.id;
            return (
              <button
                key={lt.id}
                type="button"
                onClick={() => {
                  onChangeLuxTheme?.(lt.id);
                  triggerStickerBurst('✨');
                }}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2 transition ${
                  active
                    ? 'shadow-md'
                    : 'border-transparent opacity-85 hover:opacity-100'
                }`}
                style={
                  active
                    ? { borderColor: lt.dot, background: 'var(--lux-accent-soft)' }
                    : undefined
                }
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${lt.swatch} shadow-md ring-2 ${
                    active ? 'ring-white/85' : 'ring-white/35'
                  }`}
                >
                  {active && <Check className="h-4 w-4 text-white drop-shadow" strokeWidth={3} />}
                </span>
                <span className="w-full text-center text-[10px] font-extrabold leading-tight">
                  {lt.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FULL 16 ANIMATED TELEGRAM BADGES & STATUS ICONS GALLERY */}
      <div className="lux-card mx-3 mt-3 rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-indigo-500">
            <Crown className={`h-4 w-4 ${motionFx ? 'animate-wiggle' : ''}`} />
            <span>Bộ 16 Icon Động & Huy Hiệu</span>
          </div>
          <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-500">
            Chạm để đeo
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {ANIMATED_BADGE_LIBRARY.map((badge) => {
            const active = (account.badgeId || 'star') === badge.id;
            return (
              <button
                key={badge.id}
                type="button"
                onClick={() => {
                  if (!isPremium && badge.id !== 'verified' && badge.id !== 'heart') {
                    onOpenPremium();
                    return;
                  }
                  onUpdateProfile(activeAccount, {
                    badgeId: badge.id,
                    emojiStatus: badge.emoji,
                  });
                  triggerStickerBurst(badge.emoji);
                }}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl border p-2 text-center transition hover:scale-105 ${
                  active
                    ? 'border-fuchsia-500 bg-fuchsia-500/15 ring-1 ring-fuchsia-500'
                    : dark
                    ? 'border-white/10 bg-[#1b1f3a]'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex h-8 w-8 items-center justify-center">
                  <AnimatedStatusBadge badgeId={badge.id} size={22} />
                </div>
                <span className="w-full truncate text-[9.5px] font-bold opacity-85">{badge.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Sticker & Designer FX Studio */}
      <div className="lux-card mx-3 mt-3 rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-fuchsia-500">
            <Wand2 className={`h-4 w-4 ${motionFx ? 'animate-wiggle' : ''}`} />
            <span>Sticker Động & Hiệu Ứng</span>
          </div>
          <span className="rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-500">
            Chạm bắn FX
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {DESIGNER_STICKERS.map((stk) => (
            <button
              key={stk.id}
              type="button"
              onClick={() => triggerStickerBurst(stk.emoji)}
              className={`shimmer-card relative flex flex-col items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${stk.grad} py-2.5 text-white shadow-md transition hover:scale-105 active:scale-95`}
            >
              <span className={`text-[30px] leading-none drop-shadow ${autoStickers && motionFx ? stk.anim : ''}`}>
                {stk.emoji}
              </span>
              <span className="mt-1 text-[10.5px] font-extrabold">{stk.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 divide-y dark:divide-white/10">
          {[
            { label: 'Chuyển động 60fps & Icon hoạt hình', val: motionFx, toggle: () => setMotionFx((v) => !v), icon: Flame, bg: 'from-orange-500 to-rose-500' },
            { label: 'Tự động chạy Sticker & Huy hiệu động', val: autoStickers, toggle: () => setAutoStickers((v) => !v), icon: Sparkles, bg: 'from-fuchsia-500 to-purple-600' },
            { label: 'Viền phát sáng Neon Glow', val: neonBorders, toggle: () => setNeonBorders((v) => !v), icon: Zap, bg: 'from-cyan-400 to-indigo-600' },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <div key={row.label} className="flex items-center justify-between py-2.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br ${row.bg} text-white shadow ${
                      motionFx && row.val ? 'animate-wiggle' : ''
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-[12.5px] font-semibold">{row.label}</span>
                </div>
                <button
                  type="button"
                  onClick={row.toggle}
                  className={`relative h-6 w-11 rounded-full transition-colors ${
                    row.val ? 'nova-gradient' : dark ? 'bg-slate-700' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      row.val ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* App Icon Picker (Crisp 54x54 with VNChatLogo) */}
      <div className="lux-card mx-3 mt-3 rounded-2xl p-3.5">
        <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-indigo-500">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Biểu tượng VNCHAT (App Icon)</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 pb-1 pt-2">
          {APP_ICONS.map((ic) => {
            const active = selectedIcon === ic.id;
            return (
              <button
                key={ic.id}
                type="button"
                onClick={() => {
                  setSelectedIcon(ic.id);
                  triggerStickerBurst(ic.badge);
                }}
                className="flex flex-col items-center gap-1.5"
              >
                <div
                  className={`relative flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${ic.grad} p-1 text-white shadow-lg transition hover:scale-105 ${
                    active ? 'ring-2 ring-fuchsia-500 ring-offset-2 dark:ring-offset-[#14172b]' : ''
                  }`}
                >
                  <VNChatLogo className={`h-full w-full ${active && motionFx ? 'animate-jelly' : ''}`} />
                  <span className="absolute -right-1 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black/70 text-[10px] backdrop-blur">
                    {ic.badge}
                  </span>
                </div>
                <span className={`w-full text-center text-[10px] font-semibold leading-tight ${active ? 'text-fuchsia-500' : 'text-slate-400'}`}>
                  {ic.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bubble Color Accent */}
        <div className="mb-2 mt-3 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-violet-500">
          <Palette className={`h-3.5 w-3.5 ${motionFx ? 'animate-spin-slow' : ''}`} />
          <span>Màu bong bóng chat</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PREMIUM_ACCENTS.map((ac) => {
            const active = (isPremium ? account.accentTheme || 'default' : 'default') === ac.id;
            const locked = !isPremium && ac.id !== 'default';
            return (
              <button
                key={ac.id}
                type="button"
                onClick={() => {
                  if (locked) {
                    onOpenPremium();
                    return;
                  }
                  onUpdateProfile(activeAccount, { accentTheme: ac.id });
                }}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition ${
                  active
                    ? 'border-fuchsia-500 bg-fuchsia-500/15 text-fuchsia-500'
                    : dark
                    ? 'border-white/10 text-slate-300'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                <span className={`h-3.5 w-3.5 rounded-full bg-gradient-to-br ${ac.swatch}`} />
                <span>{ac.name}</span>
                {locked && <Lock className="h-3 w-3 text-amber-400" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Settings List */}
      <div
        className={`lux-card mx-3 mt-3 divide-y rounded-2xl px-3.5 ${
          dark ? 'divide-white/[0.06]' : 'divide-slate-100'
        }`}
      >
        {isSuperAdmin && (
          <button
            type="button"
            onClick={onOpenAdminPanel}
            className="group flex w-full items-center justify-between py-2.5 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-white shadow-md">
                <Crown className={`h-[18px] w-[18px] ${motionFx ? 'animate-jelly' : ''}`} />
              </div>
              <div>
                <div className="text-[13.5px] font-extrabold text-amber-500">
                  Bảng Điều Khiển Super Admin
                </div>
                <div className="text-[11px] text-slate-400">
                  Quản lý User · Cấp Huy hiệu/VIP · Auto-OTP · Kiểm duyệt
                </div>
              </div>
            </div>
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-500">
              ROOT
            </span>
          </button>
        )}

        {[
          {
            label: 'Bảo mật, Mã PIN & Thiết bị',
            sub: 'Khóa 4 số · 2FA · Phiên đăng nhập',
            icon: Shield,
            grad: 'from-emerald-400 to-teal-600',
            anim: 'animate-wiggle',
            onClick: onOpenSecurity,
          },
          {
            label: 'Pháp lý, Chặn & Xóa tài khoản',
            sub: 'Quyền riêng tư · EULA · Danh sách chặn · Xóa TK',
            icon: Scale,
            grad: 'from-slate-600 to-indigo-600',
            anim: 'animate-jelly',
            onClick: onOpenLegalSafety,
          },
          {
            label: 'Tặng VNCHAT Premium',
            sub: 'Gửi thẻ quà tặng VIP 2 chiều',
            icon: Gift,
            grad: 'from-pink-500 to-rose-600',
            anim: 'animate-float-fast',
            onClick: onGiftPremium,
          },
          {
            label: 'Tin nhắn đã lưu',
            sub: 'Kho lưu trữ đám mây cá nhân',
            icon: Bookmark,
            grad: 'from-indigo-500 to-violet-600',
            anim: 'animate-wiggle',
            onClick: onOpenSaved,
          },
          {
            label: 'Xem Story ẩn danh',
            sub: !isPremium
              ? 'Đặc quyền VIP Premium 🔒'
              : account.stealthStory
              ? 'Đang bật chế độ ẩn danh 🕵️'
              : 'Đang tắt',
            icon: EyeOff,
            grad: 'from-violet-500 to-purple-600',
            anim: 'animate-jelly',
            right: (
              <span className="text-[11px] font-bold text-fuchsia-500">
                {!isPremium ? 'VIP 🔒' : account.stealthStory ? 'BẬT' : 'TẮT'}
              </span>
            ),
            onClick: () => {
              if (!isPremium) {
                onOpenPremium();
                return;
              }
              onUpdateProfile(activeAccount, { stealthStory: !account.stealthStory });
            },
          },
          {
            label: 'Giao diện Sáng / Tối',
            sub: dark ? 'Đang dùng chế độ Ban đêm 🌙' : 'Đang dùng chế độ Ban ngày ☀️',
            icon: dark ? Moon : Sun,
            grad: dark ? 'from-indigo-500 to-slate-800' : 'from-amber-400 to-orange-500',
            anim: 'animate-spin-slow',
            onClick: onToggleTheme,
          },
          {
            label: 'Âm thanh & Hiệu ứng chuông',
            sub: soundEnabled ? 'Đang bật âm thanh tin nhắn' : 'Đang tắt tiếng',
            icon: soundEnabled ? Volume2 : VolumeX,
            grad: 'from-teal-400 to-emerald-600',
            anim: 'animate-wiggle',
            onClick: onToggleSound,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className="group flex w-full items-center justify-between py-2.5 text-left"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${item.grad} text-white shadow-md transition group-hover:scale-110`}
                >
                  <Icon className={`h-[18px] w-[18px] ${motionFx ? item.anim : ''}`} />
                </div>
                <div>
                  <div className="text-[13.5px] font-bold leading-tight">{item.label}</div>
                  <div className="text-[11px] text-slate-400">{item.sub}</div>
                </div>
              </div>
              {item.right || <ChevronRight className="h-4 w-4 text-slate-400" />}
            </button>
          );
        })}
      </div>

      {/* Wallpaper Picker */}
      <div className="lux-card mx-3 mt-3 rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-indigo-500">
          <Palette className="h-3.5 w-3.5" />
          <span>Hình nền phòng chat</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {WALLPAPERS.map((wp) => {
            const active = wallpaper === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onChangeWallpaper(wp.id)}
                className={`flex items-center justify-between rounded-xl border p-2.5 text-left transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : dark
                    ? 'border-white/10 hover:bg-white/5'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <div className={`h-6 w-6 shrink-0 rounded-full bg-gradient-to-br ${wp.preview}`} />
                  <span className="truncate text-[12px] font-semibold">{wp.name}</span>
                </div>
                {active && <Check className="h-4 w-4 text-indigo-500" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Official Single-Session Account & Logout Section (Zero Demo Switcher!) */}
      <div
        className={`mx-3 mt-3 divide-y rounded-2xl px-3.5 ${
          dark ? 'divide-white/10 bg-[#14172b]' : 'divide-slate-100 bg-white shadow-sm'
        }`}
      >
        <div className="py-2.5 text-[11px] font-extrabold uppercase text-slate-400">
          Phiên đăng nhập chính thức (2FA Email)
        </div>
        <div className="flex items-center justify-between py-2.5">
          <div className="flex items-center gap-2.5">
            <AvatarMedia
              media={getVisibleAvatarMedia(account)}
              initials={account.initials}
              color={account.color}
              className="h-9 w-9 rounded-full text-[11px]"
            />
            <div>
              <div className="flex items-center gap-1 text-[13px] font-bold">
                <span>{account.name}</span>
                <AccountBadgeCluster account={account} size={13} />
              </div>
              <div className="text-[11px] text-slate-400">
                {account.email || account.phone} · Ví {Number(account.balanceVnd || 0).toLocaleString('vi-VN')}đ
              </div>
            </div>
          </div>
          <Check className="h-4 w-4 text-emerald-500" />
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 py-3 text-[13.5px] font-bold text-rose-500"
        >
          <LogOut className="h-4 w-4" />
          <span>Đăng xuất & thu hồi phiên trên Server</span>
        </button>
      </div>
      </div>

      {/* Profile QR Popup */}
      {showProfileQr && (
        <div
          onClick={() => setShowProfileQr(false)}
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="aurora-hero relative flex w-full max-w-[300px] flex-col items-center rounded-3xl p-6 text-center text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setShowProfileQr(false)}
              className="absolute right-3 top-3 rounded-full bg-black/25 p-1.5"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="rounded-3xl bg-white p-4 shadow-xl">
              <svg width="150" height="150" viewBox="0 0 21 21" className="text-slate-900">
                <rect width="21" height="21" fill="white" />
                <path
                  fill="currentColor"
                  d="M0,0 h7 v7 h-7 z M1,1 v5 h5 v-5 z M2,2 h3 v3 h-3 z M14,0 h7 v7 h-7 z M15,1 v5 h5 v-5 z M16,2 h3 v3 h-3 z M0,14 h7 v7 h-7 z M1,15 v5 h5 v-5 z M2,16 h3 v3 h-3 z M9,1 h2 v2 h-2 z M12,2 h1 v3 h-1 z M8,4 h3 v2 h-3 z M1,9 h3 v2 h-3 z M5,8 h2 v3 h-2 z M9,8 h3 v3 h-3 z M13,9 h2 v2 h-2 z M17,8 h3 v2 h-3 z M15,11 h2 v2 h-2 z M18,12 h3 v3 h-3 z M9,13 h2 v4 h-2 z M12,14 h3 v2 h-3 z M16,16 h2 v4 h-2 z M19,17 h2 v4 h-2 z M11,18 h3 v3 h-3 z"
                />
                <circle cx="10.5" cy="10.5" r="2.5" fill="#6366f1" />
              </svg>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[17px] font-extrabold">
              <span>{account.name}</span>
              <AccountBadgeCluster account={account} size={16} />
            </div>
            <div className="text-[12.5px] text-white/90">{account.username}</div>
          </div>
        </div>
      )}
    </div>
  );
}
