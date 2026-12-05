// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\SplashScreen.jsx
// JavaScript (JSX) / src/components/SplashScreen.jsx / Browser & Native / Editorial Flagship Launch Splash ("VNCHAT by: TQT STUDIO")
import React, { useEffect, useRef, useState } from 'react';
import { VNChatLogo } from './AnimatedBadges';

export default function SplashScreen({ ready = false, onDone }) {
  const [progress, setProgress] = useState(28);
  const [fading, setFading] = useState(false);
  const exitedRef = useRef(false);
  const timersRef = useRef([]);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(64), 140);
    const t2 = setTimeout(() => setProgress(88), 440);
    timersRef.current.push(t1, t2);
    return () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (exitedRef.current) return undefined;
    const waitMs = ready ? 620 : 1050;
    const tDone = setTimeout(() => {
      if (exitedRef.current) return;
      exitedRef.current = true;
      setProgress(100);
      const tFade = setTimeout(() => setFading(true), 180);
      const tExit = setTimeout(() => onDone?.(), 460);
      timersRef.current.push(tFade, tExit);
    }, waitMs);
    timersRef.current.push(tDone);
    return () => clearTimeout(tDone);
  }, [ready, onDone]);

  return (
    <div
      className={`fixed inset-0 z-[190] flex flex-col items-center justify-between overflow-hidden px-6 transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        height: '100dvh',
        backgroundColor: '#0b0f15',
        color: '#f3f5f8',
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 28px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)',
      }}
    >
      {/* Subtle architectural vignette — zero glowing neon blob */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 45% at 50% 44%, rgba(46, 124, 246, 0.065) 0%, transparent 72%)',
        }}
      />

      <div className="h-5 shrink-0" />

      {/* Center Mark + Wordmark + Precision Hairline Bar */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div
          className="transition-transform duration-500 ease-out"
          style={{
            transform: fading ? 'scale(1.03)' : 'scale(1)',
          }}
        >
          <VNChatLogo className="h-[76px] w-[76px] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.72)]" />
        </div>

        <h1 className="mt-[18px] text-[21px] font-extrabold tracking-[0.06em] text-[#f3f5f8]">
          VNCHAT
        </h1>

        <div className="mt-5 h-[2.5px] w-28 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progress}%`,
              backgroundColor: '#2e7cf6',
            }}
          />
        </div>
      </div>

      {/* Bottom Editorial Studio Lockup (WhatsApp / Apple / Linear restraint) */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="mb-3 h-[1px] w-6 bg-white/15" />
        <div className="flex items-baseline gap-1.5 leading-none">
          <span className="text-[11px] font-bold tracking-[0.14em] text-[#8b95a5]">VNCHAT</span>
          <span className="text-[11px] font-medium text-[#606b7c]">by:</span>
          <span className="text-[12px] font-extrabold tracking-[0.18em] text-[#f3f5f8]">
            TQT STUDIO
          </span>
        </div>
      </div>
    </div>
  );
}
