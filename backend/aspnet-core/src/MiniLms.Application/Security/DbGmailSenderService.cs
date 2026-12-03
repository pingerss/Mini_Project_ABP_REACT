using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Mail;
using System.Threading.Tasks;
using Volo.Abp;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;

namespace MiniLms.Security;

public class DbGmailSenderService : ITransientDependency
{
    private static readonly HttpClient SharedHttpClient = new HttpClient();
    private readonly IRepository<EmailSetting, Guid> _emailSettingRepository;

    public DbGmailSenderService(IRepository<EmailSetting, Guid> emailSettingRepository)
    {
        _emailSettingRepository = emailSettingRepository;
    }

    public async Task<EmailSetting?> GetActiveSettingAsync()
    {
        var list = await _emailSettingRepository.GetListAsync();
        return list.FirstOrDefault(x => x.IsEnabled);
    }

    public async Task SendHtmlEmailAsync(string toEmail, string subject, string htmlBody)
    {
        var setting = await GetActiveSettingAsync();
        if (setting == null || string.IsNullOrWhiteSpace(setting.SenderEmail) || string.IsNullOrWhiteSpace(setting.AppPassword))
        {
            throw new UserFriendlyException("Hệ thống chưa cấu hình Email gửi đi (EmailSettings trong Database). Vui lòng liên hệ Admin.");
        }

        var keyOrPassword = setting.AppPassword.Trim();

        // 1. Nếu Key bắt đầu bằng "re_" -> Gửi qua Resend HTTP API
        if (keyOrPassword.StartsWith("re_", StringComparison.OrdinalIgnoreCase))
        {
            await SendViaResendApiAsync(setting, toEmail, subject, htmlBody);
            return;
        }

        // 2. Fallback: Gửi qua SMTP chuẩn của .NET 8 (Gmail App Password / Mailtrap...)
        using var mail = new MailMessage
        {
            From = new MailAddress(setting.SenderEmail.Trim(), setting.SenderName),
            Subject = subject,
            Body = htmlBody,
            IsBodyHtml = true
        };
        mail.To.Add(toEmail.Trim());

        using var smtpClient = new SmtpClient(setting.SmtpHost, setting.SmtpPort)
        {
            EnableSsl = setting.EnableSsl,
            Credentials = new NetworkCredential(setting.SenderEmail.Trim(), keyOrPassword)
        };
        await smtpClient.SendMailAsync(mail);
    }

    private static async Task SendViaResendApiAsync(EmailSetting setting, string toEmail, string subject, string htmlBody)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", setting.AppPassword.Trim());

        var payload = new
        {
            from = $"{setting.SenderName} <{setting.SenderEmail.Trim()}>",
            to = new[] { toEmail.Trim() },
            subject,
            html = htmlBody
        };

        request.Content = JsonContent.Create(payload);

        using var response = await SharedHttpClient.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            var errBody = await response.Content.ReadAsStringAsync();
            throw new UserFriendlyException($"Gửi email qua Resend API thất bại ({(int)response.StatusCode}): {errBody}");
        }
    }
}