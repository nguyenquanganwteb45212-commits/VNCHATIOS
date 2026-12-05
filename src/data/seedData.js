// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\data\seedData.js
// JavaScript / src/data/seedData.js / Browser / VNCHAT Official Production Configuration & Store Catalog (Zero Demo Accounts)

export const DEFAULT_ACCOUNTS = {
  ADMIN: {
    id: 'ADMIN',
    label: 'Admin',
    name: 'Tuấn Admin',
    username: '@admin_tuan',
    email: 'admin@vnchat.app',
    phone: '0336196126',
    role: 'Super Admin',
    verified: true,
    banned: false,
    permanentBan: false,
    balanceVnd: 0,
    bio: 'Super Admin · Quản trị hệ thống chính thức VNCHAT 👑',
    initials: 'AD',
    avatarMedia: { type: 'image', url: '/avatars/admin.jpg' },
    color: 'from-amber-400 via-orange-500 to-rose-600',
    status: 'đang trực tuyến · Super Admin',
    premium: true,
    badgeId: 'star',
    emojiStatus: '👑',
    accentTheme: 'gold',
    stealthStory: false,
  },
};

export const IAP_PRODUCTS = [
  {
    productId: 'vnchat_premium_yearly',
    kind: 'subscription',
    plan: 'yearly',
    title: 'VNCHAT VIP Năm',
    priceVnd: 948000,
    priceLabel: '79.000đ/tháng',
    subLabel: '948.000đ / năm · Tiết kiệm 40%',
    badge: '-40%',
  },
  {
    productId: 'vnchat_premium_monthly',
    kind: 'subscription',
    plan: 'monthly',
    title: 'VNCHAT VIP Tháng',
    priceVnd: 129000,
    priceLabel: '129.000đ/tháng',
    subLabel: 'Gia hạn qua App Store / CH Play',
    badge: null,
  },
  {
    productId: 'vnchat_topup_50k',
    kind: 'topup',
    amountVnd: 50000,
    title: 'Nạp 50.000đ',
    priceVnd: 50000,
    priceLabel: '50.000đ',
    subLabel: 'Cộng trực tiếp vào Ví VNCHAT',
    badge: null,
  },
  {
    productId: 'vnchat_topup_200k',
    kind: 'topup',
    amountVnd: 200000,
    title: 'Nạp 200.000đ',
    priceVnd: 200000,
    priceLabel: '200.000đ',
    subLabel: 'Phổ biến · Tự động đồng bộ Store',
    badge: 'HOT',
  },
  {
    productId: 'vnchat_topup_500k',
    kind: 'topup',
    amountVnd: 500000,
    title: 'Nạp 500.000đ',
    priceVnd: 500000,
    priceLabel: '500.000đ',
    subLabel: 'Gói nạp VIP · App Store & CH Play',
    badge: 'VIP',
  },
];

export const PREMIUM_EMOJIS = ['⭐', '💎', '👑', '🚀', '🔥', '🦋', '⚡', '🌈', '🎯', '🏆'];

export const LUXURY_THEMES = [
  { id: 'champagne', name: 'VNCHAT', sub: 'Cobalt & Carbon', swatch: 'from-[#3584ff] to-[#1d64dc]', dot: '#2e7cf6' },
  { id: 'emerald', name: 'Ngọc Lục', sub: 'Pine & Slate', swatch: 'from-[#10b981] to-[#059669]', dot: '#10b981' },
  { id: 'royal', name: 'Chàm Sâu', sub: 'Indigo Minimal', swatch: 'from-[#6366f1] to-[#4f46e5]', dot: '#6366f1' },
  { id: 'rose', name: 'San Hô', sub: 'Editorial Rose', swatch: 'from-[#f43f5e] to-[#e11d48]', dot: '#f43f5e' },
  { id: 'sapphire', name: 'Hổ Phách', sub: 'Brushed Bronze', swatch: 'from-[#d99b38] to-[#b47a22]', dot: '#d99b38' },
];

