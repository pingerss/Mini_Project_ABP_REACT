using System;
using Volo.Abp;
using Volo.Abp.Domain.Entities.Auditing;

namespace MiniLms.Security;

/// <summary>
/// Bảng AuthVerificationTokens: Lưu mã OTP đăng nhập (6 số) và Token link Email (Đăng ký / Quên mật khẩu).
/// </summary>
public class AuthVerificationToken : CreationAuditedEntity<Guid>
{
    public Guid UserId { get; private set; }
    public string Email { get; private set; } = string.Empty;
    public AuthTokenPurpose Purpose { get; private set; }
    public string CodeOrToken { get; private set; } = string.Empty;
    public DateTime ExpiresAt { get; private set; }
    public bool IsUsed { get; private set; }
    public int FailedAttempts { get; private set; }

    protected AuthVerificationToken() { }

    public AuthVerificationToken(
        Guid id,
        Guid userId,
        string email,
        AuthTokenPurpose purpose,
        string codeOrToken,
        DateTime expiresAt)
        : base(id)
    {
        UserId = userId;
        Email = Check.NotNullOrWhiteSpace(email, nameof(email), maxLength: 256);
        Purpose = purpose;
        CodeOrToken = Check.NotNullOrWhiteSpace(codeOrToken, nameof(codeOrToken), maxLength: 256);
        ExpiresAt = expiresAt;
        IsUsed = false;
        FailedAttempts = 0;
    }

    public void MarkAsUsed() => IsUsed = true;

    public void IncrementFailedAttempts() => FailedAttempts++;
}