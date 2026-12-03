import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { lmsService } from '../api/lmsService';

export const ConfirmRegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successUserName, setSuccessUserName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage('Thiếu mã xác thực (Token) trên đường dẫn.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp.');
      return;
    }

    setIsLoading(true);
    try {
      const userName = await lmsService.completeRegisterPassword({ token, password });
      setSuccessUserName(userName);
    } catch (err: any) {
      setErrorMessage(
        err.response?.data?.error?.message ||
          'Xác nhận thất bại. Liên kết có thể đã hết hạn hoặc mật khẩu chưa đủ mạnh (cần chữ hoa, chữ thường, số và ký tự đặc biệt).'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 440, margin: '60px auto', padding: 28, backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: 12 }}>
      <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>Xác nhận Email & Đặt mật khẩu</h2>

      {successUserName ? (
        <div style={{ padding: 16, backgroundColor: '#ecfdf5', border: '1px solid #10b981', borderRadius: 10, color: '#065f46' }}>
          <p style={{ marginTop: 0, fontWeight: 700 }}>Kích hoạt tài khoản "{successUserName}" thành công!</p>
          <p style={{ fontSize: 13.5 }}>Bạn đã có thể đăng nhập vào hệ thống bằng mật khẩu vừa đặt.</p>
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
              Mật khẩu mới * <span style={{ fontWeight: 400, color: '#64748b', fontSize: 12 }}>(VD: Teacher@123)</span>
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #94a3b8' }}
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <label style={{ display: 'block', marginBottom: 6, fontWeight: 600, fontSize: 14 }}>
              Nhập lại mật khẩu *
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
            {isLoading ? 'Đang kích hoạt...' : 'Xác nhận & Lưu mật khẩu'}
          </button>

          <div style={{ marginTop: 14, fontSize: 13 }}>
            <Link to="/login" style={{ color: '#2563eb', textDecoration: 'none' }}>Quay lại Đăng nhập</Link>
          </div>
        </form>
      )}
    </div>
  );
};