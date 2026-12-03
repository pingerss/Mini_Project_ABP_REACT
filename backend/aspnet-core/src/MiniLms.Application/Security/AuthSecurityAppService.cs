using System;
using System.Linq;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using MiniLms.Security.Dtos;
using Volo.Abp;
using Volo.Abp.Application.Services;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Identity;
using Volo.Abp.Uow;
using IdentityRole = Volo.Abp.Identity.IdentityRole;
using IdentityUser = Volo.Abp.Identity.IdentityUser;

namespace MiniLms.Security;

public class AuthSecurityAppService : ApplicationService, IAuthSecurityAppService
{
    private readonly IRepository<EmailSetting, Guid> _emailSettingRepository;
    private readonly IRepository<AuthVerificationToken, Guid> _tokenRepository;
    private readonly IdentityUserManager _userManager;
    private readonly IdentityRoleManager _roleManager;
    private readonly DbGmailSenderService _gmailSender;
    private readonly IConfiguration _configuration;

    public AuthSecurityAppService(
        IRepository<EmailSetting, Guid> emailSettingRepository,
        IRepository<AuthVerificationToken, Guid> tokenRepository,
        IdentityUserManager userManager,
        IdentityRoleManager roleManager,
        DbGmailSenderService gmailSender,
        IConfiguration configuration)
    {
        _emailSettingRepository = emailSettingRepository;
        _tokenRepository = tokenRepository;
        _userManager = userManager;
        _roleManager = roleManager;
        _gmailSender = gmailSender;
        _configuration = configuration;
    }

    private string FrontendBaseUrl => (_configuration["App:ClientUrl"] ?? "http://localhost:5173").TrimEnd('/');

    // ==================== 1. CẤU HÌNH GMAIL TRONG DB (CHỈ ADMIN) ====================
    [Authorize]
    public async Task<EmailSettingDto> GetEmailSettingAsync()
    {
        EnsureAdmin();
        var setting = (await _emailSettingRepository.GetListAsync()).FirstOrDefault();
        if (setting == null) return new EmailSettingDto();

        return new EmailSettingDto
        {
            SmtpHost = setting.SmtpHost,
            SmtpPort = setting.SmtpPort,
            SenderName = setting.SenderName,
            SenderEmail = setting.SenderEmail,
            HasAppPassword = !string.IsNullOrWhiteSpace(setting.AppPassword),
            EnableSsl = setting.EnableSsl,
            IsEnabled = setting.IsEnabled
        };
    }

    [Authorize]
    public async Task<EmailSettingDto> UpdateEmailSettingAsync(UpdateEmailSettingDto input)
    {
        EnsureAdmin();
        var setting = (await _emailSettingRepository.GetListAsync()).FirstOrDefault();
        if (setting == null)
        {
            if (string.IsNullOrWhiteSpace(input.AppPassword))
                throw new UserFriendlyException("Vui lòng nhập App Password của Gmail.");

            setting = new EmailSetting(
                GuidGenerator.Create(),
                input.SmtpHost,
                input.SmtpPort,
                input.SenderName,
                input.SenderEmail,
                input.AppPassword.Replace(" ", string.Empty),
                input.EnableSsl,
                input.IsEnabled);
            await _emailSettingRepository.InsertAsync(setting, autoSave: true);
        }
        else
        {
            var pwd = string.IsNullOrWhiteSpace(input.AppPassword)
                ? setting.AppPassword
                : input.AppPassword.Replace(" ", string.Empty);

            setting.Update(input.SmtpHost, input.SmtpPort, input.SenderName, input.SenderEmail, pwd, input.EnableSsl, input.IsEnabled);
            await _emailSettingRepository.UpdateAsync(setting, autoSave: true);
        }

        return await GetEmailSettingAsync();
    }

    [Authorize]
    public async Task TestSendEmailAsync(string toEmail)
    {
        EnsureAdmin();
        await _gmailSender.SendHtmlEmailAsync(
            toEmail,
            "[Mini LMS] Kiểm tra kết nối Gmail SMTP thành công",
            "<p>Xin chào! Hệ thống Mini LMS đã kết nối thành công với Gmail SMTP lưu trong SQL Server.</p>");
    }

