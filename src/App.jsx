// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\App.jsx
// JavaScript (JSX) / src/App.jsx / Browser / VNCHAT Official Production v9 (Zero Demo · Auto Gmail SMTP 2FA · Live App Store/CH Play Sync · SHA-256 Anti-Tamper Permanent Ban)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  MessageCircle,
  Phone,
  Settings,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react';
import { createInitialState, DEFAULT_ACCOUNTS, LUXURY_THEMES } from './data/seedData';
import { formatTime, loadAppState, loadEncryptedAppState, saveAppState } from './utils/storage';
import { cachePeerPublicKey, encryptSecretChatText, ensureE2EEKeyPair } from './utils/cryptoEngine';
import { playReceiveSound, playSendSound, stopAllRingtones } from './utils/sound';
import {
  adminCreateBackupOnServer,
  adminCreateUserOnServer,
  adminDeleteUserOnServer,
  adminRestoreBackupOnServer,
  adminSendInviteOtpOnServer,
  adminTestSmtpOnServer,
  adminToggleEmergencyLockdownOnServer,
  adminUpdateBillingConfigOnServer,
  adminUpdateConfigOnServer,
  adminUpdateUserOnServer,
  changeStrongPasswordOnServer,
  deleteOwnAccountOnServer,
  fetchHealth,
  fetchPeerE2EEPublicKeyFromServer,
  fetchRemoteState,
  fetchServerOverview,
  getAccountToken,
  getAnyStoredSession,
  logAudit,
  logoutSessionOnServer,
  publishE2EEPublicKeyOnServer,
  pushRemoteState,
  respondSecurityAlertOnServer,
  revokeAllServerSessions,
  revokeServerSession,
  sendCallSignalOnServer,
  sendVerifiedMessageOnServer,
  setActiveTokenAccount,
  setIntegrityToken,
  storeAccountToken,
  subscribeServerEvents,
  unblockDeviceOnServer,
  updatePremiumOnServer,
} from './utils/api';
import { runAppIntegrityVerification } from './utils/integrityGuard';
import { executeOfficialStorePurchase, syncOfficialStoreEntitlements } from './utils/storeBilling';
import IPhoneFrame from './components/IPhoneFrame';
import ChatListScreen, { resolveChatMeta } from './components/ChatListScreen';
import ChatRoomScreen from './components/ChatRoomScreen';
import NewGroupModal from './components/NewGroupModal';
import { StoryComposerModal, StoryViewer } from './components/StoryViewer';
import CallOverlay from './components/CallOverlay';
import ForwardModal from './components/ForwardModal';
import PollModal from './components/PollModal';
import ChatInfoSheet from './components/ChatInfoSheet';
import PremiumModal from './components/PremiumModal';
import AuthScreen from './components/AuthScreen';
import PasscodeOverlay from './components/PasscodeOverlay';
import SecuritySheet from './components/SecuritySheet';
import LegalSafetySheet from './components/LegalSafetySheet';
import AdminPanelSheet from './components/AdminPanelSheet';
import ContactsTab from './components/ContactsTab';
import CallsTab from './components/CallsTab';
import SettingsTab from './components/SettingsTab';
import SplashScreen from './components/SplashScreen';

const THEME_META_COLORS = {
  champagne: { light: '#f5f7fa', dark: '#0b0f15' },
  royal: { light: '#f6f7fb', dark: '#0c0d14' },
  emerald: { light: '#f4f9f6', dark: '#0a100e' },
  rose: { light: '#faf6f7', dark: '#110c0e' },
  sapphire: { light: '#f8f7f4', dark: '#100f0d' },
};

const BOT_QUOTES = [
  '“Code sạch giống như thơ vậy — đọc là hiểu ngay.” ✨',
  '“Đừng chờ hoàn hảo mới bắt đầu, hãy bắt đầu để trở nên hoàn hảo.” 🚀',
  '“Mỗi chi tiết nhỏ tạo nên trải nghiệm lớn.” 💡',
];

function buildBotReply(cmdText) {
  const cmd = (cmdText || '').trim().toLowerCase();
  if (cmd === '/dice') return `🎲 Bạn vừa tung được **${1 + Math.floor(Math.random() * 6)} điểm**!`;
  if (cmd === '/flip') return Math.random() > 0.5 ? '🪙 Kết quả: **Mặt Ngửa (Heads)**!' : '🪙 Kết quả: **Mặt Sấp (Tails)**!';
  if (cmd === '/weather') return '🌤️ TP. Hồ Chí Minh hôm nay: **31°C**, nắng nhẹ, độ ẩm 65%. Thích hợp đi cà phê ☕';
  if (cmd === '/quote') return BOT_QUOTES[Math.floor(Math.random() * BOT_QUOTES.length)];
  if (cmd === '/help' || cmd === '/start') {
    return '🤖 Danh sách lệnh **@VNBot**:\n• `/dice` — Tung xúc xắc\n• `/flip` — Tung đồng xu\n• `/weather` — Xem thời tiết\n• `/quote` — Câu nói hay';
  }
  return `🤖 Mình đã nhận: *${cmdText}*. Thử bấm \`/dice\`, \`/flip\` hoặc \`/weather\` nhé!`;
}

function mergeRemoteState(prev, remote) {
  if (!remote || remote.version !== 7 || !Array.isArray(remote.chats)) return prev;
  const remoteAccounts = remote.accounts || prev.accounts || DEFAULT_ACCOUNTS;
  let nextActive = prev.activeAccount;
  if (nextActive && (!remoteAccounts[nextActive] || !getAccountToken(nextActive))) {
    nextActive = null;
  }
  return {
    ...remote,
    activeAccount: nextActive,
    theme: prev.theme || remote.theme || 'dark',
    luxTheme: prev.luxTheme || remote.luxTheme || 'champagne',
    wallpaper: prev.wallpaper || remote.wallpaper || 'luxury',
    soundEnabled: prev.soundEnabled ?? remote.soundEnabled ?? true,
    drafts: prev.drafts || {},
    passcode: prev.passcode ?? null,
    scheduledMessages: prev.scheduledMessages || [],
  };
}

