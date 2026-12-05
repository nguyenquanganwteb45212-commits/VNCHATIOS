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
  Globe,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UserPlus,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  checkAccountOnServer,
  completePasswordResetOnServer,
  completeRegisterOnServer,
  evaluatePasswordStrength,
  fetchCaptchaFromServer,
  fetchHealth,
  getApiBaseUrl,
  getDeviceFingerprint,
  init2FALoginOnServer,
  isNativeCapacitorApp,
  requestPasswordResetOtpOnServer,
  requestRegisterOtpOnServer,
  setApiBaseUrl,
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
  const [loginSuccessNote, setLoginSuccessNote] = useState('');
  const [loginChallengeToken, setLoginChallengeToken] = useState('');
  const [idCheckState, setIdCheckState] = useState({
    status: 'idle', // idle | checking | valid | not_found | invalid_format | banned | offline
    message: '',
    maskedEmail: '',
  });

  // Forgot Password / Recovery state (2-step Email OTP -> New Strong Password)
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotChallengeToken, setForgotChallengeToken] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotOtpFocused, setForgotOtpFocused] = useState(false);
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotConfirmPass, setForgotConfirmPass] = useState('');
  const [showForgotPass, setShowForgotPass] = useState(false);
  const [forgotMinLen, setForgotMinLen] = useState(8);
  const [forgotError, setForgotError] = useState('');
  const forgotOtpInputRef = useRef(null);

  // Online Server Connection State (for Signed .ipa over Internet / 4G / Wi-Fi)
  const [serverOnline, setServerOnline] = useState(null); // null | true | false
  const [showServerConfig, setShowServerConfig] = useState(
    () => isNativeCapacitorApp() && !getApiBaseUrl()
  );
  const [serverUrlDraft, setServerUrlDraft] = useState(() => getApiBaseUrl());
  const [checkingServer, setCheckingServer] = useState(false);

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
  const forgotStrength = evaluatePasswordStrength(forgotNewPass, forgotIdentifier, forgotMinLen);

  const probeOnlineServer = useCallback(async () => {
    setCheckingServer(true);
    try {
      const h = await fetchHealth();
      const ok = Boolean(h && (h.status === 'ONLINE' || h.status === 'EMERGENCY_LOCKDOWN'));
      setServerOnline(ok);
      if (ok) setShowServerConfig(false);
      return ok;
    } catch {
      setServerOnline(false);
      return false;
    } finally {
      setCheckingServer(false);
    }
  }, []);

  useEffect(() => {
    probeOnlineServer();
  }, [probeOnlineServer]);

  // Live automatic check for Login SĐT / Email (debounced 420ms -> checks format & server existence!)
  useEffect(() => {
    if (mode !== 'login' || step !== 'input') return undefined;
    const raw = loginIdentifier.trim();
    if (!raw) {
      setIdCheckState({ status: 'idle', message: '', maskedEmail: '' });
      return undefined;
    }
    const isEmail = raw.includes('@');
    const digitsOnly = raw.replace(/\D/g, '');
    const formatOk = isEmail
      ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw)
      : digitsOnly.length >= 9 && digitsOnly.length <= 11;

    if (!formatOk) {
      if (raw.length >= 4) {
        setIdCheckState({
          status: 'invalid_format',
          message: isEmail
            ? 'Email chưa đúng định dạng (vd: tenban@gmail.com)'
            : 'Số điện thoại cần 9–11 chữ số',
          maskedEmail: '',
        });
      } else {
        setIdCheckState({ status: 'idle', message: '', maskedEmail: '' });
      }
      return undefined;
    }

    let cancelled = false;
    setIdCheckState({ status: 'checking', message: 'Đang kiểm tra trên Server...', maskedEmail: '' });
    const timer = setTimeout(async () => {
      try {
        const res = await checkAccountOnServer(raw);
        if (cancelled) return;
        setServerOnline(true);
        if (!res.validFormat) {
          setIdCheckState({ status: 'invalid_format', message: res.reason || 'Định dạng chưa hợp lệ', maskedEmail: '' });
        } else if (!res.exists) {
          setIdCheckState({
            status: 'not_found',
            message: res.reason || 'Tài khoản chưa tồn tại trên hệ thống',
            maskedEmail: '',
          });
        } else if (res.banned) {
          setIdCheckState({
            status: 'banned',
            message: res.permanentBan
              ? 'Tài khoản này đã bị khóa vĩnh viễn'
              : 'Tài khoản này đang bị khóa bởi quản trị viên',
            maskedEmail: res.maskedEmail || '',
          });
        } else {
          setIdCheckState({
            status: 'valid',
            message: res.maskedEmail
              ? `Hợp lệ · Mã OTP 2FA gửi tới ${res.maskedEmail}`
              : 'Tài khoản hợp lệ trên hệ thống',
            maskedEmail: res.maskedEmail || '',
          });
        }
      } catch {
        if (cancelled) return;
        setServerOnline(false);
        setIdCheckState({
          status: 'offline',
          message: 'Không kết nối được Server Online — kiểm tra mạng hoặc cấu hình Server',
          maskedEmail: '',
        });
      }
    }, 420);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loginIdentifier, mode, step]);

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

  const handleForgotInit = async (e) => {
    e?.preventDefault();
    const target = forgotIdentifier.trim();
    if (!target) {
      setForgotError('Vui lòng nhập Số điện thoại hoặc Email đã đăng ký!');
      return;
    }
    setBusy(true);
    setForgotError('');
    try {
      const res = await requestPasswordResetOtpOnServer(target);
      setForgotChallengeToken(res.resetChallengeToken);
      setMaskedTarget(res.maskedTarget || target);
      setDeliveryMode(res.mode || 'smtp');
      setForgotMinLen(res.minPasswordLen || 8);
      setForgotOtpCode('');
      setForgotNewPass('');
      setForgotConfirmPass('');
      setCountdownSec(res.expiresInSec || 300);
      setStep('forgot_verify');
      onNotify?.(
        res.mode === 'owner_console_bootstrap'
          ? '🔐 Xem mã OTP khôi phục trong cửa sổ Server Console!'
          : `📧 Đã gửi mã OTP khôi phục mật khẩu tới ${res.maskedTarget}!`
      );
      setTimeout(() => forgotOtpInputRef.current?.focus(), 140);
    } catch (err) {
      setForgotError(err.message || 'Không thể gửi mã OTP khôi phục!');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotVerify = async (e) => {
    e?.preventDefault();
    const cleanCode = forgotOtpCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setForgotError('Vui lòng nhập đủ 6 chữ số OTP đã gửi về Email!');
      return;
    }
    if (!forgotStrength.ok) {
      setForgotError(
        `Mật khẩu mới chưa đủ mạnh (cần ≥${forgotMinLen} ký tự gồm HOA, thường, số và ký tự đặc biệt).`
      );
      return;
    }
    if (forgotNewPass !== forgotConfirmPass) {
      setForgotError('Mật khẩu nhập lại không khớp!');
      return;
    }
    setBusy(true);
    setForgotError('');
    try {
      await completePasswordResetOnServer({
        resetChallengeToken: forgotChallengeToken,
        code: cleanCode,
        newPassword: forgotNewPass,
      });
      setLoginIdentifier(forgotIdentifier.trim());
      setLoginPassword('');
      setLoginError('');
      setLoginSuccessNote('Khôi phục mật khẩu thành công! Hãy đăng nhập bằng mật khẩu mới.');
      setMode('login');
      setStep('input');
      onNotify?.('✅ Đã đặt lại mật khẩu mới thành công!');
    } catch (err) {
      setForgotError(err.message || 'Xác minh mã OTP khôi phục thất bại!');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveServerUrl = async (e) => {
    e?.preventDefault();
    setApiBaseUrl(serverUrlDraft);
    const ok = await probeOnlineServer();
    if (ok) {
      onNotify?.('✅ Đã kết nối Server VNCHAT Online thành công!');
    } else {
      onNotify?.('🚫 Không kết nối được link Server này! Kiểm tra lại địa chỉ HTTPS.');
    }
  };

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
                      idCheckState.status === 'valid'
                        ? dark
                          ? 'border-emerald-500/60 bg-[#131922]'
                          : 'border-emerald-500 bg-white'
                        : idCheckState.status === 'not_found' ||
                          idCheckState.status === 'invalid_format' ||
                          idCheckState.status === 'banned'
                        ? dark
                          ? 'border-rose-500/60 bg-[#131922]'
                          : 'border-rose-400 bg-white'
                        : dark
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
                        setLoginSuccessNote('');
                      }}
                      placeholder="Nhập SĐT hoặc Email đã đăng ký..."
                      className="w-full bg-transparent text-[14px] font-medium outline-none placeholder:text-slate-500"
                    />
                    {idCheckState.status === 'checking' && (
                      <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-400" />
                    )}
                    {idCheckState.status === 'valid' && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                    {(idCheckState.status === 'not_found' ||
                      idCheckState.status === 'invalid_format' ||
                      idCheckState.status === 'banned') && (
                      <XCircle className="h-4 w-4 shrink-0 text-rose-500" />
                    )}
                  </div>
                  {idCheckState.message && idCheckState.status !== 'idle' && (
                    <div
                      className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold ${
                        idCheckState.status === 'valid'
                          ? 'text-emerald-500'
                          : idCheckState.status === 'checking'
                          ? 'text-slate-400'
                          : idCheckState.status === 'offline'
                          ? 'text-amber-400'
                          : 'text-rose-500'
                      }`}
                    >
                      <span>{idCheckState.message}</span>
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-[11px] font-semibold tracking-wide text-slate-400">
                      Mật khẩu
                    </label>
                    <div className="flex items-center gap-2.5">
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                        <ShieldCheck className="h-3 w-3 text-[#3b82f6]" />
                        <span>Ẩn dấu sao (*)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotIdentifier(loginIdentifier.trim());
                          setForgotError('');
                          setLoginError('');
                          setStep('forgot_init');
                        }}
                        className="text-[11px] font-bold text-[#3b82f6] hover:underline"
                      >
                        Quên mật khẩu?
                      </button>
                    </div>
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

                {loginSuccessNote && (
                  <div className="flex items-start gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-[11.5px] font-bold text-emerald-400">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{loginSuccessNote}</span>
                  </div>
                )}

                {loginError && (
                  <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-[11.5px] font-bold text-rose-500">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    busy ||
                    !loginIdentifier.trim() ||
                    !loginPassword ||
                    idCheckState.status === 'invalid_format' ||
                    idCheckState.status === 'not_found' ||
                    idCheckState.status === 'banned'
                  }
                  className="nova-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-extrabold text-white shadow-lg transition disabled:opacity-60"
                >
                  <span>{busy ? 'Đang kiểm tra & gửi OTP Email...' : 'Tiếp tục (Nhận OTP qua Email)'}</span>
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

        {/* FORGOT PASSWORD STEP 1: ENTER SĐT / EMAIL -> SEND AUTO GMAIL OTP */}
        {step === 'forgot_init' && (
          <form onSubmit={handleForgotInit} className="flex flex-col items-center pt-2">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2e7cf6]/15 text-[#3b82f6]">
              <KeyRound className="h-7 w-7" />
            </div>
            <h3 className="mt-3 text-[20px] font-extrabold tracking-tight">Khôi phục mật khẩu</h3>
            <p className="mt-1 text-center text-[12px] leading-relaxed text-slate-400">
              Nhập Số điện thoại hoặc Email đã đăng ký. Hệ thống sẽ tự động gửi mã OTP 6 số về Email chính chủ để đặt lại mật khẩu mới.
            </p>

            <div className="mt-5 w-full space-y-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-400">
                  Số điện thoại hoặc Email tài khoản
                </label>
                <div
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                    dark
                      ? 'border-white/[0.08] bg-[#131922] focus-within:border-[#3b82f6]'
                      : 'border-slate-200 bg-white focus-within:border-[#1d6ff2]'
                  }`}
                >
                  <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={forgotIdentifier}
                    onChange={(e) => {
                      setForgotIdentifier(e.target.value);
                      setForgotError('');
                    }}
                    placeholder="Nhập SĐT hoặc Email..."
                    className="w-full bg-transparent text-[14px] font-medium outline-none placeholder:text-slate-500"
                  />
                </div>
              </div>

              {forgotError && (
                <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-[11.5px] font-bold text-rose-500">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !forgotIdentifier.trim()}
                className="nova-gradient flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-extrabold text-white shadow-lg transition disabled:opacity-60"
              >
                <span>{busy ? 'Đang gửi OTP khôi phục qua Email...' : 'Gửi mã OTP khôi phục'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {/* FORGOT PASSWORD STEP 2: VERIFY 6-DIGIT EMAIL OTP + SET NEW STRONG PASSWORD */}
        {step === 'forgot_verify' && (
          <form onSubmit={handleForgotVerify} className="flex flex-col items-center pt-1">
            <span className="rounded-full bg-[#2e7cf6]/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#3b82f6]">
              Bước 2/2 · Xác nhận OTP & Đặt mật khẩu mới
            </span>
            <h3 className="mt-2 text-[16px] font-black">{maskedTarget}</h3>
            <p className="mt-1 text-center text-[11.5px] leading-relaxed text-slate-400">
              {deliveryMode === 'owner_console_bootstrap'
                ? 'Nhập mã OTP khôi phục 6 số từ Server Console và mật khẩu mạnh mới.'
                : 'Nhập mã OTP 6 số vừa gửi về Email của bạn để đổi sang mật khẩu mới.'}
            </p>

            {/* 6-slot Recovery OTP Box */}
            <div
              onClick={() => forgotOtpInputRef.current?.focus()}
              className="relative mt-4 w-full max-w-[300px] cursor-text select-none"
            >
              <input
                ref={forgotOtpInputRef}
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={busy}
                value={forgotOtpCode}
                onFocus={() => setForgotOtpFocused(true)}
                onBlur={() => setForgotOtpFocused(false)}
                onChange={(e) => {
                  setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setForgotError('');
                }}
                onPaste={(e) => {
                  const raw = e.clipboardData?.getData('text') || '';
                  const m6 = raw.match(/\b(\d{6})\b/);
                  const clean = (m6 ? m6[1] : raw.replace(/\D/g, '')).slice(0, 6);
                  if (!clean) return;
                  e.preventDefault();
                  setForgotOtpCode(clean);
                  setForgotError('');
                }}
                aria-label="Nhập mã OTP khôi phục 6 chữ số"
                className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
              />
              <div className="grid grid-cols-6 gap-2">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const ch = forgotOtpCode[idx] || '';
                  const isCurrent =
                    forgotOtpFocused &&
                    (idx === forgotOtpCode.length || (forgotOtpCode.length === 6 && idx === 5));
                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-center rounded-xl border text-[20px] font-black transition ${
                        isCurrent
                          ? 'border-[#3b82f6] ring-2 ring-[#3b82f6]/40'
                          : ch
                          ? dark
                            ? 'border-emerald-500/60 bg-[#131922] text-white'
                            : 'border-emerald-500/60 bg-white text-slate-900'
                          : dark
                          ? 'border-white/[0.12] bg-[#131922] text-white'
                          : 'border-slate-300 bg-white text-slate-900'
                      }`}
                      style={{ height: '48px' }}
                    >
                      {ch || (isCurrent ? <span className="h-5 w-[2px] animate-pulse bg-[#3b82f6]" /> : '')}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 w-full space-y-2.5 text-left">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Mật khẩu mới (tối thiểu {forgotMinLen} ký tự)
                </label>
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                    dark
                      ? 'border-white/[0.08] bg-[#131922] focus-within:border-[#3b82f6]'
                      : 'border-slate-200 bg-white focus-within:border-[#1d6ff2]'
                  }`}
                >
                  <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                  <AsteriskPasswordInput
                    value={forgotNewPass}
                    onChange={(e) => {
                      setForgotNewPass(e.target.value);
                      setForgotError('');
                    }}
                    placeholder="VD: Vnchat@2026!Moi"
                    dark={dark}
                    strictHidden={false}
                    revealed={showForgotPass}
                    autoComplete="new-password"
                    ariaLabel="Mật khẩu mới"
                  />
                  <button
                    type="button"
                    onClick={() => setShowForgotPass((v) => !v)}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    {showForgotPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1 text-[10px]">
                  {[
                    { ok: forgotStrength.checks.minLen, label: `Tối thiểu ${forgotMinLen} ký tự` },
                    { ok: forgotStrength.checks.upper, label: 'Chữ HOA (A-Z)' },
                    { ok: forgotStrength.checks.lower, label: 'Chữ thường (a-z)' },
                    { ok: forgotStrength.checks.digit, label: 'Chữ số (0-9)' },
                    { ok: forgotStrength.checks.special, label: 'Ký tự đặc biệt' },
                    { ok: forgotStrength.checks.notWeak, label: 'Không dễ đoán' },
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

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Nhập lại mật khẩu mới
                </label>
                <div
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                    forgotConfirmPass.length > 0 && forgotConfirmPass !== forgotNewPass
                      ? 'border-rose-500/70'
                      : forgotConfirmPass.length > 0 && forgotConfirmPass === forgotNewPass
                      ? 'border-emerald-500/70'
                      : dark
                      ? 'border-white/[0.08]'
                      : 'border-slate-200'
                  } ${dark ? 'bg-[#131922]' : 'bg-white'}`}
                >
                  <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                  <AsteriskPasswordInput
                    value={forgotConfirmPass}
                    onChange={(e) => {
                      setForgotConfirmPass(e.target.value);
                      setForgotError('');
                    }}
                    placeholder="Nhập lại mật khẩu mới..."
                    dark={dark}
                    strictHidden={false}
                    revealed={showForgotPass}
                    autoComplete="new-password"
                    ariaLabel="Xác nhận mật khẩu mới"
                  />
                </div>
                {forgotConfirmPass.length > 0 && (
                  <p
                    className={`mt-1 text-[10.5px] font-semibold ${
                      forgotConfirmPass === forgotNewPass ? 'text-emerald-500' : 'text-rose-500'
                    }`}
                  >
                    {forgotConfirmPass === forgotNewPass ? '✓ Mật khẩu khớp' : '✕ Mật khẩu nhập lại chưa khớp'}
                  </p>
                )}
              </div>

              {forgotError && (
                <div className="flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-[11.5px] font-bold text-rose-500">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  busy ||
                  forgotOtpCode.length !== 6 ||
                  !forgotStrength.ok ||
                  forgotNewPass !== forgotConfirmPass
                }
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 py-3 text-[13.5px] font-extrabold text-white shadow-lg disabled:opacity-45"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{busy ? 'Đang đặt lại mật khẩu...' : 'Xác nhận OTP & Đặt mật khẩu mới'}</span>
              </button>

              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                <span>
                  Hết hạn sau{' '}
                  <strong className="text-[#3b82f6]">
                    {Math.floor(countdownSec / 60)}:{String(countdownSec % 60).padStart(2, '0')}
                  </strong>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleForgotInit}
                  className="font-bold text-[#3b82f6] hover:underline disabled:opacity-40"
                >
                  Gửi lại mã OTP
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Online Server Connection Status & Dynamic URL Config (Works seamlessly on Signed iOS .ipa over Internet!) */}
        <div className="mt-5 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
              serverOnline === true
                ? dark
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : serverOnline === false
                ? dark
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-400'
                  : 'border-rose-200 bg-rose-50 text-rose-600'
                : dark
                ? 'border-white/[0.08] bg-[#131922] text-slate-400'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            {serverOnline === true ? (
              <Wifi className="h-3 w-3" />
            ) : serverOnline === false ? (
              <WifiOff className="h-3 w-3" />
            ) : (
              <Globe className="h-3 w-3 animate-pulse" />
            )}
            <span>
              {serverOnline === true
                ? getApiBaseUrl()
                  ? `Online · ${getApiBaseUrl().replace(/^https?:\/\//i, '')}`
                  : 'Server Online · Kết nối sẵn sàng'
                : serverOnline === false
                ? 'Mất kết nối Server Online · Bấm cấu hình'
                : 'Đang kiểm tra kết nối Online...'}
            </span>
          </button>

          {showServerConfig && (
            <form
              onSubmit={handleSaveServerUrl}
              className={`mt-2.5 w-full rounded-2xl border p-3 text-left ${
                dark ? 'border-white/[0.08] bg-[#131922]' : 'border-slate-200 bg-white shadow-sm'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>Địa chỉ Server VNCHAT Online (HTTPS)</span>
                {getApiBaseUrl() && (
                  <button
                    type="button"
                    onClick={() => {
                      setServerUrlDraft('');
                      setApiBaseUrl('');
                      probeOnlineServer();
                    }}
                    className="text-[10.5px] font-semibold text-slate-500 hover:text-rose-400"
                  >
                    Đặt mặc định
                  </button>
                )}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={serverUrlDraft}
                  onChange={(e) => setServerUrlDraft(e.target.value)}
                  placeholder="https://vnchat-server.onrender.com"
                  className={`min-w-0 flex-1 rounded-xl border px-2.5 py-2 text-[12px] outline-none ${
                    dark
                      ? 'border-white/[0.08] bg-[#0b0f15] text-white placeholder:text-slate-500 focus:border-[#3b82f6]'
                      : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-[#1d6ff2]'
                  }`}
                />
                <button
                  type="submit"
                  disabled={checkingServer}
                  className="shrink-0 rounded-xl bg-[#2e7cf6] px-3 py-2 text-[11.5px] font-bold text-white disabled:opacity-50"
                >
                  {checkingServer ? '...' : 'Kết nối'}
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