    // ==================== 2. ĐĂNG KÝ + GỬI MAIL ĐẶT MẬT KHẨU ====================
    [AllowAnonymous]
    public async Task RequestInstructorRegisterAsync(RequestInstructorRegisterDto input)
    {
        var expectedCode = _configuration["App:InstructorInviteCode"] ?? "TEACHER2026";
        if (!string.Equals(input.InviteCode?.Trim(), expectedCode, StringComparison.Ordinal))
            throw new UserFriendlyException("Mã mời Giảng viên không chính xác.");

        var userName = input.UserName.Trim();
        var email = input.Email.Trim();

        if (await _userManager.FindByNameAsync(userName) != null)
            throw new UserFriendlyException($"Tên đăng nhập '{userName}' đã tồn tại.");
        if (await _userManager.FindByEmailAsync(email) != null)
            throw new UserFriendlyException($"Email '{email}' đã được sử dụng.");

        if (!await _roleManager.RoleExistsAsync("Instructor"))
            await _roleManager.CreateAsync(new IdentityRole(GuidGenerator.Create(), "Instructor"));

        // Tạo user chưa có mật khẩu (PasswordHash = null) và chưa xác nhận Email
        var user = new IdentityUser(GuidGenerator.Create(), userName, email);
        var createRes = await _userManager.CreateAsync(user);
        CheckIdentityResult(createRes);

        var roleRes = await _userManager.AddToRoleAsync(user, "Instructor");
        CheckIdentityResult(roleRes);

        var tokenStr = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
        var tokenEntity = new AuthVerificationToken(
            GuidGenerator.Create(),
            user.Id,
            email,
            AuthTokenPurpose.RegisterSetPassword,
            tokenStr,
            Clock.Now.AddMinutes(30));
        await _tokenRepository.InsertAsync(tokenEntity, autoSave: true);

        var confirmUrl = $"{FrontendBaseUrl}/confirm-register?token={tokenStr}";
        var html = $@"
            <div style='font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;'>
              <h2 style='color: #1e3a8a;'>Chào mừng {userName} đến với Mini LMS!</h2>
              <p>Bạn vừa đăng ký tài khoản Giảng viên. Vui lòng bấm vào nút bên dưới để xác nhận Email và đặt mật khẩu cho tài khoản:</p>
              <p style='margin: 24px 0;'>
                <a href='{confirmUrl}' style='background: #2563eb; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;'>
                  Xác nhận Email &amp; Đặt mật khẩu
                </a>
              </p>
              <p style='font-size: 12px; color: #64748b;'>Liên kết có hiệu lực trong 30 phút.</p>
            </div>";

        await _gmailSender.SendHtmlEmailAsync(email, "[Mini LMS] Xác nhận tài khoản & Đặt mật khẩu", html);
    }

    [AllowAnonymous]
    public async Task<string> CompleteRegisterPasswordAsync(CompleteRegisterPasswordDto input)
    {
        var record = await _tokenRepository.FirstOrDefaultAsync(x =>
            x.CodeOrToken == input.Token && x.Purpose == AuthTokenPurpose.RegisterSetPassword);

        if (record == null || record.IsUsed || record.ExpiresAt < Clock.Now)
            throw new UserFriendlyException("Liên kết xác nhận không hợp lệ hoặc đã hết hạn.");

        var user = await _userManager.GetByIdAsync(record.UserId);
        if (await _userManager.HasPasswordAsync(user))
        {
            var resetTok = await _userManager.GeneratePasswordResetTokenAsync(user);
            CheckIdentityResult(await _userManager.ResetPasswordAsync(user, resetTok, input.Password));
        }
        else
        {
            CheckIdentityResult(await _userManager.AddPasswordAsync(user, input.Password));
        }

        user.SetEmailConfirmed(true);
        CheckIdentityResult(await _userManager.UpdateAsync(user));

        record.MarkAsUsed();
        await _tokenRepository.UpdateAsync(record, autoSave: true);

        return user.UserName;
    }

