import React, { useEffect, useState } from 'react';
import { lmsService } from '../api/lmsService';

export const AdminEmailSettingsPage: React.FC = () => {
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(587);
  const [senderName, setSenderName] = useState('Mini LMS System');
  const [senderEmail, setSenderEmail] = useState('');
  const [appPassword, setAppPassword] = useState('');
  const [hasAppPassword, setHasAppPassword] = useState(false);
  const [enableSsl, setEnableSsl] = useState(true);
  const [isEnabled, setIsEnabled] = useState(true);

  const [testEmail, setTestEmail] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    lmsService
      .getEmailSetting()
      .then((data) => {
        if (data) {
          setSmtpHost(data.smtpHost || 'smtp.gmail.com');
          setSmtpPort(data.smtpPort || 587);
          setSenderName(data.senderName || 'Mini LMS System');
          setSenderEmail(data.senderEmail || '');
          setHasAppPassword(Boolean(data.hasAppPassword));
          setEnableSsl(data.enableSsl ?? true);
          setIsEnabled(data.isEnabled ?? true);
        }
      })
      .catch((err) => {
        setMessage({
          type: 'error',
          text: err.response?.data?.error?.message || 'Chỉ tài khoản Admin mới có quyền xem cấu hình Email.',
        });
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setIsSaving(true);
    try {
      const updated = await lmsService.updateEmailSetting({
        smtpHost,
        smtpPort,
        senderName,
        senderEmail,
        appPassword: appPassword || undefined,
        enableSsl,
        isEnabled,
      });
      setHasAppPassword(Boolean(updated.hasAppPassword));
      setAppPassword('');
      setMessage({ type: 'success', text: 'Đã lưu cấu hình Gmail SMTP vào Database thành công!' });
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error?.message || 'Lưu cấu hình thất bại.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmail.trim()) return;
    setMessage(null);
    setIsTesting(true);
    try {
      await lmsService.testSendEmail(testEmail.trim());
      setMessage({ type: 'success', text: `Đã gửi email kiểm tra tới ${testEmail}! Hãy kiểm tra hộp thư.` });
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.error?.message || 'Gửi mail thử thất bại. Kiểm tra lại SenderEmail và App Password 16 ký tự.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '32px auto', padding: '0 20px' }}>
      <div style={{ padding: 24, backgroundColor: '#ffffff', borderRadius: 12, border: '1px solid #cbd5e1' }}>
        <h2 style={{ marginTop: 0, color: '#1e3a8a' }}>Cấu hình Gmail SMTP (Lưu trong SQL Server)</h2>
        <p style={{ fontSize: 13.5, color: '#475569', lineHeight: 1.5 }}>
          Cấu hình tài khoản Gmail dùng để gửi mã OTP đăng nhập, link xác nhận đăng ký và link đặt lại mật khẩu.
        </p>

        {message && (
          <div
            style={{
              padding: 12,
              marginBottom: 16,
              borderRadius: 8,
              fontSize: 13.5,
              backgroundColor: message.type === 'success' ? '#ecfdf5' : '#fef2f2',
              color: message.type === 'success' ? '#065f46' : '#dc2626',
            }}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSave}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12, marginBottom: 14 }}>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>SMTP Host *</label>
              <input
                type="text"
                required
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>SMTP Port *</label>
              <input
                type="number"
                required
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
                style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>Tên người gửi *</label>
            <input
              type="text"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>Gmail gửi đi (Sender Email) *</label>
            <input
              type="email"
              required
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="your-email@gmail.com"
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ display: 'block', fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
              Gmail App Password (16 ký tự) {hasAppPassword ? '(Đã lưu trong DB - để trống nếu giữ nguyên)' : '*'}
            </label>
            <input
              type="password"
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
              placeholder={hasAppPassword ? '••••••••••••••••' : 'Nhập 16 ký tự App Password của Google'}
              required={!hasAppPassword}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 20, marginBottom: 18, fontSize: 13.5 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={enableSsl} onChange={(e) => setEnableSsl(e.target.checked)} />
              Bật SSL/STARTTLS
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={isEnabled} onChange={(e) => setIsEnabled(e.target.checked)} />
              Kích hoạt gửi Email OTP & Xác nhận
            </label>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            style={{ padding: '10px 20px', backgroundColor: '#2563eb', color: '#ffffff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
          >
            {isSaving ? 'Đang lưu...' : 'Lưu cấu hình vào DB'}
          </button>
        </form>

        <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid #e2e8f0' }}>
          <h4 style={{ marginTop: 0, marginBottom: 10, color: '#0f172a' }}>Kiểm tra gửi Email thử</h4>
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Nhập Gmail người nhận để test..."
              style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #cbd5e1' }}
            />
            <button
              type="button"
              disabled={isTesting || !testEmail.trim()}
              onClick={handleTestEmail}
              style={{ padding: '10px 16px', backgroundColor: '#059669', color: '#ffffff', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
            >
              {isTesting ? 'Đang gửi...' : 'Gửi Email Test thử'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};