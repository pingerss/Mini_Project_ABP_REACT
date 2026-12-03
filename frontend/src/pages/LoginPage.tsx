import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { lmsService } from '../api/lmsService';
import { IDLE_LOGOUT_REASON_KEY, useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [username, setUsername] = useState('student');
  const [password, setPassword] = useState('1q2w3E*');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const flowIdRef = useRef(0);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const otpCode = otpDigits.join('');

  useEffect(() => {
    const idleReason = sessionStorage.getItem(IDLE_LOGOUT_REASON_KEY);
    if (idleReason) {
      setInfoMessage(idleReason);
      sessionStorage.removeItem(IDLE_LOGOUT_REASON_KEY);
    }
  }, []);

  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
    }
  }, [step]);

  const { login } = useAuth();
  const navigate = useNavigate();

  const finishLoginAndRedirect = async () => {
    const roles = await login(username, password);
    const isInstructorOrAdmin = roles.some(
      (r) => r.toLowerCase() === 'admin' || r.toLowerCase() === 'instructor'
    );
    navigate(isInstructorOrAdmin ? '/admin/dashboard' : '/');
  };

  // Bước 1: Kiểm tra mật khẩu và yêu cầu gửi OTP qua Email
  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const currentFlow = ++flowIdRef.current;
    setErrorMessage(null);
    setInfoMessage(null);
    setIsLoading(true);

    try {
      const res = await lmsService.requestLoginOtp({ userName: username, password });
      if (flowIdRef.current !== currentFlow) return;

      if (!res.requiresOtp) {
        await finishLoginAndRedirect();
        return;
      }

      setMaskedEmail(res.maskedEmail);
      setInfoMessage(res.message || `Đã gửi mã OTP 6 số tới email ${res.maskedEmail}.`);
      setOtpDigits(['', '', '', '', '', '']);
      setStep('otp');
    } catch (err: any) {
      if (flowIdRef.current !== currentFlow) return;
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.error_description ||
        'Đăng nhập thất bại. Vui lòng kiểm tra lại tài khoản hoặc mật khẩu.';
      setErrorMessage(msg);
    } finally {
      if (flowIdRef.current === currentFlow) {
        setIsLoading(false);
      }
    }
  };

  const handleOtpChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    // Trường hợp người dùng dán hoặc nhập nhiều số vào 1 ô
    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6 - index && i < cleaned.length; i++) {
        next[index + i] = cleaned[i];
      }
      setOtpDigits(next);
      const nextFocus = Math.min(5, index + cleaned.length);
      otpInputRefs.current[nextFocus]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = '';
        setOtpDigits(next);
      } else if (index > 0) {
        const next = [...otpDigits];
        next[index - 1] = '';
        setOtpDigits(next);
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(5, pasted.length - 1);
    otpInputRefs.current[focusIdx]?.focus();
  };

  // Bước 2: Xác thực mã OTP 6 số rồi lấy JWT Token
  const handleStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || otpCode.length < 6) return;
    const currentFlow = ++flowIdRef.current;
    setErrorMessage(null);
    setIsLoading(true);

    try {
      await lmsService.verifyLoginOtp({ userName: username, otpCode: otpCode.trim() });
      if (flowIdRef.current !== currentFlow) return;
      await finishLoginAndRedirect();
    } catch (err: any) {
      if (flowIdRef.current !== currentFlow) return;
      const msg =
        err.response?.data?.error?.message ||
        'Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại.';
      setErrorMessage(msg);
    } finally {
      if (flowIdRef.current === currentFlow) {
        setIsLoading(false);
      }
    }
  };

  return (
    <div style={{ maxWidth: 420, margin: '60px auto', padding: 28, border: '1px solid #cbd5e1', borderRadius: 12, backgroundColor: '#ffffff' }}>
      <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>
        {step === 'credentials' ? 'Đăng nhập Mini LMS' : 'Xác thực OTP qua Email'}
      </h2>

      {step === 'credentials' && (
        <p style={{ fontSize: 14, color: '#475569' }}>
          Tài khoản mẫu: <b>admin</b> / <b>1q2w3E*</b>
        </p>
      )}

      {infoMessage && (
        <div style={{ padding: 12, marginBottom: 16, backgroundColor: '#eff6ff', color: '#1d4ed8', borderRadius: 8, fontSize: 13.5 }}>
          {infoMessage}
        </div>
      )}

      {errorMessage && (
        <div style={{ padding: 12, marginBottom: 16, backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: 8, fontSize: 13.5 }}>
          {errorMessage}
        </div>
      )}

      {step === 'credentials' ? (
        <form key="step-credentials" onSubmit={handleStep1Submit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Tên đăng nhập hoặc Email</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              style={{ width: '100%', padding: 10, borderRadius: 6, border: '1px solid #94a3b8' }}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>Mật khẩu</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: '100%', padding: 10, borderRadius: 6, border: '1px solid #94a3b8' }}
            />
          </div>

          <div style={{ textAlign: 'right', marginBottom: 18 }}>
            <Link to="/forgot-password" style={{ fontSize: 13, color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}>
              Quên mật khẩu?
            </Link>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            style={{
              width: '100%',
              padding: 12,
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 600,
              cursor: isLoading ? 'not-allowed' : 'pointer',
            }}
          >
            {isLoading ? 'Đang kiểm tra...' : 'Tiếp tục'}
          </button>
        </form>
      ) : (
        <form key="step-otp" onSubmit={handleStep2Submit}>
          <p style={{ fontSize: 13.5, color: '#475569', marginBottom: 14 }}>
            Nhập mã OTP 6 chữ số vừa được gửi đến Gmail <b>{maskedEmail}</b> (có hiệu lực trong 5 phút):
          </p>

          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', marginBottom: 10, fontWeight: 600 }}>Mã xác thực OTP *</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    otpInputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  onPaste={handleOtpPaste}
                  style={{
                    width: '100%',
                    height: 50,
                    borderRadius: 8,
                    border: digit ? '2px solid #2563eb' : '1.5px solid #cbd5e1',
                    backgroundColor: digit ? '#eff6ff' : '#ffffff',
                    fontSize: 22,
                    fontWeight: 700,
                    textAlign: 'center',
                    color: '#0f172a',
                    outline: 'none',
                  }}
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || otpCode.length < 6}
            style={{
              width: '100%',
              padding: 12,
              backgroundColor: '#059669',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 600,
              cursor: isLoading || otpCode.length < 6 ? 'not-allowed' : 'pointer',
            }}
          >
            {isLoading ? 'Đang xác thực OTP...' : 'Xác nhận & Đăng nhập'}
          </button>

          <button
            type="button"
            onClick={() => {
              flowIdRef.current += 1;
              setIsLoading(false);
              setOtpDigits(['', '', '', '', '', '']);
              setStep('credentials');
              setErrorMessage(null);
              setInfoMessage(null);
            }}
            style={{
              width: '100%',
              marginTop: 10,
              padding: 10,
              backgroundColor: '#f1f5f9',
              color: '#334155',
              border: '1px solid #cbd5e1',
              borderRadius: 8,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Quay lại nhập tài khoản
          </button>
        </form>
      )}

      <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0', fontSize: 13.5, color: '#475569' }}>
        <div style={{ marginBottom: 6 }}>
          Bạn là Giảng viên mới?{' '}
          <Link to="/register" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
            Đăng ký tài khoản Giảng viên →
          </Link>
        </div>
        <div style={{ fontSize: 12.5, color: '#64748b' }}>
          * Học viên sử dụng tài khoản được Giảng viên cấp để đăng nhập.
        </div>
      </div>
    </div>
  );
};