    // ==================== 3. ĐĂNG NHẬP CÓ MÃ OTP GỬI EMAIL ====================
    [AllowAnonymous]
    public async Task<RequestLoginOtpResultDto> RequestLoginOtpAsync(RequestLoginOtpDto input)
    {
        var user = await _userManager.FindByNameAsync(input.UserName.Trim())
                   ?? await _userManager.FindByEmailAsync(input.UserName.Trim());

        if (user == null)
            throw new UserFriendlyException("Tài khoản hoặc mật khẩu không chính xác.");

        if (!await _userManager.HasPasswordAsync(user))
            throw new UserFriendlyException("Tài khoản chưa hoàn tất xác nhận Email và đặt mật khẩu. Vui lòng kiểm tra hộp thư Gmail.");

        if (!await _userManager.CheckPasswordAsync(user, input.Password))
            throw new UserFriendlyException("Tài khoản hoặc mật khẩu không chính xác.");

        // Bỏ qua OTP nếu là tài khoản admin mặc định (admin@abp.io) hoặc chưa cấu hình SMTP trong DB
        var smtpSetting = await _gmailSender.GetActiveSettingAsync();
        var isDefaultAdmin = string.Equals(user.UserName, "admin", StringComparison.OrdinalIgnoreCase)
                             && string.Equals(user.Email, "admin@abp.io", StringComparison.OrdinalIgnoreCase);

        if (isDefaultAdmin || smtpSetting == null)
        {
            return new RequestLoginOtpResultDto
            {
                RequiresOtp = false,
                Message = "Bỏ qua OTP cho tài khoản quản trị mặc định."
            };
        }

        // Vô hiệu hóa các mã OTP cũ chưa dùng
        var oldOtps = await _tokenRepository.GetListAsync(x =>
            x.UserId == user.Id && x.Purpose == AuthTokenPurpose.LoginOtp && !x.IsUsed);
        foreach (var old in oldOtps)
        {
            old.MarkAsUsed();
            await _tokenRepository.UpdateAsync(old);
        }

        // Tạo mã OTP 6 chữ số ngẫu nhiên
        var otpCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
        var otpToken = new AuthVerificationToken(
            GuidGenerator.Create(),
            user.Id,
            user.Email,
            AuthTokenPurpose.LoginOtp,
            otpCode,
            Clock.Now.AddMinutes(5));
        await _tokenRepository.InsertAsync(otpToken, autoSave: true);

        var html = $@"
            <div style='font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;'>
              <h2 style='color: #1e3a8a;'>Mã xác thực đăng nhập (OTP)</h2>
              <p>Xin chào <b>{user.UserName}</b>, mã OTP để hoàn tất đăng nhập vào Mini LMS của bạn là:</p>
              <div style='font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb; background: #eff6ff; padding: 16px; text-align: center; border-radius: 8px; margin: 18px 0;'>
                {otpCode}
              </div>
              <p style='font-size: 13px; color: #64748b;'>Mã có hiệu lực trong <b>5 phút</b>. Tuyệt đối không chia sẻ mã này cho bất kỳ ai.</p>
            </div>";

        await _gmailSender.SendHtmlEmailAsync(user.Email, $"[Mini LMS] Mã OTP đăng nhập: {otpCode}", html);

        return new RequestLoginOtpResultDto
        {
            RequiresOtp = true,
            MaskedEmail = MaskEmail(user.Email),
            Message = $"Đã gửi mã OTP 6 chữ số tới email {MaskEmail(user.Email)}."
        };
    }

    [AllowAnonymous]
    public async Task VerifyLoginOtpAsync(VerifyLoginOtpDto input)
    {
        var user = await _userManager.FindByNameAsync(input.UserName.Trim())
                   ?? await _userManager.FindByEmailAsync(input.UserName.Trim());
        if (user == null)
            throw new UserFriendlyException("Tài khoản không tồn tại.");

        var activeOtps = await _tokenRepository.GetListAsync(x =>
            x.UserId == user.Id && x.Purpose == AuthTokenPurpose.LoginOtp && !x.IsUsed);
        var latestOtp = activeOtps.OrderByDescending(x => x.CreationTime).FirstOrDefault();

        if (latestOtp == null || latestOtp.ExpiresAt < Clock.Now)
            throw new UserFriendlyException("Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng đăng nhập lại để lấy mã mới.");

        if (latestOtp.FailedAttempts >= 5)
        {
            using (var uow = UnitOfWorkManager.Begin(new AbpUnitOfWorkOptions(), requiresNew: true))
            {
                latestOtp.MarkAsUsed();
                await _tokenRepository.UpdateAsync(latestOtp, autoSave: true);
                await uow.CompleteAsync();
            }
            throw new UserFriendlyException("Bạn đã nhập sai OTP quá 5 lần. Vui lòng quay lại để yêu cầu mã OTP mới.");
        }

        if (!string.Equals(latestOtp.CodeOrToken, input.OtpCode.Trim(), StringComparison.Ordinal))
        {
            // WHY: Trong ABP Framework, khi throw Exception, UnitOfWork mặc định sẽ Rollback toàn bộ thay đổi DB.
            // Do đó ta phải mở một UnitOfWork độc lập (requiresNew: true) và CompleteAsync() trước khi throw
            // để số lần nhập sai (FailedAttempts) và trạng thái khóa OTP được lưu thật xuống SQL Server.
            using (var uow = UnitOfWorkManager.Begin(new AbpUnitOfWorkOptions(), requiresNew: true))
            {
                latestOtp.IncrementFailedAttempts();
                if (latestOtp.FailedAttempts >= 5)
                {
                    latestOtp.MarkAsUsed();
                }
                await _tokenRepository.UpdateAsync(latestOtp, autoSave: true);
                await uow.CompleteAsync();
            }

            var remaining = 5 - latestOtp.FailedAttempts;
            if (remaining <= 0)
            {
                throw new UserFriendlyException("Bạn đã nhập sai OTP 5 lần. Mã OTP đã bị vô hiệu hóa, vui lòng quay lại đăng nhập để lấy mã mới.");
            }
            throw new UserFriendlyException($"Mã OTP chưa đúng. Còn {remaining} lần thử.");
        }

        latestOtp.MarkAsUsed();
        await _tokenRepository.UpdateAsync(latestOtp, autoSave: true);
    }

