// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\PremiumModal.jsx
// JavaScript (JSX) / src/components/PremiumModal.jsx / Browser / VNCHAT Official Store: VIP & Wallet Top-Up (Auto Server Sync App Store & Google Play — Zero Sandbox!)
import React, { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  EyeOff,
  FileAudio,
  Gift,
  Languages,
  Loader2,
  Palette,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { IAP_PRODUCTS } from '../data/seedData';
import { detectNativeStorePlatform } from '../utils/storeBilling';

const PERKS = [
  { icon: Sparkles, color: 'bg-pink-500', title: 'Ảnh bìa & Avatar bằng Video / GIF', desc: 'Tải lên video MP4/WebM hoặc GIF động làm ảnh bìa và avatar cực nét.' },
  { icon: FileAudio, color: 'bg-sky-500', title: 'Chuyển giọng nói thành văn bản', desc: 'Bấm nút →A trên mọi tin nhắn thoại để đọc ngay lập tức.' },
  { icon: Languages, color: 'bg-emerald-500', title: 'Dịch tin nhắn tức thì', desc: 'Dịch nhanh tin nhắn Việt ↔ Anh ngay trong khung chat.' },
  { icon: Sparkles, color: 'bg-fuchsia-500', title: 'Hiệu ứng tin nhắn & Sticker VIP', desc: 'Gửi pháo hoa, mưa tim, lửa cháy bùng nổ toàn màn hình.' },
  { icon: Crown, color: 'bg-amber-500', title: '16 Huy hiệu động & Trạng thái Emoji', desc: 'Hiển thị biểu tượng chuyển động 60fps cạnh tên bạn.' },
  { icon: Palette, color: 'bg-violet-500', title: 'Màu bong bóng chat độc quyền', desc: 'Tùy biến màu sắc tin nhắn riêng biệt cho hồ sơ của bạn.' },
  { icon: EyeOff, color: 'bg-indigo-500', title: 'Xem Story chế độ Ẩn danh', desc: 'Xem Story của người khác không để lại dấu đã xem.' },
  { icon: Zap, color: 'bg-rose-500', title: 'Tải lên 4GB & Gọi Video/Chia sẻ màn hình HD', desc: 'Trải nghiệm mượt mà, sắc nét và không quảng cáo.' },
];

export default function PremiumModal({
  dark,
  account,
  onPurchaseProduct,
  onSyncStore,
  onDeactivate,
  onGiftToOther,
  onClose,
}) {
  const nativePlatform = detectNativeStorePlatform();
  const [tab, setTab] = useState('vip'); // vip | topup
  const [platform, setPlatform] = useState(nativePlatform === 'google' ? 'google' : 'apple');
  const [selectedVipId, setSelectedVipId] = useState('vnchat_premium_yearly');
  const [selectedTopupId, setSelectedTopupId] = useState('vnchat_topup_200k');
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const isPremium = Boolean(account?.premium);
  const balanceVnd = Number(account?.balanceVnd || 0);
  const vipProducts = IAP_PRODUCTS.filter((p) => p.kind === 'subscription');
  const topupProducts = IAP_PRODUCTS.filter((p) => p.kind === 'topup');

  const handleCheckout = async (productId) => {
    setBusy(true);
    try {
      await onPurchaseProduct(productId, platform);
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncStore(platform);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-black/65 backdrop-blur-sm">
      <div
        className={`lux-bg flex h-full flex-col overflow-hidden transition-colors duration-300 ${
          dark ? 'text-white' : 'text-slate-900'
        }`}
      >
        {/* Hero Banner */}
        <div className="premium-gradient relative flex shrink-0 flex-col items-center px-5 pb-4 pt-4 text-center text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-full bg-black/25 p-1.5 text-white hover:bg-black/40"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 shadow-xl ring-2 ring-white/40 backdrop-blur-md">
            {tab === 'topup' ? (
              <Wallet className="h-6 w-6 text-white" />
            ) : (
              <Star className="h-7 w-7 fill-white text-white drop-shadow" />
            )}
          </div>

          <h2 className="mt-2 text-[18px] font-black tracking-tight">VNCHAT Store Chính Thức</h2>
          <div className="mt-1 flex items-center gap-2 rounded-full bg-black/25 px-3 py-0.5 text-[11.5px] font-bold backdrop-blur">
            <Coins className="h-3.5 w-3.5 text-amber-300" />
            <span>Số dư Ví: {balanceVnd.toLocaleString('vi-VN')}đ</span>
            {isPremium && <span className="rounded-full bg-emerald-500/30 px-1.5 text-[10px] text-emerald-200">VIP</span>}
          </div>
        </div>

        {/* Store Mode Switcher: VIP vs Top-Up */}
        <div className="shrink-0 px-4 pt-3">
          <div
            className={`grid grid-cols-2 gap-1.5 rounded-xl p-1 ${
              dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'
            }`}
          >
            <button
              type="button"
              onClick={() => setTab('vip')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-extrabold transition ${
                tab === 'vip' ? 'nova-gradient text-white shadow' : 'text-slate-400'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Gói VIP Premium</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('topup')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-extrabold transition ${
                tab === 'topup'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow'
                  : 'text-slate-400'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Nạp Tiền Ví</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="tele-scroll flex-1 overflow-y-auto px-4 py-3">
          {/* Official Store Platform Selector */}
          <div
            className={`mb-2.5 grid grid-cols-2 gap-1.5 rounded-xl p-1 ${
              dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'
            }`}
          >
            <button
              type="button"
              onClick={() => setPlatform('apple')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11.5px] font-bold transition ${
                platform === 'apple' ? 'bg-blue-600 text-white shadow' : 'text-slate-400'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Apple App Store</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('google')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11.5px] font-bold transition ${
                platform === 'google' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Google Play (CH Play)</span>
            </button>
          </div>

          {/* Auto-Sync Server Store Banner */}
          <div
            className={`mb-3 flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-[11px] ${
              dark
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
              <span>Đồng bộ dữ liệu thanh toán tự động trực tiếp từ Server App Store & CH Play.</span>
            </div>
            <button
              type="button"
              disabled={syncing}
              onClick={handleSync}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-extrabold text-white shadow disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Đang lấy...' : 'Đồng bộ'}</span>
            </button>
          </div>

          {tab === 'vip' ? (
            <>
              {!isPremium && (
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {vipProducts.map((p) => {
                    const active = selectedVipId === p.productId;
                    return (
                      <button
                        key={p.productId}
                        type="button"
                        onClick={() => setSelectedVipId(p.productId)}
                        className={`relative rounded-2xl border p-2.5 text-left transition ${
                          active
                            ? 'border-fuchsia-500 bg-fuchsia-500/10 ring-1 ring-fuchsia-500'
                            : dark
                            ? 'border-white/10 bg-[#14172b]'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        {p.badge && (
                          <span className="absolute -top-2 right-2 rounded-full bg-gradient-to-r from-violet-500 to-pink-500 px-2 py-0.5 text-[9.5px] font-bold text-white">
                            {p.badge}
                          </span>
                        )}
                        <div className="text-[12.5px] font-bold">{p.title}</div>
                        <div className="mt-0.5 text-[13.5px] font-extrabold text-fuchsia-500">{p.priceLabel}</div>
                        <div className="text-[10px] text-slate-400">{p.subLabel}</div>
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                className={`divide-y rounded-2xl px-3.5 ${
                  dark ? 'divide-white/10 bg-[#14172b]' : 'divide-slate-100 bg-white shadow-sm'
                }`}
              >
                {PERKS.map((perk) => {
                  const Icon = perk.icon;
                  return (
                    <div key={perk.title} className="flex items-start gap-3 py-2.5">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${perk.color} text-white shadow-sm`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[12.5px] font-semibold leading-snug">{perk.title}</div>
                        <div className="text-[11px] leading-snug text-slate-400">{perk.desc}</div>
                      </div>
                      {isPremium && <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-2">
              {topupProducts.map((p) => {
                const active = selectedTopupId === p.productId;
                return (
                  <button
                    key={p.productId}
                    type="button"
                    onClick={() => setSelectedTopupId(p.productId)}
                    className={`relative flex w-full items-center justify-between rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500'
                        : dark
                        ? 'border-white/10 bg-[#14172b]'
                        : 'border-slate-200 bg-white shadow-sm'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow">
                        <Coins className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 text-[13.5px] font-extrabold">
                          <span>{p.title}</span>
                          {p.badge && (
                            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                              {p.badge}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">{p.subLabel}</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[14px] font-black text-emerald-500">{p.priceLabel}</div>
                      <div className="text-[9.5px] text-slate-400">
                        {platform === 'google' ? 'CH Play' : 'App Store'}
                      </div>
                    </div>
                  </button>
                );
              })}

              <div
                className={`rounded-2xl p-3 text-[11px] leading-relaxed ${
                  dark ? 'bg-[#14172b] text-slate-400' : 'bg-white text-slate-500 shadow-sm'
                }`}
              >
                Mọi giao dịch nạp tiền được xác thực 100% qua Server-to-Server (Apple App Store / Google Play / RevenueCat). Mọi hóa đơn giả mạo hoặc can thiệp file App sẽ khiến tài khoản bị <strong className="text-rose-500">khóa vĩnh viễn</strong>.
              </div>
            </div>
          )}
        </div>

        {/* Sticky CTA Footer */}
        <div
          className={`shrink-0 border-t px-4 py-3 ${
            dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
          }`}
        >
          {tab === 'vip' && isPremium ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={onGiftToOther}
                className="premium-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-[13.5px] font-bold text-white shadow-lg"
              >
                <Gift className="h-4 w-4" />
                <span>Tặng Premium cho bạn bè</span>
              </button>
              <button
                type="button"
                onClick={onDeactivate}
                className="w-full rounded-xl py-1.5 text-[12px] font-medium text-rose-500 hover:bg-rose-500/10"
              >
                Hủy gói đăng ký
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleCheckout(tab === 'topup' ? selectedTopupId : selectedVipId)}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[13.5px] font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-60 ${
                tab === 'topup' ? 'bg-gradient-to-r from-emerald-500 to-teal-600' : 'premium-gradient'
              }`}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tab === 'topup' ? <Wallet className="h-4 w-4" /> : <Star className="h-4 w-4 fill-white" />}
              <span>
                {busy
                  ? 'Đang xác thực với Server Store...'
                  : tab === 'topup'
                  ? `Nạp qua ${platform === 'google' ? 'CH Play' : 'App Store'}`
                  : `Thanh toán qua ${platform === 'google' ? 'CH Play' : 'App Store'}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
