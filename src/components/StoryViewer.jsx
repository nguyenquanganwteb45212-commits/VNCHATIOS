// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\StoryViewer.jsx
// JavaScript (JSX) / src/components/StoryViewer.jsx / Browser / VNCHAT Stories Viewer & Photo/Video/Text Composer (H.264 Universal Playback)
import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Film,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Send,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { resolveApiUrl, uploadMediaFileToServer } from '../utils/api';
import { formatTime } from '../utils/storage';
import { AvatarMedia } from './AvatarMedia';

const STORY_BGS = [
  'from-[#1d4ed8] via-[#2563eb] to-[#0f172a]',
  'from-emerald-600 via-teal-700 to-slate-950',
  'from-rose-600 via-pink-700 to-slate-950',
  'from-amber-500 via-orange-600 to-slate-950',
  'from-[#111827] via-[#0b0f15] to-black',
];

const MAX_STORY_BYTES = 100 * 1024 * 1024; // 100 MB (matches server /api/media/upload)

function formatDurationSec(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function StoryViewer({
  stories,
  initialIndex,
  activeAccount,
  isSuperAdmin = false,
  onMarkViewed,
  onDeleteStory,
  onClose,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [liked, setLiked] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoplayMutedHint, setAutoplayMutedHint] = useState(false);
  const videoRef = useRef(null);

  const safeIndex = Math.min(Math.max(0, index), Math.max(0, stories.length - 1));
  const story = stories[safeIndex];
  const isVideo = story?.media?.type === 'video' && Boolean(story?.media?.url);
  const isImage =
    (story?.media?.type === 'image' || story?.media?.type === 'gif') &&
    Boolean(story?.media?.url);
  const hasMedia = isVideo || isImage;
  const canDelete = Boolean(
    story && onDeleteStory && (story.authorId === activeAccount || isSuperAdmin)
  );

  useEffect(() => {
    if (stories.length === 0) {
      onClose();
      return;
    }
    if (index > stories.length - 1) {
      setIndex(stories.length - 1);
    }
  }, [stories.length, index, onClose]);

  const goNext = () => {
    if (safeIndex < stories.length - 1) {
      setIndex(safeIndex + 1);
    } else {
      onClose();
    }
  };

  const goPrev = () => {
    if (safeIndex > 0) {
      setIndex(safeIndex - 1);
    }
  };

  // Mark viewed & reset per-story playback state
  useEffect(() => {
    if (!story) return;
    onMarkViewed?.(story.id);
    setProgress(0);
    setLiked(false);
    setPaused(false);
    setAutoplayMutedHint(false);
  }, [safeIndex, story?.id]);

  // Image & Text Story timer (6 seconds, pauses cleanly when held/paused)
  useEffect(() => {
    if (!story || isVideo || paused) return;
    const step = setInterval(() => {
      setProgress((p) => (p >= 100 ? 100 : p + 1.5));
    }, 90);
    return () => clearInterval(step);
  }, [story?.id, isVideo, paused]);

  // Auto-advance when progress reaches 100% (for image/text stories)
  useEffect(() => {
    if (isVideo || progress < 100) return;
    goNext();
  }, [progress, isVideo, safeIndex, stories.length]);

  // Video Story autoplay + sound fallback + pause sync
  useEffect(() => {
    if (!isVideo) return;
    const el = videoRef.current;
    if (!el) return;
    if (paused) {
      el.pause();
      return;
    }
    el.muted = muted;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Mobile Safari/Chrome autoplay policy fallback: retry muted and show speaker button
        el.muted = true;
        setMuted(true);
        setAutoplayMutedHint(true);
        el.play().catch(() => {});
      });
    }
  }, [story?.id, isVideo, paused, muted]);

  if (!story) return null;

  const viewCount = Array.isArray(story.viewedBy) ? story.viewedBy.length : 1;
  const mediaFitClass =
    story.media?.fit === 'contain' ? 'object-contain' : 'object-cover';

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col overflow-hidden text-white ${
        hasMedia ? 'bg-[#0b0f15]' : `bg-gradient-to-br ${story.bg || STORY_BGS[0]}`
      }`}
    >
      {/* Full-Bleed Photo / Video Media Layer */}
      {isImage && (
        <>
          <img
            src={resolveApiUrl(story.media.url)}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <img
            src={resolveApiUrl(story.media.url)}
            alt={story.text || `Tin của ${story.authorName}`}
            className={`absolute inset-0 h-full w-full ${mediaFitClass}`}
          />
        </>
      )}

      {isVideo && (
        <>
          {story.media.posterUrl && (
            <img
              src={resolveApiUrl(story.media.posterUrl)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
            />
          )}
          <video
            key={story.id}
            ref={videoRef}
            src={resolveApiUrl(story.media.url)}
            poster={story.media.posterUrl ? resolveApiUrl(story.media.posterUrl) : undefined}
            playsInline
            webkit-playsinline="true"
            autoPlay
            muted={muted}
            preload="auto"
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration && Number.isFinite(v.duration) && v.duration > 0) {
                setProgress(Math.min(100, (v.currentTime / v.duration) * 100));
              }
            }}
            onEnded={goNext}
            className={`absolute inset-0 h-full w-full ${mediaFitClass}`}
          />
        </>
      )}

      {/* Subtle top & bottom gradient scrims so controls & captions stay crisp over bright photos/videos */}
      {hasMedia && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 via-black/35 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
        </>
      )}

      {/* Progress Bars */}
      <div className="relative z-10 flex gap-1 px-3 pt-3">
        {stories.map((s, idx) => (
          <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
            <div
              className="h-full bg-white transition-all duration-75"
              style={{
                width: idx < safeIndex ? '100%' : idx === safeIndex ? `${progress}%` : '0%',
              }}
            />
          </div>
        ))}
      </div>

      {/* Author Header + Controls */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <AvatarMedia
            media={story.avatarMedia || null}
            initials={story.initials}
            color={story.avatarColor}
            className="h-9 w-9 shrink-0 text-xs ring-2 ring-white/50"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13.5px] font-semibold leading-tight drop-shadow">
                {story.authorName}
              </span>
              {isVideo && (
                <span className="rounded-full bg-black/45 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-sky-300 backdrop-blur-sm">
                  Video
                </span>
              )}
              {isImage && (
                <span className="rounded-full bg-black/45 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-emerald-300 backdrop-blur-sm">
                  Ảnh
                </span>
              )}
            </div>
            <div className="text-[11px] text-white/80 drop-shadow">{formatTime(story.createdAt)}</div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isVideo && (
            <button
              type="button"
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                setAutoplayMutedHint(false);
                if (videoRef.current) {
                  videoRef.current.muted = nextMuted;
                  if (!paused) videoRef.current.play().catch(() => {});
                }
              }}
              title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md transition ${
                autoplayMutedHint ? 'bg-[#2e7cf6] shadow' : 'bg-black/35 hover:bg-black/55'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {autoplayMutedHint && <span>Bật tiếng</span>}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            title={paused ? 'Tiếp tục' : 'Tạm dừng'}
            className="rounded-full bg-black/35 p-1.5 text-white backdrop-blur-md hover:bg-black/55"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={() => onDeleteStory(story.id)}
              title="Xóa tin này"
              className="rounded-full bg-black/35 p-1.5 text-rose-300 backdrop-blur-md hover:bg-rose-500/80 hover:text-white"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-black/35 p-1.5 text-white backdrop-blur-md hover:bg-black/55"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Story Center Stage (Text Story or Tap Navigation) */}
      <div
        onClick={() => setPaused((v) => !v)}
        className="relative z-10 flex flex-1 cursor-pointer items-center justify-center px-6 text-center"
      >
        {!hasMedia && story.text && (
          <p className="text-[22px] font-semibold leading-relaxed drop-shadow-md">{story.text}</p>
        )}

        {paused && (
          <div className="pointer-events-none flex h-14 w-14 items-center justify-center rounded-full bg-black/45 backdrop-blur-md">
            <Play className="ml-0.5 h-6 w-6 fill-white text-white" />
          </div>
        )}

        {/* Tap left / right navigation */}
        {safeIndex > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 backdrop-blur-md hover:bg-black/55"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {safeIndex < stories.length - 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-2 backdrop-blur-md hover:bg-black/55"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Caption Overlay for Photo / Video Stories */}
      {hasMedia && story.text && (
        <div className="relative z-10 px-4 pb-2">
          <div className="mx-auto max-w-[380px] rounded-2xl bg-black/50 px-4 py-2.5 text-center text-[14px] font-medium leading-snug text-white backdrop-blur-md">
            {story.text}
          </div>
        </div>
      )}

      {/* Bottom Bar */}
      <div className="relative z-10 flex items-center justify-between px-4 pb-5 pt-2">
        <div className="flex items-center gap-1.5 text-[12px] text-white/85 drop-shadow">
          {story.authorId === activeAccount ? (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Tin của bạn · {viewCount} lượt xem</span>
            </>
          ) : (
            <span>Nhấn tim để thả cảm xúc</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setLiked((v) => !v)}
          className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md transition ${
            liked ? 'scale-110 bg-rose-500 shadow-lg' : 'bg-black/35 hover:bg-black/50'
          }`}
        >
          <Heart className={`h-5 w-5 ${liked ? 'fill-white text-white' : ''}`} />
        </button>
      </div>
    </div>
  );
}

