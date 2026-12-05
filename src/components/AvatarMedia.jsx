// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\AvatarMedia.jsx
// JavaScript (JSX) / src/components/AvatarMedia.jsx / Browser / Circular (rounded-full) Image/GIF/Video Avatar & Universal Cover Renderer
import React, { useEffect, useRef, useState } from 'react';
import { resolveApiUrl } from '../utils/api';

export function getVisibleAvatarMedia(entity) {
  const m = entity?.avatarMedia;
  if (!m?.url) return null;
  // Static images are allowed for EVERY user; animated video/GIF avatars are a Premium perk
  if (m.type === 'video' || m.type === 'gif') {
    return entity?.premium ? m : null;
  }
  return m;
}

function LoopingSilentVideo({ url, posterUrl = null, className = '' }) {
  const resolvedUrl = resolveApiUrl(url);
  const resolvedPoster = posterUrl ? resolveApiUrl(posterUrl) : null;
  const videoRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setReady(false);
    setFailed(false);
    const el = videoRef.current;
    if (!el || !resolvedUrl) return undefined;

    // React does not always serialize muted/playsinline DOM attributes before first paint on iOS/WebViews
    el.muted = true;
    el.defaultMuted = true;
    el.loop = true;
    el.playsInline = true;
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');

    const tryPlay = () => {
      if (!videoRef.current) return;
      videoRef.current.muted = true;
      const p = videoRef.current.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    };

    tryPlay();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [resolvedUrl]);

  const handleVideoFrameCheck = (e) => {
    const el = e.currentTarget;
    el.muted = true;
    if (el.videoWidth > 0 && el.videoHeight > 0) {
      setReady(true);
      setFailed(false);
    }
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  };

  const handleCanPlay = (e) => {
    const el = e.currentTarget;
    el.muted = true;
    if (el.videoWidth > 0 && el.videoHeight > 0) {
      setReady(true);
      setFailed(false);
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      // Audio-only decode (e.g. undecodable HEVC video stream) -> hide black video surface and keep poster/backdrop
      setFailed(true);
    }
  };

  return (
    <>
      {resolvedPoster && (
        <img
          src={resolvedPoster}
          alt=""
          className={`absolute inset-0 ${className}`}
        />
      )}
      {!failed && (
        <video
          key={resolvedUrl}
          ref={videoRef}
          src={resolvedUrl}
          poster={resolvedPoster || undefined}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onLoadedMetadata={handleVideoFrameCheck}
          onLoadedData={handleVideoFrameCheck}
          onCanPlay={handleCanPlay}
          onPlaying={handleVideoFrameCheck}
          onResize={handleVideoFrameCheck}
          onError={() => setFailed(true)}
          className={`relative transition-opacity duration-300 ${ready ? 'opacity-100' : 'opacity-0'} ${className}`}
        />
      )}
    </>
  );
}

export function AvatarMedia({ media, initials, color, className = '', icon = null }) {
  // Always enforce circular avatar (rounded-full), overriding any legacy square/squircle radius classes
  const cleanedClass = className.replace(/\brounded(?:-[a-zA-Z0-9[\]]+)?\b/g, '').trim();

  if (media?.url) {
    return (
      <div
        className={`relative overflow-hidden rounded-full bg-gradient-to-br ${
          color || 'from-indigo-500 to-violet-600'
        } ${cleanedClass}`}
      >
        {media.type === 'video' ? (
          <LoopingSilentVideo
            url={media.url}
            posterUrl={media.posterUrl}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <img
            src={resolveApiUrl(media.url)}
            alt={initials || 'Avatar'}
            className="h-full w-full rounded-full object-cover"
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center rounded-full bg-gradient-to-br ${
        color || 'from-indigo-500 to-violet-600'
      } font-bold text-white ${cleanedClass}`}
    >
      {icon || initials}
    </div>
  );
}

export function CoverMediaBackdrop({ coverMedia }) {
  if (!coverMedia?.url) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {coverMedia.type === 'video' ? (
        <LoopingSilentVideo
          url={coverMedia.url}
          posterUrl={coverMedia.posterUrl}
          className="h-full w-full object-cover"
        />
      ) : (
        <img
          src={resolveApiUrl(coverMedia.url)}
          alt="Ảnh bìa hồ sơ"
          className="h-full w-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/55" />
    </div>
  );
}
