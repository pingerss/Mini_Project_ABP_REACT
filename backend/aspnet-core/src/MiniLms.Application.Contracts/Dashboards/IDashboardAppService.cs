using System;
using System.Threading.Tasks;
using MiniLms.Dashboards.Dtos;
using Volo.Abp.Application.Services;

namespace MiniLms.Dashboards;

/// <summary>
/// Dịch vụ thống kê & phân tích dữ liệu (Analytics Dashboard) dành cho Giảng viên và Admin.
/// </summary>
public interface IDashboardAppService : IApplicationService
{
    /// <summary>
    /// Lấy toàn bộ số liệu tổng hợp cho Dashboard.
    /// - Nếu là Giảng viên: chỉ lấy số liệu thuộc các khóa học và học viên của Giảng viên đó.
    /// - Nếu là Admin: lấy toàn hệ thống, hoặc lọc theo <see cref="GetDashboardSummaryInputDto.InstructorId"/> nếu được truyền vào.
    /// </summary>
    Task<DashboardSummaryDto> GetSummaryAsync(GetDashboardSummaryInputDto input);
}
