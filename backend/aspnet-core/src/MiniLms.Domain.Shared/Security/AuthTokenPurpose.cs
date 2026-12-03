namespace MiniLms.Security;

/// <summary>
/// Mục đích của Token / OTP lưu trong bảng AuthVerificationTokens.
/// </summary>
public enum AuthTokenPurpose
{
    RegisterSetPassword = 1, // Link xác nhận email & đặt mật khẩu lần đầu khi đăng ký
    LoginOtp = 2,            // Mã OTP 6 số gửi qua email khi đăng nhập
    ResetPassword = 3        // Link đặt lại mật khẩu khi quên mật khẩu
}