export const PREMIUM_ACCENTS = [
  { id: 'default', name: 'Theo Theme Sang Trọng', swatch: 'from-amber-300 to-amber-600', bubbleLight: 'nova-gradient text-white shadow-md', bubbleDark: 'nova-gradient text-white shadow-md', isDarkBubble: true },
  { id: 'purple', name: 'Tím Cực Quang', swatch: 'from-violet-500 to-fuchsia-500', bubbleLight: 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white', bubbleDark: 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white', isDarkBubble: true },
  { id: 'rose', name: 'San Hô Neon', swatch: 'from-rose-500 to-pink-500', bubbleLight: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white', bubbleDark: 'bg-gradient-to-br from-rose-600 to-pink-700 text-white', isDarkBubble: true },
  { id: 'gold', name: 'Vàng Hoàng Gia', swatch: 'from-amber-400 to-orange-500', bubbleLight: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white', bubbleDark: 'bg-gradient-to-br from-amber-600 to-orange-600 text-white', isDarkBubble: true },
  { id: 'emerald', name: 'Ngọc Lục Bảo', swatch: 'from-emerald-400 to-teal-500', bubbleLight: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white', bubbleDark: 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white', isDarkBubble: true },
];

export const MESSAGE_EFFECTS = [
  { id: 'confetti', label: 'Pháo hoa', emoji: '🎉' },
  { id: 'hearts', label: 'Mưa tim', emoji: '❤️' },
  { id: 'fire', label: 'Lửa cháy', emoji: '🔥' },
  { id: 'stars', label: 'Sao băng', emoji: '✨' },
];

// Production mode: zero fake demo contacts — populated strictly from real Server accounts!
export const CONTACTS = [];

export const WALLPAPERS = [
  { id: 'luxury', name: 'Lụa Hoàng Kim', preview: 'from-amber-200 via-yellow-300 to-amber-500' },
  { id: 'classic', name: 'Cực Quang Tím', preview: 'from-indigo-200 to-pink-200' },
  { id: 'ocean', name: 'Ngọc Bích', preview: 'from-cyan-200 to-emerald-200' },
  { id: 'violet', name: 'Hoàng Hôn', preview: 'from-violet-200 to-fuchsia-300' },
  { id: 'minimal', name: 'Tối Giản', preview: 'from-slate-200 to-slate-300' },
];

export const QUICK_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🔥', '🎉'];

export const EMOJI_GROUPS = [
  {
    name: 'Phổ biến',
    emojis: ['😀', '😂', '🥰', '😎', '🤩', '🥳', '😭', '😡', '🤔', '🙌', '👏', '🙏', '🔥', '✨', '🎉', '💯', '❤️', '🧡', '💛', '💚', '💙', '💜', '👍', '👎'],
  },
  {
    name: 'Biểu cảm',
    emojis: ['😊', '😉', '😌', '😍', '😘', '😜', '🤪', '🤓', '🧐', '😏', '😴', '🤯', '😱', '🥺', '😅', '🤣', '😇', '🤗', '🤭', '🤫', '😬', '🫡', '🫠', '🫶'],
  },
  {
    name: 'Đời sống',
    emojis: ['☕', '🧋', '🍜', '🍕', '🍔', '🍣', '🍰', '🍺', '🎵', '🎮', '💻', '📱', '📷', '✈️', '🚀', '🌈', '☀️', '🌙', '⚡', '🎁', '🏆', '📌', '✅', '💡'],
  },
];

export const STICKERS = [
  { id: 'stk-1', emoji: '🚀', label: 'Lên luôn!', bg: 'from-indigo-500 to-sky-500' },
  { id: 'stk-2', emoji: '🎉', label: 'Chốt đơn!', bg: 'from-pink-500 to-rose-500' },
  { id: 'stk-3', emoji: '☕', label: 'Cà phê đê', bg: 'from-amber-500 to-orange-600' },
  { id: 'stk-4', emoji: '🔥', label: 'Quá cháy!', bg: 'from-red-500 to-amber-500' },
  { id: 'stk-5', emoji: '🫶', label: 'Yêu thương', bg: 'from-fuchsia-500 to-pink-500' },
  { id: 'stk-6', emoji: '😎', label: 'Quá ngầu', bg: 'from-emerald-500 to-teal-600' },
];

export const PREMIUM_STICKERS = [
  { id: 'pstk-1', emoji: '👑', label: 'VIP Premium', bg: 'from-violet-600 via-fuchsia-500 to-pink-500', premium: true },
  { id: 'pstk-2', emoji: '💎', label: 'Kim Cương!', bg: 'from-cyan-500 via-indigo-600 to-purple-600', premium: true },
  { id: 'pstk-3', emoji: '🦄', label: 'Siêu hiếm', bg: 'from-fuchsia-500 via-purple-600 to-sky-500', premium: true },
];

export const GIFS = [
  { id: 'gif-1', title: 'ĐỈNH NÓC KỊCH TRẦN', emoji: '⚡🔥⚡', bg: 'from-orange-500 via-rose-500 to-purple-600', anim: 'animate-bounce' },
  { id: 'gif-2', title: 'CHỐT KÈO LIỀN!', emoji: '🤝✨', bg: 'from-emerald-500 via-teal-500 to-sky-600', anim: 'animate-pulse' },
  { id: 'gif-3', title: 'LOADING NÃO...', emoji: '🌀🧠', bg: 'from-indigo-600 via-blue-600 to-cyan-500', anim: 'animate-spin' },
  { id: 'gif-4', title: 'PARTY TIME!', emoji: '🥳🎊', bg: 'from-fuchsia-500 via-pink-500 to-amber-400', anim: 'animate-bounce' },
];

export const BOT_COMMANDS = [
  { cmd: '/dice', desc: 'Tung xúc xắc 🎲' },
  { cmd: '/flip', desc: 'Tung đồng xu 🪙' },
  { cmd: '/weather', desc: 'Thời tiết hôm nay 🌤️' },
  { cmd: '/quote', desc: 'Câu nói truyền cảm hứng ✨' },
  { cmd: '/help', desc: 'Hướng dẫn lệnh' },
];

export function createInitialState() {
  const now = Date.now();

  return {
    version: 7,
    productionMode: true,
    theme: 'dark',
    luxTheme: 'champagne',
    wallpaper: 'luxury',
    soundEnabled: true,
    activeAccount: null,
    accounts: { ...DEFAULT_ACCOUNTS },
    adminConfig: {
      maintenanceMode: false,
      emergencyLockdown: false,
      emergencyReason: '',
      allowSignup: true,
      bannedWords: ['scam', 'lừa đảo'],
      globalBanner: '',
      senderEmail: '',
      ownerAdminEmail: '',
      hasSmtpPassword: false,
      senderAppPassword: '',
      autoSendOtp: true,
      hasRevenueCatKey: false,
      hasAppleSecret: false,
      hasGooglePlayToken: false,
      hasWebhookSecret: false,
    },
    drafts: {},
    scheduledMessages: [],
    stories: [],
    calls: [],
    chats: [
      {
        id: 'saved-ADMIN',
        type: 'saved',
        ownerId: 'ADMIN',
        title: 'Tin nhắn đã lưu',
        initials: '★',
        color: 'from-amber-400 to-orange-500',
        pinned: true,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: 'msg-sadmin-prod-1',
            senderId: 'ADMIN',
            senderName: 'Tuấn Admin',
            text: 'Chào mừng **Super Admin (0336196126)**! VNCHAT đã kích hoạt **Chế độ Chính Thức (Production)**: mở **Admin Panel** để gắn Gmail App Password (Auto gửi OTP qua Email) & khóa API App Store / CH Play / RevenueCat.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
      {
        id: 'bot-novabot',
        type: 'bot',
        title: 'VNBot Trợ Lý',
        username: '@VNBot',
        initials: '🤖',
        avatarMedia: { type: 'image', url: '/avatars/vnbot.jpg' },
        color: 'from-violet-500 to-fuchsia-600',
        pinned: false,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: 'msg-bot-prod-1',
            senderId: 'BOT',
            senderName: 'VNBot Trợ Lý',
            text: 'Xin chào! Mình là **@VNBot** — trợ lý chính thức của **VNCHAT**. Nhấn `/help` để xem danh sách lệnh.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
      {
        id: 'channel-vnchat',
        type: 'channel',
        title: 'VNCHAT Chính Thức',
        initials: 'VN',
        avatarMedia: { type: 'image', url: '/vnchat-logo.png?v=3' },
        color: 'from-blue-600 to-indigo-700',
        subscribers: 1,
        pinned: true,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: ['ADMIN'],
        messages: [
          {
            id: 'msg-ch-prod-1',
            senderId: 'CHANNEL',
            senderName: 'VNCHAT Chính Thức',
            text: '🛡️ Chào mừng đến với **VNCHAT Bản Chính Thức** — Xác thực 2FA qua Email tự động, Nạp tiền/VIP đồng bộ trực tiếp từ Server App Store & CH Play, và bảo vệ toàn vẹn tệp ứng dụng SHA-256.',
            createdAt: now,
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      },
    ],
  };
}
