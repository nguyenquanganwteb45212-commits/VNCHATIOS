// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\CallOverlay.jsx
// JavaScript (JSX) / src/components/CallOverlay.jsx / Browser / Real Two-Way WebRTC Calling (iOS CoreAudio Safe + Unified Audio/Video Streams + RecvOnly Fallback + Telegram Ringtones)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  RefreshCw,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from '../utils/storage';
import { sendCallSignalOnServer } from '../utils/api';
import {
  playCallConnectedSound,
  playCallEndedSound,
  releaseAudioSessionForWebRTC,
  startIncomingRingtone,
  startOutgoingRingtone,
  stopAllRingtones,
} from '../utils/sound';
import { AvatarMedia } from './AvatarMedia';

const INITIAL_BARS = Array.from({ length: 16 }, () => 16);
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function detectIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function CallActionButton({ icon, label, active = false, danger = false, accept = false, disabled = false, onClick }) {
  const circleClass = danger
    ? 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-600/45 border-rose-300/40'
    : accept
    ? 'bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-500/45 border-emerald-200/50'
    : active
    ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40 border-indigo-300/50'
    : 'bg-white/15 text-white hover:bg-white/25 border-white/25';

  const labelClass = danger
    ? 'border-rose-400/50 bg-rose-950/60 text-rose-100'
    : accept
    ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-100'
    : active
    ? 'border-indigo-300/60 bg-indigo-950/60 text-indigo-100'
    : 'border-white/25 bg-black/45 text-white/95';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 transition active:scale-95 disabled:opacity-35"
    >
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-full border backdrop-blur-md transition ${circleClass}`}
      >
        {icon}
      </span>
      <span
        className={`max-w-[72px] truncate rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-tight shadow-sm backdrop-blur-md ${labelClass}`}
      >
        {label}
      </span>
    </button>
  );
}

export default function CallOverlay({
  call,
  soundEnabled = true,
  registerSignalListener,
  onEnd,
}) {
  const isIncomingInit = call.direction === 'incoming';
  const [phase, setPhase] = useState(isIncomingInit ? 'incoming' : 'ringing'); // incoming | ringing | connecting | connected | ended
  const [statusNote, setStatusNote] = useState('');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [camOn, setCamOn] = useState(call.type === 'video');
  const [facingMode, setFacingMode] = useState('user');
  const [screenOn, setScreenOn] = useState(false);
  const [swapMainView, setSwapMainView] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [hasRemoteAudio, setHasRemoteAudio] = useState(false);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [hwError, setHwError] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [eqBars, setEqBars] = useState(INITIAL_BARS);

  const audioStreamRef = useRef(null);
  const videoStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const remoteMediaStreamRef = useRef(null);
  const pcRef = useRef(null);
  const pendingIceRef = useRef([]);
  const negotiatingRef = useRef(false);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const iosEqTimerRef = useRef(null);
  const stopRingRef = useRef(null);
  const ringBeaconRef = useRef(null);
  const autoCloseRef = useRef(null);
  const mainVideoRef = useRef(null);
  const pipVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const callIdRef = useRef(call.callId || `vn-call-${Date.now()}`);
  const mountedRef = useRef(true);
  const mutedRef = useRef(false);
  const secondsRef = useRef(0);
  const endedRef = useRef(false);
  const onEndRef = useRef(onEnd);
  const soundEnabledRef = useRef(soundEnabled);

  secondsRef.current = seconds;
  onEndRef.current = onEnd;
  soundEnabledRef.current = soundEnabled;

  const stopRawStream = (stream) => {
    if (!stream) return;
    stream.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        // ignore
      }
    });
  };

  const stopStream = (ref) => {
    if (ref.current) {
      stopRawStream(ref.current);
      ref.current = null;
    }
  };

  const stopRingAndBeacons = useCallback(() => {
    if (stopRingRef.current) {
      stopRingRef.current();
      stopRingRef.current = null;
    }
    stopAllRingtones();
    if (ringBeaconRef.current) {
      clearInterval(ringBeaconRef.current);
      ringBeaconRef.current = null;
    }
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (iosEqTimerRef.current) {
      clearInterval(iosEqTimerRef.current);
      iosEqTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
  }, []);

  const closePeerConnection = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onnegotiationneeded = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (remoteAudioRef.current) {
      try {
        remoteAudioRef.current.pause();
        remoteAudioRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }
    remoteMediaStreamRef.current = null;
    pendingIceRef.current = [];
    negotiatingRef.current = false;
  }, []);

  const cleanupAllMedia = useCallback(() => {
    stopRingAndBeacons();
    stopAudioMeter();
    closePeerConnection();
    stopStream(audioStreamRef);
    stopStream(videoStreamRef);
    stopStream(screenStreamRef);
  }, [stopRingAndBeacons, stopAudioMeter, closePeerConnection]);

  const finishCall = useCallback(
    (note = '', playEndTone = true) => {
      if (endedRef.current) return;
      endedRef.current = true;
      cleanupAllMedia();
      if (playEndTone) playCallEndedSound(soundEnabledRef.current);
      if (note && mountedRef.current) {
        setPhase('ended');
        setStatusNote(note);
        if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
        autoCloseRef.current = setTimeout(() => {
          if (mountedRef.current) onEndRef.current?.(secondsRef.current);
        }, 1200);
      } else {
        onEndRef.current?.(secondsRef.current);
      }
    },
    [cleanupAllMedia]
  );

  const playRemoteAudioSafely = useCallback(() => {
    const el = remoteAudioRef.current;
    const stream = remoteMediaStreamRef.current;
    if (!el || !stream) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = false;
    el.volume = speaker ? 1.0 : 0.35;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (mountedRef.current) setAudioBlocked(false);
      }).catch(() => {
        if (mountedRef.current) setAudioBlocked(true);
      });
    }
  }, [speaker]);

  const attachAudioAnalyzer = useCallback(
    (stream) => {
      stopAudioMeter();
      // CRITICAL iOS FIX: On iPhone/iPad Safari, opening a Web Audio AudioContext on a Mic stream
      // competes with WebRTC AVAudioSession and mutes Mic + Speaker! Use lightweight indicator bars on iOS instead.
      if (detectIOSDevice()) {
        iosEqTimerRef.current = setInterval(() => {
          if (!mountedRef.current) return;
          if (mutedRef.current) {
            setEqBars(INITIAL_BARS);
            setMicLevel(0);
            return;
          }
          setEqBars(Array.from({ length: 16 }, () => 22 + Math.floor(Math.random() * 58)));
          setMicLevel(0.35 + Math.random() * 0.3);
        }, 180);
        return;
      }

      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        src.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        let lastTick = 0;
        const pump = (ts) => {
          if (!mountedRef.current) return;
          rafRef.current = requestAnimationFrame(pump);
          if (mutedRef.current || ts - lastTick < 55) return;
          lastTick = ts;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          const nextBars = [];
          for (let i = 0; i < 16; i++) {
            const v = data[i] || 0;
            sum += v;
            nextBars.push(Math.max(12, Math.min(100, Math.round((v / 255) * 100))));
          }
          setEqBars(nextBars);
          setMicLevel(Math.min(1, sum / (16 * 140)));
        };
        rafRef.current = requestAnimationFrame(pump);
      } catch {
        // non-fatal
      }
    },
    [stopAudioMeter]
  );

  // Sync local audio + video tracks into a unified RTCPeerConnection using replaceTrack when possible
  const syncLocalTracksToPc = useCallback((pc) => {
    if (!pc) return;
    const audioTrack = audioStreamRef.current?.getAudioTracks()?.[0] || null;
    const videoTrack =
      screenStreamRef.current?.getVideoTracks()?.[0] ||
      videoStreamRef.current?.getVideoTracks()?.[0] ||
      null;

    // Combine tracks into one unified MediaStream so remote ontrack never splits/overwrites streams!
    const unified = new MediaStream();
    if (audioTrack) unified.addTrack(audioTrack);
    if (videoTrack) unified.addTrack(videoTrack);

    const senders = pc.getSenders();
    const audioSender = senders.find((s) => s.track?.kind === 'audio');
    const videoSender = senders.find((s) => s.track?.kind === 'video');

    if (audioTrack) {
      if (audioSender) {
        if (audioSender.track !== audioTrack) {
          audioSender.replaceTrack(audioTrack).catch(() => {});
        }
      } else {
        const audioTransceiver = pc.getTransceivers().find((t) => t.receiver?.track?.kind === 'audio');
        if (audioTransceiver) {
          audioTransceiver.direction = 'sendrecv';
          audioTransceiver.sender.replaceTrack(audioTrack).catch(() => {});
        } else {
          pc.addTrack(audioTrack, unified);
        }
      }
    } else if (!pc.getTransceivers().some((t) => t.receiver?.track?.kind === 'audio')) {
      // CRITICAL: Even if this phone cannot open Mic (e.g. HTTP LAN), STILL negotiate recvonly audio so it HEARS the other side!
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // ignore
      }
    }

    if (videoTrack) {
      if (videoSender) {
        if (videoSender.track !== videoTrack) {
          videoSender.replaceTrack(videoTrack).catch(() => {});
        }
      } else {
        const videoTransceiver = pc.getTransceivers().find((t) => t.receiver?.track?.kind === 'video');
        if (videoTransceiver) {
          videoTransceiver.direction = 'sendrecv';
          videoTransceiver.sender.replaceTrack(videoTrack).catch(() => {});
        } else {
          pc.addTrack(videoTrack, unified);
        }
      }
    } else if (call.type === 'video' && !pc.getTransceivers().some((t) => t.receiver?.track?.kind === 'video')) {
      try {
        pc.addTransceiver('video', { direction: 'recvonly' });
      } catch {
        // ignore
      }
    }
  }, [call.type]);

  const sendWebRtcOffer = useCallback(
    async (pc) => {
      if (!pc || negotiatingRef.current || endedRef.current) return;
      try {
        negotiatingRef.current = true;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await sendCallSignalOnServer({
          toAccountId: call.peerId,
          callId: callIdRef.current,
          signalType: 'webrtc_offer',
          payload: { sdp: pc.localDescription },
        });
      } catch {
        // non-fatal
      } finally {
        negotiatingRef.current = false;
      }
    },
    [call.peerId]
  );

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;
    if (typeof window === 'undefined' || !window.RTCPeerConnection) return null;
    const pc = new window.RTCPeerConnection(RTC_CONFIG);
    pcRef.current = pc;

    if (!remoteMediaStreamRef.current) {
      remoteMediaStreamRef.current = new MediaStream();
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate && !endedRef.current) {
        sendCallSignalOnServer({
          toAccountId: call.peerId,
          callId: callIdRef.current,
          signalType: 'webrtc_ice',
          payload: { candidate: ev.candidate },
        }).catch(() => {});
      }
    };

    pc.ontrack = (ev) => {
      if (!mountedRef.current || endedRef.current) return;
      if (!remoteMediaStreamRef.current) {
        remoteMediaStreamRef.current = new MediaStream();
      }
      const targetStream = remoteMediaStreamRef.current;
      // Accumulate EVERY incoming audio & video track into ONE persistent stream (never overwrite audio with video!)
      if (!targetStream.getTracks().some((t) => t.id === ev.track.id)) {
        targetStream.addTrack(ev.track);
      }
      if (ev.track.kind === 'audio') {
        setHasRemoteAudio(true);
        playRemoteAudioSafely();
      } else if (ev.track.kind === 'video') {
        setHasRemoteVideo(true);
      }
      ev.track.onended = () => {
        if (!mountedRef.current) return;
        targetStream.removeTrack(ev.track);
        setHasRemoteVideo(targetStream.getVideoTracks().length > 0);
      };
    };

    pc.onnegotiationneeded = () => {
      // Only trigger live renegotiation once connected (initial offer is sent deterministically on accept)
      if (pc.remoteDescription && call.direction === 'outgoing') {
        sendWebRtcOffer(pc);
      }
    };

    syncLocalTracksToPc(pc);
    return pc;
  }, [call.direction, call.peerId, playRemoteAudioSafely, sendWebRtcOffer, syncLocalTracksToPc]);

  const startMicrophone = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      const isInsecure = typeof window !== 'undefined' && !window.isSecureContext;
      setHwError(
        isInsecure
          ? 'Điện thoại đang mở qua HTTP không mã hóa nên trình duyệt khóa Micro (bạn vẫn nghe được giọng từ máy kia). Hãy dùng HTTPS hoặc app cài đặt để nói Mic trên điện thoại!'
          : 'Trình duyệt hiện tại không hỗ trợ API Micro phần cứng.'
      );
      return false;
    }
    try {
      stopStream(audioStreamRef);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (!mountedRef.current || endedRef.current) {
        stopRawStream(stream);
        return false;
      }
      audioStreamRef.current = stream;
      mutedRef.current = false;
      setMicActive(true);
      setMuted(false);
      setHwError('');
      attachAudioAnalyzer(stream);
      if (pcRef.current) {
        syncLocalTracksToPc(pcRef.current);
        if (pcRef.current.remoteDescription) {
          sendWebRtcOffer(pcRef.current);
        }
      }
      return true;
    } catch (err) {
      setMicActive(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setHwError('Chưa cấp quyền Micro. Hãy cho phép quyền Micro trên điện thoại rồi bấm Thử lại.');
      } else if (err.name === 'NotFoundError') {
        setHwError('Không tìm thấy Micro trên thiết bị này (bạn vẫn nghe được tiếng từ máy kia).');
      } else {
        setHwError(`Không thể mở Micro: ${err.message || err.name}`);
      }
      return false;
    }
  }, [attachAudioAnalyzer, sendWebRtcOffer, syncLocalTracksToPc]);

  const startCamera = useCallback(
    async (targetFacing = 'user') => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setHwError('Thiết bị cần HTTPS hoặc app cài đặt để mở Camera Video HD.');
        setCamOn(false);
        return false;
      }
      try {
        stopStream(videoStreamRef);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
        if (!mountedRef.current || endedRef.current) {
          stopRawStream(stream);
          return false;
        }
        videoStreamRef.current = stream;
        setCamOn(true);
        setHwError('');
        if (pcRef.current) {
          syncLocalTracksToPc(pcRef.current);
          if (pcRef.current.remoteDescription) {
            sendWebRtcOffer(pcRef.current);
          }
        }
        return true;
      } catch (err) {
        setCamOn(false);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setHwError('Chưa cấp quyền Camera. Vui lòng cho phép quyền Camera để gọi Video HD.');
        } else if (err.name === 'NotFoundError') {
          setHwError('Không tìm thấy Camera trên thiết bị này.');
        } else {
          setHwError(`Không thể mở Camera: ${err.message || err.name}`);
        }
        return false;
      }
    },
    [sendWebRtcOffer, syncLocalTracksToPc]
  );

  const startScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setHwError(
        'Trình duyệt di động này chưa mở getDisplayMedia — trên ứng dụng cài iOS/Android gốc sẽ dùng ReplayKit / MediaProjection.'
      );
      return false;
    }
    try {
      stopStream(screenStreamRef);
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always', frameRate: { ideal: 30 } },
        audio: true,
      });
      if (!mountedRef.current || endedRef.current) {
        stopRawStream(stream);
        return false;
      }
      screenStreamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          stopStream(screenStreamRef);
          setScreenOn(false);
          setSwapMainView(false);
        };
      }
      setScreenOn(true);
      setSwapMainView(false);
      setHwError('');
      if (pcRef.current) {
        syncLocalTracksToPc(pcRef.current);
        if (pcRef.current.remoteDescription) {
          sendWebRtcOffer(pcRef.current);
        }
      }
      sendCallSignalOnServer({
        toAccountId: call.peerId,
        callId: callIdRef.current,
        signalType: 'screen_state',
        payload: { active: true },
      }).catch(() => {});
      return true;
    } catch (err) {
      if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') {
        setHwError(`Không thể chia sẻ màn hình: ${err.message || err.name}`);
      }
      return false;
    }
  }, [call.peerId, sendWebRtcOffer, syncLocalTracksToPc]);

  const stopScreenShare = useCallback(() => {
    stopStream(screenStreamRef);
    setScreenOn(false);
    setSwapMainView(false);
    sendCallSignalOnServer({
      toAccountId: call.peerId,
      callId: callIdRef.current,
      signalType: 'screen_state',
      payload: { active: false },
    }).catch(() => {});
  }, [call.peerId]);

  // Accept an INCOMING call — synchronously unlock iOS Safari audio playback inside user gesture!
  const handleAcceptIncoming = async () => {
    stopRingAndBeacons();
    // Release Web Audio ringtone context on iOS BEFORE WebRTC starts so iPhone mic & speaker route cleanly!
    if (detectIOSDevice()) {
      releaseAudioSessionForWebRTC();
    } else {
      playCallConnectedSound(soundEnabledRef.current);
    }

    // Unlock <audio> element synchronously inside the tap gesture so iOS allows WebRTC playback!
    if (remoteAudioRef.current) {
      try {
        if (!remoteMediaStreamRef.current) remoteMediaStreamRef.current = new MediaStream();
        remoteAudioRef.current.srcObject = remoteMediaStreamRef.current;
        remoteAudioRef.current.muted = false;
        remoteAudioRef.current.volume = speaker ? 1.0 : 0.35;
        remoteAudioRef.current.play().catch(() => {});
      } catch {
        // ignore
      }
    }

    setPhase('connecting');
    await startMicrophone();
    if (!mountedRef.current || endedRef.current) return;
    if (call.type === 'video') {
      await startCamera('user');
    }
    if (!mountedRef.current || endedRef.current) return;
    ensurePeerConnection();
    setPhase('connected');
    sendCallSignalOnServer({
      toAccountId: call.peerId,
      callId: callIdRef.current,
      signalType: 'accept',
      payload: { type: call.type },
    }).catch(() => {});
  };

  const handleDeclineIncoming = () => {
    sendCallSignalOnServer({
      toAccountId: call.peerId,
      callId: callIdRef.current,
      signalType: 'decline',
      payload: {},
    }).catch(() => {});
    finishCall('', true);
  };

  // Register live SSE call signal handler from App.jsx
  useEffect(() => {
    if (!registerSignalListener) return undefined;
    const unregister = registerSignalListener(async (sig) => {
      if (!sig || sig.callId !== callIdRef.current) return;

      if (sig.signalType === 'accept') {
        stopRingAndBeacons();
        if (detectIOSDevice()) {
          releaseAudioSessionForWebRTC();
        } else {
          playCallConnectedSound(soundEnabledRef.current);
        }
        setPhase('connected');
        // Ensure local Mic is open (if possible) BEFORE sending WebRTC offer
        if (!audioStreamRef.current) {
          await startMicrophone();
        }
        if (!mountedRef.current || endedRef.current) return;
        const pc = ensurePeerConnection();
        if (pc) {
          syncLocalTracksToPc(pc);
          await sendWebRtcOffer(pc);
        }
      } else if (sig.signalType === 'decline') {
        finishCall('Người nhận đã từ chối cuộc gọi', true);
      } else if (sig.signalType === 'busy') {
        finishCall('Người nhận đang bận trong cuộc gọi khác', true);
      } else if (sig.signalType === 'hangup') {
        finishCall('Cuộc gọi đã kết thúc', true);
      } else if (sig.signalType === 'webrtc_offer' && sig.payload?.sdp) {
        try {
          const pc = ensurePeerConnection();
          if (!pc) return;
          syncLocalTracksToPc(pc);
          await pc.setRemoteDescription(new window.RTCSessionDescription(sig.payload.sdp));
          for (const c of pendingIceRef.current) {
            await pc.addIceCandidate(new window.RTCIceCandidate(c)).catch(() => {});
          }
          pendingIceRef.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendCallSignalOnServer({
            toAccountId: call.peerId,
            callId: callIdRef.current,
            signalType: 'webrtc_answer',
            payload: { sdp: pc.localDescription },
          });
          playRemoteAudioSafely();
        } catch {
          // ignore
        }
      } else if (sig.signalType === 'webrtc_answer' && sig.payload?.sdp) {
        try {
          const pc = pcRef.current;
          if (!pc) return;
          await pc.setRemoteDescription(new window.RTCSessionDescription(sig.payload.sdp));
          for (const c of pendingIceRef.current) {
            await pc.addIceCandidate(new window.RTCIceCandidate(c)).catch(() => {});
          }
          pendingIceRef.current = [];
          playRemoteAudioSafely();
        } catch {
          // ignore
        }
      } else if (sig.signalType === 'webrtc_ice' && sig.payload?.candidate) {
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          pc.addIceCandidate(new window.RTCIceCandidate(sig.payload.candidate)).catch(() => {});
        } else {
          pendingIceRef.current.push(sig.payload.candidate);
        }
      }
    });
    return unregister;
  }, [
    call.peerId,
    ensurePeerConnection,
    finishCall,
    playRemoteAudioSafely,
    registerSignalListener,
    sendWebRtcOffer,
    startMicrophone,
    stopRingAndBeacons,
    syncLocalTracksToPc,
  ]);

  // Boot call lifecycle ONCE per callId (NEVER re-runs on parent re-renders!)
  const startMicRef = useRef(startMicrophone);
  const startCamRef = useRef(startCamera);
  const startScreenRef = useRef(startScreenShare);
  const finishCallRef = useRef(finishCall);
  const cleanupAllMediaRef = useRef(cleanupAllMedia);
  startMicRef.current = startMicrophone;
  startCamRef.current = startCamera;
  startScreenRef.current = startScreenShare;
  finishCallRef.current = finishCall;
  cleanupAllMediaRef.current = cleanupAllMedia;

  useEffect(() => {
    let cancelled = false;
    mountedRef.current = true;
    endedRef.current = false;
    callIdRef.current = call.callId || `vn-call-${Date.now()}`;

    if (call.direction === 'incoming') {
      stopRingRef.current = startIncomingRingtone(soundEnabledRef.current);
    } else {
      stopRingRef.current = startOutgoingRingtone(soundEnabledRef.current);
      const sendRing = async () => {
        if (cancelled || endedRef.current) return;
        try {
          const res = await sendCallSignalOnServer({
            toAccountId: call.peerId,
            callId: callIdRef.current,
            signalType: 'ring',
            payload: { type: call.type },
          });
          if (res?.callEnded && !cancelled && !endedRef.current) {
            finishCallRef.current('Cuộc gọi đã kết thúc', false);
          }
        } catch {
          // ignore
        }
      };

      sendRing();
      let retries = 0;
      if (ringBeaconRef.current) clearInterval(ringBeaconRef.current);
      ringBeaconRef.current = setInterval(() => {
        if (cancelled || endedRef.current) {
          if (ringBeaconRef.current) {
            clearInterval(ringBeaconRef.current);
            ringBeaconRef.current = null;
          }
          return;
        }
        retries += 1;
        if (retries >= 12) {
          finishCallRef.current('Không có phản hồi từ người nhận', true);
          return;
        }
        sendRing();
      }, 3500);

      (async () => {
        await startMicRef.current();
        if (cancelled || endedRef.current) return;
        if (call.type === 'video') {
          await startCamRef.current('user');
        } else if (call.type === 'screen') {
          await startScreenRef.current();
        }
      })();
    }

    return () => {
      cancelled = true;
      mountedRef.current = false;
      endedRef.current = true;
      if (autoCloseRef.current) {
        clearTimeout(autoCloseRef.current);
        autoCloseRef.current = null;
      }
      cleanupAllMediaRef.current();
    };
  }, [call.callId, call.direction, call.peerId, call.type]);

  // Connected duration timer
  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Sync speaker volume + retry remote audio unlock on toggle
  useEffect(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.volume = speaker ? 1.0 : 0.35;
      if (speaker && remoteMediaStreamRef.current) {
        remoteAudioRef.current.play().then(() => setAudioBlocked(false)).catch(() => {});
      }
    }
  }, [speaker]);

  // Bind live MediaStreams to Main & PiP <video> elements cleanly
  useEffect(() => {
    const localVisual = screenOn ? screenStreamRef.current : camOn ? videoStreamRef.current : null;
    const remoteVisual = hasRemoteVideo ? remoteMediaStreamRef.current : null;

    let mainStream = null;
    let pipStream = null;
    if (remoteVisual) {
      mainStream = swapMainView && localVisual ? localVisual : remoteVisual;
      pipStream = localVisual ? (swapMainView ? remoteVisual : localVisual) : null;
    } else if (screenOn && camOn) {
      mainStream = swapMainView ? videoStreamRef.current : screenStreamRef.current;
      pipStream = swapMainView ? screenStreamRef.current : videoStreamRef.current;
    } else {
      mainStream = localVisual;
    }

    if (mainVideoRef.current && mainVideoRef.current.srcObject !== mainStream) {
      mainVideoRef.current.srcObject = mainStream;
    }
    if (pipVideoRef.current && pipVideoRef.current.srcObject !== pipStream) {
      pipVideoRef.current.srcObject = pipStream;
    }
  }, [camOn, screenOn, hasRemoteVideo, swapMainView, facingMode, phase]);

  const handleToggleMic = async () => {
    if (!audioStreamRef.current) {
      await startMicrophone();
      return;
    }
    const nextMuted = !muted;
    mutedRef.current = nextMuted;
    audioStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMuted(nextMuted);
    if (nextMuted) {
      setMicLevel(0);
      setEqBars(INITIAL_BARS);
    }
  };

  const handleToggleCamera = async () => {
    if (camOn) {
      stopStream(videoStreamRef);
      setCamOn(false);
    } else {
      await startCamera(facingMode);
    }
  };

  const handleSwitchCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (camOn) await startCamera(nextFacing);
  };

  const handleToggleScreen = async () => {
    if (screenOn) stopScreenShare();
    else await startScreenShare();
  };

  const handleHangup = () => {
    sendCallSignalOnServer({
      toAccountId: call.peerId,
      callId: callIdRef.current,
      signalType: 'hangup',
      payload: { durationSec: secondsRef.current },
    }).catch(() => {});
    finishCall('', true);
  };

  const showingMainVideo = phase !== 'incoming' && (hasRemoteVideo || camOn || screenOn);
  const showingPipVideo =
    phase !== 'incoming' &&
    ((hasRemoteVideo && (camOn || screenOn)) || (!hasRemoteVideo && screenOn && camOn));
  const mainIsFrontCamera = !hasRemoteVideo && (!screenOn || swapMainView) && camOn && facingMode === 'user';

  const statusLabel =
    phase === 'incoming'
      ? call.type === 'video'
        ? 'Cuộc gọi Video HD đến...'
        : 'Cuộc gọi thoại đến...'
      : phase === 'ringing'
      ? 'Đang đổ chuông chờ nhấc máy...'
      : phase === 'connecting'
      ? 'Đang kết nối âm thanh & hình ảnh...'
      : phase === 'ended'
      ? statusNote || 'Cuộc gọi đã kết thúc'
      : `${formatDuration(seconds)} · ${
          screenOn
            ? 'Đang chia sẻ màn hình'
            : camOn || hasRemoteVideo
            ? 'Video HD trực tiếp'
            : hasRemoteAudio
            ? 'Âm thanh 2 chiều HD'
            : 'Cuộc gọi thoại HD'
        }`;

  return (
    <div className="absolute inset-0 z-[80] flex flex-col justify-between overflow-hidden bg-[#070914] text-white">
      {/* Non-hidden Remote WebRTC Audio Element (NEVER use display:none so iOS Safari plays audio cleanly!) */}
      <audio
        ref={remoteAudioRef}
        autoPlay
        playsInline
        className="pointer-events-none absolute h-0 w-0 opacity-0"
      />

      {/* Ambient Ultra-Crisp Aurora Glow Backdrop */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-indigo-600/30 blur-[90px]" />
        <div className="absolute -right-20 top-1/3 h-72 w-72 rounded-full bg-fuchsia-600/25 blur-[95px]" />
        <div className="absolute -bottom-20 left-1/4 h-72 w-72 rounded-full bg-cyan-500/20 blur-[95px]" />
      </div>

      {/* Full-Bleed Live Hardware Video / Remote Video / Screen Share Layer */}
      {showingMainVideo && (
        <video
          ref={mainVideoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 h-full w-full ${
            screenOn && !swapMainView && !hasRemoteVideo ? 'bg-black object-contain' : 'object-cover'
          } ${mainIsFrontCamera ? '-scale-x-100' : ''}`}
        />
      )}

      {/* Subtle top & bottom gradient scrims */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/80 via-black/40 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/55 to-transparent" />

      {/* Top Glass Header with Rounded Pill Name Badge */}
      <div className="relative z-10 flex flex-col items-center px-4 pt-6 text-center">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span className="flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-950/50 px-3 py-0.5 text-[10.5px] font-bold text-emerald-200 backdrop-blur-md">
            <Lock className="h-3 w-3" />
            <span>Mã hóa đầu cuối VNCHAT</span>
          </span>
          {camOn && (
            <span className="rounded-full border border-indigo-400/40 bg-indigo-500/30 px-2.5 py-0.5 text-[10px] font-bold text-indigo-100 backdrop-blur-md">
              HD 720p
            </span>
          )}
          {screenOn && (
            <span className="flex items-center gap-1 rounded-full border border-emerald-300/50 bg-emerald-500/90 px-2.5 py-0.5 text-[10px] font-black text-white shadow-lg">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              <span>Chia sẻ màn hình</span>
            </span>
          )}
        </div>

        <div className="mt-3 rounded-full border border-white/25 bg-white/10 px-6 py-1.5 shadow-lg backdrop-blur-xl">
          <h2 className="text-[20px] font-black tracking-tight drop-shadow">{call.peerName}</h2>
        </div>

        <div className="mt-2 rounded-full border border-white/15 bg-black/40 px-3.5 py-1 text-[12px] font-semibold text-indigo-100 backdrop-blur-md">
          {statusLabel}
        </div>

        {/* One-Tap iOS Audio Unlock Banner (only shown if Safari autoplay policy ever paused remote voice) */}
        {audioBlocked && phase === 'connected' && (
          <button
            type="button"
            onClick={playRemoteAudioSafely}
            className="mt-2.5 flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-600 px-4 py-1.5 text-[12px] font-extrabold text-white shadow-lg"
          >
            <Volume2 className="h-4 w-4" />
            <span>Bấm để mở âm thanh cuộc gọi</span>
          </button>
        )}

        {hwError && (
          <div className="mt-2.5 flex max-w-[330px] items-center gap-2 rounded-2xl border border-amber-400/35 bg-black/65 px-3 py-2 text-left text-[11px] text-amber-200 backdrop-blur-md">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="flex-1 leading-snug">{hwError}</span>
            <button
              type="button"
              onClick={async () => {
                await startMicrophone();
                if (camOn || call.type === 'video') await startCamera(facingMode);
              }}
              className="flex shrink-0 items-center gap-1 rounded-full border border-amber-300/50 bg-amber-500 px-2.5 py-1 text-[10px] font-extrabold text-white"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Thử lại</span>
            </button>
          </div>
        )}
      </div>

      {/* Floating PiP Preview */}
      {showingPipVideo && (
        <button
          type="button"
          onClick={() => setSwapMainView((v) => !v)}
          title="Chạm để đổi màn hình chính / PiP"
          className="absolute right-3.5 top-36 z-20 h-36 w-24 overflow-hidden rounded-2xl border-2 border-white/50 bg-black shadow-2xl transition active:scale-95"
        >
          <video
            ref={pipVideoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
          />
          <span className="absolute bottom-1 left-1 right-1 rounded-full border border-white/25 bg-black/60 py-0.5 text-center text-[9px] font-bold text-white backdrop-blur">
            {swapMainView ? 'Đối phương' : 'Bạn'}
          </span>
        </button>
      )}

      {/* Center Circular Avatar + Pulsing Ring / Live Voice Spectrum */}
      {!showingMainVideo && (
        <div className="relative z-10 flex flex-col items-center justify-center px-6">
          <div className="relative flex items-center justify-center">
            {(phase === 'incoming' || phase === 'ringing') && (
              <div className="animate-call-ring pointer-events-none absolute h-36 w-36 rounded-full border-2 border-emerald-400/60 bg-emerald-400/15" />
            )}
            <div
              className="pointer-events-none absolute rounded-full bg-gradient-to-tr from-indigo-500/45 via-fuchsia-500/40 to-cyan-400/45 transition-transform duration-75"
              style={{
                width: '132px',
                height: '132px',
                transform: `scale(${1 + (muted || phase !== 'connected' ? 0 : micLevel * 0.45)})`,
                opacity: muted ? 0.15 : 0.45 + micLevel * 0.55,
              }}
            />
            <div className="relative rounded-full bg-gradient-to-tr from-rose-500 via-purple-500 to-cyan-400 p-[3px] shadow-2xl">
              <AvatarMedia
                media={call.peerAvatarMedia || null}
                initials={call.peerInitials}
                color={call.peerColor}
                className="h-28 w-28 rounded-full border-2 border-[#070914] text-3xl shadow-2xl"
              />
            </div>
          </div>

          {phase === 'connected' && (
            <>
              <div className="mt-7 flex h-10 items-end justify-center gap-1">
                {eqBars.map((val, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${muted ? 14 : val}%` }}
                    className={`w-1.5 rounded-full transition-all duration-75 ${
                      muted
                        ? 'bg-slate-600/50'
                        : 'bg-gradient-to-t from-indigo-500 via-fuchsia-400 to-cyan-300 shadow-[0_0_8px_rgba(99,102,241,0.6)]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-bold text-slate-200 backdrop-blur-md">
                <span
                  className={`h-2 w-2 rounded-full ${
                    muted ? 'bg-rose-400' : micActive ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <span>
                  {muted
                    ? 'Micro đã tắt'
                    : micActive
                    ? 'Micro thiết bị đang thu trực tiếp'
                    : hasRemoteAudio
                    ? 'Đang nghe âm thanh đối phương'
                    : 'Đang chờ cấp quyền Micro'}
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* Bottom Controls Dock (Incoming Accept/Decline vs Active Call Rounded-Bordered Tiles) */}
      <div className="relative z-20 px-4 pb-7">
        {phase === 'incoming' ? (
          <div className="mx-auto flex max-w-[320px] items-center justify-around rounded-[32px] border border-white/20 bg-white/10 px-6 py-4 shadow-[0_14px_45px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
            <CallActionButton
              danger
              label="Từ chối"
              icon={<PhoneOff className="h-6 w-6" />}
              onClick={handleDeclineIncoming}
            />
            <CallActionButton
              accept
              label="Nghe máy"
              icon={call.type === 'video' ? <Video className="h-6 w-6" /> : <Phone className="h-6 w-6" />}
              onClick={handleAcceptIncoming}
            />
          </div>
        ) : (
          <>
            {screenOn && (
              <div className="mb-3 flex justify-center">
                <button
                  type="button"
                  onClick={stopScreenShare}
                  className="flex items-center gap-1.5 rounded-full border border-rose-300/45 bg-rose-600/90 px-4 py-1.5 text-[12px] font-extrabold text-white shadow-lg backdrop-blur hover:bg-rose-600"
                >
                  <MonitorOff className="h-3.5 w-3.5" />
                  <span>Dừng chia sẻ màn hình</span>
                </button>
              </div>
            )}

            <div className="mx-auto grid max-w-[420px] grid-cols-6 gap-1 rounded-[30px] border border-white/20 bg-white/10 px-2.5 py-3 shadow-[0_14px_45px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
              <CallActionButton
                active={muted}
                label={muted ? 'Bật Mic' : 'Micro'}
                icon={muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                onClick={handleToggleMic}
              />
              <CallActionButton
                active={camOn}
                label={camOn ? 'Tắt Cam' : 'Camera'}
                icon={camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
                onClick={handleToggleCamera}
              />
              <CallActionButton
                disabled={!camOn}
                label="Đổi Cam"
                icon={<SwitchCamera className="h-5 w-5" />}
                onClick={handleSwitchCamera}
              />
              <CallActionButton
                active={screenOn}
                label="Màn hình"
                icon={screenOn ? <MonitorOff className="h-5 w-5" /> : <MonitorUp className="h-5 w-5" />}
                onClick={handleToggleScreen}
              />
              <CallActionButton
                active={speaker}
                label={speaker ? 'Loa ngoài' : 'Tắt loa'}
                icon={speaker ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                onClick={() => {
                  setSpeaker((v) => !v);
                  playRemoteAudioSafely();
                }}
              />
              <CallActionButton
                danger
                label="Kết thúc"
                icon={<PhoneOff className="h-5 w-5" />}
                onClick={handleHangup}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
