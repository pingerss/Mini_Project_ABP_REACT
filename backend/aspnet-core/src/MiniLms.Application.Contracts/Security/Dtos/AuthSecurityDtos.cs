using System;
using System.ComponentModel.DataAnnotations;

namespace MiniLms.Security.Dtos;

// === 1. Cấu hình Gmail SMTP lưu DB ===
public class EmailSettingDto
{
    public string SmtpHost { get; set; } = "smtp.gmail.com";
    public int SmtpPort { get; set; } = 587;
    public string SenderName { get; set; } = "Mini LMS System";
    public string SenderEmail { get; set; } = string.Empty;
    public bool HasAppPassword { get; set; }
    public bool EnableSsl { get; set; } = true;
    public bool IsEnabled { get; set; } = true;
}

public class UpdateEmailSettingDto
{
    [Required] [StringLength(200)] public string SmtpHost { get; set; } = "smtp.gmail.com";
    [Range(1, 65535)] public int SmtpPort { get; set; } = 587;
    [Required] [StringLength(200)] public string SenderName { get; set; } = "Mini LMS System";
    [Required] [EmailAddress] [StringLength(256)] public string SenderEmail { get; set; } = string.Empty;
    [StringLength(500)] public string? AppPassword { get; set; } // Để trống nếu giữ nguyên mật khẩu cũ
    public bool EnableSsl { get; set; } = true;
    public bool IsEnabled { get; set; } = true;
}

// === 2. Đăng ký qua Email xác nhận ===
public class RequestInstructorRegisterDto
{
    [Required] [StringLength(64)] public string UserName { get; set; } = string.Empty;
    [Required] [EmailAddress] [StringLength(256)] public string Email { get; set; } = string.Empty;
    [Required] [StringLength(64)] public string InviteCode { get; set; } = string.Empty;
}

public class CompleteRegisterPasswordDto
{
    [Required] public string Token { get; set; } = string.Empty;
    [Required] [StringLength(128, MinimumLength = 6)] public string Password { get; set; } = string.Empty;
}

// === 3. Đăng nhập OTP ===
public class RequestLoginOtpDto
{
    [Required] public string UserName { get; set; } = string.Empty;
    [Required] public string Password { get; set; } = string.Empty;
}

public class RequestLoginOtpResultDto
{
    public bool RequiresOtp { get; set; }
    public string MaskedEmail { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public class VerifyLoginOtpDto
{
    [Required] public string UserName { get; set; } = string.Empty;
    [Required] [StringLength(6, MinimumLength = 6)] public string OtpCode { get; set; } = string.Empty;
}

// === 4. Quên mật khẩu ===
public class ForgotPasswordRequestDto
{
    [Required] [EmailAddress] public string Email { get; set; } = string.Empty;
}

public class ResetPasswordByTokenDto
{
    [Required] public string Token { get; set; } = string.Empty;
    [Required] [StringLength(128, MinimumLength = 6)] public string NewPassword { get; set; } = string.Empty;
}