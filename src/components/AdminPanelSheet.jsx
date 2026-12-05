// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\AdminPanelSheet.jsx
// JavaScript (JSX) / src/components/AdminPanelSheet.jsx / Browser / VNCHAT Production v9 Super Admin Panel (Auto Gmail SMTP · App Store/CH Play Sync · SHA-256 Anti-Tamper)
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Ban,
  CheckCircle2,
  ChevronLeft,
  Coins,
  Crown,
  Database,
  Download,
  Eye,
  Filter,
  KeyRound,
  Mail,
  Megaphone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { formatTime } from '../utils/storage';
import { AccountBadgeCluster, ANIMATED_BADGE_LIBRARY } from './AnimatedBadges';
import { AvatarMedia, getVisibleAvatarMedia } from './AvatarMedia';

export default function AdminPanelSheet({
  dark,
  accounts,
  chats,
  adminConfig,
  health,
  integrity,
  webhookSecretPreview,
  sessions,
  backups = [],
  iapReceipts = [],
  mailbox,
  auditLogs,
  onClose,
  onUpdateAdminConfig,
  onTestSmtp,
  onUpdateBillingConfig,
  onToggleEmergencyLockdown,
  onCreateBackup,
  onRestoreBackup,
  onAdminSendTestOtp,
  onAdminUpdateUser,
  onAdminCreateUser,
  onAdminDeleteUser,
  onBroadcastAll,
  onAdminDeleteMessage,
  onRevokeSession,
  onRevokeAllSessions,
  onRefreshUsers,
  onExportFullDb,
}) {
  const [tab, setTab] = useState('dashboard'); // dashboard | users | broadcast | security
  const [userSearch, setUserSearch] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState('Member');

  const [broadcastText, setBroadcastText] = useState('');
  const [bannerInput, setBannerInput] = useState(adminConfig?.globalBanner || '');
  const [newWord, setNewWord] = useState('');
  const [msgSearch, setMsgSearch] = useState('');
  const [editingPassId, setEditingPassId] = useState(null);
  const [tempPass, setTempPass] = useState('');

  // Auto Gmail SMTP config
  const [ownerAdminEmailInput, setOwnerAdminEmailInput] = useState(adminConfig?.ownerAdminEmail || '');
  const [senderEmailInput, setSenderEmailInput] = useState(adminConfig?.senderEmail || '');
  const [senderAppPassInput, setSenderAppPassInput] = useState('');
  const [inviteTargetEmail, setInviteTargetEmail] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [smtpFeedback, setSmtpFeedback] = useState(null); // { ok: boolean, text: string }

  const cleanAppPassDraft = senderAppPassInput.replace(/\s+/g, '');
  const draftLooksLikeAuthenticator = cleanAppPassDraft.length === 32 && /[2-7]/.test(cleanAppPassDraft);
  const draftValidAppPass =
    cleanAppPassDraft.length === 0 ||
    /^[a-zA-Z]{16}$/.test(cleanAppPassDraft) ||
    (cleanAppPassDraft.length === 32 &&
      cleanAppPassDraft.slice(0, 16).toLowerCase() === cleanAppPassDraft.slice(16).toLowerCase() &&
      /^[a-zA-Z]{16}$/.test(cleanAppPassDraft.slice(0, 16)));

  // Official App Store / CH Play / RevenueCat Billing API config
  const [rcSecretInput, setRcSecretInput] = useState('');
  const [appleSecretInput, setAppleSecretInput] = useState('');
  const [gpTokenInput, setGpTokenInput] = useState('');
  const [webhookSecretInput, setWebhookSecretInput] = useState('');
  const [savingBilling, setSavingBilling] = useState(false);

  useEffect(() => {
    setOwnerAdminEmailInput(adminConfig?.ownerAdminEmail || '');
    setSenderEmailInput(adminConfig?.senderEmail || '');
    setBannerInput(adminConfig?.globalBanner || '');
  }, [adminConfig?.ownerAdminEmail, adminConfig?.senderEmail, adminConfig?.globalBanner]);

  useEffect(() => {
    if (tab === 'users') {
      onRefreshUsers?.();
    }
  }, [tab, onRefreshUsers]);

  const usersList = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return Object.values(accounts || {}).filter((u) => {
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, userSearch]);

  const allMessages = useMemo(() => {
    const q = msgSearch.trim().toLowerCase();
    const flat = [];
    (chats || []).forEach((chat) => {
      (chat.messages || []).forEach((m) => {
        const isE2EE = Boolean(m.isE2EE || m.e2ee);
        const content = isE2EE
          ? `🔒 [E2EE End-to-End — Chủ App & Server KHÔNG THỂ ĐỌC] ${(m.e2ee?.ciphertext || '').slice(0, 26)}...`
          : m.text || m.poll?.question || m.file?.name || (m.image ? '🖼️ Ảnh' : m.voice ? '🎤 Voice' : '');
        if (q && !content.toLowerCase().includes(q) && !(m.senderName || '').toLowerCase().includes(q)) {
          return;
        }
        flat.push({
          ...m,
          isE2EE,
          chatId: chat.id,
          chatTitle: chat.title || chat.contactName || 'Đoạn chat riêng',
          preview: content || 'Tin nhắn đa phương tiện',
        });
      });
    });
    return flat.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 40);
  }, [chats, msgSearch]);

  const totalMessagesCount = useMemo(
    () => (chats || []).reduce((sum, c) => sum + (c.messages?.length || 0), 0),
    [chats]
  );
  const bannedCount = useMemo(
    () => Object.values(accounts || {}).filter((u) => u.banned).length,
    [accounts]
  );
  const premiumCount = useMemo(
    () => Object.values(accounts || {}).filter((u) => u.premium).length,
    [accounts]
  );

  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim() || !newUserPhone.trim()) return;
    const ok = await onAdminCreateUser({
      name: newUserName.trim(),
      email: newUserEmail.trim(),
      phone: newUserPhone.trim(),
      password: newUserPass.trim() || 'Vnchat@2026!',
      role: newUserRole,
    });
    if (ok !== false) {
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPhone('');
      setNewUserPass('');
      setShowCreateUser(false);
    }
  };

  const handleAddBannedWord = (e) => {
    e.preventDefault();
    const w = newWord.trim().toLowerCase();
    if (!w) return;
    const current = adminConfig?.bannedWords || [];
    if (!current.includes(w)) {
      onUpdateAdminConfig({ bannedWords: [...current, w] });
    }
    setNewWord('');
  };

  return (
    <div
      className={`lux-bg absolute inset-0 z-50 flex flex-col transition-colors duration-300 ${
        dark ? 'text-white' : 'text-slate-900'
      }`}
    >
      {/* Golden Super Admin Header */}
      <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 px-2.5 py-2.5 text-white shadow-md">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-0.5 rounded-full bg-black/20 px-2 py-1 text-[12.5px] font-bold"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Thoát</span>
        </button>
        <div className="flex items-center gap-1.5 text-[14px] font-extrabold tracking-tight">
          <Crown className="h-4 w-4 fill-yellow-200 text-yellow-200" />
          <span>SUPER ADMIN PANEL</span>
        </div>
        <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-bold">
          0336196126
        </span>
      </div>

      {/* 4 Admin Navigation Tabs */}
      <div
        className={`grid shrink-0 grid-cols-4 gap-1 border-b p-1.5 text-[11px] font-bold ${
          dark ? 'border-slate-800 bg-[#141d28]' : 'border-slate-200 bg-white'
        }`}
      >
        {[
          { id: 'dashboard', label: 'Hệ thống', icon: Activity },
          { id: 'users', label: `User (${Object.keys(accounts || {}).length})`, icon: Users },
          { id: 'broadcast', label: 'Kiểm duyệt', icon: Megaphone },
          { id: 'security', label: 'Bảo mật', icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition ${
                active
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="tele-scroll flex-1 overflow-y-auto p-3">
        {/* TAB 1: SYSTEM DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-3">
            {/* 🚨 EMERGENCY APP KILL SWITCH ("Khóa app khẩn cấp") */}
            <div
              className={`rounded-2xl border p-3.5 shadow-md ${
                adminConfig?.emergencyLockdown
                  ? 'border-rose-500 bg-rose-950/90 text-white'
                  : dark
                  ? 'border-rose-500/40 bg-[#1b121a]'
                  : 'border-rose-200 bg-rose-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-rose-500" />
                  <div>
                    <div className="text-[13px] font-black uppercase text-rose-500">
                      {adminConfig?.emergencyLockdown ? '🚨 APP ĐANG BỊ KHÓA KHẨN CẤP' : 'Nút Khóa App Khẩn Cấp'}
                    </div>
                    <div className="text-[10.5px] opacity-80">
                      {adminConfig?.emergencyLockdown
                        ? 'Đã dừng toàn bộ hệ thống & ngắt kết nối bên ngoài. Chỉ 2 Super Admin (0336196126 & 0392008061) được quyền truy cập mở khóa.'
                        : 'Tự động Khóa Hệ Thống & gửi Email cảnh báo về 2 Super Admin (0336196126 & 0392008061) nếu phát hiện sửa app hoặc bên ngoài can thiệp quyền.'}
                    </div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleEmergencyLockdown?.(!adminConfig?.emergencyLockdown)}
                className={`mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[12.5px] font-black text-white shadow-lg transition active:scale-[0.98] ${
                  adminConfig?.emergencyLockdown
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600'
                    : 'bg-gradient-to-r from-rose-600 via-red-600 to-amber-600'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                <span>
                  {adminConfig?.emergencyLockdown
                    ? '🔓 MỞ KHÓA APP KHẨN CẤP (HOẠT ĐỘNG LẠI)'
                    : '🚨 KHÓA APP KHẨN CẤP NGAY LẬP TỨC'}
                </span>
              </button>
            </div>

            {/* Server Health Hero */}
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 p-3.5 text-white shadow-lg ring-1 ring-amber-500/30">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  👑 Chủ sở hữu duy nhất (Mật khẩu dài + OTP)
                </span>
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  {health?.status || 'ONLINE'}
                </span>
              </div>
              <div className="mt-1.5 text-[16px] font-extrabold">VNCHAT Chính Thức v9 Zero-Trust</div>
              <div className="mt-1 text-[11px] text-slate-300">
                Uptime: {health?.uptimeSec ?? 0}s · DB: {health?.dbSizeKb ?? 0} KB · Backup 6h:{' '}
                {backups.length} bản mã hóa · Demo: ĐÃ XÓA
              </div>
            </div>

            {/* SHA-256 App File Integrity Anti-Tamper Watchdog */}
            <div
              className={`rounded-2xl border p-3.5 ${
                (integrity?.ok ?? health?.integrity?.filesIntact ?? true)
                  ? dark
                    ? 'border-emerald-500/35 bg-[#111d24]'
                    : 'border-emerald-200 bg-emerald-50/70'
                  : 'border-rose-500 bg-rose-950/80 text-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-emerald-500">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Khiên Toàn Vẹn File App (SHA-256)</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                    (integrity?.ok ?? health?.integrity?.filesIntact ?? true)
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {(integrity?.ok ?? health?.integrity?.filesIntact ?? true) ? 'NGUYÊN VẸN 100%' : 'BỊ SỬA FILE!'}
                </span>
              </div>
              <div className="mt-1.5 text-[11px] opacity-85">
                Build: <strong className="font-mono">{integrity?.buildId || health?.integrity?.buildId || 'chưa build'}</strong>{' '}
                · Giám sát <strong>{integrity?.fileCount ?? health?.integrity?.fileCount ?? 0}</strong> file phát hành
              </div>
              {(integrity?.bundleSha256 || health?.integrity?.bundleSha256) && (
                <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                  SHA-256: {(integrity?.bundleSha256 || health?.integrity?.bundleSha256 || '').slice(0, 42)}...
                </div>
              )}
              <div className="mt-1 text-[10.5px] text-rose-400">
                Mọi hành vi chỉnh sửa file App, sửa mã JS/HTML hoặc giả mạo dữ liệu sẽ tự động <strong>KHÓA TÀI KHOẢN & THIẾT BỊ VĨNH VIỄN</strong>.
              </div>
            </div>

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Tổng người dùng', value: Object.keys(accounts || {}).length, color: 'text-sky-500' },
                { label: 'Tổng tin nhắn', value: totalMessagesCount, color: 'text-emerald-500' },
                { label: 'Tài khoản Premium', value: premiumCount, color: 'text-fuchsia-500' },
                { label: 'Đang bị khóa (Ban)', value: bannedCount, color: 'text-rose-500' },
              ].map((k) => (
                <div
                  key={k.label}
                  className={`rounded-2xl p-3 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}
                >
                  <div className={`text-[20px] font-extrabold ${k.color}`}>{k.value}</div>
                  <div className="text-[11px] text-slate-400">{k.label}</div>
                </div>
              ))}
            </div>

            {/* System Switches */}
            <div
              className={`divide-y rounded-2xl px-3.5 ${
                dark ? 'divide-slate-800 bg-[#17212b]' : 'divide-slate-100 bg-white shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-2.5">
                  <Wrench className="h-4 w-4 text-amber-500" />
                  <div>
                    <div className="text-[13px] font-bold">Chế độ Bảo trì toàn hệ thống</div>
                    <div className="text-[10.5px] text-slate-400">
                      Khóa truy cập user thường (Admin vẫn dùng bình thường)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdminConfig({ maintenanceMode: !adminConfig?.maintenanceMode })
                  }
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    adminConfig?.maintenanceMode
                      ? 'bg-rose-500 text-white'
                      : dark
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {adminConfig?.maintenanceMode ? 'ĐANG BẬT' : 'TẮT'}
                </button>
              </div>

              <div className="flex items-center justify-between py-3">
                <div className="flex items-center gap-2.5">
                  <UserPlus className="h-4 w-4 text-sky-500" />
                  <div>
                    <div className="text-[13px] font-bold">Cho phép đăng ký tài khoản mới</div>
                    <div className="text-[10.5px] text-slate-400">Tắt để khóa đăng ký từ bên ngoài</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdminConfig({ allowSignup: !(adminConfig?.allowSignup ?? true) })
                  }
                  className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                    (adminConfig?.allowSignup ?? true)
                      ? 'bg-emerald-500 text-white'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {(adminConfig?.allowSignup ?? true) ? 'MỞ' : 'KHÓA'}
                </button>
              </div>
            </div>

            {/* Admin Auto-Send OTP Email Configuration (Official Gmail SMTP Only — Zero Demo!) */}
            <div className={`rounded-2xl border border-amber-500/35 p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-amber-500">
                  <Mail className="h-4 w-4" />
                  <span>Admin gắn Auto gửi mã OTP qua Email</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                    adminConfig?.smtpPasswordValid
                      ? 'bg-emerald-500/20 text-emerald-500'
                      : adminConfig?.hasSmtpPassword
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-rose-500/20 text-rose-500'
                  }`}
                >
                  {adminConfig?.smtpPasswordValid
                    ? 'SMTP ĐANG BẬT ✓'
                    : adminConfig?.hasSmtpPassword
                    ? 'CẦN ĐỔI APP PASSWORD!'
                    : 'CHƯA GẮN SMTP'}
                </span>
              </div>

              {adminConfig?.smtpPasswordIssue && (
                <div className="mb-2.5 flex items-start gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/12 px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-rose-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{adminConfig.smtpPasswordIssue}</span>
                </div>
              )}

              <div className="space-y-2">
                <div>
                  <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-400">
                    Email nhận OTP 2FA của Chủ sở hữu Admin
                  </label>
                  <input
                    type="email"
                    value={ownerAdminEmailInput}
                    onChange={(e) => setOwnerAdminEmailInput(e.target.value)}
                    placeholder="vd: chuapp.vnchat@gmail.com"
                    className={`w-full rounded-xl px-3 py-2 text-[12.5px] font-medium outline-none ${
                      dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[10.5px] font-semibold text-slate-400">
                    Gmail gửi mã tự động (SMTP Sender)
                  </label>
                  <input
                    type="email"
                    value={senderEmailInput}
                    onChange={(e) => setSenderEmailInput(e.target.value)}
                    placeholder="vd: vnchat.noreply@gmail.com"
                    className={`w-full rounded-xl px-3 py-2 text-[12.5px] font-medium outline-none ${
                      dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <div className="mb-0.5 flex items-center justify-between gap-2">
                    <label className="block text-[10.5px] font-semibold text-slate-400">
                      Gmail App Password (đúng 16 chữ cái từ{' '}
                      <a
                        href="https://myaccount.google.com/apppasswords"
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 underline"
                      >
                        myaccount.google.com/apppasswords
                      </a>
                      )
                    </label>
                    {cleanAppPassDraft.length > 0 && (
                      <span
                        className={`shrink-0 text-[10px] font-bold ${
                          draftValidAppPass ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {cleanAppPassDraft.length}/16
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={senderAppPassInput}
                    onChange={(e) => {
                      setSenderAppPassInput(e.target.value);
                      setSmtpFeedback(null);
                    }}
                    placeholder={
                      adminConfig?.smtpPasswordValid
                        ? 'Đã lưu & xác thực SMTP ✓ (chỉ nhập nếu muốn đổi)'
                        : 'xxxx xxxx xxxx xxxx (16 chữ cái a-z)'
                    }
                    className={`w-full rounded-xl px-3 py-2 text-[12.5px] outline-none ${
                      dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  />
                  {cleanAppPassDraft.length > 0 && !draftValidAppPass && (
                    <div className="mt-1 text-[10.5px] font-semibold text-rose-400">
                      {draftLooksLikeAuthenticator
                        ? '⚠️ Đây là Mã khóa 2FA Authenticator (32 ký tự có số), KHÔNG phải Gmail App Password! Vào myaccount.google.com/apppasswords lấy mã 16 chữ cái.'
                        : '⚠️ App Password Gmail luôn gồm đúng 16 chữ cái (xxxx xxxx xxxx xxxx), không có số và không phải mật khẩu Gmail thường.'}
                    </div>
                  )}
                </div>

                {smtpFeedback && (
                  <div
                    className={`flex items-start gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold leading-relaxed ${
                      smtpFeedback.ok
                        ? 'border border-emerald-500/35 bg-emerald-500/12 text-emerald-400'
                        : 'border border-rose-500/35 bg-rose-500/12 text-rose-400'
                    }`}
                  >
                    {smtpFeedback.ok ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{smtpFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={savingSmtp}
                    onClick={async () => {
                      setSavingSmtp(true);
                      setSmtpFeedback(null);
                      const res = await onUpdateAdminConfig({
                        ownerAdminEmail: ownerAdminEmailInput.trim(),
                        senderEmail: senderEmailInput.trim(),
                        ...(senderAppPassInput.trim()
                          ? { senderAppPassword: senderAppPassInput.trim() }
                          : {}),
                      });
                      if (res?.ok !== false) {
                        setSenderAppPassInput('');
                        setSmtpFeedback({
                          ok: true,
                          text: res?.message || '✅ Đã xác thực & lưu Gmail SMTP thành công!',
                        });
                      } else {
                        setSmtpFeedback({
                          ok: false,
                          text: res?.error || 'Không thể lưu cấu hình Gmail SMTP!',
                        });
                      }
                      setSavingSmtp(false);
                    }}
                    className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2 text-[11.5px] font-extrabold text-white shadow disabled:opacity-50"
                  >
                    {savingSmtp ? 'Đang xác thực...' : '💾 Lưu & Test SMTP'}
                  </button>
                  <button
                    type="button"
                    disabled={testingSmtp || !adminConfig?.hasSmtpPassword}
                    onClick={async () => {
                      setTestingSmtp(true);
                      setSmtpFeedback(null);
                      const res = await onTestSmtp?.({
                        to: inviteTargetEmail.trim() || ownerAdminEmailInput.trim() || senderEmailInput.trim(),
                      });
                      if (res?.ok) {
                        setSmtpFeedback({
                          ok: true,
                          text: res.message || '✅ Gửi Email thử nghiệm thành công!',
                        });
                      } else if (res?.error) {
                        setSmtpFeedback({ ok: false, text: res.error });
                      }
                      setTestingSmtp(false);
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-[11.5px] font-extrabold text-white shadow disabled:opacity-45"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{testingSmtp ? 'Đang gửi...' : 'Test gửi Email thật'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Auto-Send Invite OTP to any target Email */}
              <div className="mt-3 border-t pt-2.5 dark:border-slate-800">
                <div className="mb-1 text-[11px] font-bold text-[#3390ec]">
                  Gửi mã mời xác nhận qua Gmail SMTP tới người dùng:
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="email"
                    value={inviteTargetEmail}
                    onChange={(e) => setInviteTargetEmail(e.target.value)}
                    placeholder="nguoinhan@gmail.com"
                    className={`flex-1 rounded-xl px-2.5 py-1.5 text-[12px] outline-none ${
                      dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                    }`}
                  />
                  <button
                    type="button"
                    disabled={!inviteTargetEmail.trim() || sendingInvite || !adminConfig?.hasSmtpPassword}
                    onClick={async () => {
                      setSendingInvite(true);
                      await onAdminSendTestOtp({ to: inviteTargetEmail.trim() });
                      setSendingInvite(false);
                      setInviteTargetEmail('');
                    }}
                    className="rounded-xl bg-[#3390ec] px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-40"
                  >
                    {sendingInvite ? 'Đang gửi...' : 'Gửi mã'}
                  </button>
                </div>

                {(mailbox || []).length > 0 && (
                  <div className="mt-2 max-h-[96px] space-y-1 overflow-y-auto">
                    {(mailbox || []).slice(0, 5).map((m) => (
                      <div
                        key={m.id}
                        className={`flex items-center justify-between rounded-lg px-2 py-1 text-[10.5px] ${
                          dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                        }`}
                      >
                        <span className="truncate">
                          <strong>{m.to}</strong> · {formatTime(m.sentAt)}
                        </span>
                        <span className={m.mode === 'smtp' ? 'font-bold text-emerald-500' : 'text-amber-400'}>
                          {m.mode === 'smtp' ? 'Gmail SMTP ✓' : 'Console Init'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Official Auto Server App Store / Google Play / RevenueCat Billing Config */}
            <div className={`rounded-2xl border border-indigo-500/35 p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-indigo-400">
                  <Smartphone className="h-4 w-4" />
                  <span>Auto Server Nạp Tiền · App Store & CH Play</span>
                </div>
                <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[9.5px] font-bold text-indigo-400">
                  S2S LIVE
                </span>
              </div>

              <div className="mb-2.5 flex flex-wrap gap-1.5 text-[10px] font-bold">
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    adminConfig?.hasRevenueCatKey ? 'bg-emerald-500/20 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                  }`}
                >
                  RevenueCat: {adminConfig?.hasRevenueCatKey ? 'ĐÃ GẮN ✓' : 'Chưa gắn'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    adminConfig?.hasAppleSecret ? 'bg-emerald-500/20 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                  }`}
                >
                  Apple Store: {adminConfig?.hasAppleSecret ? 'ĐÃ GẮN ✓' : 'Chưa gắn'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    adminConfig?.hasGooglePlayToken ? 'bg-emerald-500/20 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                  }`}
                >
                  CH Play: {adminConfig?.hasGooglePlayToken ? 'ĐÃ GẮN ✓' : 'Chưa gắn'}
                </span>
              </div>

              <div className="space-y-2">
                <input
                  type="password"
                  value={rcSecretInput}
                  onChange={(e) => setRcSecretInput(e.target.value)}
                  placeholder="RevenueCat Secret Key (sk_...) — Đồng bộ cả App Store & CH Play"
                  className={`w-full rounded-xl px-3 py-2 text-[12px] outline-none ${
                    dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                  }`}
                />
                <input
                  type="password"
                  value={appleSecretInput}
                  onChange={(e) => setAppleSecretInput(e.target.value)}
                  placeholder="Apple App Store Shared Secret (App Store Connect)"
                  className={`w-full rounded-xl px-3 py-2 text-[12px] outline-none ${
                    dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                  }`}
                />
                <input
                  type="password"
                  value={gpTokenInput}
                  onChange={(e) => setGpTokenInput(e.target.value)}
                  placeholder="Google Play AndroidPublisher OAuth Token (CH Play)"
                  className={`w-full rounded-xl px-3 py-2 text-[12px] outline-none ${
                    dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                  }`}
                />
                <input
                  type="password"
                  value={webhookSecretInput}
                  onChange={(e) => setWebhookSecretInput(e.target.value)}
                  placeholder={`Webhook Secret Bearer (${webhookSecretPreview || 'tự sinh trên Server'})`}
                  className={`w-full rounded-xl px-3 py-2 text-[12px] outline-none ${
                    dark ? 'bg-[#242f3d] text-white' : 'bg-slate-100 text-slate-900'
                  }`}
                />

                <button
                  type="button"
                  disabled={savingBilling}
                  onClick={async () => {
                    setSavingBilling(true);
                    await onUpdateBillingConfig?.({
                      ...(rcSecretInput.trim() ? { revenueCatSecretKey: rcSecretInput.trim() } : {}),
                      ...(appleSecretInput.trim() ? { appleSharedSecret: appleSecretInput.trim() } : {}),
                      ...(gpTokenInput.trim() ? { googlePlayAccessToken: gpTokenInput.trim() } : {}),
                      ...(webhookSecretInput.trim() ? { webhookSecret: webhookSecretInput.trim() } : {}),
                    });
                    setRcSecretInput('');
                    setAppleSecretInput('');
                    setGpTokenInput('');
                    setWebhookSecretInput('');
                    setSavingBilling(false);
                  }}
                  className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 py-2 text-[12px] font-extrabold text-white shadow disabled:opacity-50"
                >
                  {savingBilling ? 'Đang lưu khóa Store...' : '💾 Lưu khóa Server App Store & CH Play'}
                </button>
              </div>

              <div className={`mt-2.5 rounded-xl p-2 font-mono text-[10px] leading-relaxed ${dark ? 'bg-[#0e1621] text-slate-400' : 'bg-slate-50 text-slate-600'}`}>
                <div>Webhook RevenueCat: POST /api/webhooks/revenuecat</div>
                <div>Webhook App Store V2: POST /api/webhooks/apple</div>
                <div>Webhook Google Play RTDN: POST /api/webhooks/google</div>
              </div>
            </div>

            {/* Database Tools (Official Production — Zero Demo Reset!) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportFullDb}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-[#3390ec] py-2.5 text-[12px] font-bold text-white shadow"
              >
                <Download className="h-4 w-4" />
                <span>Xuất DB (JSON)</span>
              </button>
              <button
                type="button"
                onClick={() => onCreateBackup?.()}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-2.5 text-[12px] font-bold text-white shadow"
              >
                <Database className="h-4 w-4" />
                <span>Backup AES-256</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: FULL USER MANAGEMENT CRUD */}
        {tab === 'users' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <div
                className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2 ${
                  dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'
                }`}
              >
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Tìm tên, SĐT, email..."
                  className="w-full bg-transparent text-[13px] outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => onRefreshUsers?.()}
                title="Đồng bộ danh sách tài khoản mới nhất từ Server"
                className={`flex items-center justify-center rounded-xl p-2 ${
                  dark ? 'bg-[#17212b] text-sky-400 hover:bg-[#202b36]' : 'bg-white text-sky-600 shadow-sm hover:bg-slate-50'
                }`}
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowCreateUser((v) => !v)}
                className="flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-[12px] font-bold text-white shadow"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo User</span>
              </button>
            </div>

            {showCreateUser && (
              <form
                onSubmit={handleCreateUserSubmit}
                className={`space-y-2 rounded-2xl border border-amber-500/40 p-3 ${
                  dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'
                }`}
              >
                <div className="text-[12px] font-extrabold text-amber-500">Tạo tài khoản chính thức (Admin)</div>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Họ và tên *"
                  required
                  className={`w-full rounded-xl px-3 py-1.5 text-[13px] outline-none ${
                    dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                  }`}
                />
                <input
                  type="email"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="Email thật (nhận OTP 2FA) *"
                  required
                  className={`w-full rounded-xl px-3 py-1.5 text-[12.5px] outline-none ${
                    dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                  }`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newUserPhone}
                    onChange={(e) => setNewUserPhone(e.target.value)}
                    placeholder="Số điện thoại *"
                    required
                    className={`rounded-xl px-3 py-1.5 text-[12.5px] outline-none ${
                      dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                    }`}
                  />
                  <input
                    type="text"
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                    placeholder="MK mạnh (VD: Vnchat@2026!)"
                    className={`rounded-xl px-3 py-1.5 text-[12.5px] outline-none ${
                      dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                    }`}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                    className={`rounded-xl px-2.5 py-1.5 text-[12px] font-semibold outline-none ${
                      dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                    }`}
                  >
                    <option value="Member">Member</option>
                    <option value="Moderator">Moderator</option>
                    <option value="Manager">Manager</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-500 px-4 py-1.5 text-[12px] font-bold text-white"
                  >
                    Tạo ngay
                  </button>
                </div>
              </form>
            )}

            {/* User Cards */}
            {usersList.map((u) => {
              const isRoot = u.id === 'ADMIN' || u.role === 'Super Admin';
              return (
                <div
                  key={u.id}
                  className={`rounded-2xl p-3 ${
                    u.banned
                      ? 'border border-rose-500/50 bg-rose-500/10'
                      : dark
                      ? 'bg-[#17212b]'
                      : 'bg-white shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarMedia
                        media={getVisibleAvatarMedia(u)}
                        initials={u.initials}
                        color={u.color}
                        className="h-10 w-10 shrink-0 text-xs"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[13.5px] font-bold">
                          <span className="truncate">{u.name}</span>
                          <AccountBadgeCluster account={u} size={14} />
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {u.email || '—'} · {u.phone} · {u.role || 'Member'}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                          <span className="flex items-center gap-0.5 font-bold text-emerald-500">
                            <Coins className="h-3 w-3" />
                            Ví: {Number(u.balanceVnd || 0).toLocaleString('vi-VN')}đ
                          </span>
                          {u.permanentBan ? (
                            <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-black text-white">
                              🚫 KHÓA VĨNH VIỄN (SỬA FILE APP)
                            </span>
                          ) : u.banned ? (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-500">
                              BỊ KHÓA
                            </span>
                          ) : null}
                        </div>
                        {u.bannedReason && (
                          <div className="mt-0.5 text-[10px] font-semibold text-rose-400">
                            Lý do: {u.bannedReason}
                          </div>
                        )}
                      </div>
                    </div>

                    {!isRoot && (
                      <select
                        value={u.role || 'Member'}
                        onChange={(e) => onAdminUpdateUser(u.id, { role: e.target.value })}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold outline-none ${
                          dark ? 'bg-[#0e1621] text-amber-400' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        <option value="Admin">Admin</option>
                        <option value="Manager">Manager</option>
                        <option value="Moderator">Moderator</option>
                        <option value="Member">Member</option>
                      </select>
                    )}
                  </div>

                  {/* Action Buttons for User */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => onAdminUpdateUser(u.id, { premium: !u.premium })}
                      className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                        u.premium
                          ? 'bg-fuchsia-500 text-white'
                          : 'bg-fuchsia-500/15 text-fuchsia-500'
                      }`}
                    >
                      <Star className="h-3 w-3" />
                      <span>{u.premium ? 'Gỡ VIP' : 'Cấp VIP'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAdminUpdateUser(u.id, { verified: !u.verified })}
                      className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                        u.verified ? 'bg-indigo-500 text-white' : 'bg-indigo-500/15 text-indigo-500'
                      }`}
                    >
                      <BadgeCheck className="h-3 w-3" />
                      <span>{u.verified ? 'Gỡ tích xanh' : 'Cấp tích xanh'}</span>
                    </button>

                    <select
                      value={u.badgeId || 'star'}
                      onChange={(e) => {
                        const chosen = ANIMATED_BADGE_LIBRARY.find((b) => b.id === e.target.value);
                        onAdminUpdateUser(u.id, {
                          badgeId: e.target.value,
                          emojiStatus: chosen?.emoji || '⭐',
                          premium: true,
                        });
                      }}
                      title="Cấp huy hiệu động cho User"
                      className={`rounded-lg px-1.5 py-1 text-[10.5px] font-bold outline-none ${
                        dark ? 'bg-[#0e1621] text-fuchsia-400' : 'bg-fuchsia-50 text-fuchsia-600'
                      }`}
                    >
                      {ANIMATED_BADGE_LIBRARY.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.emoji} {b.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingPassId(editingPassId === u.id ? null : u.id);
                        setTempPass(u.password || '');
                      }}
                      className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-amber-500"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Đổi MK</span>
                    </button>

                    {!isRoot && (
                      <>
                        {u.permanentBan ? (
                          <span className="flex items-center gap-1 rounded-lg bg-rose-600/20 px-2 py-1 text-rose-400">
                            <Ban className="h-3 w-3" />
                            <span>Khóa vĩnh viễn</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAdminUpdateUser(u.id, { banned: !u.banned })}
                            className={`flex items-center gap-1 rounded-lg px-2 py-1 ${
                              u.banned
                                ? 'bg-emerald-500 text-white'
                                : 'bg-rose-500/15 text-rose-500'
                            }`}
                          >
                            {u.banned ? <Unlock className="h-3 w-3" /> : <Ban className="h-3 w-3" />}
                            <span>{u.banned ? 'Mở khóa' : 'Khóa (Ban)'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onAdminDeleteUser(u.id)}
                          className="flex items-center gap-1 rounded-lg bg-rose-600/20 px-2 py-1 text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Xóa</span>
                        </button>
                      </>
                    )}
                  </div>

                  {editingPassId === u.id && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={tempPass}
                        onChange={(e) => setTempPass(e.target.value)}
                        placeholder={isRoot ? 'MK mới ≥12 ký tự (HOA, thường, số, đặc biệt)...' : 'MK mới ≥8 ký tự (HOA, thường, số, đặc biệt)...'}
                        className={`flex-1 rounded-lg px-2.5 py-1 text-[12px] outline-none ${
                          dark ? 'bg-[#0e1621]' : 'bg-slate-100'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!tempPass.trim()) return;
                          const ok = await onAdminUpdateUser(u.id, { password: tempPass.trim() });
                          if (ok !== false) {
                            setEditingPassId(null);
                            setTempPass('');
                          }
                        }}
                        className="rounded-lg bg-amber-500 px-3 py-1 text-[11.5px] font-bold text-white"
                      >
                        Lưu
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: BROADCAST, WORD FILTER & MESSAGE INSPECTOR */}
        {tab === 'broadcast' && (
          <div className="space-y-3">
            {/* Global Broadcast */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-amber-500">
                <Megaphone className="h-4 w-4" />
                <span>Phát thông báo toàn hệ thống</span>
              </div>
              <textarea
                rows={2}
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                placeholder="Nhập thông báo gửi tới TẤT CẢ đoạn chat..."
                className={`w-full resize-none rounded-xl p-2.5 text-[13px] outline-none ${
                  dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                }`}
              />
              <button
                type="button"
                disabled={!broadcastText.trim()}
                onClick={() => {
                  onBroadcastAll(broadcastText.trim());
                  setBroadcastText('');
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 py-2 text-[12.5px] font-bold text-white shadow disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Gửi Broadcast tới toàn bộ hệ thống</span>
              </button>
            </div>

            {/* Global Top Banner */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-1.5 text-[12px] font-extrabold uppercase text-sky-500">
                Biểu ngữ ghim đầu ứng dụng
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={bannerInput}
                  onChange={(e) => setBannerInput(e.target.value)}
                  placeholder="VD: Bảo trì nâng cấp lúc 23h00..."
                  className={`flex-1 rounded-xl px-3 py-1.5 text-[12.5px] outline-none ${
                    dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => onUpdateAdminConfig({ globalBanner: bannerInput.trim() })}
                  className="rounded-xl bg-[#3390ec] px-3 py-1.5 text-[12px] font-bold text-white"
                >
                  Đặt
                </button>
              </div>
            </div>

            {/* Auto-Moderation Banned Words */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-rose-500">
                <Filter className="h-3.5 w-3.5" />
                <span>Bộ lọc từ cấm tự động</span>
              </div>
              <form onSubmit={handleAddBannedWord} className="flex gap-1.5">
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="Thêm từ cấm (VD: spam)..."
                  className={`flex-1 rounded-xl px-3 py-1.5 text-[12.5px] outline-none ${
                    dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                  }`}
                />
                <button
                  type="submit"
                  className="rounded-xl bg-rose-500 px-3 py-1.5 text-[12px] font-bold text-white"
                >
                  Thêm
                </button>
              </form>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(adminConfig?.bannedWords || []).map((w) => (
                  <span
                    key={w}
                    className="flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-500"
                  >
                    <span>{w}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAdminConfig({
                          bannedWords: (adminConfig?.bannedWords || []).filter((x) => x !== w),
                        })
                      }
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Global Message Inspector */}
            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-emerald-500">
                  <Eye className="h-3.5 w-3.5" />
                  <span>Kiểm duyệt tin nhắn toàn hệ thống</span>
                </span>
              </div>
              <input
                type="text"
                value={msgSearch}
                onChange={(e) => setMsgSearch(e.target.value)}
                placeholder="Lọc nội dung tin nhắn hoặc người gửi..."
                className={`mb-2 w-full rounded-xl px-3 py-1.5 text-[12px] outline-none ${
                  dark ? 'bg-[#242f3d]' : 'bg-slate-100'
                }`}
              />
              <div className="max-h-[210px] space-y-1.5 overflow-y-auto">
                {allMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-start justify-between gap-2 rounded-xl p-2 text-[11.5px] ${
                      dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 font-bold">
                        <span className="text-[#3390ec]">{m.senderName}</span>
                        <span className="text-[10px] font-normal text-slate-400">
                          trong {m.chatTitle}
                        </span>
                      </div>
                      <div className="truncate opacity-85">{m.preview}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAdminDeleteMessage(m.chatId, m.id)}
                      title="Xóa tin nhắn vi phạm"
                      className="shrink-0 rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SECURITY, BACKUPS 6H, IAP RECEIPTS, SESSIONS & AUDIT */}
        {tab === 'security' && (
          <div className="space-y-3">
            {/* 6-Hour Automated Encrypted DB Backup & Instant Disaster Recovery */}
            <div className={`rounded-2xl border border-emerald-500/30 p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-emerald-500">
                  <Database className="h-4 w-4" />
                  <span>Sao lưu DB 6 giờ/lần ({backups.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => onCreateBackup?.()}
                  className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[10.5px] font-extrabold text-white shadow"
                >
                  Sao lưu ngay
                </button>
              </div>
              <p className="mb-2 text-[10.5px] text-slate-400">
                Mã hóa AES-256-GCM tự động mỗi 6 tiếng. Nếu bị hacker xóa DB, bấm <strong>Khôi phục</strong> để dựng lại toàn bộ dữ liệu trong chưa đầy 1 phút (cam kết &lt;5 phút).
              </p>
              <div className="max-h-[160px] space-y-1.5 overflow-y-auto">
                {backups.map((bk) => (
                  <div
                    key={bk.backupId}
                    className={`flex items-center justify-between gap-2 rounded-xl p-2 text-[11px] ${
                      dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold text-emerald-500">
                        {bk.backupId} ({bk.sizeKb} KB)
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {bk.reason} · {bk.totalAccounts} TK · {bk.totalMessages} tin · {formatTime(bk.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreBackup?.(bk.backupId)}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[10.5px] font-extrabold text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Khôi phục</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Verified Apple / Google / RevenueCat IAP & Top-Up Receipts */}
            {iapReceipts.length > 0 && (
              <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
                <div className="mb-2 text-[12px] font-extrabold uppercase text-fuchsia-500">
                  Hóa đơn Nạp tiền & VIP App Store / CH Play ({iapReceipts.length})
                </div>
                <div className="space-y-1.5">
                  {iapReceipts.slice(0, 8).map((rc) => (
                    <div
                      key={rc.id}
                      className={`rounded-xl px-2.5 py-1.5 text-[10.5px] ${
                        dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex justify-between font-bold text-fuchsia-500">
                        <span>
                          {rc.accountId} · {rc.kind === 'topup' ? `+${Number(rc.amountVnd || 0).toLocaleString('vi-VN')}đ` : 'VIP'} · {rc.provider}
                        </span>
                        <span>{formatTime(rc.verifiedAt)}</span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {rc.productId || 'iap'} · TX: {rc.id}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase text-[#3390ec]">
                  Phiên đăng nhập ({(sessions || []).length})
                </span>
                <button
                  type="button"
                  onClick={onRevokeAllSessions}
                  className="rounded-lg bg-rose-500/15 px-2.5 py-1 text-[10.5px] font-bold text-rose-500"
                >
                  Đuổi tất cả thiết bị
                </button>
              </div>
              <div className="space-y-1.5">
                {(sessions || []).map((s) => (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between rounded-xl p-2 text-[11.5px] ${
                      dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold">{s.device}</div>
                      <div className="text-[10.5px] text-slate-400">
                        {s.location} · {s.ip}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRevokeSession(s.id)}
                      className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#17212b]' : 'bg-white shadow-sm'}`}>
              <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-emerald-500">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Nhật ký hệ thống (Full Audit)</span>
              </div>
              <div className="space-y-1.5">
                {(auditLogs || []).slice(0, 15).map((log) => (
                  <div
                    key={log.id}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] ${
                      dark ? 'bg-[#0e1621]' : 'bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between font-bold">
                      <span className="text-amber-500">{log.action}</span>
                      <span className="text-slate-400">{formatTime(log.createdAt)}</span>
                    </div>
                    <div className="text-slate-400">
                      <strong>{log.actor}:</strong> {log.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
