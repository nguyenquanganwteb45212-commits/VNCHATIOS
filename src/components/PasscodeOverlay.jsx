// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\PasscodeOverlay.jsx
// JavaScript (JSX) / src/components/PasscodeOverlay.jsx / Browser / iOS 4-Digit Passcode Lock Screen
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Lock } from 'lucide-react';

export default function PasscodeOverlay({ expectedPin, onUnlock }) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const press = useCallback(
    (num) => {
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + num;
        setError(false);
        if (next.length === 4) {
          if (timerRef.current) clearTimeout(timerRef.current);
          if (next === expectedPin) {
            timerRef.current = setTimeout(() => onUnlock(), 120);
          } else {
            setError(true);
            timerRef.current = setTimeout(() => {
              setDigits('');
              setError(false);
            }, 480);
          }
        }
        return next;
      });
    },
    [expectedPin, onUnlock]
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        press(e.key);
      } else if (e.key === 'Backspace') {
        setDigits((d) => d.slice(0, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [press]);

  return (
    <div className="absolute inset-0 z-[65] flex flex-col items-center justify-between bg-gradient-to-b from-[#132030] via-[#0e1621] to-black px-8 py-12 text-white">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3390ec]/20 text-[#3390ec]">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-[19px] font-bold">VNCHAT đã khóa</h2>
        <p className="mt-1 text-[12.5px] text-slate-400">
          {error ? 'Mã PIN không đúng, thử lại!' : 'Nhập mã PIN 4 số để mở khóa'}
        </p>

        {/* 4 PIN dots */}
        <div className="mt-6 flex items-center gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-3.5 w-3.5 rounded-full border-2 transition-all ${
                error
                  ? 'border-rose-500 bg-rose-500 scale-110'
                  : i < digits.length
                  ? 'border-[#3390ec] bg-[#3390ec] scale-110'
                  : 'border-slate-500'
              }`}
            />
          ))}
        </div>
      </div>

      {/* iOS Keypad */}
      <div className="grid w-full max-w-[240px] grid-cols-3 gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => press(n)}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-[24px] font-semibold backdrop-blur transition active:scale-95 active:bg-white/25"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => press('0')}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-[24px] font-semibold backdrop-blur transition active:scale-95 active:bg-white/25"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => setDigits((d) => d.slice(0, -1))}
          className="flex h-16 w-16 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
        >
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
