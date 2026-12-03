using System;
using Volo.Abp;
using Volo.Abp.Domain.Entities.Auditing;

namespace MiniLms.Security;

/// <summary>
/// Bảng EmailSettings: Lưu cấu hình Gmail SMTP (SenderEmail + AppPassword) trực tiếp trong SQL Server.
/// </summary>
public class EmailSetting : AuditedEntity<Guid>
{
    public string SmtpHost { get; private set; } = "smtp.gmail.com";
    public int SmtpPort { get; private set; } = 587;
    public string SenderName { get; private set; } = "Mini LMS System";
    public string SenderEmail { get; private set; } = string.Empty;
    public string AppPassword { get; private set; } = string.Empty;
    public bool EnableSsl { get; private set; } = true;
    public bool IsEnabled { get; private set; } = true;

    protected EmailSetting() { }

    public EmailSetting(
        Guid id,
        string smtpHost,
        int smtpPort,
        string senderName,
        string senderEmail,
        string appPassword,
        bool enableSsl = true,
        bool isEnabled = true)
        : base(id)
    {
        Update(smtpHost, smtpPort, senderName, senderEmail, appPassword, enableSsl, isEnabled);
    }

    public void Update(
        string smtpHost,
        int smtpPort,
        string senderName,
        string senderEmail,
        string appPassword,
        bool enableSsl,
        bool isEnabled)
    {
        SmtpHost = Check.NotNullOrWhiteSpace(smtpHost, nameof(smtpHost), maxLength: 200);
        SmtpPort = smtpPort > 0 ? smtpPort : 587;
        SenderName = Check.NotNullOrWhiteSpace(senderName, nameof(senderName), maxLength: 200);
        SenderEmail = Check.NotNullOrWhiteSpace(senderEmail, nameof(senderEmail), maxLength: 256);
        AppPassword = Check.NotNullOrWhiteSpace(appPassword, nameof(appPassword), maxLength: 500);
        EnableSsl = enableSsl;
        IsEnabled = isEnabled;
    }
}