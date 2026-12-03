import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { lmsService } from '../api/lmsService';

export const RegisterPage: React.FC = () => {
  const [userName, setUserName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('TEACHER2026');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      await lmsService.requestInstructorRegister({
        userName,
        email,
        inviteCode,
      });
      setIsSubmitted(true);
    } catch (err: any) {
      const msg =
        err.response?.data?.error?.message ||
        'Đăng ký thất bại. Vui lòng kiểm tra lại Mã mời hoặc địa chỉ Gmail.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        maxWidth: 460,
        width: '100%',
        margin: '48px auto',
        padding: 28,
        backgroundColor: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: 12,
        boxShadow: '0 2px 8px rgba(15, 23, 42, 0.06)',
      }}
    >
      <div
        style={{
          display: 'inline-block',
          padding: '4px 10px',
          borderRadius: 999,
          backgroundColor: '#eff6ff',
          color: '#1d4ed8',
          fontSize: 12,
          fontWeight: 700,
          marginBottom: 10,
        }}
      >
        DÀNH CHO GIẢNG VIÊN (INSTRUCTOR)
      </div>

      <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>Đăng ký Tài khoản Giảng viên</h2>

      {isSubmitted ? (
        <div style={{ padding: 18, backgroundColor: '#ecfdf5', border: '1px solid #10b981', borderRadius: 10, color: '#065f46' }}>
          <h3 style={{ marginTop: 0, fontSize: 16 }}>Đã gửi Email xác nhận!</h3>
          <p style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 14 }}>
            Hệ thống đã gửi một thư thông báo tới Gmail <b>{email}</b>. Hãy mở hộp thư của bạn và bấm nút <b>"Xác nhận Email & Đặt mật khẩu"</b> để hoàn tất kích hoạt tài khoản.
          </p>
          <Link to="/login" style={{ color: '#047857', fontWeight: 700, textDecoration: 'none', fontSize: 14 }}>
            Quay về trang Đăng nhập →
          </Link>
        </div>
      ) : (
        <>
          <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.5, marginBottom: 18 }}>
            Nhập tên đăng nhập, Gmail thật và Mã mời. Hệ thống sẽ gửi đường dẫn xác nhận về Gmail để bạn tự đặt mật khẩu.
          </p>

          {errorMessage && (
            <div style={{ padding: 12, marginBottom: 16, backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: 8, fontSize: 13.5 }}>
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
                Tên đăng nhập (UserName) *
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Ví dụ: teacher_nam"
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
                Địa chỉ Gmail nhận xác nhận *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@gmail.com"
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
              />
            </div>

            <div style={{ marginBottom: 18 }}>
              <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
                Mã mời Giảng viên *
              </label>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
              />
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
              {isLoading ? 'Đang gửi email xác nhận...' : 'Gửi Email xác nhận đăng ký'}
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid #e2e8f0', fontSize: 13.5, color: '#475569' }}>
            Đã có tài khoản?{' '}
            <Link to="/login" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}>
              Đăng nhập ngay →
            </Link>
          </div>
        </>
      )}
    </div>
  );
};