export default function App() {
  const bootSessionRef = useRef(null);
  if (bootSessionRef.current === null) {
    const found = getAnyStoredSession();
    bootSessionRef.current = found || false;
    if (found?.accountId) {
      setActiveTokenAccount(found.accountId);
    }
  }
  const initialStored = bootSessionRef.current || null;

  const [state, setState] = useState(() => {
    const init = loadAppState(createInitialState);
    return initialStored?.accountId ? { ...init, activeAccount: initialStored.accountId } : init;
  });
  const [selectedChatId, setSelectedChatId] = useState(null);
  const [bottomTab, setBottomTab] = useState('chats');
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showSecuritySheet, setShowSecuritySheet] = useState(false);
  const [showLegalSafety, setShowLegalSafety] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [authMode, setAuthMode] = useState(() => (initialStored?.accountId ? null : 'logout')); // null | 'logout' | 'login' | 'add' | 'admin_login'
  const [permanentBanInfo, setPermanentBanInfo] = useState(null);
  const [storyViewerIdx, setStoryViewerIdx] = useState(null);
  const [showStoryComposer, setShowStoryComposer] = useState(false);
  const [activeCall, setActiveCall] = useState(null);
  const [forwardBatch, setForwardBatch] = useState(null);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showChatInfo, setShowChatInfo] = useState(false);
  const [chatSearchSignal, setChatSearchSignal] = useState(0);
  const [toast, setToast] = useState(null);
  const [health, setHealth] = useState(null);
  const [bootReady, setBootReady] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [serverData, setServerData] = useState({
    sessions: [],
    securityAlerts: [],
    knownDevices: [],
    blockedDevices: [],
    backups: [],
    iapReceipts: [],
    mailbox: [],
    auditLogs: [],
    integrity: null,
    webhookSecretPreview: null,
  });
  const [alertBusy, setAlertBusy] = useState(false);
  const toastTimerRef = useRef(null);
  const hydratedFromServerRef = useRef(false);
  const skipNextPushRef = useRef(false);
  const activeAccountRef = useRef(state.activeAccount);
  const stateRef = useRef(state);
  const sendMessageRef = useRef(null);
  const activeCallRef = useRef(null);
  const callSignalListenerRef = useRef(null);
  const endedCallIdsRef = useRef(new Set());

  stateRef.current = state;
  activeAccountRef.current = state.activeAccount;
  activeCallRef.current = activeCall;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const dark = state.theme === 'dark';
  const luxTheme = state.luxTheme || 'champagne';
  const activeAccount = state.activeAccount;
  const accounts = state.accounts || DEFAULT_ACCOUNTS;
  const currentAcc =
    (activeAccount && accounts[activeAccount]) || {
      id: activeAccount || 'guest',
      label: 'VNCHAT',
      name: 'VNCHAT',
      username: '@vnchat',
      email: '',
      phone: '',
      role: 'Member',
      verified: false,
      banned: false,
      permanentBan: false,
      balanceVnd: 0,
      initials: 'VN',
      color: 'from-blue-600 to-indigo-700',
      premium: false,
    };
  const isAuthenticated = Boolean(activeAccount && getAccountToken(activeAccount) && !authMode);
  const hasAdminServerToken = Boolean(activeAccount && getAccountToken(activeAccount));
  const isSuperAdmin =
    isAuthenticated && (currentAcc?.role === 'Super Admin' || activeAccount === 'ADMIN') && hasAdminServerToken;
  const adminConfig = state.adminConfig || {
    maintenanceMode: false,
    allowSignup: true,
    bannedWords: ['scam', 'lừa đảo'],
    globalBanner: '',
    senderEmail: '',
    ownerAdminEmail: '',
    hasSmtpPassword: false,
    hasRevenueCatKey: false,
    hasAppleSecret: false,
    hasGooglePlayToken: false,
    hasWebhookSecret: false,
  };

  const notify = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const triggerPermanentTamperBan = useCallback((reason, accountId = null) => {
    const uid = accountId || activeAccountRef.current;
    if (uid) storeAccountToken(uid, null);
    setIntegrityToken(null);
    setShowPremiumModal(false);
    setShowAdminPanel(false);
    setShowSecuritySheet(false);
    setShowLegalSafety(false);
    setPermanentBanInfo({
      accountId: uid,
      reason: reason || 'Phát hiện chỉnh sửa file App / can thiệp dữ liệu hệ thống trái phép!',
    });
    if (uid) {
      setState((prev) => ({
        ...prev,
        accounts: {
          ...(prev.accounts || {}),
          [uid]: {
            ...(prev.accounts?.[uid] || {}),
            banned: true,
            permanentBan: true,
            bannedReason: reason || 'Phát hiện chỉnh sửa file App trái phép!',
            premium: false,
          },
        },
      }));
    }
  }, []);

  const refreshServerData = useCallback(async () => {
    try {
      const [h, ov] = await Promise.all([fetchHealth(), fetchServerOverview()]);
      setHealth(h);
      setServerData({
        sessions: ov.sessions || [],
        securityAlerts: ov.securityAlerts || [],
        knownDevices: ov.knownDevices || [],
        blockedDevices: ov.blockedDevices || [],
        backups: ov.backups || [],
        iapReceipts: ov.iapReceipts || [],
        mailbox: ov.mailbox || [],
        auditLogs: ov.auditLogs || [],
        integrity: ov.integrity || h?.integrity || null,
        webhookSecretPreview: ov.webhookSecretPreview || null,
      });
      if (ov.adminAccounts && typeof ov.adminAccounts === 'object') {
        skipNextPushRef.current = true;
        setState((prev) => ({
          ...prev,
          accounts: { ...(prev.accounts || {}), ...ov.adminAccounts },
        }));
      }
      return ov;
    } catch {
      return null;
    }
  }, []);

  const refreshAuthoritativeUsers = useCallback(async () => {
    try {
      const [remote, ov] = await Promise.all([fetchRemoteState(), refreshServerData()]);
      if (remote?.appState?.version === 7 && Array.isArray(remote.appState.chats)) {
        skipNextPushRef.current = true;
        setState((prev) => mergeRemoteState(prev, remote.appState));
      } else if (ov?.adminAccounts) {
        skipNextPushRef.current = true;
        setState((prev) => ({ ...prev, accounts: ov.adminAccounts }));
      }
    } catch {
      // ignore
    }
  }, [refreshServerData]);

  const runIntegrityCheckNow = useCallback(async () => {
    const uid = activeAccountRef.current;
    if (!uid || !getAccountToken(uid)) return;
    try {
      await runAppIntegrityVerification();
    } catch (err) {
      if (err.data?.permanentBan || err.data?.banned) {
        triggerPermanentTamperBan(err.message, uid);
      }
    }
  }, [triggerPermanentTamperBan]);

  // Official Production Boot: Persistent Device Session (NEVER logs out on reload/reopen/StrictMode/transient network hiccup!)
  // Only forces re-login on explicit Logout, App Uninstall, Device Revocation, Permanent Ban, or Password Change on another device!
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = getAnyStoredSession();
        const localEncrypted = await loadEncryptedAppState(createInitialState);
        if (active && localEncrypted?.version === 7) {
          skipNextPushRef.current = true;
          if (stored?.accountId) {
            setState((prev) => ({
              ...localEncrypted,
              activeAccount: stored.accountId,
            }));
          } else {
            setState((prev) => ({
              ...prev,
              theme: localEncrypted.theme || prev.theme,
              luxTheme: localEncrypted.luxTheme || prev.luxTheme,
              wallpaper: localEncrypted.wallpaper || prev.wallpaper,
              soundEnabled: localEncrypted.soundEnabled ?? prev.soundEnabled,
              drafts: localEncrypted.drafts || {},
              passcode: localEncrypted.passcode ?? null,
            }));
          }
        }

        if (stored?.accountId && stored?.token) {
          setActiveTokenAccount(stored.accountId);
          let probe = null;
          let probeNetworkFailed = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              probe = await fetchServerOverview();
              probeNetworkFailed = false;
              break;
            } catch (err) {
              if (err?.status === 401 || err?.status === 403) {
                probe = { verifiedSession: null };
                probeNetworkFailed = false;
                break;
              }
              probeNetworkFailed = true;
              if (attempt === 0) {
                await new Promise((r) => setTimeout(r, 700));
                if (!active) return;
              }
            }
          }

          // CRITICAL: If component unmounted (StrictMode or rapid reload), NEVER wipe the persistent token!
          if (!active) return;

          if (probeNetworkFailed) {
            // Transient offline / iPhone Wi-Fi waking up -> keep persistent session alive & sync once SSE connects!
            setState((prev) => ({ ...prev, activeAccount: stored.accountId }));
            setAuthMode(null);
            hydratedFromServerRef.current = true;
            return;
          }

          const sessionAlive = probe?.verifiedSession?.accountId === stored.accountId;
          if (sessionAlive) {
            try {
              const res = await fetchRemoteState();
              if (!active) return;
              if (res?.appState?.version === 7 && Array.isArray(res.appState.chats)) {
                skipNextPushRef.current = true;
                setState((prev) => ({
                  ...mergeRemoteState(prev, res.appState),
                  activeAccount: stored.accountId,
                }));
              } else {
                setState((prev) => ({ ...prev, activeAccount: stored.accountId }));
              }
            } catch {
              if (!active) return;
              setState((prev) => ({ ...prev, activeAccount: stored.accountId }));
            }
            setAuthMode(null);
            ensureE2EEKeyPair(stored.accountId)
              .then((kp) => kp?.publicJwk && publishE2EEPublicKeyOnServer(kp.publicJwk).catch(() => {}))
              .catch(() => {});
            await runIntegrityCheckNow();
            if (active) await refreshServerData();
          } else {
            // Server explicitly reported this session was revoked / password changed / account deleted
            storeAccountToken(stored.accountId, null);
            setIntegrityToken(null);
            setActiveTokenAccount(null);
            setState((prev) => ({ ...prev, activeAccount: null }));
            setAuthMode('logout');
          }
        } else {
          fetchHealth().then((h) => active && setHealth(h)).catch(() => {});
          if (active) setAuthMode('logout');
        }

        hydratedFromServerRef.current = true;
        if (active) setBootReady(true);
      } catch {
        hydratedFromServerRef.current = true;
        if (!active) return;
        setBootReady(true);
        const stillStored = getAnyStoredSession();
        if (!stillStored?.accountId) setAuthMode('logout');
      }
    })();

    const unsubscribe = subscribeServerEvents({
      onConnected: async () => {
        const uid = activeAccountRef.current || getAnyStoredSession()?.accountId;
        if (!uid || !getAccountToken(uid)) return;
        try {
          const res = await fetchRemoteState();
          if (res?.appState?.version === 7 && Array.isArray(res.appState.chats)) {
            skipNextPushRef.current = true;
            setState((prev) => ({ ...mergeRemoteState(prev, res.appState), activeAccount: uid }));
          }
          refreshServerData();
        } catch {
          // ignore
        }
      },
      onStateSync: async () => {
        const uid = activeAccountRef.current;
        if (!uid || !getAccountToken(uid)) return;
        try {
          const prevChats = stateRef.current.chats || [];
          const prevLatestTs = prevChats.reduce((maxTs, c) => {
            const last = c.messages?.[c.messages.length - 1];
            return last && last.createdAt > maxTs ? last.createdAt : maxTs;
          }, 0);
          const res = await fetchRemoteState();
          if (res?.appState?.version === 7 && Array.isArray(res.appState.chats)) {
            const incomingHasNewFromPeer = res.appState.chats.some((c) => {
              const last = c.messages?.[c.messages.length - 1];
              return last && last.createdAt > prevLatestTs && last.senderId !== uid;
            });
            if (incomingHasNewFromPeer) {
              playReceiveSound(stateRef.current.soundEnabled);
            }
            skipNextPushRef.current = true;
            setState((prev) => mergeRemoteState(prev, res.appState));
          }
          refreshServerData();
        } catch {
          // ignore
        }
      },
      onAudit: (entry) => {
        setServerData((prev) => ({
          ...prev,
          auditLogs: [entry, ...(prev.auditLogs || [])].slice(0, 80),
        }));
      },
      onSecurityAlert: (alert) => {
        setServerData((prev) => ({
          ...prev,
          securityAlerts: [
            alert,
            ...(prev.securityAlerts || []).filter((a) => a.id !== alert.id),
          ].slice(0, 40),
        }));
        playReceiveSound(stateRef.current.soundEnabled);
      },
      onSecurityAlertResolved: (resolved) => {
        setServerData((prev) => ({
          ...prev,
          securityAlerts: (prev.securityAlerts || []).map((a) =>
            a.id === resolved.id ? resolved : a
          ),
        }));
      },
      onSessionRevoked: async (evt) => {
        const curAccId = activeAccountRef.current;
        if (!curAccId || !getAccountToken(curAccId)) return;
        if (evt?.permanentBan && evt?.accountId === curAccId) {
          triggerPermanentTamperBan('Tài khoản đã bị khóa vĩnh viễn do vi phạm bảo mật / chỉnh sửa file App!', curAccId);
          return;
        }
        const ov = await refreshServerData();
        const tokenStillValid = ov?.verifiedSession?.accountId === curAccId;
        if (
          (evt?.deleted && evt?.accountId === curAccId) ||
          (getAccountToken(curAccId) && ov && !tokenStillValid)
        ) {
          storeAccountToken(curAccId, null);
          setIntegrityToken(null);
          setActiveTokenAccount(null);
          if (curAccId === 'ADMIN') setShowAdminPanel(false);
          setState((prev) => ({ ...prev, activeAccount: null }));
          setAuthMode('logout');
          notify(
            evt?.reason === 'password_changed'
              ? '🔑 Mật khẩu tài khoản vừa được đổi trên thiết bị khác! Vui lòng đăng nhập lại.'
              : '🔒 Phiên đăng nhập hiện tại đã bị thu hồi! Vui lòng đăng nhập lại.'
          );
        }
      },
      onEmergencyLockdown: (evt) => {
        setState((prev) => ({
          ...prev,
          adminConfig: {
            ...(prev.adminConfig || {}),
            emergencyLockdown: Boolean(evt.enabled),
            emergencyReason: evt.reason || '',
          },
        }));
        refreshServerData();
      },
      onAccountBanned: (evt) => {
        if (!evt?.accountId) return;
        storeAccountToken(evt.accountId, null);
        if (evt.accountId === activeAccountRef.current && evt.permanentBan) {
          triggerPermanentTamperBan(evt.reason, evt.accountId);
          return;
        }
        setState((prev) => ({
          ...prev,
          accounts: {
            ...(prev.accounts || {}),
            [evt.accountId]: {
              ...(prev.accounts?.[evt.accountId] || {}),
              banned: true,
              permanentBan: Boolean(evt.permanentBan),
              bannedReason: evt.reason || '',
              premium: false,
            },
          },
        }));
      },
      onWalletUpdated: (evt) => {
        if (!evt?.accountId) return;
        setState((prev) => ({
          ...prev,
          accounts: {
            ...(prev.accounts || {}),
            [evt.accountId]: {
              ...(prev.accounts?.[evt.accountId] || {}),
              balanceVnd: Number(evt.balanceVnd || 0),
            },
          },
        }));
        if (evt.accountId === activeAccountRef.current) {
          playReceiveSound(stateRef.current.soundEnabled);
          notify(`💰 Server Store đã tự động cộng +${Number(evt.addedVnd || 0).toLocaleString('vi-VN')}đ vào Ví!`);
          refreshServerData();
        }
      },
      onCallSignal: (sig) => {
        const myId = activeAccountRef.current;
        if (!myId || !sig || sig.toAccountId !== myId || sig.fromAccountId === myId) return;
        if (sig.signalType === 'hangup' || sig.signalType === 'decline' || sig.signalType === 'busy') {
          if (sig.callId) endedCallIdsRef.current.add(sig.callId);
          if (callSignalListenerRef.current) {
            callSignalListenerRef.current(sig);
          } else if (activeCallRef.current?.callId === sig.callId) {
            stopAllRingtones();
            setActiveCall(null);
          }
          return;
        }
        if (sig.signalType === 'ring' || sig.signalType === 'offer') {
          if (sig.callId && endedCallIdsRef.current.has(sig.callId)) return;
          const current = activeCallRef.current;
          if (current && current.callId === sig.callId) return;
          if (current && current.callId !== sig.callId) {
            sendCallSignalOnServer({
              toAccountId: sig.fromAccountId,
              callId: sig.callId,
              signalType: 'busy',
              payload: {},
            }).catch(() => {});
            return;
          }
          const callerInfo = sig.caller || stateRef.current.accounts?.[sig.fromAccountId] || {};
          setActiveCall({
            callId: sig.callId,
            direction: 'incoming',
            peerId: sig.fromAccountId,
            peerName: callerInfo.name || sig.fromAccountId,
            peerInitials: callerInfo.initials || 'VN',
            peerAvatarMedia: callerInfo.avatarMedia || null,
            peerColor: callerInfo.color || 'from-indigo-500 to-fuchsia-600',
            type: sig.payload?.type || 'audio',
          });
          return;
        }
        callSignalListenerRef.current?.(sig);
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshServerData, notify, runIntegrityCheckNow, triggerPermanentTamperBan]);

  // Periodic SHA-256 App File Integrity Guard (every 30s while authenticated)
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const id = setInterval(() => {
      runIntegrityCheckNow();
    }, 30_000);
    return () => clearInterval(id);
  }, [isAuthenticated, runIntegrityCheckNow]);

  useEffect(() => {
    saveAppState(state);
    if (!hydratedFromServerRef.current) return;
    if (!state.activeAccount || !getAccountToken(state.activeAccount)) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      pushRemoteState(state).catch((err) => {
        if (err?.data?.permanentBan || err?.data?.banned) {
          triggerPermanentTamperBan(err.message, activeAccountRef.current);
        }
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [state, triggerPermanentTamperBan]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.dataset.luxTheme = luxTheme;
    const palette = THEME_META_COLORS[luxTheme] || THEME_META_COLORS.champagne;
    const metaColor = dark ? palette.dark : palette.light;
    document.documentElement.style.backgroundColor = metaColor;
    document.body.style.backgroundColor = metaColor;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', metaColor);
  }, [dark, luxTheme]);

  // Mark messages in open chat as read (including newly arriving messages!)
  const activeChatUnreadCount = useMemo(() => {
    if (!selectedChatId) return 0;
    const c = state.chats.find((x) => x.id === selectedChatId);
    if (!c) return 0;
    const unreadMsgs = c.messages.filter(
      (m) => m.senderId !== activeAccount && !(m.readBy || []).includes(activeAccount)
    ).length;
    return unreadMsgs + (c.markedUnread ? 1 : 0);
  }, [state.chats, selectedChatId, activeAccount]);

  useEffect(() => {
    if (!selectedChatId || activeChatUnreadCount === 0) return;
    setState((prev) => {
      let changed = false;
      const chats = prev.chats.map((chat) => {
        if (chat.id !== selectedChatId) return chat;
        let chatChanged = false;
        const messages = chat.messages.map((m) => {
          if (m.senderId === prev.activeAccount) return m;
          const readBy = m.readBy || [];
          if (readBy.includes(prev.activeAccount)) return m;
          chatChanged = true;
          return { ...m, readBy: [...readBy, prev.activeAccount] };
        });
        if (chat.markedUnread) chatChanged = true;
        if (chatChanged) {
          changed = true;
          return { ...chat, markedUnread: false, messages };
        }
        return chat;
      });
      return changed ? { ...prev, chats } : prev;
    });
  }, [selectedChatId, activeAccount, activeChatUnreadCount]);

  // Scheduled messages + Secret self-destruct timer loop (Zero side effects inside setState updater!)
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const snapshot = stateRef.current;

      const hasExpired = snapshot.chats.some((chat) =>
        chat.messages.some((m) => m.expiresAt && m.expiresAt <= now)
      );
      const due = (snapshot.scheduledMessages || []).filter((item) => item.deliverAt <= now);

      if (!hasExpired && due.length === 0) return;

      if (hasExpired || due.length > 0) {
        const dueIdSet = new Set(due.map((d) => d.id));
        setState((prev) => {
          let changed = false;
          const chats = hasExpired
            ? prev.chats.map((chat) => {
                const filtered = chat.messages.filter((m) => !(m.expiresAt && m.expiresAt <= now));
                if (filtered.length !== chat.messages.length) {
                  changed = true;
                  return { ...chat, messages: filtered };
                }
                return chat;
              })
            : prev.chats;
          const remainingScheduled = (prev.scheduledMessages || []).filter(
            (item) => !dueIdSet.has(item.id)
          );
          if (remainingScheduled.length !== (prev.scheduledMessages || []).length) {
            changed = true;
          }
          return changed ? { ...prev, chats, scheduledMessages: remainingScheduled } : prev;
        });
      }

      if (hasExpired) notify('🔥 Tin nhắn bí mật đã tự hủy');
      if (due.length > 0) {
        due.forEach((item) => {
          const payloadToSend = item.payload || {
            text: item.message?.text || '',
            image: item.message?.image || null,
            replyToId: item.message?.replyToId || null,
            silent: item.message?.silent || false,
            effectEmoji: item.message?.effectEmoji || null,
          };
          sendMessageRef.current?.(item.chatId, payloadToSend);
        });
        notify('⏰ Đã gửi tin nhắn hẹn giờ');
      }
    }, 1000);

    return () => clearInterval(id);
  }, [notify]);

  const unreadByAccount = useMemo(() => {
    const counts = {};
    Object.keys(accounts).forEach((acc) => {
      counts[acc] = 0;
      state.chats.forEach((chat) => {
        if (chat.archived) return;
        if (chat.type === 'saved' && chat.ownerId !== acc) return;
        if (chat.type === 'private' && !chat.participants?.includes(acc)) return;
        chat.messages.forEach((m) => {
          if (m.senderId !== acc && !(m.readBy || []).includes(acc)) {
            counts[acc] += 1;
          }
        });
      });
    });
    return counts;
  }, [state.chats, accounts]);

  const activeChat = useMemo(
    () => state.chats.find((c) => c.id === selectedChatId) || null,
    [state.chats, selectedChatId]
  );

  const pendingDeviceAlert = useMemo(
    () =>
      (serverData.securityAlerts || []).find(
        (a) => a.accountId === activeAccount && a.status === 'pending'
      ) || null,
    [serverData.securityAlerts, activeAccount]
  );

  const handleRespondSecurityAlert = async (alertId, action) => {
    setAlertBusy(true);
    try {
      const res = await respondSecurityAlertOnServer(alertId, action);
      setServerData((prev) => ({
        ...prev,
        securityAlerts: (prev.securityAlerts || []).map((a) =>
          a.id === alertId ? res.alert : a
        ),
        sessions: res.sessions || prev.sessions,
        blockedDevices: res.blockedDevices || prev.blockedDevices,
        knownDevices: res.knownDevices || prev.knownDevices,
      }));
      if (action === 'lock') {
        notify('🔒 Đã KHÓA thiết bị lạ & thu hồi phiên ngay lập tức!');
        if (res.kickedCurrentSession) {
          storeAccountToken(activeAccount, null);
          setAuthMode('logout');
        }
      } else {
        notify('✅ Đã xác nhận thiết bị tin cậy trên Server');
      }
      refreshServerData();
    } catch (err) {
      notify(`🚫 ${err.message || 'Không thể xử lý cảnh báo bảo mật'}`);
    } finally {
      setAlertBusy(false);
    }
  };

  const handleUnblockDevice = async (deviceId) => {
    try {
      const res = await unblockDeviceOnServer(deviceId);
      setServerData((prev) => ({ ...prev, blockedDevices: res.blockedDevices || [] }));
      notify('🔓 Đã gỡ khóa thiết bị');
    } catch (err) {
      notify(`🚫 ${err.message}`);
    }
  };

  const handleChangeStrongPassword = async ({ currentPassword, newPassword }) => {
    const res = await changeStrongPasswordOnServer({ currentPassword, newPassword });
    if (res?.token && activeAccount) {
      storeAccountToken(activeAccount, res.token);
    }
    notify('🛡️ Đã đổi mật khẩu mạnh & tự động đăng xuất toàn bộ thiết bị khác!');
  };

  const scheduledForActiveChat = useMemo(
    () => (state.scheduledMessages || []).filter((s) => s.chatId === selectedChatId),
    [state.scheduledMessages, selectedChatId]
  );

  const handleLogout = async () => {
    stopAllRingtones();
    setActiveCall(null);
    const uid = activeAccountRef.current;
    await logoutSessionOnServer().catch(() => {});
    if (uid) storeAccountToken(uid, null);
    setIntegrityToken(null);
    setActiveTokenAccount(null);
    setSelectedChatId(null);
    setShowAdminPanel(false);
    setShowPremiumModal(false);
    setShowSecuritySheet(false);
    setShowLegalSafety(false);
    setPermanentBanInfo(null);
    setState((prev) => ({ ...prev, activeAccount: null }));
    setAuthMode('logout');
    notify('👋 Đã đăng xuất & thu hồi phiên trên thiết bị');
  };

  const handleServerRegisterSuccess = async (res) => {
    const newId = res.accountId;
    const name = res.name;
    const initials = name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');

    const newAcc = {
      id: newId,
      label: name.split(' ').slice(-1)[0] || newId,
      name,
      username: res.username,
      email: res.email || '',
      phone: res.phone || '',
      role: 'Member',
      verified: false,
      banned: false,
      permanentBan: false,
      balanceVnd: 0,
      bio: res.bio,
      initials: initials || 'U',
      color: res.color,
      status: 'đang hoạt động',
      premium: false,
      badgeId: 'heart',
      emojiStatus: '✨',
      accentTheme: 'default',
      stealthStory: false,
    };

    const now = Date.now();
    const newSavedChat = {
      id: `saved-${newId}`,
      type: 'saved',
      ownerId: newId,
      title: 'Tin nhắn đã lưu',
      initials: '★',
      color: 'from-indigo-500 to-fuchsia-600',
      pinned: true,
      muted: false,
      archived: false,
      pinnedMessageId: null,
      members: [newId],
      messages: [
        {
          id: `msg-saved-${newId}-${now}`,
          senderId: newId,
          senderName: name,
          text: `Chào mừng **${name}** đã xác thực Email 2FA thành công trên VNCHAT Chính Thức! 🛡️`,
          createdAt: now,
          readBy: [newId],
          reactions: {},
          serverVerified: true,
        },
      ],
    };

    const welcomeDm = {
      id: `dm-ADMIN-${newId}`,
      type: 'private',
      participants: ['ADMIN', newId],
      pinned: false,
      muted: false,
      archived: false,
      pinnedMessageId: null,
      messages: [
        {
          id: `msg-wel-${now}`,
          senderId: 'ADMIN',
          senderName: accounts.ADMIN?.name || 'Tuấn Admin',
          text: `Chào ${name}! Tài khoản chính thức của bạn đã được kích hoạt trên Server VNCHAT 🛡️`,
          createdAt: now,
          readBy: ['ADMIN'],
          reactions: {},
          serverVerified: true,
        },
      ],
    };

    setActiveTokenAccount(newId);
    ensureE2EEKeyPair(newId)
      .then((kp) => kp?.publicJwk && publishE2EEPublicKeyOnServer(kp.publicJwk).catch(() => {}))
      .catch(() => {});

    try {
      const remote = await fetchRemoteState();
      if (remote?.appState?.version === 7 && Array.isArray(remote.appState.chats)) {
        const baseChats = remote.appState.chats;
        const hasSaved = baseChats.some((c) => c.id === newSavedChat.id);
        const hasWel = baseChats.some((c) => c.id === welcomeDm.id);
        setState((prev) => ({
          ...mergeRemoteState(prev, remote.appState),
          activeAccount: newId,
          accounts: { ...(remote.appState.accounts || {}), [newId]: newAcc },
          chats: [
            ...(hasSaved ? [] : [newSavedChat]),
            ...(hasWel ? [] : [welcomeDm]),
            ...baseChats,
          ],
        }));
      } else {
        setState((prev) => ({
          ...prev,
          activeAccount: newId,
          accounts: { ...(prev.accounts || DEFAULT_ACCOUNTS), [newId]: newAcc },
          chats: [newSavedChat, welcomeDm, ...prev.chats],
        }));
      }
    } catch {
      setState((prev) => ({
        ...prev,
        activeAccount: newId,
        accounts: { ...(prev.accounts || DEFAULT_ACCOUNTS), [newId]: newAcc },
        chats: [newSavedChat, welcomeDm, ...prev.chats],
      }));
    }

    setAuthMode(null);
    setSelectedChatId(null);
    setBottomTab('chats');
    await runIntegrityCheckNow();
    refreshServerData();
    playReceiveSound(state.soundEnabled);
    notify(`🛡️ Tạo & xác thực Email cho ${name} thành công!`);
  };

  const toggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  };

  const handleExportChatJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vnchat-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logAudit(currentAcc.name, 'DATA_EXPORT', 'Xuất bản sao lưu dữ liệu JSON');
    notify('💾 Đã xuất tệp sao lưu JSON');
  };

  // App Store & CH Play Mandatory UGC Safety + Account Deletion Handlers
  const blockedForCurrent = state.blockedByAccount?.[activeAccount] || [];

  const handleToggleBlockPeer = (peerId) => {
    if (!peerId) return;
    const exists = (state.blockedByAccount?.[activeAccount] || []).includes(peerId);
    setState((prev) => {
      const map = { ...(prev.blockedByAccount || {}) };
      const list = map[prev.activeAccount] || [];
      const curExists = list.includes(peerId);
      map[prev.activeAccount] = curExists ? list.filter((id) => id !== peerId) : [...list, peerId];
      return { ...prev, blockedByAccount: map };
    });
    notify(exists ? '🔓 Đã bỏ chặn người dùng' : '🚫 Đã chặn người dùng');
    logAudit(currentAcc.name, 'BLOCK_TOGGLE', `Thay đổi trạng thái chặn đối với ${peerId}`);
  };

  const handleReportContent = (reason, detail) => {
    const entry = {
      id: `rep-${Date.now()}`,
      reporter: currentAcc.name,
      reason,
      detail,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      safetyReports: [entry, ...(prev.safetyReports || [])].slice(0, 40),
    }));
    logAudit(currentAcc.name, 'UGC_REPORT', `${reason}: ${detail}`);
    notify('🚩 Đã gửi báo cáo vi phạm cho Quản trị viên');
  };

  const handleDeleteOwnAccount = async () => {
    if (activeAccount === 'ADMIN' || currentAcc?.role === 'Super Admin') return;
    const deletedId = activeAccount;
    let res;
    try {
      res = await deleteOwnAccountOnServer();
    } catch (err) {
      notify(`🚫 ${err.message || 'Server từ chối xóa tài khoản'}`);
      return;
    }
    storeAccountToken(deletedId, null);
    setIntegrityToken(null);
    setActiveTokenAccount(null);
    skipNextPushRef.current = true;
    setState((prev) => {
      if (res?.appState?.version === 7) {
        return { ...mergeRemoteState(prev, res.appState), activeAccount: null };
      }
      const nextAccounts = { ...(prev.accounts || {}) };
      delete nextAccounts[deletedId];
      return {
        ...prev,
        activeAccount: null,
        accounts: nextAccounts,
        chats: prev.chats.filter(
          (c) => c.ownerId !== deletedId && !(c.type === 'private' && c.participants?.includes(deletedId))
        ),
      };
    });
    setShowLegalSafety(false);
    setSelectedChatId(null);
    setAuthMode('logout');
    notify('🗑️ Server đã xóa vĩnh viễn tài khoản của bạn');
  };

  const handleDraftChange = (chatId, val) => {
    const key = `${activeAccount}:${chatId}`;
    setState((prev) => {
      const drafts = { ...(prev.drafts || {}) };
      if (val.trim()) drafts[key] = val;
      else delete drafts[key];
      return { ...prev, drafts };
    });
  };

  const buildMessageObj = (chat, payload) => {
    const sender = accounts[activeAccount] || DEFAULT_ACCOUNTS[activeAccount];
    const now = Date.now();
    return {
      id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: activeAccount,
      senderName: sender?.name || 'User',
      text: payload.text || '',
      image: payload.image || null,
      voice: payload.voice || null,
      videoNote: payload.videoNote || null,
      sticker: payload.sticker || null,
      gif: payload.gif || null,
      poll: payload.poll || null,
      file: payload.file || null,
      location: payload.location || null,
      premiumGift: payload.premiumGift || null,
      effectEmoji: payload.effectEmoji || null,
      forwardedFrom: payload.forwardedFrom || null,
      replyToId: payload.replyToId || null,
      silent: Boolean(payload.silent),
      expiresAt: chat?.isSecret ? now + (chat.selfDestructSec || 15) * 1000 : null,
      createdAt: now,
      readBy: [activeAccount],
      reactions: {},
    };
  };

  const handleSendMessage = async (chatId, payload) => {
    const targetChat = state.chats.find((c) => c.id === chatId);
    let draftMsg = buildMessageObj(targetChat, payload);

    // REAL END-TO-END ENCRYPTION (ECDH P-256 + AES-256-GCM) FOR SECRET CHATS!
    // Server & Super Admin NEVER receive or store plaintext!
    if (targetChat?.isSecret && payload.text) {
      const peerId =
        (targetChat.participants || []).find((id) => id !== activeAccount) ||
        targetChat.contactId ||
        'B';
      try {
        let peerPub = null;
        try {
          const pubRes = await fetchPeerE2EEPublicKeyFromServer(peerId);
          if (pubRes?.publicJwk) {
            peerPub = pubRes.publicJwk;
            cachePeerPublicKey(peerId, peerPub);
          }
        } catch {
          // fallback to cached/local key
        }
        const e2eeEnvelope = await encryptSecretChatText({
          chatId,
          senderId: activeAccount,
          peerId,
          plaintext: payload.text,
          peerPublicJwk: peerPub,
        });
        draftMsg = {
          ...draftMsg,
          text: '', // ZERO plaintext transmitted to Server!
          isE2EE: true,
          e2ee: e2eeEnvelope,
        };
      } catch (err) {
        notify(`🚫 Lỗi mã hóa E2EE: ${err.message}`);
        return;
      }
    }

    // Zero-Trust: Only accept messages verified & cryptographically signed by the Server!
    try {
      const res = await sendVerifiedMessageOnServer(chatId, draftMsg);
      const verifiedMsg = res.message;
      if (verifiedMsg.hasDangerousLink) {
        notify('⚠️ Server phát hiện & tự động ẩn Link nguy hiểm!');
      } else if (!payload.silent) {
        playSendSound(state.soundEnabled);
      } else {
        notify('🔕 Đã gửi tin nhắn im lặng (Server Verified)');
      }

      setState((prev) => ({
        ...prev,
        chats: prev.chats.map((chat) =>
          chat.id === chatId ? { ...chat, messages: [...chat.messages, verifiedMsg] } : chat
        ),
      }));
    } catch (err) {
      if (err.data?.permanentBan || err.data?.banned) {
        triggerPermanentTamperBan(err.message, activeAccount);
        return;
      }
      notify(`🚫 ${err.message || 'Server từ chối tin nhắn!'}`);
      if (err.status === 401) setAuthMode('logout');
      return;
    }

    if (targetChat?.type === 'bot' && payload.text) {
      setTimeout(() => {
        const botMsg = {
          id: `msg-bot-${Date.now()}`,
          senderId: 'BOT',
          senderName: 'VNBot Trợ Lý',
          text: buildBotReply(payload.text),
          createdAt: Date.now(),
          readBy: [activeAccountRef.current],
          reactions: {},
          serverVerified: true,
        };
        playReceiveSound(stateRef.current.soundEnabled);
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((c) =>
            c.id === chatId ? { ...c, messages: [...c.messages, botMsg] } : c
          ),
        }));
      }, 450);
    }
  };
  sendMessageRef.current = handleSendMessage;

  const handleSendPremiumGiftInChat = (chatId) => {
    handleSendMessage(chatId, {
      text: '',
      premiumGift: {
        months: 12,
        claimedBy: null,
        note: `Quà tặng từ ${currentAcc.name} — mở khóa 16 huy hiệu động & Video bìa/avatar VIP 1 năm! 💎`,
      },
    });
    notify('🎁 Đã gửi thẻ quà tặng Premium!');
  };

  const handleGiftToOtherAccount = () => {
    const targetDm = state.chats.find(
      (c) => c.type === 'private' && !c.isSecret && c.participants?.includes(activeAccount)
    );
    setShowPremiumModal(false);
    if (targetDm) {
      setSelectedChatId(targetDm.id);
      setBottomTab('chats');
      handleSendPremiumGiftInChat(targetDm.id);
    } else {
      notify('ℹ️ Hãy mở một đoạn chat riêng để gửi thẻ quà tặng!');
    }
  };

  // Official Production Gift Claim: Pulls live verified VIP entitlement from Apple/Google/RevenueCat servers (zero sandbox!)
  const handleClaimPremiumGift = async (chatId, msgId) => {
    try {
      const synced = await syncOfficialStoreEntitlements('auto');
      if (!synced?.premium && !currentAcc?.premium) {
        notify('ℹ️ Gói VIP chỉ được kích hoạt sau khi xác thực thanh toán từ Server App Store / CH Play hoặc Super Admin.');
        return;
      }
      setState((prev) => ({
        ...prev,
        accounts: {
          ...(prev.accounts || DEFAULT_ACCOUNTS),
          [prev.activeAccount]: {
            ...(prev.accounts?.[prev.activeAccount] || {}),
            premium: true,
            balanceVnd: Number(synced?.wallet?.balanceVnd ?? prev.accounts?.[prev.activeAccount]?.balanceVnd ?? 0),
            badgeId: 'diamond',
            emojiStatus: '💎',
            accentTheme: 'purple',
          },
        },
        chats: prev.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId && m.premiumGift
                    ? { ...m, premiumGift: { ...m.premiumGift, claimedBy: prev.activeAccount } }
                    : m
                ),
              }
            : c
        ),
      }));
      playReceiveSound(state.soundEnabled);
      notify('⭐ Đã xác nhận gói VNCHAT Premium từ Server Store!');
    } catch (err) {
      if (err.data?.permanentBan || err.data?.banned) {
        triggerPermanentTamperBan(err.message, activeAccount);
        return;
      }
      notify(`ℹ️ ${err.message || 'Cần thanh toán xác thực qua App Store / CH Play để nhận VIP.'}`);
    }
  };

  // Official Server-to-Server Purchase (VIP or Wallet Top-Up directly via App Store / Google Play — Zero Sandbox!)
  const handlePurchaseProduct = async (productId, platform = 'apple') => {
    try {
      const res = await executeOfficialStorePurchase({ platform, productId });
      if (res?.requiresNativeStore) {
        notify(`ℹ️ ${res.error}`);
        return;
      }
      if (!res?.ok) {
        notify(`🚫 ${res?.error || 'Server Store từ chối giao dịch!'}`);
        return;
      }
      setState((prev) => ({
        ...prev,
        accounts: {
          ...(prev.accounts || DEFAULT_ACCOUNTS),
          [prev.activeAccount]: {
            ...(prev.accounts?.[prev.activeAccount] || {}),
            premium: res.premium ?? prev.accounts?.[prev.activeAccount]?.premium,
            premiumEntitlement: res.entitlement || prev.accounts?.[prev.activeAccount]?.premiumEntitlement || null,
            balanceVnd: Number(res.balanceVnd ?? prev.accounts?.[prev.activeAccount]?.balanceVnd ?? 0),
          },
        },
      }));
      playReceiveSound(state.soundEnabled);
      if (res.kind === 'topup') {
        notify(`💰 Nạp thành công +${Number(res.amountVnd || 0).toLocaleString('vi-VN')}đ từ ${res.provider}!`);
      } else {
        setShowPremiumModal(false);
        notify(`⭐ Kích hoạt VNCHAT Premium thành công từ ${res.provider}!`);
      }
      refreshServerData();
    } catch (err) {
      if (err.data?.permanentBan || err.data?.banned) {
        triggerPermanentTamperBan(err.message, activeAccount);
        return;
      }
      notify(`🚨 ${err.message}`);
    }
  };

  // Pull live verified Wallet Top-Ups & VIP subscriptions directly from Apple / Google / RevenueCat servers!
  const handleSyncStore = async (platform = 'auto') => {
    try {
      const res = await syncOfficialStoreEntitlements(platform);
      setState((prev) => ({
        ...prev,
        accounts: {
          ...(prev.accounts || DEFAULT_ACCOUNTS),
          [prev.activeAccount]: {
            ...(prev.accounts?.[prev.activeAccount] || {}),
            premium: Boolean(res.premium),
            balanceVnd: Number(res.wallet?.balanceVnd ?? prev.accounts?.[prev.activeAccount]?.balanceVnd ?? 0),
          },
        },
      }));
      playReceiveSound(state.soundEnabled);
      notify(
        `✅ Đã đồng bộ Server Store (${res.provider || 'Official'}) · Ví: ${Number(res.wallet?.balanceVnd || 0).toLocaleString('vi-VN')}đ${
          res.syncedTopups > 0 ? ` (+${res.syncedTopups} gói nạp mới)` : ''
        }`
      );
      refreshServerData();
    } catch (err) {
      if (err.data?.permanentBan || err.data?.banned) {
        triggerPermanentTamperBan(err.message, activeAccount);
        return;
      }
      notify(`ℹ️ ${err.message || 'Chưa đồng bộ được từ Server App Store / CH Play'}`);
    }
  };

  const handleDeactivatePremium = async () => {
    try {
      await updatePremiumOnServer(false);
    } catch (err) {
      notify(`🚫 ${err.message}`);
      return;
    }
    setState((prev) => ({
      ...prev,
      accounts: {
        ...(prev.accounts || DEFAULT_ACCOUNTS),
        [prev.activeAccount]: {
          ...(prev.accounts?.[prev.activeAccount] || DEFAULT_ACCOUNTS[prev.activeAccount]),
          premium: false,
          premiumEntitlement: null,
          accentTheme: 'default',
          stealthStory: false,
        },
      },
    }));
    setShowPremiumModal(false);
    notify('Đã chuyển về tài khoản Thường (Server Verified)');
  };

  const handleScheduleMessage = (chatId, payload, delaySec) => {
    const targetChat = state.chats.find((c) => c.id === chatId);
    const msg = buildMessageObj(targetChat, payload);
    const deliverAt = Date.now() + delaySec * 1000;
    setState((prev) => ({
      ...prev,
      scheduledMessages: [
        ...(prev.scheduledMessages || []),
        { id: msg.id, chatId, deliverAt, payload, message: msg },
      ],
    }));
    notify(`⏰ Đã hẹn giờ gửi sau ${delaySec} giây`);
  };

  const handleEditMessage = async (chatId, msgId, newText) => {
    const targetChat = state.chats.find((c) => c.id === chatId);
    const targetMsg = targetChat?.messages.find((m) => m.id === msgId);
    if (targetChat?.isSecret || targetMsg?.isE2EE || targetMsg?.e2ee) {
      const peerId =
        (targetChat?.participants || []).find((id) => id !== activeAccount) ||
        targetChat?.contactId ||
        'B';
      try {
        let peerPub = null;
        try {
          const pubRes = await fetchPeerE2EEPublicKeyFromServer(peerId);
          if (pubRes?.publicJwk) {
            peerPub = pubRes.publicJwk;
            cachePeerPublicKey(peerId, peerPub);
          }
        } catch {
          // fallback local cache
        }
        const reEncrypted = await encryptSecretChatText({
          chatId,
          senderId: activeAccount,
          peerId,
          plaintext: newText,
          peerPublicJwk: peerPub,
        });
        setState((prev) => ({
          ...prev,
          chats: prev.chats.map((chat) =>
            chat.id === chatId
              ? {
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === msgId
                      ? { ...m, text: '', isE2EE: true, e2ee: reEncrypted, edited: true }
                      : m
                  ),
                }
              : chat
          ),
        }));
        notify('🔐 Đã sửa & mã hóa lại tin nhắn bí mật');
      } catch (err) {
        notify(`🚫 Lỗi mã hóa lại E2EE: ${err.message}`);
      }
      return;
    }
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === chatId
          ? { ...chat, messages: chat.messages.map((m) => (m.id === msgId ? { ...m, text: newText, edited: true } : m)) }
          : chat
      ),
    }));
    notify('✏️ Đã sửa tin nhắn');
  };

  const handleDeleteMessage = (chatId, msgId) => {
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              pinnedMessageId: chat.pinnedMessageId === msgId ? null : chat.pinnedMessageId,
              messages: chat.messages.filter((m) => m.id !== msgId),
            }
          : chat
      ),
    }));
  };

  const handleBulkDeleteMessages = (chatId, ids) => {
    const idSet = new Set(ids);
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              pinnedMessageId: idSet.has(chat.pinnedMessageId) ? null : chat.pinnedMessageId,
              messages: chat.messages.filter((m) => !idSet.has(m.id)),
            }
          : chat
      ),
    }));
    notify(`🗑️ Đã xóa ${ids.length} tin nhắn`);
  };

  const handleToggleReaction = (chatId, msgId, emoji) => {
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) => {
        if (chat.id !== chatId) return chat;
        return {
          ...chat,
          messages: chat.messages.map((m) => {
            if (m.id !== msgId) return m;
            const reactions = { ...(m.reactions || {}) };
            const currentUsers = reactions[emoji] || [];
            if (currentUsers.includes(activeAccount)) {
              reactions[emoji] = currentUsers.filter((u) => u !== activeAccount);
              if (reactions[emoji].length === 0) delete reactions[emoji];
            } else {
              reactions[emoji] = [...currentUsers, activeAccount];
            }
            return { ...m, reactions };
          }),
        };
      }),
    }));
  };

  const handleTogglePinMessage = (chatId, msgId) => {
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === chatId
          ? { ...chat, pinnedMessageId: chat.pinnedMessageId === msgId ? null : msgId }
          : chat
      ),
    }));
    notify('📌 Đã cập nhật tin nhắn ghim');
  };

  const handleVotePoll = (chatId, msgId, optionId) => {
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) => {
        if (chat.id !== chatId) return chat;
        return {
          ...chat,
          messages: chat.messages.map((m) => {
            if (m.id !== msgId || !m.poll) return m;
            const options = m.poll.options.map((opt) => {
              const filtered = opt.votes.filter((u) => u !== activeAccount);
              if (opt.id === optionId) {
                const already = opt.votes.includes(activeAccount);
                return { ...opt, votes: already ? filtered : [...filtered, activeAccount] };
              }
              return { ...opt, votes: filtered };
            });
            return { ...m, poll: { ...m.poll, options } };
          }),
        };
      }),
    }));
  };

  const handleForwardBatchToChat = async (targetChatId) => {
    if (!forwardBatch || forwardBatch.length === 0) return;
    const items = [...forwardBatch];
    setForwardBatch(null);
    setSelectedChatId(targetChatId);
    setBottomTab('chats');
    for (const msg of items) {
      await handleSendMessage(targetChatId, {
        text: msg.text,
        image: msg.image,
        voice: msg.voice,
        videoNote: msg.videoNote,
        sticker: msg.sticker,
        gif: msg.gif,
        file: msg.file,
        location: msg.location,
        forwardedFrom: msg.senderName || 'VNCHAT',
      });
    }
    notify(`↪️ Đã chuyển tiếp ${items.length} tin nhắn`);
  };

  // Server-Verified Super Admin Control Handlers (Zero-Trust Guarded!)
  const handleUpdateAdminConfig = async (patch) => {
    try {
      const res = await adminUpdateConfigOnServer(patch);
      setState((prev) => ({
        ...prev,
        adminConfig: res?.appState?.adminConfig || {
          ...(prev.adminConfig || adminConfig),
          ...patch,
          hasSmtpPassword: Boolean(patch.senderAppPassword?.trim() || prev.adminConfig?.hasSmtpPassword),
          senderAppPassword: '',
        },
      }));
      const okMsg = res?.smtpVerified
        ? '✅ Đã xác thực & lưu Gmail SMTP thành công! Auto Email OTP sẵn sàng.'
        : '🛡️ Server đã lưu cấu hình Super Admin';
      notify(okMsg);
      return { ok: true, message: okMsg, smtpVerified: Boolean(res?.smtpVerified) };
    } catch (err) {
      notify(`🚫 ${err.message}`);
      return { ok: false, error: err.message || 'Lưu cấu hình thất bại!' };
    }
  };

  const handleAdminUpdateUser = async (userId, patch) => {
    try {
      await adminUpdateUserOnServer(userId, patch);
      const safePatch = { ...patch };
      delete safePatch.password;
      setState((prev) => ({
        ...prev,
        accounts: {
          ...(prev.accounts || DEFAULT_ACCOUNTS),
          [userId]: { ...(prev.accounts?.[userId] || {}), ...safePatch },
        },
      }));
      notify(`🛡️ Server đã cập nhật ${accounts[userId]?.name || userId}`);
      return true;
    } catch (err) {
      notify(`🚫 ${err.message}`);
      return false;
    }
  };

  const handleAdminTestSmtp = async ({ to }) => {
    try {
      const res = await adminTestSmtpOnServer({ to });
      setServerData((prev) => ({ ...prev, mailbox: res.mailbox || prev.mailbox }));
      const okMsg = `✅ Kết nối Gmail SMTP THÀNH CÔNG! Đã gửi Email test thật tới ${res.to}`;
      notify(okMsg);
      return { ok: true, message: okMsg, to: res.to };
    } catch (err) {
      notify(`🚫 ${err.message}`);
      return { ok: false, error: err.message || 'Test Gmail SMTP thất bại!' };
    }
  };

  const handleAdminUpdateBillingConfig = async (patch) => {
    try {
      const res = await adminUpdateBillingConfigOnServer(patch);
      if (res?.appState?.adminConfig) {
        setState((prev) => ({ ...prev, adminConfig: res.appState.adminConfig }));
      }
      refreshServerData();
      notify('🛡️ Đã lưu khóa kết nối Server App Store / CH Play / RevenueCat!');
    } catch (err) {
      notify(`🚫 ${err.message}`);
    }
  };

  const handleAdminCreateUser = async ({ name, email, phone, password, role }) => {
    try {
      const res = await adminCreateUserOnServer({ name, email, phone, password, role });
      const newId = res.id;
      const initials = name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('');
      const newAcc = {
        id: newId,
        label: name.split(' ').slice(-1)[0],
        name,
        username: `@${name.toLowerCase().replace(/[^a-z0-9]/g, '') || newId.toLowerCase()}`,
        email: res.email || email,
        phone: res.phone || phone,
        role: res.flags.role,
        verified: res.flags.verified,
        banned: false,
        permanentBan: false,
        balanceVnd: 0,
        bio: `Tài khoản chính thức VNCHAT (${role})`,
        initials: initials || 'U',
        color: 'from-cyan-500 to-indigo-600',
        status: 'đang hoạt động',
        premium: res.flags.premium,
        badgeId: role === 'Admin' ? 'crown' : 'star',
        emojiStatus: '⭐',
        accentTheme: 'default',
        stealthStory: false,
      };
      const saved = {
        id: `saved-${newId}`,
        type: 'saved',
        ownerId: newId,
        title: 'Tin nhắn đã lưu',
        initials: '★',
        color: 'from-indigo-500 to-fuchsia-600',
        pinned: true,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        members: [newId],
        messages: [],
      };
      const adminDm = {
        id: `dm-ADMIN-${newId}`,
        type: 'private',
        participants: ['ADMIN', newId],
        pinned: false,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        messages: [
          {
            id: `msg-adm-wel-${Date.now()}`,
            senderId: 'ADMIN',
            senderName: currentAcc.name,
            text: `Chào ${name}! Tài khoản của bạn đã được Super Admin tạo & mã hóa trên Server (${role}).`,
            createdAt: Date.now(),
            readBy: ['ADMIN'],
            reactions: {},
            serverVerified: true,
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        accounts: { ...(prev.accounts || DEFAULT_ACCOUNTS), [newId]: newAcc },
        chats: [saved, adminDm, ...prev.chats],
      }));
      notify(`🛡️ Server đã tạo tài khoản ${name}`);
      return true;
    } catch (err) {
      notify(`🚫 ${err.message}`);
      return false;
    }
  };

  const handleAdminDeleteUser = async (userId) => {
    if (userId === 'ADMIN') return;
    try {
      await adminDeleteUserOnServer(userId);
      setState((prev) => {
        const nextAccounts = { ...(prev.accounts || {}) };
        delete nextAccounts[userId];
        return {
          ...prev,
          activeAccount: prev.activeAccount === userId ? 'ADMIN' : prev.activeAccount,
          accounts: nextAccounts,
          chats: prev.chats.filter(
            (c) => c.ownerId !== userId && !(c.type === 'private' && c.participants?.includes(userId))
          ),
        };
      });
      notify('🛡️ Server đã xóa vĩnh viễn tài khoản');
    } catch (err) {
      notify(`🚫 ${err.message}`);
    }
  };

  const handleBroadcastAll = (text) => {
    const now = Date.now();
    const broadcastMsg = {
      id: `msg-bc-${now}`,
      senderId: 'ADMIN',
      senderName: '👑 THÔNG BÁO TỪ SUPER ADMIN',
      text: `📢 **THÔNG BÁO TOÀN HỆ THỐNG:**\n${text}`,
      createdAt: now,
      readBy: ['ADMIN'],
      reactions: {},
    };
    setState((prev) => ({
      ...prev,
      chats: prev.chats.map((c) => ({
        ...c,
        messages: [...c.messages, { ...broadcastMsg, id: `${broadcastMsg.id}-${c.id}` }],
      })),
    }));
    logAudit(currentAcc.name, 'GLOBAL_BROADCAST', text);
    playReceiveSound(state.soundEnabled);
    notify('📢 Đã phát Broadcast tới toàn bộ hệ thống!');
  };

  const handleCreateChat = (cfg) => {
    const creator = accounts[activeAccount] || DEFAULT_ACCOUNTS[activeAccount];
    if (cfg.type === 'secret') {
      const newSecret = {
        id: `secret-${Date.now()}`,
        type: 'private',
        isSecret: true,
        selfDestructSec: cfg.selfDestructSec || 15,
        participants: [activeAccount, cfg.peer.id],
        contactId: cfg.peer.id,
        contactName: cfg.peer.name,
        contactInitials: cfg.peer.initials,
        contactAvatarMedia: cfg.peer.avatarMedia || null,
        contactColor: cfg.peer.color,
        contactStatus: cfg.peer.status,
        pinned: false,
        muted: false,
        archived: false,
        pinnedMessageId: null,
        messages: [
          {
            id: `msg-sec-${Date.now()}`,
            senderId: activeAccount,
            senderName: creator.name,
            text: `🔐 Đã bắt đầu **Chat bí mật**! Tin nhắn mới sẽ tự hủy sau **${cfg.selfDestructSec} giây**.`,
            createdAt: Date.now(),
            readBy: [activeAccount],
            reactions: {},
          },
        ],
      };
      setState((prev) => ({ ...prev, chats: [newSecret, ...prev.chats] }));
      setShowNewGroup(false);
      setSelectedChatId(newSecret.id);
      setBottomTab('chats');
      notify(`🔐 Đã tạo Chat bí mật (${cfg.selfDestructSec}s)`);
      return;
    }

    const initials = cfg.title
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');

    const newChat =
      cfg.type === 'channel'
        ? {
            id: `channel-${Date.now()}`,
            type: 'channel',
            title: cfg.title,
            initials,
            color: cfg.color,
            subscribers: 1,
            pinned: false,
            muted: false,
            archived: false,
            pinnedMessageId: null,
            members: Object.keys(accounts),
            messages: [
              {
                id: `msg-init-${Date.now()}`,
                senderId: activeAccount,
                senderName: cfg.title,
                text: `Kênh "${cfg.title}" vừa được tạo 📣`,
                createdAt: Date.now(),
                readBy: [activeAccount],
                reactions: {},
              },
            ],
          }
        : {
            id: `group-${Date.now()}`,
            type: 'group',
            title: cfg.title,
            initials,
            color: cfg.color,
            pinned: false,
            muted: false,
            archived: false,
            pinnedMessageId: null,
            members: cfg.members,
            messages: [
              {
                id: `msg-init-${Date.now()}`,
                senderId: activeAccount,
                senderName: creator.name,
                text: `Đã tạo nhóm "${cfg.title}" với ${cfg.members.length} thành viên 🎉`,
                createdAt: Date.now(),
                readBy: [activeAccount],
                reactions: {},
              },
            ],
          };

    setState((prev) => ({ ...prev, chats: [newChat, ...prev.chats] }));
    setShowNewGroup(false);
    setSelectedChatId(newChat.id);
    setBottomTab('chats');
  };

  const handleOpenDirectChat = (contact) => {
    const existing = state.chats.find(
      (c) =>
        c.type === 'private' &&
        !c.isSecret &&
        c.participants?.includes(activeAccount) &&
        c.participants?.includes(contact.id)
    );
    if (existing) {
      setSelectedChatId(existing.id);
      setBottomTab('chats');
      return;
    }
    const newDm = {
      id: `dm-${activeAccount}-${contact.id}-${Date.now()}`,
      type: 'private',
      participants: [activeAccount, contact.id],
      contactId: contact.id,
      contactName: contact.name,
      contactInitials: contact.initials,
      contactAvatarMedia: contact.avatarMedia || null,
      contactColor: contact.color,
      contactStatus: contact.status,
      pinned: false,
      muted: false,
      archived: false,
      pinnedMessageId: null,
      messages: [],
    };
    setState((prev) => ({ ...prev, chats: [newDm, ...prev.chats] }));
    setSelectedChatId(newDm.id);
    setBottomTab('chats');
  };

  const handleStartCall = (peer, type = 'audio') => {
    setActiveCall({
      callId: `vn-call-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      direction: 'outgoing',
      peerId: peer.id || 'peer',
      peerName: peer.name,
      peerInitials: peer.initials || 'U',
      peerAvatarMedia: peer.avatarMedia || accounts[peer.id]?.avatarMedia || null,
      peerColor: peer.color || 'from-indigo-500 to-fuchsia-600',
      type,
    });
  };

  const registerCallSignalListener = useCallback((fn) => {
    callSignalListenerRef.current = fn;
    return () => {
      if (callSignalListenerRef.current === fn) {
        callSignalListenerRef.current = null;
      }
    };
  }, []);

  const handleEndCall = useCallback((durationSec) => {
    stopAllRingtones();
    const cur = activeCallRef.current;
    if (!cur) return;
    if (cur.callId) endedCallIdsRef.current.add(cur.callId);
    const record = {
      id: `call-${Date.now()}`,
      peerId: cur.peerId,
      peerName: cur.peerName,
      peerInitials: cur.peerInitials,
      peerAvatarMedia: cur.peerAvatarMedia || null,
      peerColor: cur.peerColor,
      type: cur.type,
      direction: cur.direction === 'incoming' ? 'incoming' : 'outgoing',
      durationSec,
      createdAt: Date.now(),
    };
    setState((prev) => ({ ...prev, calls: [record, ...(prev.calls || [])] }));
    setActiveCall(null);
  }, []);

  const handlePublishStory = ({ text, bg, media = null }) => {
    const acc = accounts[activeAccount] || DEFAULT_ACCOUNTS[activeAccount];
    const newStory = {
      id: `st-${Date.now()}`,
      authorId: activeAccount,
      authorName: acc.name,
      initials: acc.initials,
      avatarMedia: acc.avatarMedia || null,
      avatarColor: acc.color,
      bg,
      text: text || '',
      media: media || null,
      createdAt: Date.now(),
      viewedBy: [activeAccount],
    };
    setState((prev) => ({ ...prev, stories: [newStory, ...(prev.stories || [])] }));
    setShowStoryComposer(false);
    setStoryViewerIdx(0);
    notify(
      media?.type === 'video'
        ? '🎬 Đã đăng tin Video mới'
        : media?.type
        ? '🖼️ Đã đăng tin Ảnh mới'
        : '✨ Đã đăng Story mới'
    );
  };

  const handleDeleteStory = (storyId) => {
    if (!storyId) return;
    setState((prev) => ({
      ...prev,
      stories: (prev.stories || []).filter((s) => s.id !== storyId),
      deletedStoryIds: Array.from(new Set([...(prev.deletedStoryIds || []), storyId])).slice(-80),
    }));
    notify('🗑️ Đã xóa tin khỏi Story');
  };

  const handleMarkStoryViewed = (storyId) => {
    if (currentAcc.premium && currentAcc.stealthStory) {
      notify('🕵️ Đang xem Story ẩn danh (Premium)');
      return;
    }
    setState((prev) => ({
      ...prev,
      stories: (prev.stories || []).map((s) =>
        s.id === storyId && !(s.viewedBy || []).includes(activeAccount)
          ? { ...s, viewedBy: [...(s.viewedBy || []), activeAccount] }
          : s
      ),
    }));
  };

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <div className="lux-bg h-full w-full overflow-hidden">
      {showSplash && <SplashScreen ready={bootReady} onDone={handleSplashDone} />}
      <IPhoneFrame dark={dark} toast={toast}>
        {adminConfig.globalBanner && (
          <div className="z-20 shrink-0 bg-gradient-to-r from-amber-500 to-rose-500 px-3 py-1 text-center text-[11px] font-bold text-white">
            📢 {adminConfig.globalBanner}
          </div>
        )}

        {activeChat ? (
          <ChatRoomScreen
            dark={dark}
            wallpaper={state.wallpaper}
            activeAccount={activeAccount}
            accounts={accounts}
            chat={activeChat}
            scheduledForChat={scheduledForActiveChat}
            searchSignal={chatSearchSignal}
            draftValue={state.drafts?.[`${activeAccount}:${activeChat.id}`] || ''}
            onDraftChange={handleDraftChange}
            onBack={() => {
              setSelectedChatId(null);
              setShowChatInfo(false);
            }}
            onOpenInfo={() => setShowChatInfo(true)}
            onStartCall={(type) => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              handleStartCall(
                {
                  id: meta.peerId || activeChat.id,
                  name: meta.title,
                  initials: meta.initials,
                  avatarMedia: meta.avatarMedia || null,
                  color: meta.color,
                },
                type
              );
            }}
            onSendMessage={handleSendMessage}
            onScheduleMessage={handleScheduleMessage}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onBulkDeleteMessages={handleBulkDeleteMessages}
            onBulkForwardMessages={(msgs) => setForwardBatch(msgs)}
            onToggleReaction={handleToggleReaction}
            onTogglePinMessage={handleTogglePinMessage}
            onOpenForward={(msg) => setForwardBatch([msg])}
            onOpenPollModal={() => setShowPollModal(true)}
            onVotePoll={handleVotePoll}
            onOpenPremium={() => setShowPremiumModal(true)}
            onClaimPremiumGift={handleClaimPremiumGift}
            onSendPremiumGiftInChat={handleSendPremiumGiftInChat}
            onReportMessage={(msg, chatTitle) =>
              handleReportContent(
                'Báo cáo tin nhắn vi phạm',
                `${msg.senderName} trong "${chatTitle}": ${msg.text || 'Tệp đính kèm'}`
              )
            }
            isPeerBlocked={(() => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              return Boolean(meta.peerId && blockedForCurrent.includes(meta.peerId));
            })()}
            onUnblockPeer={() => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              if (meta.peerId) handleToggleBlockPeer(meta.peerId);
            }}
            onNotify={notify}
          />
        ) : (
          <div className="relative flex min-h-0 flex-1 flex-col">
            {bottomTab === 'chats' && (
              <ChatListScreen
                dark={dark}
                activeAccount={activeAccount}
                accounts={accounts}
                chats={state.chats}
                stories={state.stories || []}
                drafts={state.drafts || {}}
                isSuperAdmin={isSuperAdmin}
                onOpenAdminPanel={() => {
                  refreshAuthoritativeUsers();
                  setShowAdminPanel(true);
                }}
                onSelectChat={(id) => setSelectedChatId(id)}
                onOpenNewGroup={() => setShowNewGroup(true)}
                onOpenSaved={() => setSelectedChatId(`saved-${activeAccount}`)}
                onOpenStory={(idx) => setStoryViewerIdx(idx)}
                onOpenStoryComposer={() => setShowStoryComposer(true)}
                onTogglePinChat={(chatId) =>
                  setState((prev) => ({
                    ...prev,
                    chats: prev.chats.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c)),
                  }))
                }
                onToggleMuteChat={(chatId) =>
                  setState((prev) => ({
                    ...prev,
                    chats: prev.chats.map((c) => (c.id === chatId ? { ...c, muted: !c.muted } : c)),
                  }))
                }
                onToggleArchiveChat={(chatId) => {
                  setState((prev) => ({
                    ...prev,
                    chats: prev.chats.map((c) =>
                      c.id === chatId ? { ...c, archived: !c.archived } : c
                    ),
                  }));
                  notify('📦 Đã cập nhật mục Lưu trữ');
                }}
                onMarkChatUnread={(chatId) =>
                  setState((prev) => ({
                    ...prev,
                    chats: prev.chats.map((c) =>
                      c.id === chatId ? { ...c, markedUnread: !c.markedUnread } : c
                    ),
                  }))
                }
                onDeleteChat={(chatId) => {
                  setState((prev) => ({
                    ...prev,
                    chats: prev.chats.filter((c) => c.id !== chatId),
                  }));
                  notify('🗑️ Đã xóa cuộc trò chuyện');
                }}
              />
            )}

            {bottomTab === 'contacts' && (
              <ContactsTab
                dark={dark}
                activeAccount={activeAccount}
                accounts={accounts}
                onOpenDirectChat={handleOpenDirectChat}
                onStartCall={handleStartCall}
                onOpenAddAccount={() => setAuthMode('add')}
              />
            )}

            {bottomTab === 'calls' && (
              <CallsTab dark={dark} calls={state.calls || []} onStartCall={handleStartCall} />
            )}

            {bottomTab === 'settings' && (
              <SettingsTab
                dark={dark}
                luxTheme={luxTheme}
                activeAccount={activeAccount}
                account={currentAcc}
                isSuperAdmin={isSuperAdmin}
                wallpaper={state.wallpaper || 'luxury'}
                soundEnabled={state.soundEnabled ?? true}
                onToggleTheme={toggleTheme}
                onChangeLuxTheme={(lt) => {
                  setState((prev) => ({ ...prev, luxTheme: lt }));
                  const found = LUXURY_THEMES.find((x) => x.id === lt);
                  notify(`✨ Đã đổi sang Theme ${found?.name || lt}`);
                }}
                onChangeWallpaper={(wp) => {
                  setState((prev) => ({ ...prev, wallpaper: wp }));
                  notify('🎨 Đã đổi hình nền phòng chat');
                }}
                onToggleSound={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
                onUpdateProfile={(accId, patch) => {
                  setState((prev) => ({
                    ...prev,
                    accounts: {
                      ...(prev.accounts || DEFAULT_ACCOUNTS),
                      [accId]: { ...(prev.accounts?.[accId] || DEFAULT_ACCOUNTS[accId]), ...patch },
                    },
                  }));
                  notify('✅ Đã cập nhật hồ sơ & huy hiệu');
                }}
                onOpenSaved={() => {
                  setBottomTab('chats');
                  setSelectedChatId(`saved-${activeAccount}`);
                }}
                onOpenPremium={() => setShowPremiumModal(true)}
                onGiftPremium={handleGiftToOtherAccount}
                onOpenSecurity={() => {
                  refreshServerData();
                  setShowSecuritySheet(true);
                }}
                onOpenLegalSafety={() => setShowLegalSafety(true)}
                onOpenAdminPanel={() => {
                  refreshServerData();
                  setShowAdminPanel(true);
                }}
                onLogout={handleLogout}
                onNotify={notify}
              />
            )}

            {/* Clean Editorial iOS/Telegram Floating Bottom Tab Bar */}
            <div className="pointer-events-none absolute bottom-2 left-3 right-3 z-30">
              <div className="lux-dock pointer-events-auto mx-auto grid max-w-[520px] grid-cols-4 gap-1 rounded-[22px] p-1">
                {[
                  { id: 'chats', label: 'Nhắn tin', icon: MessageCircle, badge: unreadByAccount[activeAccount] },
                  { id: 'contacts', label: 'Danh bạ', icon: Users },
                  { id: 'calls', label: 'Cuộc gọi', icon: Phone },
                  { id: 'settings', label: 'Cài đặt', icon: Settings },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = bottomTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setBottomTab(item.id)}
                      className={`relative flex flex-col items-center gap-0.5 rounded-[18px] py-1.5 text-[10px] font-semibold transition-colors ${
                        active
                          ? ''
                          : dark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                      style={
                        active
                          ? { background: 'var(--lux-accent-soft)', color: 'var(--lux-accent)' }
                          : undefined
                      }
                    >
                      <div className="relative">
                        <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
                        {item.badge > 0 && (
                          <span className="absolute -right-2.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white ring-2 ring-white dark:ring-[#131922]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Modals & Overlays */}
        {showNewGroup && (
          <NewGroupModal
            dark={dark}
            activeAccount={activeAccount}
            accounts={accounts}
            onClose={() => setShowNewGroup(false)}
            onCreate={handleCreateChat}
          />
        )}

        {showPremiumModal && (
          <PremiumModal
            dark={dark}
            account={currentAcc}
            onPurchaseProduct={handlePurchaseProduct}
            onSyncStore={handleSyncStore}
            onDeactivate={handleDeactivatePremium}
            onGiftToOther={handleGiftToOtherAccount}
            onClose={() => setShowPremiumModal(false)}
          />
        )}

        {authMode && (
          <AuthScreen
            dark={dark}
            initialMode={authMode === 'add' ? 'register' : 'login'}
            initialPhone={authMode === 'admin_login' ? '0336196126' : ''}
            canCancel={authMode !== 'logout' && Boolean(activeAccount && getAccountToken(activeAccount))}
            onCancel={() => setAuthMode(null)}
            onServerLoginSuccess={async (accId, loginRes) => {
              setAuthMode(null);
              setPermanentBanInfo(null);
              setActiveTokenAccount(accId);
              ensureE2EEKeyPair(accId)
                .then((kp) => kp?.publicJwk && publishE2EEPublicKeyOnServer(kp.publicJwk).catch(() => {}))
                .catch(() => {});
              try {
                const remote = await fetchRemoteState();
                if (remote?.appState?.version === 7 && Array.isArray(remote.appState.chats)) {
                  skipNextPushRef.current = true;
                  setState((prev) => ({ ...mergeRemoteState(prev, remote.appState), activeAccount: accId }));
                } else {
                  setState((prev) => ({ ...prev, activeAccount: accId }));
                }
              } catch {
                setState((prev) => ({ ...prev, activeAccount: accId }));
              }
              setBottomTab('chats');
              if (loginRes?.securityAlert) {
                setServerData((prev) => ({
                  ...prev,
                  securityAlerts: [
                    loginRes.securityAlert,
                    ...(prev.securityAlerts || []).filter((a) => a.id !== loginRes.securityAlert.id),
                  ],
                }));
              }
              await runIntegrityCheckNow();
              refreshServerData();
            }}
            onServerRegisterSuccess={handleServerRegisterSuccess}
            onNotify={notify}
          />
        )}

        {storyViewerIdx !== null && (
          <StoryViewer
            stories={state.stories || []}
            initialIndex={storyViewerIdx}
            activeAccount={activeAccount}
            isSuperAdmin={isSuperAdmin}
            onMarkViewed={handleMarkStoryViewed}
            onDeleteStory={handleDeleteStory}
            onClose={() => setStoryViewerIdx(null)}
          />
        )}

        {showStoryComposer && (
          <StoryComposerModal
            onPublish={handlePublishStory}
            onClose={() => setShowStoryComposer(false)}
            onNotify={notify}
          />
        )}

        {forwardBatch && (
          <ForwardModal
            dark={dark}
            chats={state.chats}
            activeAccount={activeAccount}
            accounts={accounts}
            message={
              forwardBatch.length === 1
                ? forwardBatch[0]
                : { text: `${forwardBatch.length} tin nhắn đã chọn` }
            }
            onSelectTarget={handleForwardBatchToChat}
            onClose={() => setForwardBatch(null)}
          />
        )}

        {showPollModal && activeChat && (
          <PollModal
            dark={dark}
            onCreate={(poll) => {
              handleSendMessage(activeChat.id, { text: '', poll });
              setShowPollModal(false);
            }}
            onClose={() => setShowPollModal(false)}
          />
        )}

        {showChatInfo && activeChat && (
          <ChatInfoSheet
            dark={dark}
            chat={activeChat}
            activeAccount={activeAccount}
            accounts={accounts}
            onClose={() => setShowChatInfo(false)}
            onToggleMute={() =>
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) => (c.id === activeChat.id ? { ...c, muted: !c.muted } : c)),
              }))
            }
            onClearHistory={() => {
              setState((prev) => ({
                ...prev,
                chats: prev.chats.map((c) =>
                  c.id === activeChat.id ? { ...c, messages: [], pinnedMessageId: null } : c
                ),
              }));
              notify('🧹 Đã xóa lịch sử trò chuyện');
            }}
            onStartCall={(type) => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              setShowChatInfo(false);
              handleStartCall(
                {
                  id: meta.peerId || activeChat.id,
                  name: meta.title,
                  initials: meta.initials,
                  avatarMedia: meta.avatarMedia || null,
                  color: meta.color,
                },
                type
              );
            }}
            onSearchInChat={() => setChatSearchSignal((n) => n + 1)}
            isBlocked={(() => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              return Boolean(meta.peerId && blockedForCurrent.includes(meta.peerId));
            })()}
            onToggleBlock={() => {
              const meta = resolveChatMeta(activeChat, activeAccount, accounts);
              if (meta.peerId) handleToggleBlockPeer(meta.peerId);
            }}
            onReportChat={(title) =>
              handleReportContent('Báo cáo người dùng / đoạn chat', `Báo cáo cuộc trò chuyện "${title}"`)
            }
          />
        )}

        {activeCall && (
          <CallOverlay
            call={activeCall}
            soundEnabled={state.soundEnabled ?? true}
            registerSignalListener={registerCallSignalListener}
            onEnd={handleEndCall}
          />
        )}

        {showLegalSafety && (
          <LegalSafetySheet
            dark={dark}
            account={currentAcc}
            accounts={accounts}
            blockedIds={blockedForCurrent}
            reports={state.safetyReports || []}
            onUnblockUser={(uid) => handleToggleBlockPeer(uid)}
            onDeleteOwnAccount={handleDeleteOwnAccount}
            onClose={() => setShowLegalSafety(false)}
          />
        )}

        {showSecuritySheet && (
          <SecuritySheet
            dark={dark}
            accountPhone={currentAcc?.phone || ''}
            isAdmin={isSuperAdmin}
            passcode={state.passcode || null}
            sessions={serverData.sessions || []}
            securityAlerts={serverData.securityAlerts || []}
            blockedDevices={serverData.blockedDevices || []}
            onSetPasscode={(pin) => {
              setState((prev) => ({ ...prev, passcode: pin }));
              logAudit(currentAcc.name, pin ? 'PIN_ENABLED' : 'PIN_DISABLED', pin ? 'Đã bật khóa mã PIN 4 số' : 'Đã tắt mã PIN');
              notify(pin ? '🔒 Đã lưu mã PIN khóa ứng dụng' : '🔓 Đã tắt mã PIN');
            }}
            onLockNow={() => {
              setShowSecuritySheet(false);
              setIsLocked(true);
            }}
            onChangePassword={handleChangeStrongPassword}
            onRespondAlert={handleRespondSecurityAlert}
            onUnblockDevice={handleUnblockDevice}
            onRevokeSession={async (sessId) => {
              try {
                const res = await revokeServerSession(sessId);
                setServerData((prev) => ({ ...prev, sessions: res.sessions }));
                notify('Đã đăng xuất thiết bị từ xa');
              } catch {
                setServerData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.filter((s) => s.id !== sessId),
                }));
              }
            }}
            onClose={() => setShowSecuritySheet(false)}
          />
        )}

        {!authMode && isLocked && state.passcode && (
          <PasscodeOverlay
            expectedPin={state.passcode}
            onUnlock={() => {
              setIsLocked(false);
              notify('🔓 Đã mở khóa VNCHAT');
            }}
          />
        )}

        {showAdminPanel && isSuperAdmin && (
          <AdminPanelSheet
            dark={dark}
            accounts={accounts}
            chats={state.chats}
            adminConfig={adminConfig}
            health={health}
            integrity={serverData.integrity}
            webhookSecretPreview={serverData.webhookSecretPreview}
            sessions={serverData.sessions || []}
            backups={serverData.backups || []}
            iapReceipts={serverData.iapReceipts || []}
            mailbox={serverData.mailbox || []}
            auditLogs={serverData.auditLogs || []}
            onClose={() => setShowAdminPanel(false)}
            onUpdateAdminConfig={handleUpdateAdminConfig}
            onTestSmtp={handleAdminTestSmtp}
            onUpdateBillingConfig={handleAdminUpdateBillingConfig}
            onToggleEmergencyLockdown={async (enabled) => {
              try {
                const res = await adminToggleEmergencyLockdownOnServer(enabled);
                setState((prev) => ({
                  ...prev,
                  adminConfig: { ...(prev.adminConfig || {}), emergencyLockdown: res.emergencyLockdown },
                }));
                setServerData((prev) => ({ ...prev, sessions: res.sessions || prev.sessions }));
                notify(
                  res.emergencyLockdown
                    ? '🚨 ĐÃ KHÓA APP KHẨN CẤP! Mọi kết nối ngoài Admin đã bị ngắt.'
                    : '🔓 Đã mở khóa App hoạt động bình thường trở lại!'
                );
                refreshServerData();
              } catch (err) {
                notify(`🚫 ${err.message}`);
              }
            }}
            onCreateBackup={async () => {
              try {
                const res = await adminCreateBackupOnServer();
                setServerData((prev) => ({ ...prev, backups: res.backups || prev.backups }));
                notify(`💾 Đã sao lưu DB mã hóa AES-256-GCM (${res.backup?.backupId})`);
              } catch (err) {
                notify(`🚫 ${err.message}`);
              }
            }}
            onRestoreBackup={async (backupId) => {
              try {
                const res = await adminRestoreBackupOnServer(backupId);
                if (res.appState) {
                  skipNextPushRef.current = true;
                  setState({ ...res.appState, activeAccount: 'ADMIN' });
                }
                setServerData((prev) => ({ ...prev, backups: res.backups || prev.backups }));
                notify(`⚡ Đã khôi phục toàn bộ DB từ ${backupId} trong ${res.elapsedMs}ms!`);
                refreshServerData();
              } catch (err) {
                notify(`🚫 ${err.message}`);
              }
            }}
            onAdminSendTestOtp={async ({ to }) => {
              try {
                const res = await adminSendInviteOtpOnServer(to);
                setServerData((prev) => ({ ...prev, mailbox: res.mailbox || prev.mailbox }));
                notify(`✅ Server đã tự động gửi Email mã mời qua Gmail SMTP tới ${to}!`);
              } catch (err) {
                notify(`🚫 ${err.message}`);
              }
            }}
            onAdminUpdateUser={handleAdminUpdateUser}
            onAdminCreateUser={handleAdminCreateUser}
            onAdminDeleteUser={handleAdminDeleteUser}
            onBroadcastAll={handleBroadcastAll}
            onAdminDeleteMessage={(chatId, msgId) => {
              handleDeleteMessage(chatId, msgId);
              logAudit(currentAcc.name, 'ADMIN_MOD_DELETE', `Xóa tin nhắn vi phạm ${msgId}`);
              notify('🗑️ Đã xóa tin nhắn vi phạm');
            }}
            onRevokeSession={async (sessId) => {
              try {
                const res = await revokeServerSession(sessId);
                setServerData((prev) => ({ ...prev, sessions: res.sessions }));
              } catch {
                setServerData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.filter((s) => s.id !== sessId),
                }));
              }
              notify('🛡️ Đã thu hồi phiên thiết bị');
            }}
            onRevokeAllSessions={async () => {
              try {
                const res = await revokeAllServerSessions();
                setServerData((prev) => ({ ...prev, sessions: res.sessions || [] }));
              } catch {
                setServerData((prev) => ({ ...prev, sessions: [] }));
              }
              notify('🚨 Đã đuổi toàn bộ thiết bị khác!');
            }}
            onRefreshUsers={refreshAuthoritativeUsers}
            onExportFullDb={handleExportChatJson}
          />
        )}

        {/* 🚨 PERMANENT TAMPER / FILE-MODIFICATION ACCOUNT BAN SCREEN (Highest Priority!) */}
        {(permanentBanInfo || (isAuthenticated && currentAcc?.permanentBan && !isSuperAdmin)) && (
          <div className="absolute inset-0 z-[85] flex flex-col items-center justify-center bg-gradient-to-b from-red-950 via-[#190407] to-black px-6 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-600/30 text-rose-400 ring-2 ring-rose-500">
              <ShieldAlert className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-[19px] font-black uppercase tracking-tight text-rose-400">
              Tài khoản bị khóa vĩnh viễn
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-200">
              {permanentBanInfo?.reason ||
                currentAcc?.bannedReason ||
                'Hệ thống phát hiện hành vi chỉnh sửa file ứng dụng hoặc giả mạo dữ liệu thanh toán.'}
            </p>
            <p className="mt-2 text-[11px] text-rose-300/90">
              Toàn bộ phiên đăng nhập và thiết bị vi phạm đã bị khóa vĩnh viễn trên Server VNCHAT.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 rounded-2xl bg-white/15 px-5 py-2.5 text-[13px] font-extrabold text-white ring-1 ring-white/25 hover:bg-white/25"
            >
              Đăng xuất khỏi tài khoản bị khóa
            </button>
          </div>
        )}

        {/* Banned Account Lock Screen */}
        {isAuthenticated && currentAcc?.banned && !currentAcc?.permanentBan && !isSuperAdmin && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-rose-950 via-[#12090d] to-black px-6 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-500">
              <Ban className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold text-rose-400">Tài khoản đã bị khóa</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">
              Tài khoản <strong>{currentAcc.name}</strong> đã bị khóa bởi Super Admin.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 rounded-2xl bg-amber-500 px-5 py-2.5 text-[13px] font-extrabold text-white shadow"
            >
              Đăng xuất / Đổi tài khoản
            </button>
          </div>
        )}

        {/* 🚨 EMERGENCY APP KILL SWITCH LOCKDOWN SCREEN (Blocks all non-Admin users immediately!) */}
        {isAuthenticated && adminConfig.emergencyLockdown && !isSuperAdmin && (
          <div className="absolute inset-0 z-[55] flex flex-col items-center justify-center bg-gradient-to-b from-red-950 via-[#1a0508] to-black px-6 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-600/25 text-rose-400 ring-2 ring-rose-500/50">
              <ShieldAlert className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-[19px] font-black uppercase tracking-tight text-rose-400">
              🚨 App Đã Bị Khóa Khẩn Cấp
            </h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">
              {adminConfig.emergencyReason ||
                'Super Admin đã kích hoạt nút Khóa App khẩn cấp để ngăn chặn tấn công. Toàn bộ tính năng và kết nối đều đã dừng.'}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-600 px-5 py-2.5 text-[13px] font-extrabold text-white shadow-lg"
            >
              Đăng xuất để Super Admin xác thực 2FA
            </button>
          </div>
        )}

        {/* Global Maintenance Lock Screen */}
        {isAuthenticated && adminConfig.maintenanceMode && !isSuperAdmin && !currentAcc?.banned && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-[#0e1621] to-black px-6 text-center text-white">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Wrench className="h-9 w-9" />
            </div>
            <h2 className="mt-4 text-[19px] font-extrabold text-amber-400">Hệ thống đang bảo trì</h2>
            <p className="mt-2 text-[12.5px] leading-relaxed text-slate-300">
              Super Admin đang bật chế độ bảo trì toàn hệ thống. Vui lòng quay lại sau!
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-5 rounded-2xl bg-amber-500 px-5 py-2.5 text-[13px] font-extrabold text-white shadow"
            >
              Đăng xuất
            </button>
          </div>
        )}
        {/* Real-Time New-Device Login Security Alert Modal (Server-Signed) */}
        {pendingDeviceAlert && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div
              className={`w-full max-w-[330px] overflow-hidden rounded-3xl border shadow-2xl ${
                dark
                  ? 'border-rose-500/45 bg-[#14172b] text-white'
                  : 'border-rose-200 bg-white text-slate-900'
              }`}
            >
              <div className="bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 px-4 py-3.5 text-white">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                    <ShieldAlert className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-wider text-rose-100">
                      Cảnh báo bảo mật Server
                    </div>
                    <div className="text-[14px] font-extrabold leading-tight">
                      Phát hiện thiết bị lạ đăng nhập!
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4">
                <p className="text-[13.5px] font-extrabold leading-snug text-rose-500">
                  “{pendingDeviceAlert.message}”
                </p>

                <div
                  className={`mt-3 space-y-1.5 rounded-2xl p-3 text-[11.5px] ${
                    dark ? 'bg-[#0b0d1a] text-slate-300' : 'bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Thiết bị:</span>
                    <strong className="truncate text-right">{pendingDeviceAlert.deviceName}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Vị trí / IP:</span>
                    <strong className="truncate text-right">
                      {pendingDeviceAlert.location} · {pendingDeviceAlert.ip}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Thời gian:</span>
                    <strong>{formatTime(pendingDeviceAlert.createdAt)}</strong>
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={alertBusy}
                    onClick={() => handleRespondSecurityAlert(pendingDeviceAlert.id, 'lock')}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 py-3 text-[13.5px] font-black text-white shadow-lg transition hover:opacity-95 disabled:opacity-50"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    <span>{alertBusy ? 'Đang khóa trên Server...' : 'Khóa thiết bị lạ ngay'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={alertBusy}
                    onClick={() => handleRespondSecurityAlert(pendingDeviceAlert.id, 'trust')}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-[12.5px] font-bold transition disabled:opacity-50 ${
                      dark
                        ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Đúng là tôi (Tin cậy thiết bị này)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </IPhoneFrame>
    </div>
  );
}
