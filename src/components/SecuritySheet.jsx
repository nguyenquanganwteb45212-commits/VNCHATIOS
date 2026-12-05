// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\SecuritySheet.jsx
// JavaScript (JSX) / src/components/SecuritySheet.jsx / Browser / Clean Consumer Security & Devices Center
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  KeyRound,
  Laptop,
  Lock,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
} from 'lucide-react';
import { formatTime, isLocalVaultEncrypted } from '../utils/storage';
import { evaluatePasswordStrength } from '../utils/api';
import { getWireCryptoStatus } from '../utils/cryptoEngine';

export default function SecuritySheet({
  dark,
  accountPhone = '',
  isAdmin = false,
  passcode,
  sessions,
  securityAlerts = [],
  blockedDevices = [],
  onSetPasscode,
  onLockNow,
  onChangePassword,
  onRespondAlert,
  onUnblockDevice,
  onRevokeSession,
  onClose,
}) {
  const [pinInput, setPinInput] = useState(passcode || '');
  const [showChangePass, setShowChangePass] = useState(false);
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const minPassLen = isAdmin ? 12 : 8;
  const strength = evaluatePasswordStrength(newPass, accountPhone, minPassLen);

  useEffect(() => {
    setPinInput(passcode || '');
  }, [passcode]);

  const savePin = () => {
    const clean = pinInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length === 4) {
      onSetPasscode(clean);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!curPass || !strength.ok) return;
    setBusy(true);
    setPassMsg('');
    try {
      await onChangePassword({ currentPassword: curPass, newPassword: newPass });
      setCurPass('');
      setNewPass('');
      setShowChangePass(false);
    } catch (err) {
      setPassMsg(err.message || 'Không thể đổi mật khẩu');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`lux-bg absolute inset-0 z-50 flex flex-col transition-colors duration-300 ${
        dark ? 'text-white' : 'text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className={`flex shrink-0 items-center justify-between border-b px-2 py-2.5 ${
          dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-0.5 px-2 py-1 text-[13.5px] font-bold text-indigo-500"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Cài đặt</span>
        </button>
        <span className="flex items-center gap-1.5 text-[14px] font-extrabold">
          <Shield className="h-4 w-4 text-emerald-500" />
          <span>Bảo mật & Thiết bị</span>
        </span>
        <div className="w-14" />
      </div>

      <div className="tele-scroll flex-1 space-y-3 overflow-y-auto p-3.5">
        {/* Clean 2FA Status Card */}
        <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-3.5 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[13px] font-extrabold">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>Xác thực 2 lớp (2FA)</span>
            </span>
            <span className="rounded-full bg-emerald-400/25 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-200">
              ĐANG BẬT
            </span>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-indigo-100">
            Tài khoản được bảo vệ bằng Mật khẩu mạnh kết hợp mã OTP khi đăng nhập và tự động cảnh báo nếu có thiết bị lạ truy cập.
          </p>
        </div>

        {/* 7-Layer Military-Grade Encryption Armor Card */}
        {(() => {
          const wire = getWireCryptoStatus();
          const vaultOk = isLocalVaultEncrypted();
          const layers = [
            {
              title: 'Đường truyền API E2EE',
              alg: 'ECDH P-384 + HKDF-SHA-512 + AES-256-GCM',
              on: wire.active || wire.supported,
            },
            {
              title: 'Cơ sở dữ liệu Server',
              alg: 'AES-256-GCM + HKDF-SHA-512 Sealed DB',
              on: true,
            },
            {
              title: 'Chat Bí mật đầu-cuối',
              alg: 'ECDH P-384 + HKDF-SHA-512 + AAD',
              on: true,
            },
            {
              title: 'Két lưu trên thiết bị',
              alg: 'PBKDF2-SHA-512 (210.000 vòng) + AES-256-GCM',
              on: vaultOk,
            },
            {
              title: 'Token & Mật khẩu lõi',
              alg: 'AEAD AES-256-GCM + scrypt (N=32768)',
              on: true,
            },
            {
              title: 'Chống sửa file & Can thiệp',
              alg: 'SHA-256 Manifest + Tự khóa vĩnh viễn',
              on: true,
            },
          ];
          return (
            <div
              className={`rounded-2xl border p-3.5 ${
                dark ? 'border-emerald-500/30 bg-[#0e1b18]/90' : 'border-emerald-200 bg-emerald-50/70 shadow-sm'
              }`}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12.5px] font-extrabold text-emerald-500">
                  <Lock className="h-4 w-4" />
                  <span>Mã Hóa Cực Cao Toàn Ứng Dụng</span>
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-400">
                  MAXIMUM
                </span>
              </div>
              <div className="space-y-1.5">
                {layers.map((item) => (
                  <div
                    key={item.title}
                    className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 ${
                      dark ? 'bg-black/25' : 'bg-white/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-bold">{item.title}</div>
                      <div className="truncate text-[10px] text-slate-400">{item.alg}</div>
                    </div>
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${item.on ? 'text-emerald-500' : 'text-amber-400'}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        {/* New-Device Security Alerts (Only visible when alerts exist) */}
        {securityAlerts.length > 0 && (
          <div
            className={`rounded-2xl border p-3.5 ${
              dark ? 'border-amber-500/30 bg-[#14172b]' : 'border-amber-200 bg-white shadow-sm'
            }`}
          >
            <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-extrabold text-amber-500">
              <ShieldAlert className="h-4 w-4" />
              <span>Cảnh báo đăng nhập gần đây</span>
            </div>
            <div className="space-y-2">
              {securityAlerts.slice(0, 5).map((al) => (
                <div
                  key={al.id}
                  className={`rounded-xl border p-2.5 text-[11.5px] ${
                    al.status === 'pending'
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : dark
                      ? 'border-white/10 bg-[#0b0d1a]'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="truncate">{al.deviceName}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                        al.status === 'pending'
                          ? 'bg-rose-500 text-white'
                          : al.status === 'locked'
                          ? 'bg-slate-600 text-white'
                          : 'bg-emerald-500/20 text-emerald-500'
                      }`}
                    >
                      {al.status === 'pending'
                        ? 'CHỜ XÁC NHẬN'
                        : al.status === 'locked'
                        ? 'ĐÃ KHÓA'
                        : 'TIN CẬY'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                    {al.location} · {formatTime(al.createdAt)}
                  </div>
                  {al.status === 'pending' && (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => onRespondAlert(al.id, 'lock')}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-600 py-1.5 text-[11px] font-extrabold text-white"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Khóa ngay</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondAlert(al.id, 'trust')}
                        className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-500/15 py-1.5 text-[11px] font-bold text-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Đúng là tôi</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Password Change */}
        <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
          <button
            type="button"
            onClick={() => {
              setShowChangePass((v) => !v);
              setPassMsg('');
            }}
            className="flex w-full items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-indigo-500" />
              <div>
                <div className="text-[13px] font-bold">Đổi mật khẩu</div>
                <div className="text-[10.5px] text-slate-400">
                  Mật khẩu tối thiểu {minPassLen} ký tự gồm chữ hoa, thường, số & ký tự đặc biệt
                </div>
              </div>
            </div>
            <span className="text-[11px] font-bold text-indigo-500">
              {showChangePass ? 'Đóng' : 'Đổi MK'}
            </span>
          </button>

          {showChangePass && (
            <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-2 border-t pt-3 dark:border-white/10">
              <input
                type="password"
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                placeholder="Mật khẩu hiện tại"
                required
                className={`w-full rounded-xl border px-3 py-2 text-[13px] outline-none ${
                  dark ? 'border-white/10 bg-[#0b0d1a]' : 'border-slate-200 bg-slate-50'
                }`}
              />
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Mật khẩu mới mạnh..."
                required
                className={`w-full rounded-xl border px-3 py-2 text-[13px] outline-none ${
                  dark ? 'border-white/10 bg-[#0b0d1a]' : 'border-slate-200 bg-slate-50'
                }`}
              />
              {newPass && !strength.ok && (
                <div className="flex items-center gap-1 text-[10.5px] font-bold text-rose-500">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>Cần ≥{minPassLen} ký tự gồm HOA, thường, số, ký tự đặc biệt và không dùng chuỗi dễ đoán.</span>
                </div>
              )}
              {passMsg && <div className="text-[11px] font-bold text-rose-500">{passMsg}</div>}
              <button
                type="submit"
                disabled={busy || !curPass || !strength.ok}
                className="nova-gradient w-full rounded-xl py-2 text-[12.5px] font-extrabold text-white disabled:opacity-40"
              >
                {busy ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
              </button>
            </form>
          )}
        </div>

        {/* Passcode Lock Card */}
        <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-bold">
              <Lock className="h-4 w-4 text-indigo-500" />
              <span>Khóa ứng dụng bằng mã PIN</span>
            </div>
            {passcode && (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                Đang bật
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Đặt mã PIN 4 số để khóa nhanh màn hình VNCHAT trên thiết bị này.
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Nhập 4 số PIN"
              className={`flex-1 rounded-xl px-3 py-2 text-[13.5px] tracking-widest outline-none ${
                dark ? 'bg-[#0b0d1a] text-white' : 'bg-slate-100 text-slate-900'
              }`}
            />
            <button
              type="button"
              onClick={savePin}
              disabled={pinInput.length !== 4}
              className="nova-gradient rounded-xl px-3 py-2 text-[12px] font-bold text-white disabled:opacity-40"
            >
              Lưu PIN
            </button>
          </div>

          {passcode && (
            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={onLockNow}
                className="flex-1 rounded-xl bg-emerald-500/15 py-2 text-[12px] font-bold text-emerald-500"
              >
                Khóa màn hình ngay
              </button>
              <button
                type="button"
                onClick={() => {
                  onSetPasscode(null);
                  setPinInput('');
                }}
                className="rounded-xl bg-rose-500/10 px-3 py-2 text-[12px] font-semibold text-rose-500"
              >
                Tắt PIN
              </button>
            </div>
          )}
        </div>

        {/* Blocked Strange Devices */}
        {blockedDevices.length > 0 && (
          <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
            <div className="mb-2 flex items-center gap-1.5 text-[12px] font-extrabold uppercase text-rose-500">
              <Ban className="h-4 w-4" />
              <span>Thiết bị đã khóa ({blockedDevices.length})</span>
            </div>
            <div className="space-y-1.5">
              {blockedDevices.map((d) => (
                <div
                  key={d.deviceId}
                  className={`flex items-center justify-between gap-2 rounded-xl p-2 text-[11.5px] ${
                    dark ? 'bg-[#0b0d1a]' : 'bg-rose-50/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-rose-500">{d.deviceName}</div>
                    <div className="truncate text-[10px] text-slate-400">
                      Khóa lúc {formatTime(d.blockedAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUnblockDevice(d.deviceId)}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-500/15 px-2 py-1 text-[10.5px] font-bold text-slate-400 hover:text-indigo-500"
                  >
                    <Unlock className="h-3 w-3" />
                    <span>Gỡ khóa</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active Devices */}
        <div className={`rounded-2xl p-3.5 ${dark ? 'bg-[#14172b]' : 'bg-white shadow-sm'}`}>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-extrabold uppercase text-indigo-500">
              Thiết bị đang đăng nhập ({sessions.length})
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          </div>

          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className={`flex items-center justify-between gap-2 rounded-xl p-2.5 ${
                  dark ? 'bg-[#0b0d1a]' : 'bg-slate-50'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {(s.device || '').toLowerCase().includes('iphone') || (s.device || '').toLowerCase().includes('galaxy') ? (
                    <Smartphone className="h-4 w-4 shrink-0 text-indigo-500" />
                  ) : (
                    <Laptop className="h-4 w-4 shrink-0 text-violet-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-bold">{s.device}</div>
                    <div className="truncate text-[10.5px] text-slate-400">
                      {s.location} · {formatTime(s.createdAt)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRevokeSession(s.id)}
                  title="Đăng xuất thiết bị này"
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
