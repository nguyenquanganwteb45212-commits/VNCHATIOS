// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\ChatRoomScreen.jsx
// JavaScript (JSX) / src/components/ChatRoomScreen.jsx / Browser / Ultimate Full + Telegram Premium Chat Room
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BellOff,
  Bookmark,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronLeft,
  Clock,
  Copy,
  FileText,
  Flag,
  Flame,
  Forward,
  Gift,
  ImagePlus,
  Languages,
  Lock,
  MapPin,
  Mic,
  MonitorUp,
  Paperclip,
  Pause,
  Pencil,
  Phone,
  Pin,
  Play,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Star,
  Sticker,
  Trash2,
  Type,
  Video,
  X,
} from 'lucide-react';
import {
  BOT_COMMANDS,
  EMOJI_GROUPS,
  GIFS,
  MESSAGE_EFFECTS,
  PREMIUM_ACCENTS,
  PREMIUM_STICKERS,
  QUICK_REACTIONS,
  STICKERS,
} from '../data/seedData';
import { FormattedText } from '../utils/formatMessage';
import { decryptSecretChatText } from '../utils/cryptoEngine';
import { formatDuration, formatFileSize, formatTime, readAndCompressImage } from '../utils/storage';
import { resolveChatMeta } from './ChatListScreen';
import { AvatarMedia } from './AvatarMedia';
import { AccountBadgeCluster } from './AnimatedBadges';

const SENDER_COLORS = {
  A: 'text-sky-500',
  B: 'text-emerald-500',
  C: 'text-rose-500',
  D: 'text-amber-500',
  E: 'text-violet-500',
  BOT: 'text-violet-400',
  CHANNEL: 'text-[#3390ec]',
};

function quickTranslate(text) {
  const lower = (text || '').toLowerCase();
  if (lower.includes('chào') || lower.includes('hello')) {
    return '[EN] Hey there! VNCHAT Premium features are live and working smoothly ✨';
  }
  if (lower.includes('cà phê')) {
    return '[EN] Want to grab an iced milk coffee this afternoon? ☕';
  }
  if (lower.includes('mọi người')) {
    return '[EN] Hey everyone, tap any message to Translate, Pin, Forward, or Multi-select!';
  }
  return `[EN Translated] ${text} (Instant Premium Translation 🌐)`;
}

