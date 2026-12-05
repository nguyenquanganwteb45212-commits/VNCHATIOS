// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\utils\sound.js
// JavaScript / src/utils/sound.js / Browser / Telegram-Inspired Web Audio Synthesizer (Messages + Incoming/Outgoing Call Ringtones)

let audioCtx = null;
let unlockBound = false;
let activeRingtoneStopper = null;

export function stopAllRingtones() {
  if (activeRingtoneStopper) {
    const fn = activeRingtoneStopper;
    activeRingtoneStopper = null;
    try {
      fn();
    } catch {
      // ignore
    }
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(0);
    }
  } catch {
    // ignore
  }
}

// Release iOS Safari WebKit CoreAudio session so WebRTC Mic + Remote Speaker get exclusive audio routing
export function releaseAudioSessionForWebRTC() {
  stopAllRingtones();
  if (audioCtx) {
    const ctx = audioCtx;
    audioCtx = null;
    try {
      ctx.close().catch(() => {});
    } catch {
      // ignore
    }
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  if (!unlockBound) {
    unlockBound = true;
    const unlock = () => {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }
  return audioCtx;
}

function playTone(ctx, { freq, endFreq, type = 'sine', startAt, duration, peakGain = 0.08 }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, startAt + duration * 0.85);
  }
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + Math.min(0.014, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

// Telegram-style crisp upward bubble pop when sending a message
export function playSendSound(enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    playTone(ctx, { freq: 520, endFreq: 960, type: 'sine', startAt: t, duration: 0.095, peakGain: 0.075 });
    playTone(ctx, { freq: 1040, endFreq: 1420, type: 'triangle', startAt: t + 0.018, duration: 0.07, peakGain: 0.028 });
  } catch {
    // ignore audio block
  }
}

// Telegram-style bright crystalline double-chime when receiving a message
export function playReceiveSound(enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // G5 -> C6 iconic airy chime
    playTone(ctx, { freq: 783.99, type: 'sine', startAt: t, duration: 0.14, peakGain: 0.08 });
    playTone(ctx, { freq: 1567.98, type: 'triangle', startAt: t, duration: 0.09, peakGain: 0.02 });
    playTone(ctx, { freq: 1046.5, type: 'sine', startAt: t + 0.085, duration: 0.24, peakGain: 0.095 });
    playTone(ctx, { freq: 2093.0, type: 'triangle', startAt: t + 0.085, duration: 0.14, peakGain: 0.022 });
  } catch {
    // ignore audio block
  }
}

// Telegram-style crisp ascending connect chime when call is picked up
export function playCallConnectedSound(enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    playTone(ctx, { freq: 659.25, type: 'sine', startAt: t, duration: 0.11, peakGain: 0.08 });
    playTone(ctx, { freq: 880.0, type: 'sine', startAt: t + 0.07, duration: 0.12, peakGain: 0.085 });
    playTone(ctx, { freq: 1318.51, type: 'sine', startAt: t + 0.14, duration: 0.22, peakGain: 0.09 });
  } catch {
    // ignore
  }
}

// Telegram-style soft descending disconnect tone when call ends or is declined
export function playCallEndedSound(enabled = true) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    playTone(ctx, { freq: 523.25, type: 'sine', startAt: t, duration: 0.11, peakGain: 0.075 });
    playTone(ctx, { freq: 392.0, type: 'sine', startAt: t + 0.095, duration: 0.13, peakGain: 0.07 });
    playTone(ctx, { freq: 293.66, type: 'sine', startAt: t + 0.2, duration: 0.22, peakGain: 0.065 });
  } catch {
    // ignore
  }
}

// Telegram-style gentle outgoing ringback tone (singleton-safe, returns stop handle)
export function startOutgoingRingtone(enabled = true) {
  stopAllRingtones();
  if (!enabled) return () => {};
  let stopped = false;
  let timer = null;

  const pulse = () => {
    if (stopped) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      // Smooth dual-harmonic ringback pulse (0.95s)
      playTone(ctx, { freq: 425, type: 'sine', startAt: t, duration: 0.95, peakGain: 0.055 });
      playTone(ctx, { freq: 448, type: 'sine', startAt: t, duration: 0.95, peakGain: 0.035 });
    } catch {
      // ignore
    }
  };

  pulse();
  timer = setInterval(pulse, 3000);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (activeRingtoneStopper === stop) activeRingtoneStopper = null;
  };
  activeRingtoneStopper = stop;
  return stop;
}

// Telegram-style melodic incoming call ringtone loop + mobile vibration (singleton-safe, returns stop handle)
export function startIncomingRingtone(enabled = true) {
  stopAllRingtones();
  let stopped = false;
  let timer = null;

  const playMelody = () => {
    if (stopped) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([260, 140, 260]);
      }
    } catch {
      // ignore
    }
    if (!enabled) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const t = ctx.currentTime;
      // Bright airy Telegram-style arpeggio motif
      const notes = [
        { freq: 659.25, at: 0.0, dur: 0.16, gain: 0.09 },
        { freq: 830.61, at: 0.13, dur: 0.16, gain: 0.09 },
        { freq: 987.77, at: 0.26, dur: 0.18, gain: 0.095 },
        { freq: 1318.51, at: 0.4, dur: 0.34, gain: 0.105 },
        { freq: 987.77, at: 0.72, dur: 0.16, gain: 0.08 },
        { freq: 1318.51, at: 0.88, dur: 0.36, gain: 0.1 },
      ];
      for (const n of notes) {
        playTone(ctx, { freq: n.freq, type: 'sine', startAt: t + n.at, duration: n.dur, peakGain: n.gain });
        playTone(ctx, { freq: n.freq * 2, type: 'triangle', startAt: t + n.at, duration: n.dur * 0.65, peakGain: n.gain * 0.22 });
      }
    } catch {
      // ignore
    }
  };

  playMelody();
  timer = setInterval(playMelody, 2350);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (activeRingtoneStopper === stop) activeRingtoneStopper = null;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(0);
      }
    } catch {
      // ignore
    }
  };
  activeRingtoneStopper = stop;
  return stop;
}
