using System.Threading.Tasks;
using MiniLms.Security.Dtos;
using Volo.Abp.Application.Services;

namespace MiniLms.Security;

public interface IAuthSecurityAppService : IApplicationService
{
    Task<EmailSettingDto> GetEmailSettingAsync();
    Task<EmailSettingDto> UpdateEmailSettingAsync(UpdateEmailSettingDto input);
    Task TestSendEmailAsync(string toEmail);

    Task RequestInstructorRegisterAsync(RequestInstructorRegisterDto input);
    Task<string> CompleteRegisterPasswordAsync(CompleteRegisterPasswordDto input);

    Task<RequestLoginOtpResultDto> RequestLoginOtpAsync(RequestLoginOtpDto input);
    Task VerifyLoginOtpAsync(VerifyLoginOtpDto input);

    Task ForgotPasswordAsync(ForgotPasswordRequestDto input);
    Task ResetPasswordByTokenAsync(ResetPasswordByTokenDto input);
}