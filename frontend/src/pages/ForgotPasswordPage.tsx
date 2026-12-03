import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { lmsService } from '../api/lmsService';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await lmsService.forgotPassword(email);
      setIsSent(true);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.error?.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '60px auto', padding: 28, backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 12 }}>
      <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>Quên mật khẩu</h2>

      {isSent ? (
        <div style={{ padding: 16, backgroundColor: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 10, color: '#1e3a8a' }}>
          <p style={{ marginTop: 0, fontWeight: 700 }}>Đã gửi hướng dẫn đặt lại mật khẩu!</p>
          <p style={{ fontSize: 13.5, lineHeight: 1.6 }}>
            Nếu email <b>{email}</b> tồn tại trong hệ thống, bạn sẽ nhận được thư kèm nút <b>"Đặt lại mật khẩu"</b> trong hộp thư Gmail.
          </p>
          <Link to="/login" style={{ color: '#1d4ed8', fontWeight: 600, textDecoration: 'none', fontSize: 14 }}>
            Quay về trang Đăng nhập →
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <p style={{ fontSize: 13.5, color: '#475569', marginBottom: 16 }}>
            Nhập địa chỉ Gmail đã đăng ký tài khoản để nhận đường dẫn đặt lại mật khẩu.
          </p>

          {errorMessage && (
            <div style={{ padding: 12, marginBottom: 14, backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: 8, fontSize: 13.5 }}>
              {errorMessage}
            </div>
          )}

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>Địa chỉ Gmail *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="example@gmail.com"
              required
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            style={{ width: '100%', padding: 12, backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
          >
            {isLoading ? 'Đang gửi email...' : 'Gửi yêu cầu đặt lại mật khẩu'}
          </button>

          <div style={{ marginTop: 14, fontSize: 13 }}>
            <Link to="/login" style={{ color: '#2563eb', textDecoration: 'none' }}>Quay lại Đăng nhập</Link>
          </div>
        </form>
      )}
    </div>
  );
};