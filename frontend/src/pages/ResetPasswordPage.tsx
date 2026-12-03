import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { lmsService } from '../api/lmsService';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage('Thiếu mã xác thực (Token) trên đường dẫn.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsLoading(true);
    try {
      await lmsService.resetPasswordByToken({ token, newPassword });
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          'Đặt lại mật khẩu thất bại. Liên kết có thể đã hết hạn hoặc mật khẩu chưa đủ mạnh.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '60px auto', padding: 28, backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 12 }}>
      <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>Đặt lại mật khẩu mới</h2>

      {isSuccess ? (
        <div style={{ padding: 16, backgroundColor: '#ecfdf5', border: '1px solid #10b981', borderRadius: 10, color: '#065f46' }}>
          <p style={{ marginTop: 0, fontWeight: 700 }}>Đổi mật khẩu thành công!</p>
          <p style={{ fontSize: 13.5 }}>Bạn có thể sử dụng mật khẩu mới để đăng nhập ngay bây giờ.</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{ padding: '10px 18px', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
          >
            Đi tới trang Đăng nhập →
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          {errorMessage && (
            <div style={{ padding: 12, marginBottom: 14, backgroundColor: '#fef2f2', color: '#dc2626', borderRadius: 8, fontSize: 13.5 }}>
              {errorMessage}
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
              Mật khẩu mới *
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
              Xác nhận mật khẩu mới *
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            style={{ width: '100%', padding: 12, backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
          >
            {isLoading ? 'Đang lưu...' : 'Cập nhật mật khẩu mới'}
          </button>

          <div style={{ marginTop: 14, fontSize: 13 }}>
            <Link to="/login" style={{ color: '#2563eb', textDecoration: 'none' }}>Quay lại Đăng nhập</Link>
          </div>
        </form>
      )}
    </div>
  );
};