    // ==================== 4. QUÊN MẬT KHẨU & ĐẶT LẠI QUA MAIL ====================
    [AllowAnonymous]
    public async Task ForgotPasswordAsync(ForgotPasswordRequestDto input)
    {
        var user = await _userManager.FindByEmailAsync(input.Email.Trim());
        // Vì lý do bảo mật, luôn trả thông báo thành công chung để tránh dò email
        if (user == null) return;

        var tokenStr = Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N");
        var resetToken = new AuthVerificationToken(
            GuidGenerator.Create(),
            user.Id,
            user.Email,
            AuthTokenPurpose.ResetPassword,
            tokenStr,
            Clock.Now.AddMinutes(30));
        await _tokenRepository.InsertAsync(resetToken, autoSave: true);

        var resetUrl = $"{FrontendBaseUrl}/reset-password?token={tokenStr}";
        var html = $@"
            <div style='font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 10px;'>
              <h2 style='color: #1e3a8a;'>Yêu cầu đặt lại mật khẩu</h2>
              <p>Xin chào <b>{user.UserName}</b>, chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Bấm vào nút bên dưới để đặt mật khẩu mới:</p>
              <p style='margin: 24px 0;'>
                <a href='{resetUrl}' style='background: #dc2626; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;'>
                  Đặt lại mật khẩu
                </a>
              </p>
              <p style='font-size: 12px; color: #64748b;'>Liên kết có hiệu lực trong 30 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>
            </div>";

        await _gmailSender.SendHtmlEmailAsync(user.Email, "[Mini LMS] Đặt lại mật khẩu tài khoản", html);
    }

    [AllowAnonymous]
    public async Task ResetPasswordByTokenAsync(ResetPasswordByTokenDto input)
    {
        var record = await _tokenRepository.FirstOrDefaultAsync(x =>
            x.CodeOrToken == input.Token && x.Purpose == AuthTokenPurpose.ResetPassword);

        if (record == null || record.IsUsed || record.ExpiresAt < Clock.Now)
            throw new UserFriendlyException("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");

        var user = await _userManager.GetByIdAsync(record.UserId);
        var identityToken = await _userManager.GeneratePasswordResetTokenAsync(user);
        CheckIdentityResult(await _userManager.ResetPasswordAsync(user, identityToken, input.NewPassword));

        record.MarkAsUsed();
        await _tokenRepository.UpdateAsync(record, autoSave: true);
    }

    private void EnsureAdmin()
    {
        if (!CurrentUser.IsInRole("admin"))
            throw new AbpAuthorizationException("Chỉ Admin mới được phép cấu hình Email hệ thống.");
    }

    private static string MaskEmail(string email)
    {
        var parts = email.Split('@');
        if (parts.Length != 2 || parts[0].Length <= 2) return email;
        return $"{parts[0][0]}***{parts[0][^1]}@{parts[1]}";
    }

    private static void CheckIdentityResult(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new UserFriendlyException(string.Join(" | ", result.Errors.Select(e => e.Description)));
    }
}