function VoiceMessageBubble({ voice, isOwn, dark, isPremium, onRequirePremium }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const totalMs = Math.max(1500, (voice.durationSec || 5) * 1000) / speed;
    const tick = 80;
    const step = (tick / totalMs) * 100;
    const id = setInterval(() => {
      setProgress((p) => Math.min(100, p + step));
    }, tick);
    return () => clearInterval(id);
  }, [playing, speed, voice.durationSec]);

  useEffect(() => {
    if (progress >= 100 && playing) {
      setPlaying(false);
      setProgress(0);
    }
  }, [progress, playing]);

  const bars = voice.bars || [30, 60, 45, 80, 50, 70, 40, 85, 55, 65, 35, 75, 48, 62];
  const transcriptText =
    voice.transcript ||
    '“Alo nghe rõ không? Mình vừa gửi tin nhắn thoại trên VNCHAT nè!” (Giải mã Voice-to-Text Premium)';

  return (
    <div className="min-w-[215px] py-0.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPlaying((v) => !v);
          }}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-sm ${
            isOwn ? 'bg-white/25 text-white' : 'nova-gradient text-white'
          }`}
        >
          {playing ? <Pause className="h-4 w-4 fill-white" /> : <Play className="ml-0.5 h-4 w-4 fill-white" />}
        </button>

        <div className="flex flex-1 flex-col gap-1">
          <div className="flex h-6 items-end gap-[2.5px]">
            {bars.map((h, i) => {
              const pct = (i / bars.length) * 100;
              const active = pct <= progress;
              return (
                <span
                  key={i}
                  style={{ height: `${Math.max(20, h)}%` }}
                  className={`w-[3px] rounded-full transition-colors ${
                    active
                      ? isOwn
                        ? 'bg-white'
                        : 'bg-indigo-500'
                      : isOwn
                      ? 'bg-white/40'
                      : 'bg-slate-400/45'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10.5px] opacity-80">
            <span>{formatDuration(voice.durationSec || 5)}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
                }}
                className="rounded bg-black/10 px-1.5 font-semibold dark:bg-white/10"
              >
                {speed}x
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isPremium) {
                    onRequirePremium();
                    return;
                  }
                  setShowTranscript((v) => !v);
                }}
                title="Chuyển giọng nói thành văn bản (Telegram Premium)"
                className={`rounded px-1.5 font-bold transition ${
                  isPremium
                    ? 'bg-fuchsia-500/20 text-fuchsia-500 hover:bg-fuchsia-500/30'
                    : 'bg-black/10 text-slate-500 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                →A {!isPremium && '🔒'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {showTranscript && (
        <div
          className={`mt-2 rounded-xl border-l-2 border-fuchsia-500 px-2.5 py-1.5 text-[12px] leading-snug ${
            dark ? 'bg-black/25 text-slate-200' : 'bg-white/75 text-slate-700'
          }`}
        >
          <div className="mb-0.5 text-[10px] font-bold text-fuchsia-500">★ Voice-to-Text Premium</div>
          {transcriptText}
        </div>
      )}
    </div>
  );
}

function VideoNoteBubble({ videoNote }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const totalMs = Math.max(2000, (videoNote.durationSec || 6) * 1000);
    const tick = 80;
    const step = (tick / totalMs) * 100;
    const id = setInterval(() => {
      setProgress((p) => Math.min(100, p + step));
    }, tick);
    return () => clearInterval(id);
  }, [playing, videoNote.durationSec]);

  useEffect(() => {
    if (progress >= 100 && playing) {
      setPlaying(false);
      setProgress(0);
    }
  }, [progress, playing]);

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        setPlaying((v) => !v);
      }}
      className="relative flex h-[156px] w-[156px] cursor-pointer items-center justify-center rounded-full p-[3px] shadow-lg"
      style={{
        background: `conic-gradient(#3390ec ${progress}%, rgba(255,255,255,0.25) ${progress}%)`,
      }}
    >
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${
          videoNote.gradient || 'from-sky-500 via-indigo-500 to-purple-600'
        } text-white`}
      >
        <div className={`text-[42px] transition-transform duration-300 ${playing ? 'scale-110 animate-pulse' : ''}`}>
          🎥
        </div>
        <div className="mt-1 px-3 text-center text-[11px] font-semibold drop-shadow">
          {videoNote.caption || 'Video tròn'}
        </div>
        <div className="absolute bottom-2.5 flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold">
          {playing ? <Pause className="h-2.5 w-2.5 fill-white" /> : <Play className="h-2.5 w-2.5 fill-white" />}
          <span>{formatDuration(videoNote.durationSec || 6)}</span>
        </div>
      </div>
    </div>
  );
}

export default function ChatRoomScreen({
  dark,
  wallpaper,
  activeAccount,
  accounts,
  chat,
  scheduledForChat,
  searchSignal,
  draftValue,
  onDraftChange,
  onBack,
  onOpenInfo,
  onStartCall,
  onSendMessage,
  onScheduleMessage,
  onEditMessage,
  onDeleteMessage,
  onBulkDeleteMessages,
  onBulkForwardMessages,
  onToggleReaction,
  onTogglePinMessage,
  onOpenForward,
  onOpenPollModal,
  onVotePoll,
  onOpenPremium,
  onClaimPremiumGift,
  onSendPremiumGiftInChat,
  onReportMessage,
  isPeerBlocked,
  onUnblockPeer,
  onNotify,
}) {
  const [text, setText] = useState(draftValue || '');
  const [replyTarget, setReplyTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const [multiSelectIds, setMultiSelectIds] = useState([]);
  const [translatedIds, setTranslatedIds] = useState({});
  const [activeEffect, setActiveEffect] = useState(null); // emoji string for fullscreen burst
  const [drawerTab, setDrawerTab] = useState(null);
  const [emojiTab, setEmojiTab] = useState(0);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showFormatBar, setShowFormatBar] = useState(false);
  const [showSendOptions, setShowSendOptions] = useState(false);
  const [recordMode, setRecordMode] = useState('voice');
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [pendingImage, setPendingImage] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedId, setHighlightedId] = useState(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [e2eePlainMap, setE2eePlainMap] = useState({});
  const [revealedLinkMsgIds, setRevealedLinkMsgIds] = useState({});

  useEffect(() => {
    let cancelled = false;
    const e2eeMsgs = (chat.messages || []).filter((m) => m.e2ee && m.e2ee.ciphertext);
    if (e2eeMsgs.length === 0) {
      setE2eePlainMap({});
      return undefined;
    }
    (async () => {
      const next = {};
      for (const m of e2eeMsgs) {
        const plain = await decryptSecretChatText({
          chatId: chat.id,
          viewerId: activeAccount,
          e2ee: m.e2ee,
        });
        next[m.id] = plain !== null ? plain : '__E2EE_LOCKED__';
      }
      if (!cancelled) setE2eePlainMap(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [chat.id, chat.messages, activeAccount]);

  const bottomRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const inputRef = useRef(null);
  const effectTimerRef = useRef(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (effectTimerRef.current) clearTimeout(effectTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const getReadableText = (msg) => {
    if (!msg) return '';
    if (msg.e2ee) {
      const plain = e2eePlainMap[msg.id];
      return plain && plain !== '__E2EE_LOCKED__' ? plain : '';
    }
    return msg.text || '';
  };

  const getPreviewLabel = (msg) => {
    if (!msg) return 'Tệp đính kèm';
    const readable = getReadableText(msg);
    if (readable) return readable;
    if (msg.e2ee || msg.isE2EE) return '🔐 Tin nhắn bí mật';
    if (msg.poll) return `📊 ${msg.poll.question}`;
    if (msg.file) return `📎 ${msg.file.name}`;
    if (msg.image) return '🖼️ Hình ảnh';
    if (msg.voice) return '🎤 Tin nhắn thoại';
    if (msg.videoNote) return '🎥 Video tròn';
    if (msg.sticker) return `${msg.sticker.emoji} Sticker`;
    return 'Tệp đính kèm';
  };

  const currentAccount = accounts[activeAccount] || {};
  const isPremium = Boolean(currentAccount.premium);
  const accentObj =
    PREMIUM_ACCENTS.find((a) => a.id === (isPremium ? currentAccount.accentTheme : 'default')) ||
    PREMIUM_ACCENTS[0];

  const meta = useMemo(() => resolveChatMeta(chat, activeAccount, accounts), [chat, activeAccount, accounts]);
  const isMultiSelect = multiSelectIds.length > 0;

  const msgMap = useMemo(() => {
    const map = new Map();
    chat.messages.forEach((m) => map.set(m.id, m));
    return map;
  }, [chat.messages]);

  const pinnedMsg = chat.pinnedMessageId ? msgMap.get(chat.pinnedMessageId) : null;

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return chat.messages;
    return chat.messages.filter((m) => {
      const content = m.e2ee
        ? e2eePlainMap[m.id] && e2eePlainMap[m.id] !== '__E2EE_LOCKED__'
          ? e2eePlainMap[m.id]
          : ''
        : m.text || '';
      return content.toLowerCase().includes(q);
    });
  }, [chat.messages, searchQuery, e2eePlainMap]);

  const triggerEffectBurst = (emoji) => {
    setActiveEffect(emoji);
    if (effectTimerRef.current) clearTimeout(effectTimerRef.current);
    effectTimerRef.current = setTimeout(() => setActiveEffect(null), 1900);
  };

  useEffect(() => {
    const hasTimers =
      chat.messages.some((m) => m.expiresAt) || (scheduledForChat && scheduledForChat.length > 0);
    if (!hasTimers) return;
    const id = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(id);
  }, [chat.messages, scheduledForChat]);

  useEffect(() => {
    if (searchSignal > 0) {
      setShowSearch(true);
    }
  }, [searchSignal]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat.messages.length, chat.id]);

  useEffect(() => {
    setSelectedMsgId(null);
    setMultiSelectIds([]);
    setReplyTarget(null);
    setEditTarget(null);
    setPendingImage(null);
    setDrawerTab(null);
    setShowAttachMenu(false);
    setShowSendOptions(false);
    setShowSearch(false);
    setSearchQuery('');
    setRecording(false);
    setRecordSec(0);
    setText(draftValue || '');
  }, [chat.id, activeAccount]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setRecordSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  const updateText = (val) => {
    setText(val);
    if (!editTarget) onDraftChange(chat.id, val);
  };

  const applyFormat = (prefix, suffix = prefix) => {
    const sample = text.trim() ? text : 'nội dung';
    updateText(`${prefix}${sample}${suffix}`);
    inputRef.current?.focus();
  };

  const handleSubmit = (e, opts = {}) => {
    if (e) e.preventDefault();
    const trimmed = text.trim();
    if (editTarget) {
      if (!trimmed) return;
      onEditMessage(chat.id, editTarget.id, trimmed);
      setEditTarget(null);
      setText('');
      return;
    }
    if (!trimmed && !pendingImage) return;

    const payload = {
      text: trimmed,
      image: pendingImage,
      replyToId: replyTarget?.id || null,
      silent: Boolean(opts.silent),
      effectEmoji: opts.effectEmoji || null,
    };

    if (opts.delaySec) {
      onScheduleMessage(chat.id, payload, opts.delaySec);
    } else {
      onSendMessage(chat.id, payload);
      if (opts.effectEmoji) triggerEffectBurst(opts.effectEmoji);
    }

    setText('');
    onDraftChange(chat.id, '');
    setPendingImage(null);
    setReplyTarget(null);
    setDrawerTab(null);
    setShowSendOptions(false);
  };

  const handleImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImage(file);
      setPendingImage(dataUrl);
      setShowAttachMenu(false);
      inputRef.current?.focus();
    } catch {
      // ignore
    }
    e.target.value = '';
  };

  const handleFilePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onSendMessage(chat.id, {
      text: '',
      file: { name: file.name, size: file.size },
      replyToId: replyTarget?.id || null,
    });
    setReplyTarget(null);
    setShowAttachMenu(false);
    e.target.value = '';
  };

  const handleSendLocation = () => {
    onSendMessage(chat.id, {
      text: '',
      location: { name: 'Quận 1, TP. Hồ Chí Minh', coords: '10.7769° N, 106.7009° E' },
    });
    setShowAttachMenu(false);
  };

  const finishRecording = () => {
    const dur = Math.max(1, recordSec);
    if (recordMode === 'video') {
      onSendMessage(chat.id, {
        text: '',
        videoNote: {
          durationSec: dur,
          caption: 'Video tròn mới quay 🎥',
          gradient: 'from-rose-500 via-fuchsia-500 to-indigo-600',
        },
        replyToId: replyTarget?.id || null,
      });
    } else {
      const bars = Array.from({ length: 17 }, () => 25 + Math.floor(Math.random() * 70));
      onSendMessage(chat.id, {
        text: '',
        voice: {
          durationSec: dur,
          bars,
          transcript: '“Tin nhắn thoại vừa ghi âm trên VNCHAT — bấm →A để đọc siêu nhanh!”',
        },
        replyToId: replyTarget?.id || null,
      });
    }
    setRecording(false);
    setRecordSec(0);
    setReplyTarget(null);
  };

  const copyMessageText = (msg) => {
    const content = getReadableText(msg) || msg.poll?.question || msg.file?.name || 'Tin nhắn VNCHAT';
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(content).catch(() => {});
    }
    onNotify('📋 Đã sao chép tin nhắn');
    setSelectedMsgId(null);
  };

  const toggleMultiSelect = (msgId) => {
    setMultiSelectIds((prev) =>
      prev.includes(msgId) ? prev.filter((id) => id !== msgId) : [...prev, msgId]
    );
  };

  const jumpToMessage = (id) => {
    const el = document.getElementById(`msg-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(id);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedId(null), 1400);
    }
  };

  const wpClass = `wp-${wallpaper || 'classic'}-${dark ? 'dark' : 'light'}`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Fullscreen Message Effect Overlay */}
      {activeEffect && (
        <div className="pointer-events-none absolute inset-0 z-50 overflow-hidden">
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              className="animate-effect-particle absolute bottom-10 text-[28px]"
              style={{
                left: `${6 + ((idx * 17) % 86)}%`,
                animationDelay: `${(idx % 5) * 0.12}s`,
              }}
            >
              {activeEffect}
            </span>
          ))}
        </div>
      )}

      {/* Header or Multi-Select Action Bar (Floating Luxury Rounded Pill Bar) */}
      {isMultiSelect ? (
        <div className="z-20 shrink-0 px-2.5 pb-1.5 pt-2">
          <div className="lux-dock flex items-center justify-between rounded-[24px] px-3 py-2">
            <button
              type="button"
              onClick={() => setMultiSelectIds([])}
              className="rounded-full border border-sky-400/35 bg-sky-500/15 px-3 py-1 text-[12.5px] font-bold text-[#3390ec]"
            >
              Hủy ({multiSelectIds.length})
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const selectedMsgs = chat.messages
                    .filter((m) => multiSelectIds.includes(m.id))
                    .map((m) => (m.e2ee ? { ...m, text: getReadableText(m) } : m));
                  onBulkForwardMessages(selectedMsgs);
                  setMultiSelectIds([]);
                }}
                className="flex items-center gap-1 rounded-full border border-sky-400/35 bg-[#3390ec]/15 px-3 py-1.5 text-[12px] font-bold text-[#3390ec]"
              >
                <Forward className="h-3.5 w-3.5" />
                <span>Chuyển tiếp</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteMessages(chat.id, multiSelectIds);
                  setMultiSelectIds([]);
                }}
                className="flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-3 py-1.5 text-[12px] font-bold text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="z-20 shrink-0 px-2.5 pb-1.5 pt-2">
          <div className="lux-dock flex items-center justify-between gap-1.5 rounded-[26px] px-2 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={onBack}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition active:scale-95 ${
                  dark
                    ? 'border-white/15 bg-white/10 text-sky-400 hover:bg-white/15'
                    : 'border-slate-200 bg-slate-100/90 text-[#3390ec] hover:bg-slate-200/80'
                }`}
                title="Quay lại"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onOpenInfo}
                className={`flex min-w-0 flex-1 items-center gap-2 rounded-full border px-1.5 py-1 text-left transition ${
                  dark
                    ? 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                    : 'border-slate-200/80 bg-slate-50/80 hover:bg-slate-100'
                }`}
              >
                <div className="relative shrink-0">
                  <AvatarMedia
                    media={meta.avatarMedia}
                    initials={meta.initials}
                    color={meta.color}
                    icon={meta.isSaved ? <Bookmark className="h-4 w-4 fill-white text-white" /> : null}
                    className="h-9 w-9 rounded-full text-xs ring-2 ring-white/25"
                  />
                  {meta.online && (
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 bg-emerald-400 ${
                        dark ? 'border-[#14172b]' : 'border-white'
                      }`}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 pr-1">
                  <div className="flex items-center gap-1">
                    {chat.isSecret && <Lock className="h-3 w-3 shrink-0 text-emerald-500" />}
                    <span
                      className={`truncate text-[13.5px] font-extrabold leading-tight ${
                        chat.isSecret ? 'text-emerald-500' : ''
                      }`}
                    >
                      {meta.title}
                    </span>
                    {meta.accountObj && <AccountBadgeCluster account={meta.accountObj} size={13} />}
                  </div>
                  <div
                    className={`flex items-center gap-1.5 truncate text-[10.5px] font-medium leading-tight ${
                      chat.isSecret
                        ? 'text-emerald-500'
                        : meta.online
                        ? 'text-[#3390ec]'
                        : dark
                        ? 'text-slate-400'
                        : 'text-slate-500'
                    }`}
                  >
                    <span className="truncate">{meta.subtitle}</span>
                    {chat.isSecret && (
                      <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-[1px] text-[9px] font-extrabold text-emerald-500">
                        🔒 Bí mật
                      </span>
                    )}
                  </div>
                </div>
              </button>
            </div>

            <div
              className={`flex shrink-0 items-center gap-1 rounded-full border p-1 ${
                dark ? 'border-white/10 bg-white/[0.04]' : 'border-slate-200/80 bg-slate-100/70'
              }`}
            >
              {chat.type !== 'saved' && chat.type !== 'channel' && chat.type !== 'bot' && (
                <>
                  <button
                    type="button"
                    onClick={() => onStartCall('audio')}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                      dark
                        ? 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25'
                        : 'border-indigo-200 bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                    }`}
                    title="Gọi thoại (Mic thật)"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall('video')}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                      dark
                        ? 'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-300 hover:bg-fuchsia-500/25'
                        : 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-600 hover:bg-fuchsia-100'
                    }`}
                    title="Gọi Video HD (Camera thật)"
                  >
                    <Video className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall('screen')}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                      dark
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                    }`}
                    title="Chia sẻ màn hình trực tiếp"
                  >
                    <MonitorUp className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowSearch((s) => !s);
                  setSearchQuery('');
                }}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                  dark
                    ? 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
                title="Tìm tin nhắn"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pinned Message Banner */}
      {pinnedMsg && (
        <div
          onClick={() => jumpToMessage(pinnedMsg.id)}
          className={`z-10 flex cursor-pointer items-center justify-between gap-2 border-b px-3 py-1.5 text-[12px] ${
            dark ? 'border-slate-800 bg-[#1c2733]' : 'border-slate-200/80 bg-white/95'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 border-l-2 border-[#3390ec] pl-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[#3390ec]">Tin nhắn đã ghim</div>
              <div className="truncate opacity-80">
                {getPreviewLabel(pinnedMsg)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePinMessage(chat.id, pinnedMsg.id);
            }}
            className="rounded-full p-1 text-slate-400"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Scheduled Queue Banner */}
      {scheduledForChat && scheduledForChat.length > 0 && (
        <div
          className={`flex items-center justify-between border-b px-3 py-1.5 text-[11.5px] font-medium ${
            dark ? 'border-slate-800 bg-sky-950/60 text-sky-300' : 'border-sky-100 bg-sky-50 text-sky-700'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 animate-pulse" />
            <span>
              {scheduledForChat.length} tin đang hẹn giờ gửi (sắp gửi sau{' '}
              {Math.max(1, Math.ceil((scheduledForChat[0].deliverAt - nowTick) / 1000))}s)
            </span>
          </div>
        </div>
      )}

      {/* Search Bar */}
      {showSearch && (
        <div
          className={`flex items-center gap-2 border-b px-3 py-1.5 ${
            dark ? 'border-slate-800 bg-[#1c2733]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tin nhắn..."
            autoFocus
            className="w-full bg-transparent text-[13px] outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => {
              setShowSearch(false);
              setSearchQuery('');
            }}
            className="text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div
        onClick={() => {
          setSelectedMsgId(null);
          setShowAttachMenu(false);
          setShowSendOptions(false);
        }}
        className={`tele-scroll flex-1 overflow-y-auto px-3 py-3 ${wpClass}`}
      >
        <div className="mb-3 flex justify-center">
          <span
            className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${
              chat.isSecret
                ? 'bg-emerald-600/85 text-white'
                : dark
                ? 'bg-[#182533]/85 text-slate-300'
                : 'bg-slate-900/20 text-white'
            }`}
          >
            {chat.isSecret
              ? `🔐 Chat bí mật · Tự hủy sau ${chat.selfDestructSec || 15}s`
              : 'Hôm nay'}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {filteredMessages.map((msg) => {
            const isOwn = msg.senderId === activeAccount;
            const isSelected = selectedMsgId === msg.id;
            const isChecked = multiSelectIds.includes(msg.id);
            const isPinned = chat.pinnedMessageId === msg.id;
            const repliedMsg = msg.replyToId ? msgMap.get(msg.replyToId) : null;
            const isReadByOther =
              isOwn &&
              (chat.type === 'saved' ||
                (msg.readBy || []).some((id) => id !== activeAccount));
            const remainingSec = msg.expiresAt
              ? Math.max(0, Math.ceil((msg.expiresAt - nowTick) / 1000))
              : null;

            const reactionEntries = Object.entries(msg.reactions || {}).filter(
              ([, users]) => users.length > 0
            );

            return (
              <div
                key={msg.id}
                id={`msg-${msg.id}`}
                onClick={(e) => {
                  if (isMultiSelect) {
                    e.stopPropagation();
                    toggleMultiSelect(msg.id);
                  }
                }}
                className={`animate-bubble flex flex-col ${isOwn ? 'items-end' : 'items-start'} ${
                  isChecked ? 'rounded-2xl bg-[#3390ec]/15 p-1' : ''
                }`}
              >
                {/* Action Bar */}
                {isSelected && !isMultiSelect && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`mb-1.5 flex flex-col gap-1.5 rounded-2xl p-2 shadow-xl ring-1 ${
                      dark
                        ? 'bg-[#1f2c3a] text-white ring-slate-700'
                        : 'bg-white text-slate-800 ring-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-0.5">
                      {QUICK_REACTIONS.map((emoji) => {
                        const reacted = (msg.reactions?.[emoji] || []).includes(activeAccount);
                        return (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              onToggleReaction(chat.id, msg.id, emoji);
                              setSelectedMsgId(null);
                            }}
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-[16px] transition hover:scale-125 ${
                              reacted ? 'bg-[#3390ec]/25' : ''
                            }`}
                          >
                            {emoji}
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className={`flex flex-wrap items-center gap-1 border-t pt-1.5 text-[11px] font-medium ${
                        dark ? 'border-slate-700' : 'border-slate-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(null);
                          setReplyTarget(msg);
                          setSelectedMsgId(null);
                          inputRef.current?.focus();
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                        }`}
                      >
                        <Reply className="h-3.5 w-3.5 text-[#3390ec]" />
                        <span>Trả lời</span>
                      </button>

                      {getReadableText(msg) && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isPremium) {
                              setSelectedMsgId(null);
                              onOpenPremium();
                              return;
                            }
                            const readable = getReadableText(msg);
                            setTranslatedIds((prev) => ({
                              ...prev,
                              [msg.id]: prev[msg.id] ? null : quickTranslate(readable),
                            }));
                            setSelectedMsgId(null);
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                            dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                          }`}
                        >
                          <Languages className="h-3.5 w-3.5 text-fuchsia-500" />
                          <span>Dịch {!isPremium && '🔒'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => copyMessageText(msg)}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                        }`}
                      >
                        <Copy className="h-3.5 w-3.5 text-sky-400" />
                        <span>Sao chép</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onOpenForward(msg.e2ee ? { ...msg, text: getReadableText(msg) } : msg);
                          setSelectedMsgId(null);
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                        }`}
                      >
                        <Forward className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Chuyển tiếp</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onTogglePinMessage(chat.id, msg.id);
                          setSelectedMsgId(null);
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5 text-indigo-400" />
                        <span>{isPinned ? 'Bỏ ghim' : 'Ghim'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMsgId(null);
                          setMultiSelectIds([msg.id]);
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                        }`}
                      >
                        <CheckSquare className="h-3.5 w-3.5 text-teal-400" />
                        <span>Chọn nhiều</span>
                      </button>

                      {isOwn && getReadableText(msg) && !msg.poll && !msg.sticker && !msg.gif && (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTarget(null);
                            setPendingImage(null);
                            setEditTarget(msg);
                            setText(getReadableText(msg));
                            setSelectedMsgId(null);
                            inputRef.current?.focus();
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                            dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
                          }`}
                        >
                          <Pencil className="h-3.5 w-3.5 text-amber-500" />
                          <span>Sửa</span>
                        </button>
                      )}

                      {!isOwn && (
                        <button
                          type="button"
                          onClick={() => {
                            onReportMessage?.(msg, meta.title);
                            setSelectedMsgId(null);
                          }}
                          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-amber-500 ${
                            dark ? 'hover:bg-slate-700' : 'hover:bg-amber-50'
                          }`}
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>Báo cáo</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onDeleteMessage(chat.id, msg.id);
                          setSelectedMsgId(null);
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2 py-1 text-rose-500 ${
                          dark ? 'hover:bg-slate-700' : 'hover:bg-rose-50'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Telegram Premium Gift Card Bubble */}
                {msg.premiumGift ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="premium-gradient w-[238px] overflow-hidden rounded-3xl p-4 text-center text-white shadow-xl"
                  >
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                      <Gift className="h-7 w-7 text-white" />
                    </div>
                    <div className="mt-2 text-[14.5px] font-extrabold">
                      Quà tặng VNCHAT Premium
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-white/90">
                      Gói VIP {msg.premiumGift.months || 12} tháng
                    </div>
                    {msg.premiumGift.note && (
                      <p className="mt-1.5 rounded-xl bg-black/20 px-2.5 py-1.5 text-[11.5px] leading-snug">
                        {msg.premiumGift.note}
                      </p>
                    )}

                    {msg.premiumGift.claimedBy ? (
                      <div className="mt-3 rounded-xl bg-white/20 py-1.5 text-[12px] font-bold">
                        ✅ Đã nhận quà thành công!
                      </div>
                    ) : isOwn ? (
                      <div className="mt-3 rounded-xl bg-black/20 py-1.5 text-[11.5px] font-medium">
                        Đang chờ người nhận mở quà 🎁
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onClaimPremiumGift(chat.id, msg.id);
                          triggerEffectBurst('🎉');
                        }}
                        className="mt-3 w-full rounded-xl bg-white py-2 text-[12.5px] font-extrabold text-fuchsia-600 shadow transition hover:bg-white/90"
                      >
                        Nhận gói Premium ngay ★
                      </button>
                    )}
                  </div>
                ) : msg.videoNote ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMultiSelect) toggleMultiSelect(msg.id);
                      else setSelectedMsgId((p) => (p === msg.id ? null : msg.id));
                    }}
                    className="flex flex-col items-end gap-1"
                  >
                    <VideoNoteBubble videoNote={msg.videoNote} />
                    <span className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] text-white">
                      {formatTime(msg.createdAt)}
                    </span>
                  </div>
                ) : msg.sticker ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMultiSelect) toggleMultiSelect(msg.id);
                      else setSelectedMsgId((p) => (p === msg.id ? null : msg.id));
                    }}
                    className={`cursor-pointer rounded-3xl bg-gradient-to-br ${msg.sticker.bg} px-5 py-3 text-center text-white shadow-md`}
                  >
                    <div className="text-[48px] leading-none">{msg.sticker.emoji}</div>
                    <div className="mt-1 text-[12px] font-bold">{msg.sticker.label}</div>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/80">
                      <span>{formatTime(msg.createdAt)}</span>
                      {isOwn && (isReadByOther ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />)}
                    </div>
                  </div>
                ) : msg.gif ? (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMultiSelect) toggleMultiSelect(msg.id);
                      else setSelectedMsgId((p) => (p === msg.id ? null : msg.id));
                    }}
                    className={`relative w-[200px] cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br ${msg.gif.bg} p-4 text-center text-white shadow-md`}
                  >
                    <span className="absolute left-2 top-2 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-bold">
                      GIF
                    </span>
                    <div className={`my-2 text-[34px] ${msg.gif.anim}`}>{msg.gif.emoji}</div>
                    <div className="text-[12px] font-extrabold drop-shadow">{msg.gif.title}</div>
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/85">
                      <span>{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>
                ) : (
                  /* Standard Bubble */
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMultiSelect) toggleMultiSelect(msg.id);
                      else setSelectedMsgId((p) => (p === msg.id ? null : msg.id));
                    }}
                    className={`group relative max-w-[84%] cursor-pointer rounded-[22px] px-3.5 py-2 shadow-sm transition ${
                      highlightedId === msg.id ? 'ring-2 ring-amber-400' : ''
                    } ${
                      isOwn
                        ? dark
                          ? `rounded-br-md ${accentObj.bubbleDark}`
                          : `rounded-br-md ${accentObj.bubbleLight}`
                        : dark
                        ? 'rounded-bl-md bg-[#171b31] text-white'
                        : 'rounded-bl-md bg-white text-slate-900 shadow-[0_2px_8px_rgba(99,102,241,0.08)]'
                    }`}
                  >
                    {msg.forwardedFrom && (
                      <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#3390ec]">
                        <Forward className="h-3 w-3" />
                        <span>Đã chuyển tiếp từ {msg.forwardedFrom}</span>
                      </div>
                    )}

                    {!isOwn && (chat.type === 'group' || chat.type === 'channel' || chat.type === 'bot') && (
                      <div
                        className={`mb-0.5 text-[12px] font-semibold ${
                          SENDER_COLORS[msg.senderId] || 'text-[#3390ec]'
                        }`}
                      >
                        {msg.senderName}
                      </div>
                    )}

                    {repliedMsg && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          jumpToMessage(repliedMsg.id);
                        }}
                        className={`mb-1.5 rounded-xl border-l-[3px] px-2.5 py-1 text-[11.5px] ${
                          isOwn
                            ? 'border-white/80 bg-black/20 text-white'
                            : dark
                            ? 'border-indigo-400 bg-white/5'
                            : 'border-indigo-500 bg-indigo-50'
                        }`}
                      >
                        <div className={`font-bold ${isOwn ? 'text-cyan-200' : 'text-indigo-500'}`}>
                          {repliedMsg.senderName}
                        </div>
                        <div className="truncate opacity-85">{getPreviewLabel(repliedMsg)}</div>
                      </div>
                    )}

                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="Ảnh đính kèm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxImage(msg.image);
                        }}
                        className="mb-1.5 max-h-[210px] w-full rounded-xl object-cover"
                      />
                    )}

                    {msg.voice && (
                      <VoiceMessageBubble
                        voice={msg.voice}
                        isOwn={isOwn}
                        dark={dark}
                        isPremium={isPremium}
                        onRequirePremium={onOpenPremium}
                      />
                    )}

                    {msg.file && (
                      <div className="flex items-center gap-2.5 py-1">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3390ec] text-white">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold">{msg.file.name}</div>
                          <div className="text-[11px] opacity-70">{formatFileSize(msg.file.size)}</div>
                        </div>
                      </div>
                    )}

                    {msg.location && (
                      <div className="w-[210px] overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
                        <div className="flex h-20 items-center justify-center bg-gradient-to-br from-emerald-400/30 via-sky-400/30 to-blue-500/30">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500 text-white shadow-md">
                            <MapPin className="h-5 w-5" />
                          </div>
                        </div>
                        <div className="px-2.5 py-1.5">
                          <div className="text-[12.5px] font-semibold">{msg.location.name}</div>
                          <div className="text-[10.5px] opacity-70">{msg.location.coords}</div>
                        </div>
                      </div>
                    )}

                    {msg.poll && (() => {
                      const totalVotes = msg.poll.options.reduce((sum, o) => sum + o.votes.length, 0);
                      return (
                        <div className="min-w-[230px] py-1">
                          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#3390ec]">
                            Bình chọn
                          </div>
                          <div className="mt-0.5 text-[14px] font-bold">{msg.poll.question}</div>
                          <div className="mt-2 flex flex-col gap-1.5">
                            {msg.poll.options.map((opt) => {
                              const voted = opt.votes.includes(activeAccount);
                              const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onVotePoll(chat.id, msg.id, opt.id);
                                  }}
                                  className={`relative overflow-hidden rounded-xl border px-2.5 py-1.5 text-left text-[12.5px] transition ${
                                    voted
                                      ? 'border-[#3390ec] font-semibold'
                                      : dark
                                      ? 'border-white/15 hover:bg-white/5'
                                      : 'border-slate-300/70 hover:bg-black/5'
                                  }`}
                                >
                                  <div
                                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#3390ec]/20 transition-all duration-300"
                                    style={{ width: `${pct}%` }}
                                  />
                                  <div className="relative flex items-center justify-between gap-2">
                                    <span className="truncate">{opt.text}</span>
                                    <span className="shrink-0 text-[11px] font-bold text-[#3390ec]">
                                      {pct}%
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-1.5 text-[11px] opacity-70">{totalVotes} lượt bình chọn</div>
                        </div>
                      );
                    })()}

                    {/* Real End-to-End Encrypted Secret Message Renderer (ECDH P-256 + AES-256-GCM) */}
                    {msg.e2ee && (
                      <div>
                        {e2eePlainMap[msg.id] === '__E2EE_LOCKED__' ? (
                          <div className="rounded-xl border border-amber-400/35 bg-black/20 px-2.5 py-2 text-[12px] leading-snug">
                            <div className="flex items-center gap-1 font-extrabold text-amber-300">
                              <Lock className="h-3.5 w-3.5 shrink-0" />
                              <span>Nội dung mã hóa End-to-End (E2EE)</span>
                            </div>
                            <div className="mt-0.5 text-[10.5px] opacity-80">
                              Chỉ 2 người tham gia có khóa riêng mới đọc được — Chủ App & Server không thể giải mã.
                            </div>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.38]">
                            <FormattedText text={e2eePlainMap[msg.id] || 'Đang mở tin nhắn bí mật...'} />
                          </p>
                        )}
                      </div>
                    )}

                    {!msg.e2ee && msg.text && (
                      <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.38]">
                        <FormattedText text={msg.text} />
                      </p>
                    )}

                    {/* Dangerous Unknown Link Auto-Hide & Warning Banner */}
                    {msg.hasDangerousLink && (
                      <div className="mt-1.5 rounded-xl border border-rose-500/50 bg-rose-950/80 px-2.5 py-2 text-[11px] text-rose-100 shadow-sm">
                        <div className="flex items-center gap-1.5 font-extrabold text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                          <span>⚠️ Link nguy hiểm (Đã tự động ẩn)</span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-rose-200/90">
                          Đã tự động ẩn {msg.hiddenLinks?.length || 1} liên kết lạ có nguy cơ lừa đảo hoặc mã độc để bảo vệ bạn.
                        </p>
                        {Array.isArray(msg.hiddenLinks) && msg.hiddenLinks.length > 0 && (
                          <div className="mt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRevealedLinkMsgIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }));
                              }}
                              className="text-[10px] font-bold underline text-amber-200"
                            >
                              {revealedLinkMsgIds[msg.id] ? 'Ẩn lại địa chỉ' : 'Xem địa chỉ dạng chữ (Không mở)'}
                            </button>
                            {revealedLinkMsgIds[msg.id] && (
                              <div className="mt-1 break-all rounded-lg bg-black/40 px-2 py-1 font-mono text-[10px] text-rose-300">
                                {msg.hiddenLinks.join(' · ')}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Translated Text Box */}
                    {translatedIds[msg.id] && (
                      <div
                        className={`mt-1.5 rounded-lg border-l-2 border-fuchsia-500 px-2 py-1 text-[12px] ${
                          dark ? 'bg-black/25 text-fuchsia-200' : 'bg-white/75 text-slate-700'
                        }`}
                      >
                        {translatedIds[msg.id]}
                      </div>
                    )}

                    {/* Meta row */}
                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10.5px] ${
                        isOwn ? 'text-white/80' : 'text-slate-400'
                      }`}
                    >
                      {msg.effectEmoji && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerEffectBurst(msg.effectEmoji);
                          }}
                          title="Phát lại hiệu ứng Premium"
                          className="rounded-full bg-white/20 px-1 text-[11px]"
                        >
                          {msg.effectEmoji}
                        </button>
                      )}
                      {remainingSec !== null && (
                        <span className="flex items-center gap-0.5 rounded bg-rose-500/30 px-1 font-bold text-rose-200">
                          <Flame className="h-2.5 w-2.5" />
                          {remainingSec}s
                        </span>
                      )}
                      {msg.silent && <BellOff className="h-2.5 w-2.5 opacity-75" />}
                      {isPinned && <Pin className="h-2.5 w-2.5 rotate-45" />}
                      {msg.edited && <span className="italic">đã sửa</span>}
                      <span>{formatTime(msg.createdAt)}</span>
                      {isOwn && (
                        <span className={isReadByOther ? 'text-cyan-200' : 'text-white/65'}>
                          {isReadByOther ? (
                            <CheckCheck className="h-3.5 w-3.5" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                        </span>
                      )}
                    </div>

                    {reactionEntries.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {reactionEntries.map(([emoji, users]) => {
                          const mine = users.includes(activeAccount);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleReaction(chat.id, msg.id, emoji);
                              }}
                              className={`flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium transition ${
                                mine
                                  ? 'bg-[#3390ec] text-white'
                                  : dark
                                  ? 'bg-white/10 text-slate-200'
                                  : 'bg-slate-900/10 text-slate-700'
                              }`}
                            >
                              <span>{emoji}</span>
                              <span>{users.length}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div ref={bottomRef} />
      </div>

      {/* Bot Quick Command Pills */}
      {chat.type === 'bot' && (
        <div
          className={`no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t px-2.5 py-1.5 ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          {BOT_COMMANDS.map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => onSendMessage(chat.id, { text: item.cmd })}
              className="shrink-0 rounded-full bg-violet-500/15 px-2.5 py-1 text-[11.5px] font-semibold text-violet-500 hover:bg-violet-500/25"
            >
              {item.cmd}
            </button>
          ))}
        </div>
      )}

      {/* Rich Text Formatting Toolbar */}
      {showFormatBar && (
        <div
          className={`flex items-center justify-between border-t px-3 py-1.5 text-[12px] ${
            dark ? 'border-slate-800 bg-[#1c2733]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => applyFormat('**')} className="rounded-lg px-2 py-1 font-bold hover:bg-[#3390ec]/15">
              B
            </button>
            <button type="button" onClick={() => applyFormat('*')} className="rounded-lg px-2 py-1 italic hover:bg-[#3390ec]/15">
              I
            </button>
            <button type="button" onClick={() => applyFormat('~~')} className="rounded-lg px-2 py-1 line-through hover:bg-[#3390ec]/15">
              S
            </button>
            <button type="button" onClick={() => applyFormat('`')} className="rounded-lg px-2 py-1 font-mono hover:bg-[#3390ec]/15">
              Code
            </button>
            <button type="button" onClick={() => applyFormat('||')} className="rounded-lg bg-slate-500/20 px-2 py-1 font-semibold text-[#3390ec]">
              Spoiler 👁️
            </button>
          </div>
          <button type="button" onClick={() => setShowFormatBar(false)} className="text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Schedule / Silent / Premium Message Effects Popover */}
      {showSendOptions && (text.trim() || pendingImage) && (
        <div
          className={`absolute bottom-[60px] right-3 z-30 w-56 rounded-2xl p-2 text-[12px] font-medium shadow-2xl ring-1 ${
            dark ? 'bg-[#1f2c3a] text-white ring-slate-700' : 'bg-white text-slate-800 ring-slate-200'
          }`}
        >
          <div className="mb-1 flex items-center justify-between px-1.5 text-[10.5px] font-bold uppercase text-fuchsia-500">
            <span>★ Hiệu ứng tin nhắn</span>
            {!isPremium && <span>🔒</span>}
          </div>
          <div className="mb-2 grid grid-cols-4 gap-1">
            {MESSAGE_EFFECTS.map((ef) => (
              <button
                key={ef.id}
                type="button"
                onClick={() => {
                  if (!isPremium) {
                    setShowSendOptions(false);
                    onOpenPremium();
                    return;
                  }
                  handleSubmit(null, { effectEmoji: ef.emoji });
                }}
                title={ef.label}
                className={`flex h-9 items-center justify-center rounded-xl text-[18px] transition hover:scale-110 ${
                  dark ? 'bg-slate-800 hover:bg-fuchsia-500/25' : 'bg-slate-100 hover:bg-fuchsia-100'
                }`}
              >
                {ef.emoji}
              </button>
            ))}
          </div>

          <div className="border-t pt-1.5 dark:border-slate-700">
            <button
              type="button"
              onClick={() => handleSubmit(null, { silent: true })}
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 ${
                dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
              }`}
            >
              <BellOff className="h-4 w-4 text-slate-400" />
              <span>Gửi im lặng</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(null, { delaySec: 5 })}
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 ${
                dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
              }`}
            >
              <Clock className="h-4 w-4 text-[#3390ec]" />
              <span>Hẹn giờ gửi sau 5 giây</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(null, { delaySec: 15 })}
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 ${
                dark ? 'hover:bg-slate-700' : 'hover:bg-slate-100'
              }`}
            >
              <Clock className="h-4 w-4 text-emerald-500" />
              <span>Hẹn giờ gửi sau 15 giây</span>
            </button>
          </div>
        </div>
      )}

      {/* Attachment Sheet (5 items including Gift Premium) */}
      {showAttachMenu && (
        <div
          className={`grid grid-cols-5 gap-1.5 border-t px-2.5 py-3 ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          <button type="button" onClick={() => imageInputRef.current?.click()} className="flex flex-col items-center gap-1 text-[10.5px] font-medium">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500 text-white shadow">
              <ImagePlus className="h-4 w-4" />
            </div>
            <span>Ảnh</span>
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="flex flex-col items-center gap-1 text-[10.5px] font-medium">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-500 text-white shadow">
              <FileText className="h-4 w-4" />
            </div>
            <span>Tệp</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAttachMenu(false);
              onOpenPollModal();
            }}
            className="flex flex-col items-center gap-1 text-[10.5px] font-medium"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500 text-white shadow">
              <BarChart3 className="h-4 w-4" />
            </div>
            <span>Bình chọn</span>
          </button>
          <button type="button" onClick={handleSendLocation} className="flex flex-col items-center gap-1 text-[10.5px] font-medium">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
              <MapPin className="h-4 w-4" />
            </div>
            <span>Vị trí</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAttachMenu(false);
              onSendPremiumGiftInChat(chat.id);
              triggerEffectBurst('🎁');
            }}
            className="flex flex-col items-center gap-1 text-[10.5px] font-medium"
          >
            <div className="premium-gradient flex h-10 w-10 items-center justify-center rounded-full text-white shadow">
              <Gift className="h-4 w-4" />
            </div>
            <span className="text-fuchsia-500">Tặng VIP</span>
          </button>
        </div>
      )}

      {/* Reply / Edit Banner */}
      {(replyTarget || editTarget) && (
        <div
          className={`flex items-center justify-between gap-2 border-t px-3 py-2 text-[12px] ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            {editTarget ? (
              <Pencil className="h-4 w-4 shrink-0 text-amber-500" />
            ) : (
              <Reply className="h-4 w-4 shrink-0 text-[#3390ec]" />
            )}
            <div className="min-w-0 border-l-2 border-[#3390ec] pl-2">
              <div className="font-semibold text-[#3390ec]">
                {editTarget ? 'Đang sửa tin nhắn' : `Trả lời ${replyTarget.senderName}`}
              </div>
              <div className="truncate opacity-75">{getPreviewLabel(editTarget || replyTarget)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReplyTarget(null);
              setEditTarget(null);
              if (editTarget) setText('');
            }}
            className="rounded-full p-1 text-slate-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pending Image Preview */}
      {pendingImage && (
        <div
          className={`flex items-center gap-2.5 border-t px-3 py-2 ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="relative">
            <img src={pendingImage} alt="Xem trước" className="h-14 w-14 rounded-lg object-cover ring-1 ring-slate-300" />
            <button
              type="button"
              onClick={() => setPendingImage(null)}
              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <span className="text-[12px] text-slate-400">Ảnh sẵn sàng gửi</span>
        </div>
      )}

      <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
      <input ref={fileInputRef} type="file" onChange={handleFilePick} className="hidden" />

      {/* Composer or Blocked Banner */}
      {isPeerBlocked ? (
        <div
          className={`flex items-center justify-between border-t px-4 py-3 text-[12.5px] ${
            dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
          }`}
        >
          <span className="font-semibold text-rose-500">Bạn đã chặn người dùng này</span>
          <button
            type="button"
            onClick={onUnblockPeer}
            className="rounded-xl bg-emerald-500/15 px-3 py-1.5 font-bold text-emerald-500"
          >
            Bỏ chặn
          </button>
        </div>
      ) : recording ? (
        <div
          className={`flex items-center justify-between gap-2 border-t px-3 py-2.5 ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setRecording(false);
              setRecordSec(0);
            }}
            className="text-[13px] font-semibold text-rose-500"
          >
            Hủy
          </button>
          <div className="flex items-center gap-2 text-[13px] font-semibold">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
            <span>
              {recordMode === 'video' ? 'Đang quay Video tròn' : 'Đang ghi âm'} · {formatDuration(recordSec)}
            </span>
          </div>
          <button
            type="button"
            onClick={finishRecording}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#3390ec] text-white shadow"
          >
            <Square className="h-3.5 w-3.5 fill-white" />
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className={`flex items-center gap-1 border-t px-2 py-2 ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-white'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setShowAttachMenu((v) => !v);
              setDrawerTab(null);
            }}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
              showAttachMenu ? 'bg-[#3390ec]/15 text-[#3390ec]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Paperclip className="h-[19px] w-[19px]" />
          </button>

          <div
            className={`flex min-w-0 flex-1 items-center rounded-full px-2.5 py-1.5 ${
              dark ? 'bg-[#242f3d]' : 'bg-slate-100'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => updateText(e.target.value)}
              placeholder={chat.type === 'channel' ? 'Đăng bài...' : 'Tin nhắn'}
              className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={() => setShowFormatBar((v) => !v)}
              className={`rounded-full p-1 transition ${
                showFormatBar ? 'text-[#3390ec]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Type className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttachMenu(false);
                setDrawerTab((t) => (t ? null : 'emoji'));
              }}
              className={`rounded-full p-1 transition ${
                drawerTab ? 'text-[#3390ec]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smile className="h-[19px] w-[19px]" />
            </button>
          </div>

          {text.trim() || pendingImage ? (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setShowSendOptions((v) => !v)}
                title="Hiệu ứng Premium / Hẹn giờ / Im lặng"
                className="flex h-8 w-7 items-center justify-center rounded-full text-fuchsia-500 hover:bg-fuchsia-500/15"
              >
                <Sparkles className="h-4 w-4" />
              </button>
              <button
                type="submit"
                aria-label="Gửi tin nhắn"
                className="nova-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white shadow-md hover:opacity-95"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setRecordMode((m) => (m === 'voice' ? 'video' : 'voice'))}
                className="flex h-8 w-7 items-center justify-center rounded-full text-[10px] font-bold text-slate-400 hover:bg-slate-500/15"
              >
                {recordMode === 'voice' ? '🎥' : '🎤'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecording(true);
                  setRecordSec(0);
                  setDrawerTab(null);
                  setShowAttachMenu(false);
                }}
                className="nova-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white shadow-md hover:opacity-95"
              >
                {recordMode === 'video' ? <Video className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>
          )}
        </form>
      )}

      {/* Emoji / Sticker (with Premium Stickers) / GIF Drawer */}
      {drawerTab && (
        <div
          className={`flex h-[230px] flex-col border-t ${
            dark ? 'border-slate-800 bg-[#17212b]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div
            className={`flex items-center justify-between border-b px-2 py-1.5 ${
              dark ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setDrawerTab('emoji')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold ${
                  drawerTab === 'emoji' ? 'bg-[#3390ec] text-white' : 'text-slate-400'
                }`}
              >
                <Smile className="h-3.5 w-3.5" />
                <span>Emoji</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('sticker')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold ${
                  drawerTab === 'sticker' ? 'bg-[#3390ec] text-white' : 'text-slate-400'
                }`}
              >
                <Sticker className="h-3.5 w-3.5" />
                <span>Sticker</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('gif')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-semibold ${
                  drawerTab === 'gif' ? 'bg-[#3390ec] text-white' : 'text-slate-400'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>GIF</span>
              </button>
            </div>

            {drawerTab === 'emoji' && (
              <div className="flex gap-1">
                {EMOJI_GROUPS.map((g, idx) => (
                  <button
                    key={g.name}
                    type="button"
                    onClick={() => setEmojiTab(idx)}
                    className={`rounded px-1.5 py-0.5 text-[10.5px] font-medium ${
                      emojiTab === idx ? 'bg-[#3390ec]/20 text-[#3390ec]' : 'text-slate-400'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {drawerTab === 'emoji' && (
            <div className="tele-scroll grid flex-1 grid-cols-8 gap-1 overflow-y-auto p-2">
              {EMOJI_GROUPS[emojiTab].emojis.map((emoji, idx) => (
                <button
                  key={`${emoji}-${idx}`}
                  type="button"
                  onClick={() => {
                    updateText(text + emoji);
                    inputRef.current?.focus();
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg text-[21px] transition hover:scale-110 ${
                    dark ? 'hover:bg-slate-800' : 'hover:bg-slate-200/70'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {drawerTab === 'sticker' && (
            <div className="tele-scroll flex-1 overflow-y-auto p-2.5">
              <div className="mb-1.5 flex items-center gap-1 text-[10.5px] font-bold uppercase text-fuchsia-500">
                <Star className="h-3 w-3 fill-fuchsia-500" />
                <span>Sticker Premium {!isPremium && '(Bấm để mở khóa)'}</span>
              </div>
              <div className="mb-3 grid grid-cols-3 gap-2">
                {PREMIUM_STICKERS.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => {
                      if (!isPremium) {
                        onOpenPremium();
                        return;
                      }
                      onSendMessage(chat.id, { text: '', sticker: stk, replyToId: replyTarget?.id || null });
                      triggerEffectBurst(stk.emoji);
                      setReplyTarget(null);
                      setDrawerTab(null);
                    }}
                    className={`relative flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${stk.bg} py-2.5 text-white shadow transition hover:scale-105`}
                  >
                    {!isPremium && (
                      <span className="absolute right-1.5 top-1.5 rounded-full bg-black/50 p-0.5">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}
                    <span className="text-[28px] leading-none">{stk.emoji}</span>
                    <span className="mt-1 text-[10px] font-bold">{stk.label}</span>
                  </button>
                ))}
              </div>

              <div className="mb-1.5 text-[10.5px] font-bold uppercase text-slate-400">Sticker Miễn phí</div>
              <div className="grid grid-cols-3 gap-2">
                {STICKERS.map((stk) => (
                  <button
                    key={stk.id}
                    type="button"
                    onClick={() => {
                      onSendMessage(chat.id, { text: '', sticker: stk, replyToId: replyTarget?.id || null });
                      setReplyTarget(null);
                      setDrawerTab(null);
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${stk.bg} py-2 text-white shadow transition hover:scale-105`}
                  >
                    <span className="text-[28px] leading-none">{stk.emoji}</span>
                    <span className="mt-1 text-[10px] font-bold">{stk.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {drawerTab === 'gif' && (
            <div className="tele-scroll grid flex-1 grid-cols-2 gap-2 overflow-y-auto p-2.5">
              {GIFS.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => {
                    onSendMessage(chat.id, { text: '', gif, replyToId: replyTarget?.id || null });
                    setReplyTarget(null);
                    setDrawerTab(null);
                  }}
                  className={`flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${gif.bg} p-3 text-white shadow transition hover:scale-[1.03]`}
                >
                  <span className={`text-[24px] ${gif.anim}`}>{gif.emoji}</span>
                  <span className="mt-1 text-[10px] font-extrabold">{gif.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <button type="button" onClick={() => setLightboxImage(null)} className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white">
            <X className="h-5 w-5" />
          </button>
          <img src={lightboxImage} alt="Phóng to" className="max-h-full max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  );
}