export function StoryComposerModal({ onPublish, onClose, onNotify }) {
  const [composerMode, setComposerMode] = useState('media'); // media | text
  const [text, setText] = useState('');
  const [bgIdx, setBgIdx] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedKind, setSelectedKind] = useState(null); // 'image' | 'gif' | 'video'
  const [previewUrl, setPreviewUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState(0);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [mediaFit, setMediaFit] = useState('cover'); // 'cover' | 'contain'
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const anyMediaInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearSelectedMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setSelectedKind(null);
    setPreviewUrl('');
    setVideoDuration(0);
    setErrorMsg('');
  };

  const handlePickFile = (file) => {
    if (!file) return;
    setErrorMsg('');
    if (file.size > MAX_STORY_BYTES) {
      setErrorMsg('Tệp vượt quá giới hạn tối đa 100 MB! Vui lòng chọn ảnh hoặc video nhẹ hơn.');
      return;
    }
    const lowerName = String(file.name || '').toLowerCase();
    const mime = String(file.type || '').toLowerCase();
    const isVid =
      mime.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(lowerName);
    const isGif = mime === 'image/gif' || lowerName.endsWith('.gif');
    const isImg =
      mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(lowerName);

    if (!isVid && !isImg) {
      setErrorMsg('Chỉ hỗ trợ Ảnh (JPG, PNG, WebP, GIF) hoặc Video (MP4, MOV, WebM)!');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(file);
    setSelectedFile(file);
    setSelectedKind(isVid ? 'video' : isGif ? 'gif' : 'image');
    setPreviewUrl(nextUrl);
    setVideoDuration(0);
    setComposerMode('media');
  };

  const canSubmit =
    !uploading &&
    (composerMode === 'text' ? Boolean(text.trim()) : Boolean(selectedFile));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (composerMode === 'text') {
      onPublish({ text: text.trim(), bg: STORY_BGS[bgIdx], media: null });
      return;
    }

    setUploading(true);
    setUploadPct(0);
    setErrorMsg('');
    try {
      const uploaded = await uploadMediaFileToServer(selectedFile, {
        targetField: 'storyMedia',
        onProgress: (pct) => setUploadPct(pct),
      });
      onPublish({
        text: text.trim(),
        bg: STORY_BGS[bgIdx],
        media: {
          type: uploaded.mediaType || selectedKind || 'image',
          url: uploaded.url,
          posterUrl: uploaded.posterUrl || null,
          fit: mediaFit,
        },
      });
    } catch (err) {
      const msg = err?.message || 'Không thể tải ảnh/video lên máy chủ!';
      setErrorMsg(msg);
      onNotify?.(`🚫 ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  const hasPreview = composerMode === 'media' && Boolean(previewUrl);

  return (
    <div
      className={`absolute inset-0 z-50 flex flex-col overflow-hidden text-white ${
        composerMode === 'text' ? `bg-gradient-to-br ${STORY_BGS[bgIdx]}` : 'bg-[#0b0f15]'
      }`}
    >
      {/* Hidden Native File Pickers */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/*"
        className="hidden"
        onChange={(e) => {
          handlePickFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
        className="hidden"
        onChange={(e) => {
          handlePickFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={anyMediaInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          handlePickFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Full-Screen Live Preview Backdrop */}
      {hasPreview && selectedKind !== 'video' && (
        <>
          <img
            src={previewUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <img
            src={previewUrl}
            alt="Xem trước tin"
            className={`absolute inset-0 h-full w-full ${
              mediaFit === 'contain' ? 'object-contain' : 'object-cover'
            }`}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
        </>
      )}

      {hasPreview && selectedKind === 'video' && (
        <>
          <video
            src={previewUrl}
            autoPlay
            loop
            muted={previewMuted}
            playsInline
            webkit-playsinline="true"
            onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration || 0)}
            className={`absolute inset-0 h-full w-full ${
              mediaFit === 'contain' ? 'object-contain' : 'object-cover'
            }`}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
        </>
      )}

      {/* Top Navigation & Mode Switcher */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          disabled={uploading}
          onClick={onClose}
          className="rounded-full bg-black/40 p-1.5 backdrop-blur-md hover:bg-black/60 disabled:opacity-40"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Clean 2-Mode Pill: Ảnh / Video vs Chữ */}
        <div className="flex items-center rounded-full border border-white/15 bg-black/45 p-0.5 text-[11.5px] font-bold backdrop-blur-md">
          <button
            type="button"
            disabled={uploading}
            onClick={() => setComposerMode('media')}
            className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
              composerMode === 'media' ? 'bg-[#2e7cf6] text-white shadow' : 'text-white/75 hover:text-white'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>Ảnh / Video</span>
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => setComposerMode('text')}
            className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
              composerMode === 'text' ? 'bg-[#2e7cf6] text-white shadow' : 'text-white/75 hover:text-white'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            <span>Tin chữ</span>
          </button>
        </div>

        {composerMode === 'text' ? (
          <button
            type="button"
            onClick={() => setBgIdx((i) => (i + 1) % STORY_BGS.length)}
            className="rounded-full bg-white/20 px-3 py-1 text-[11.5px] font-semibold backdrop-blur-md hover:bg-white/30"
          >
            Đổi màu
          </button>
        ) : hasPreview ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMediaFit((f) => (f === 'cover' ? 'contain' : 'cover'))}
              title={mediaFit === 'cover' ? 'Hiện đủ khung hình' : 'Phủ đầy màn hình'}
              className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-md hover:bg-black/65"
            >
              {mediaFit === 'cover' ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
            {selectedKind === 'video' && (
              <button
                type="button"
                onClick={() => setPreviewMuted((v) => !v)}
                title={previewMuted ? 'Bật tiếng xem trước' : 'Tắt tiếng xem trước'}
                className="rounded-full bg-black/45 p-1.5 text-white backdrop-blur-md hover:bg-black/65"
              >
                {previewMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            )}
          </div>
        ) : (
          <div className="w-8" />
        )}
      </div>

      {/* Main Composer Body */}
      <form onSubmit={handleSubmit} className="relative z-10 flex flex-1 flex-col justify-between px-4 pb-5 pt-2">
        {composerMode === 'text' ? (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Chia sẻ khoảnh khắc của bạn..."
            autoFocus
            rows={5}
            className="my-auto w-full resize-none bg-transparent text-center text-[22px] font-semibold text-white placeholder-white/60 outline-none"
          />
        ) : !hasPreview ? (
          /* Media Picker Stage */
          <div className="my-auto flex flex-col items-center">
            <div className="w-full max-w-[360px] rounded-3xl border border-white/[0.08] bg-[#131922] p-5 text-center shadow-2xl">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2e7cf6]/15 text-[#3b82f6]">
                <Upload className="h-7 w-7" />
              </div>
              <h3 className="mt-3 text-[16px] font-bold tracking-tight text-white">
                Đăng tin Ảnh hoặc Video
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-400">
                Hỗ trợ Ảnh (JPG, PNG, WebP, GIF) và Video HD tới 100 MB (tự chuẩn hóa H.264 xem nét trên mọi máy).
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#1a2230] px-3 py-4 text-[13px] font-bold text-white transition hover:border-[#3b82f6]/60 hover:bg-[#202b3d] active:scale-[0.98]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <ImageIcon className="h-5 w-5" />
                  </span>
                  <span>Chọn Ảnh</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#1a2230] px-3 py-4 text-[13px] font-bold text-white transition hover:border-[#3b82f6]/60 hover:bg-[#202b3d] active:scale-[0.98]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2e7cf6]/15 text-[#3b82f6]">
                    <Film className="h-5 w-5" />
                  </span>
                  <span>Chọn Video</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => anyMediaInputRef.current?.click()}
                className="mt-2.5 w-full rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-[12px] font-semibold text-slate-300 transition hover:bg-white/[0.08]"
              >
                Mở thư viện Ảnh & Video
              </button>
            </div>
          </div>
        ) : (
          /* Preview Meta Pill (File Size, Duration, Change/Remove) */
          <div className="flex items-start justify-between gap-2 pt-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-md">
              {selectedKind === 'video' ? (
                <Film className="h-3.5 w-3.5 text-sky-400" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span>
                {selectedKind === 'video' ? 'Video' : selectedKind === 'gif' ? 'GIF' : 'Ảnh'} ·{' '}
                {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                {selectedKind === 'video' && videoDuration > 0
                  ? ` · ${formatDurationSec(videoDuration)}`
                  : ''}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => anyMediaInputRef.current?.click()}
                className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md hover:bg-black/70 disabled:opacity-40"
              >
                Đổi tệp
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={clearSelectedMedia}
                className="rounded-full bg-black/50 p-1 text-rose-300 backdrop-blur-md hover:bg-rose-500/80 hover:text-white disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Bottom Caption Input + Upload Progress + Submit */}
        <div className="space-y-2.5">
          {hasPreview && (
            <input
              type="text"
              value={text}
              maxLength={200}
              disabled={uploading}
              onChange={(e) => setText(e.target.value)}
              placeholder="Thêm chú thích cho tin (không bắt buộc)..."
              className="w-full rounded-2xl border border-white/15 bg-black/50 px-4 py-2.5 text-[13.5px] font-medium text-white placeholder-white/60 backdrop-blur-md outline-none focus:border-[#3b82f6]"
            />
          )}

          {errorMsg && (
            <div className="flex items-start gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/80 px-3 py-2 text-[11.5px] font-semibold text-rose-200 backdrop-blur-md">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {uploading && (
            <div className="rounded-2xl border border-white/10 bg-black/60 px-3.5 py-2.5 backdrop-blur-md">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate-200">
                <span>
                  {uploadPct >= 100 && selectedKind === 'video'
                    ? 'Đang chuẩn hóa video H.264...'
                    : 'Đang tải lên máy chủ...'}
                </span>
                <span className="text-[#3b82f6]">{uploadPct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-[#2e7cf6] transition-all duration-150"
                  style={{ width: `${Math.max(4, uploadPct)}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2e7cf6] py-3.5 text-[14px] font-bold text-white shadow-lg transition hover:bg-[#256be0] active:scale-[0.99] disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            <span>
              {uploading
                ? 'Đang đăng tin...'
                : composerMode === 'media' && selectedKind === 'video'
                ? 'Đăng tin Video'
                : composerMode === 'media' && selectedKind
                ? 'Đăng tin Ảnh'
                : 'Đăng lên Story'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
