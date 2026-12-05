// c:\Users\admin\OneDrive\Desktop\APPCHAT\src\components\AuthScreen.jsx
// JavaScript (JSX) / src/components/AuthScreen.jsx / Browser / VNCHAT Official Production Auth (Zero Demo · Real Gmail SMTP 2FA OTP · Captcha · 1 Phone & 1 Email = 1 Account)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import {
  completeRegisterOnServer,
  evaluatePasswordStrength,
  fetchCaptchaFromServer,
  getDeviceFingerprint,
  init2FALoginOnServer,
  requestRegisterOtpOnServer,
  verify2FALoginOnServer,
} from '../utils/api';
import { VNChatLogo } from './AnimatedBadges';

const AVATAR_COLORS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-violet-500 to-purple-600',
  'from-amber-500 to-orange-500',
];

const PENDING_REG_KEY = 'vnchat_pending_reg_otp';

function loadPendingRegOtp() {
  try {
    const raw = window.sessionStorage.getItem(PENDING_REG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.regChallengeToken || !parsed?.expiresAt || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(PENDING_REG_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function savePendingRegOtp(data) {
  try {
    if (!data) window.sessionStorage.removeItem(PENDING_REG_KEY);
    else window.sessionStorage.setItem(PENDING_REG_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function AsteriskPasswordInput({
  value,
  onChange,
  placeholder = 'Nhập mật khẩu...',
  dark,
  required = false,
  autoComplete = 'current-password',
  strictHidden = true,
  revealed = false,
  ariaLabel = 'Mật khẩu',
}) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const isMasked = strictHidden || !revealed;
  const stars = '*'.repeat(value.length);

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="relative flex min-h-[24px] flex-1 cursor-text items-center overflow-hidden"
    >
      <input
        ref={inputRef}
        type={isMasked ? 'password' : 'text'}
        required={required}
        autoComplete={autoComplete}
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-label={ariaLabel}
        value={value}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onCopy={strictHidden ? (e) => e.preventDefault() : undefined}
        onCut={strictHidden ? (e) => e.preventDefault() : undefined}
        placeholder={isMasked ? '' : placeholder}
        className={`relative z-10 w-full bg-transparent text-[14px] font-medium outline-none ${
          isMasked
            ? 'select-none text-transparent caret-transparent selection:bg-transparent'
            : dark
            ? 'text-white placeholder:text-slate-500'
            : 'text-slate-900 placeholder:text-slate-400'
        }`}
      />
      {isMasked && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-nowrap ${
            value.length > 22 ? 'justify-end' : 'justify-start'
          }`}
        >
          {value.length > 0 ? (
            <span
              className={`inline-flex items-center font-mono text-[17px] font-bold leading-none tracking-[0.2em] ${
                dark ? 'text-white' : 'text-slate-900'
              }`}
              style={{ transform: 'translateY(2px)' }}
            >
              {stars}
            </span>
          ) : (
            <span className="text-[14px] font-normal text-slate-500">{placeholder}</span>
          )}
          {focused && (
            <span
              className={`ml-0.5 inline-block h-[17px] w-[2px] shrink-0 animate-pulse rounded-full ${
                dark ? 'bg-[#3b82f6]' : 'bg-[#1d6ff2]'
              }`}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function AuthScreen({
  dark,
  initialMode = 'login',
  initialPhone = '',
  canCancel = false,
  onCancel,
  onServerLoginSuccess,
  onServerRegisterSuccess,
  onNotify,
}) {
  const savedPendingReg = loadPendingRegOtp();
  const [mode, setMode] = useState(
    savedPendingReg ? 'register' : initialMode === 'register' ? 'register' : 'login'
  );
  const [step, setStep] = useState(savedPendingReg ? 'reg_otp' : 'input'); // input | login_otp | reg_otp
  const [busy, setBusy] = useState(false);

  // Login 2FA state (Phone or Email + Password -> Real Auto Email OTP)
  const [loginIdentifier, setLoginIdentifier] = useState(initialPhone);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginChallengeToken, setLoginChallengeToken] = useState('');

  // Register state (Real Email + Unique Phone + Strong Password + Captcha -> Real Auto Email OTP)
  const [regEmail, setRegEmail] = useState(savedPendingReg?.regEmail || '');
  const [regPhone, setRegPhone] = useState(savedPendingReg?.regPhone || '');
  const [regName, setRegName] = useState(savedPendingReg?.regName || '');
  const [regUsername, setRegUsername] = useState(savedPendingReg?.regUsername || '');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [acceptedEula, setAcceptedEula] = useState(true);
  const [colorIdx, setColorIdx] = useState(savedPendingReg?.colorIdx || 0);
  const [captcha, setCaptcha] = useState(null);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [regError, setRegError] = useState('');
  const [regChallengeToken, setRegChallengeToken] = useState(savedPendingReg?.regChallengeToken || '');

  // Step 2: 6-digit Email OTP verification (Single-input engine -> zero scrambling on iOS/Android/IME!)
  const [otpCode, setOtpCode] = useState('');
  const [otpFocused, setOtpFocused] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [maskedTarget, setMaskedTarget] = useState(savedPendingReg?.maskedTarget || '');
  const [deliveryMode, setDeliveryMode] = useState('smtp');
  const [countdownSec, setCountdownSec] = useState(() =>
    savedPendingReg?.expiresAt
      ? Math.max(0, Math.floor((savedPendingReg.expiresAt - Date.now()) / 1000))
      : 300
  );

  const otpInputRef = useRef(null);
  const submittingOtpRef = useRef(false);
  const strength = evaluatePasswordStrength(regPassword, regPhone);

  useEffect(() => {
    if (loadPendingRegOtp()) return;
    setMode(initialMode === 'register' ? 'register' : 'login');
    setStep('input');
    setLoginError('');
    setRegError('');
  }, [initialMode]);

  useEffect(() => {
    if (initialPhone) setLoginIdentifier(initialPhone);
  }, [initialPhone]);

  const loadCaptcha = useCallback(async () => {
    try {
      const cap = await fetchCaptchaFromServer();
      setCaptcha(cap);
      setCaptchaAnswer('');
    } catch {
      setCaptcha(null);
    }
  }, []);

  useEffect(() => {
    if (mode === 'register' && step === 'input') {
      loadCaptcha();
    }
  }, [mode, step, loadCaptcha]);

  useEffect(() => {
    if (step === 'input' || countdownSec <= 0) return;
    const id = setInterval(() => setCountdownSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [step, countdownSec]);

  const handleLoginInit = async (e) => {
    e?.preventDefault();
    if (!loginIdentifier.trim() || !loginPassword) return;
    setBusy(true);
    setLoginError('');
    try {
      const fp = getDeviceFingerprint();
      const res = await init2FALoginOnServer({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
        deviceId: fp.deviceId,
        deviceName: fp.deviceName,
        location: fp.location,
      });
      setLoginChallengeToken(res.challengeToken);
      setMaskedTarget(res.maskedTarget || loginIdentifier.trim());
      setDeliveryMode(res.mode || 'smtp');
      setOtpCode('');
      setOtpError('');
      setCountdownSec(res.expiresInSec || 300);
      setStep('login_otp');
      onNotify?.(
        res.mode === 'owner_console_bootstrap'
          ? '🔐 Xem mã OTP khởi tạo trong cửa sổ Server Console để đăng nhập & gắn Gmail SMTP!'
          : `📧 Đã gửi mã OTP 2FA tới ${res.maskedTarget}! Kiểm tra hộp thư Email.`
      );
      setTimeout(() => otpInputRef.current?.focus(), 140);
    } catch (err) {
      setLoginError(err.message || 'Xác thực bước 1 thất bại!');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterInit = async (e) => {
    e.preventDefault();
    if (!regEmail.trim() || !regPhone.trim() || !regName.trim() || !acceptedEula) return;
    if (!strength.ok) {
      setRegError('Mật khẩu chưa đạt chuẩn bảo mật (cần ≥8 ký tự gồm HOA, thường, số, ký tự đặc biệt).');
      return;
    }
    if (!captcha?.captchaId || !captchaAnswer.trim()) {
      setRegError('Vui lòng nhập mã Captcha chống Bot!');
      return;
    }

    setBusy(true);
    setRegError('');
    try {
      const res = await requestRegisterOtpOnServer({
        email: regEmail.trim(),
        phone: regPhone.trim(),
        password: regPassword,
        captchaId: captcha.captchaId,
        captchaAnswer: captchaAnswer.trim().toUpperCase(),
      });
      setRegChallengeToken(res.regChallengeToken);
      setMaskedTarget(res.maskedTarget || regEmail.trim());
      setDeliveryMode('smtp');
      setOtpCode('');
      setOtpError('');
      const expSec = res.expiresInSec || 300;
      setCountdownSec(expSec);
      savePendingRegOtp({
        regChallengeToken: res.regChallengeToken,
        maskedTarget: res.maskedTarget || regEmail.trim(),
        regEmail: regEmail.trim(),
        regPhone: regPhone.trim(),
        regName: regName.trim(),
        regUsername: regUsername.trim(),
        colorIdx,
        expiresAt: Date.now() + expSec * 1000,
      });
      setStep('reg_otp');
      onNotify?.(`📧 Đã gửi mã OTP tới ${res.maskedTarget}! Nhập đủ 6 số để hoàn tất tạo tài khoản.`);
      setTimeout(() => otpInputRef.current?.focus(), 140);
    } catch (err) {
      setRegError(err.message || 'Server từ chối yêu cầu đăng ký!');
      loadCaptcha();
    } finally {
      setBusy(false);
    }
  };

  const submitOtpCode = async (joined) => {
    const clean = String(joined || '').replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6 || submittingOtpRef.current) return;
    submittingOtpRef.current = true;
    setBusy(true);
    setOtpError('');
    try {
      if (step === 'login_otp') {
        const res = await verify2FALoginOnServer({
          challengeToken: loginChallengeToken,
          code: clean,
        });
        onNotify?.(
          res.isNewDevice
            ? '⚠️ Đăng nhập 2FA thành công từ thiết bị mới! Đã kích hoạt cảnh báo bảo mật.'
            : '🛡️ Xác thực 2FA Email thành công!'
        );
        onServerLoginSuccess(res.accountId, res);
      } else if (step === 'reg_otp') {
        const fp = getDeviceFingerprint();
        const cleanUser =
          regUsername.trim().replace(/^@+/, '') ||
          regName
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '') ||
          'member';
        const res = await completeRegisterOnServer({
          regChallengeToken,
          code: clean,
          name: regName.trim(),
          username: `@${cleanUser}`,
          bio: 'Thành viên VNCHAT Chính Thức 🛡️',
          color: AVATAR_COLORS[colorIdx],
          deviceId: fp.deviceId,
          deviceName: fp.deviceName,
        });
        savePendingRegOtp(null);
        onServerRegisterSuccess(res);
      }
    } catch (err) {
      setOtpError(err.message || 'Mã OTP không đúng trên Server!');
      setOtpCode('');
      setTimeout(() => otpInputRef.current?.focus(), 80);
    } finally {
      submittingOtpRef.current = false;
      setBusy(false);
    }
  };

  const handleOtpInputChange = (e) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtpCode(clean);
    setOtpError('');
    if (clean.length === 6) {
      submitOtpCode(clean);
    }
  };

  const handleOtpPaste = (e) => {
    const raw = e.clipboardData?.getData('text') || '';
    const match6 = raw.match(/\b(\d{6})\b/);
    const clean = (match6 ? match6[1] : raw.replace(/\D/g, '')).slice(0, 6);
    if (!clean) return;
    e.preventDefault();
    setOtpCode(clean);
    setOtpError('');
    if (clean.length === 6) {
      submitOtpCode(clean);
    }
  };

  const handleOtpKeyDown = (e) => {
    if (e.key === 'Enter' && otpCode.length === 6 && !busy) {
      submitOtpCode(otpCode);
    }
  };

  const strengthColor =
    strength.score <= 2
      ? 'bg-rose-500'
      : strength.score <= 4
      ? 'bg-amber-500'
      : strength.score === 5
      ? 'bg-sky-500'
      : 'bg-emerald-500';

  return (
    <div
      className={`lux-bg absolute inset-0 z-[70] flex flex-col overflow-hidden transition-colors duration-300 ${
        dark ? 'text-white' : 'text-slate-900'
      }`}
    >
      {/* Header (only shown when Back or Cancel is active so main auth view stays crystal clear & full screen) */}
      {(step !== 'input' || canCancel) && (
        <div className="flex shrink-0 items-center justify-between px-4 py-2.5">
          {step !== 'input' ? (
            <button
              type="button"
              onClick={() => {
                if (step === 'reg_otp') savePendingRegOtp(null);
                setStep('input');
              }}
              className="flex items-center gap-0.5 text-[13.5px] font-bold text-indigo-400"
            >
              <ChevronLeft className="h-5 w-5" />
              <span>Quay lại</span>
            </button>
          ) : (
            <button type="button" onClick={onCancel} className="text-[13.5px] font-bold text-indigo-400">
              Hủy
            </button>
          )}
          <div className="w-10" />
        </div>
      )}

      {/* Full-Height Centered Scrollable Body */}
      <div className="tele-scroll flex flex-1 flex-col overflow-y-auto px-5 pb-8 pt-4">
        <div className="mx-auto my-auto w-full max-w-[440px]">
        {step === 'input' && (
          <div className="flex flex-col items-center">
            <VNChatLogo className="h-[72px] w-[72px] shrink-0 shadow-lg" />

            <h2 className="mt-4 text-[22px] font-extrabold tracking-tight">
              {mode === 'login' ? 'Đăng nhập VNCHAT' : 'Tạo tài khoản VNCHAT'}
            </h2>
            <p className="mt-1 text-center text-[12px] text-slate-400">
              {mode === 'login'
                ? 'Xác thực 2FA chính thức qua Email'
                : 'Mỗi SĐT và Email đăng ký 1 tài khoản chính chủ'}
            </p>

            {/* 2-Tab Switcher */}
            <div
              className={`mt-4 grid w-full grid-cols-2 rounded-xl border p-1 ${
                dark ? 'border-white/[0.08] bg-[#131922]' : 'border-slate-200 bg-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLoginError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12.5px] font-bold transition ${
                  mode === 'login'
                    ? 'nova-gradient text-white shadow-sm'
                    : dark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Đăng nhập</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setRegError('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12.5px] font-bold transition ${
                  mode === 'register'
                    ? 'nova-gradient text-white shadow-sm'
                    : dark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Đăng ký mới</span>
              </button>
            </div>

            {/* MODE 1: OFFICIAL 2FA LOGIN */}
            {mode === 'login' && (
              <form onSubmit={handleLoginInit} className="mt-4 w-full space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-400">
                    Số điện thoại hoặc Email
                  </label>
                  <div
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      dark
                        ? 'border-white/[0.08] bg-[#131922] focus-within:border-[#3b82f6]'
                        : 'border-slate-200 bg-white focus-within:border-[#1d6ff2]'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => {
                        setLoginIdentifier(e.target.value);
                        setLoginError('');
                      }}
                      placeholder="Nhập SĐT hoặc Email đã đăng ký..."
                      className="w-full bg-transparent text-[14px] font-medium outline-none placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-[11px] font-semibold tracking-wide text-slate-400">
                      Mật khẩu
                    </label>
                    <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                      <ShieldCheck className="h-3 w-3 text-[#3b82f6]" />
                      <span>Ẩn dấu sao (*)</span>
                    </span>
                  </div>
                  <div
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      dark
                        ? 'border-white/[0.08] bg-[#131922] focus-within:border-[#3b82f6]'
                        : 'border-slate-200 bg-white focus-within:border-[#1d6ff2]'
                    }`}
                  >
                    <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                    <AsteriskPasswordInput
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        setLoginError('');
                      }}
                      placeholder="Nhập mật khẩu..."
                      dark={dark}
                      strictHidden={true}
                      autoComplete="current-password"
                      ariaLabel="Mật khẩu đăng nhập"
                    />
                  </div>
                </div>

                {loginError && (
                  <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-[11.5px] font-bold text-rose-500">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !loginIdentifier.trim() || !loginPassword}
                  className="nova-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-extrabold text-white shadow-lg transition disabled:opacity-70"
                >
                  <span>{busy ? 'Đang gửi mã OTP qua Email...' : 'Tiếp tục (Nhận OTP qua Email)'}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}

            {/* MODE 2: OFFICIAL EMAIL + PHONE REGISTER */}
            {mode === 'register' && (
              <form onSubmit={handleRegisterInit} className="mt-3.5 w-full space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setColorIdx((i) => (i + 1) % AVATAR_COLORS.length)}
                    title="Đổi màu avatar"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${AVATAR_COLORS[colorIdx]} text-[13px] font-black text-white shadow`}
                  >
                    {regName.trim()
                      ? regName
                          .trim()
                          .split(' ')
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w[0].toUpperCase())
                          .join('')
                      : 'VN'}
                  </button>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Họ và tên hiển thị *"
                    className={`flex-1 rounded-xl border px-3 py-2.5 text-[13.5px] font-semibold outline-none ${
                      dark ? 'border-white/[0.08] bg-[#131922] text-white' : 'border-slate-200 bg-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-emerald-500">
                    Email thật (Nhận mã OTP 2FA tự động) *
                  </label>
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                      dark ? 'border-white/[0.08] bg-[#131922]' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Mail className="h-4 w-4 shrink-0 text-emerald-500" />
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => {
                        setRegEmail(e.target.value);
                        setRegError('');
                      }}
                      placeholder="ban@gmail.com"
                      className="w-full bg-transparent text-[13px] font-semibold outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold uppercase text-emerald-500">
                      Số điện thoại *
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => {
                        setRegPhone(e.target.value);
                        setRegError('');
                      }}
                      placeholder="0909123456"
                      className={`w-full rounded-xl border px-3 py-2 text-[13px] font-semibold outline-none ${
                        dark ? 'border-white/[0.08] bg-[#131922] text-white' : 'border-slate-200 bg-white'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold uppercase text-slate-400">
                      @Username
                    </label>
                    <input
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="@tenban"
                      className={`w-full rounded-xl border px-3 py-2 text-[13px] outline-none ${
                        dark ? 'border-white/[0.08] bg-[#131922] text-white' : 'border-slate-200 bg-white'
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-emerald-500">
                    Mật khẩu mạnh 2FA *
                  </label>
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                      dark ? 'border-white/[0.08] bg-[#131922] focus-within:border-[#3b82f6]' : 'border-slate-200 bg-white focus-within:border-[#1d6ff2]'
                    }`}
                  >
                    <Lock className="h-4 w-4 shrink-0 text-emerald-500" />
                    <AsteriskPasswordInput
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        setRegError('');
                      }}
                      placeholder="VD: Vnchat@2026!Secure"
                      dark={dark}
                      required={true}
                      strictHidden={false}
                      revealed={showRegPass}
                      autoComplete="new-password"
                      ariaLabel="Mật khẩu đăng ký"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPass((v) => !v)}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      {showRegPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <div
                      className={`h-full transition-all ${strengthColor}`}
                      style={{ width: `${(strength.score / 6) * 100}%` }}
                    />
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1 text-[10px]">
                    {[
                      { ok: strength.checks.minLen, label: 'Tối thiểu 8 ký tự' },
                      { ok: strength.checks.upper, label: 'Có chữ HOA (A-Z)' },
                      { ok: strength.checks.lower, label: 'Có chữ thường (a-z)' },
                      { ok: strength.checks.digit, label: 'Có chữ số (0-9)' },
                      { ok: strength.checks.special, label: 'Ký tự đặc biệt (@!#$)' },
                      { ok: strength.checks.notWeak, label: 'Không dễ đoán' },
                    ].map((r) => (
                      <div
                        key={r.label}
                        className={`flex items-center gap-1 font-semibold ${
                          r.ok ? 'text-emerald-500' : 'text-slate-400'
                        }`}
                      >
                        <Check className="h-3 w-3 shrink-0" />
                        <span>{r.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Server Anti-Bot Captcha */}
                <div
                  className={`rounded-2xl border p-2.5 ${
                    dark ? 'border-white/10 bg-[#14172b]' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[10.5px] font-extrabold uppercase text-indigo-500">
                      <Bot className="h-3.5 w-3.5" />
                      <span>Captcha chống Bot</span>
                    </span>
                    <button
                      type="button"
                      onClick={loadCaptcha}
                      className="flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2 py-0.5 text-[10.5px] font-bold text-indigo-500 hover:bg-indigo-500/25"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Đổi mã</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="h-[52px] w-[162px] shrink-0 overflow-hidden rounded-xl border border-indigo-200 bg-slate-100">
                      {captcha?.svgDataUri ? (
                        <img
                          src={captcha.svgDataUri}
                          alt="Captcha chống Bot"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[10px] text-slate-400">
                          Đang tải Captcha...
                        </div>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={5}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={captchaAnswer}
                      onChange={(e) => {
                        setCaptchaAnswer(e.target.value.replace(/\s+/g, '').slice(0, 5));
                        setRegError('');
                      }}
                      placeholder="5 ký tự"
                      className={`h-[52px] w-full rounded-xl border px-2.5 text-center font-mono text-[16px] font-black tracking-widest uppercase outline-none ${
                        dark
                          ? 'border-white/15 bg-[#0b0d1a] text-white focus:border-indigo-500'
                          : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-indigo-500'
                      }`}
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 text-[11px] text-slate-400">
                  <input
                    type="checkbox"
                    checked={acceptedEula}
                    onChange={(e) => setAcceptedEula(e.target.checked)}
                    className="mt-0.5 accent-emerald-500"
                  />
                  <span>
                    Tôi đồng ý <strong>Điều khoản (EULA)</strong> và quy định chống sửa đổi file ứng dụng (vi phạm bị <strong>khóa tài khoản vĩnh viễn</strong>).
                  </span>
                </label>

                {regError && (
                  <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-[11.5px] font-bold text-rose-500">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{regError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || !regEmail.trim() || !regPhone.trim() || !regName.trim() || !acceptedEula || !strength.ok}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-[13.5px] font-extrabold text-white shadow-lg disabled:opacity-45"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{busy ? 'Đang gửi OTP tới Email...' : 'Xác minh & Gửi OTP về Email'}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* STEP 2: REAL EMAIL 6-DIGIT OTP VERIFICATION (ZERO DEMO POPUP!) */}
        {(step === 'login_otp' || step === 'reg_otp') && (
          <div className="flex flex-col items-center pt-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-500 shadow-inner">
              {deliveryMode === 'smtp' ? <Mail className="h-8 w-8" /> : <KeyRound className="h-8 w-8" />}
            </div>

            <span className="mt-3 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-500">
              {step === 'login_otp' ? 'Bước 2/2 · Xác thực 2FA qua Email' : 'Bước 2/2 · Xác minh Email đăng ký'}
            </span>

            <h3 className="mt-2 text-[16px] font-black">{maskedTarget}</h3>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-400">
              {deliveryMode === 'owner_console_bootstrap'
                ? 'Chưa gắn Gmail SMTP. Hãy nhập mã OTP 6 số hiển thị trên cửa sổ dòng lệnh Server để vào Admin Panel cấu hình Email gửi tự động.'
                : step === 'reg_otp'
                ? 'Hệ thống đã gửi mã OTP 6 số về Email của bạn. Tài khoản CHƯA được tạo cho đến khi bạn nhập đúng 6 số OTP và bấm xác nhận bên dưới!'
                : 'Hệ thống đã tự động gửi mã OTP 6 số qua Email (Gmail SMTP). Vui lòng mở hộp thư đến hoặc thư rác để lấy mã.'}
            </p>

            {/* Single-Input 6-Slot OTP Box (Zero jumping, supports iOS/Android AutoFill & Paste!) */}
            <div
              onClick={() => otpInputRef.current?.focus()}
              className="relative mt-5 w-full max-w-[300px] cursor-text select-none"
            >
              <input
                ref={otpInputRef}
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                autoCorrect="off"
                spellCheck={false}
                maxLength={6}
                disabled={busy}
                value={otpCode}
                onFocus={() => setOtpFocused(true)}
                onBlur={() => setOtpFocused(false)}
                onChange={handleOtpInputChange}
                onPaste={handleOtpPaste}
                onKeyDown={handleOtpKeyDown}
                aria-label="Nhập mã OTP 6 chữ số"
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
              />
              <div className="grid grid-cols-6 gap-2">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const char = otpCode[idx] || '';
                  const isCurrent =
                    otpFocused &&
                    (idx === otpCode.length || (otpCode.length === 6 && idx === 5));
                  return (
                    <div
                      key={idx}
                      className={`flex h-13 items-center justify-center rounded-xl border text-[20px] font-black transition ${
                        isCurrent
                          ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                          : char
                          ? dark
                            ? 'border-emerald-500/60 bg-[#181c34] text-white'
                            : 'border-emerald-500/60 bg-white text-slate-900'
                          : dark
                          ? 'border-white/15 bg-[#14172b] text-white'
                          : 'border-slate-300 bg-white text-slate-900'
                      }`}
                      style={{ height: '52px' }}
                    >
                      {char || (isCurrent ? <span className="h-5 w-[2px] animate-pulse bg-indigo-400" /> : '')}
                    </div>
                  );
                })}
              </div>
            </div>

            {otpError && (
              <p className="mt-3 text-[12px] font-bold text-rose-500">{otpError}</p>
            )}

            <button
              type="button"
              disabled={busy || otpCode.length !== 6}
              onClick={() => submitOtpCode(otpCode)}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-[13.5px] font-extrabold text-white shadow-lg disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {busy
                  ? 'Đang xác minh mã OTP...'
                  : step === 'reg_otp'
                  ? 'Xác nhận OTP & Hoàn tất tạo tài khoản'
                  : 'Xác nhận OTP & Đăng nhập'}
              </span>
            </button>

            <p className="mt-3.5 text-[11px] text-slate-400">
              Mã hết hạn sau{' '}
              <strong className="text-indigo-500">
                {Math.floor(countdownSec / 60)}:{String(countdownSec % 60).padStart(2, '0')}
              </strong>{' '}
              · Tối đa 5 lần thử trên Server
            </p>

            {step === 'login_otp' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleLoginInit}
                className="mt-3 rounded-xl bg-indigo-500/15 px-4 py-2 text-[12px] font-bold text-indigo-400 hover:bg-indigo-500/25 disabled:opacity-40"
              >
                Gửi lại mã OTP mới qua Email
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  savePendingRegOtp(null);
                  setStep('input');
                }}
                className="mt-3 rounded-xl bg-indigo-500/15 px-4 py-2 text-[12px] font-bold text-indigo-400 hover:bg-indigo-500/25 disabled:opacity-40"
              >
                Gửi lại mã OTP mới (Quay lại bước 1)
              </button>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
