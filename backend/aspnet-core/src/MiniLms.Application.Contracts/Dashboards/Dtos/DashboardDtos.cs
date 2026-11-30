using System;
using System.Collections.Generic;
using MiniLms.Courses;

namespace MiniLms.Dashboards.Dtos;

/// <summary>
/// Input DTO cho bộ lọc Dashboard.
/// WHY: Trong ABP Conventional Controllers, nếu để tham số rời tên là `Guid? instructorId` (kết thúc bằng hậu tố `Id`),
/// ABP sẽ coi đó là Route Parameter bắt buộc trên URL (`/api/app/dashboard/summary/{instructorId}`) gây lỗi 404 khi gọi `/api/app/dashboard/summary`.
/// Khi bọc vào một Input DTO class, ABP sẽ tự động nhận `instructorId` dưới dạng Query String tùy chọn (`?instructorId=...`).
/// </summary>
public class GetDashboardSummaryInputDto
{
    public Guid? InstructorId { get; set; }
}

/// <summary>
/// DTO dùng cho Dropdown chọn Giảng viên (chỉ dành cho Admin để lọc số liệu theo từng Giảng viên).
/// </summary>
public class DashboardInstructorOptionDto
{
    public Guid Id { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int CourseCount { get; set; }
}

/// <summary>
/// DTO thống kê chi tiết cho từng Khóa học (dùng để vẽ Biểu đồ so sánh giữa các khóa học).
/// </summary>
public class CourseAnalyticsDto
{
    public Guid CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string InstructorName { get; set; } = string.Empty;
    public CourseStatus Status { get; set; }
    public int LessonCount { get; set; }
    public int QuizQuestionCount { get; set; }
    public int StudentCount { get; set; }
    public int CompletedStudentCount { get; set; }
    public int ActiveStudentCount { get; set; }
    public int AverageProgressPercent { get; set; }
    public int QuizAttemptCount { get; set; }
    public int QuizPassRatePercent { get; set; }
    public int AverageQuizScorePercent { get; set; }
    public int SubmissionCount { get; set; }
    public int PendingGradingCount { get; set; }
    public int? AverageAssignmentGrade { get; set; }
}

/// <summary>
/// DTO hàng đợi các bài tập thực hành của Học viên đang chờ Giảng viên chấm điểm (Grade == null).
/// </summary>
public class PendingSubmissionItemDto
{
    public Guid SubmissionId { get; set; }
    public Guid CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public Guid LessonId { get; set; }
    public string LessonTitle { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public string StudentUserName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public string SubmissionUrl { get; set; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    public DateTime SubmittedAt { get; set; }
}

/// <summary>
/// DTO theo dõi tiến độ học tập, điểm trắc nghiệm và điểm bài tập của từng Học viên.
/// </summary>
public class StudentPerformanceItemDto
{
    public Guid StudentId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public int EnrolledCoursesCount { get; set; }
    public int CompletedCoursesCount { get; set; }
    public int AverageProgressPercent { get; set; }
    public int QuizAttemptCount { get; set; }
    public int? AverageQuizScorePercent { get; set; }
    public int SubmittedAssignmentsCount { get; set; }
    public int GradedAssignmentsCount { get; set; }
    public int? AverageAssignmentGrade { get; set; }
    public DateTime? LastActivityAt { get; set; }
}

/// <summary>
/// DTO tổng hợp toàn bộ dữ liệu cho màn hình Dashboard Giảng viên & Admin.
/// WHY: Gom toàn bộ số liệu thống kê (KPI Cards + Biểu đồ + Hàng đợi chấm bài + Bảng học viên)
/// vào 1 API Response duy nhất giúp Frontend chỉ cần gọi 1 HTTP Request, tránh hiện tượng
/// "Waterfall Requests" (nhiều request nối đuôi nhau làm giao diện giật cục).
/// </summary>
public class DashboardSummaryDto
{
    public bool IsAdminView { get; set; }
    public Guid? SelectedInstructorId { get; set; }

    // === 1. KPI: Khóa học & Nội dung ===
    public int TotalCourses { get; set; }
    public int PublishedCourses { get; set; }
    public int DraftCourses { get; set; }
    public int ArchivedCourses { get; set; }
    public int TotalLessons { get; set; }
    public int TotalQuizQuestions { get; set; }

    // === 2. KPI: Học viên & Tiến độ ===
    public int TotalUniqueStudents { get; set; }
    public int TotalEnrollments { get; set; }
    public int CompletedEnrollments { get; set; }
    public int ActiveEnrollments { get; set; }
    public int AverageProgressPercent { get; set; }

    // === 3. KPI: Kết quả Kiểm tra Trắc nghiệm (Quiz) ===
    public int TotalQuizAttempts { get; set; }
    public int PassedQuizAttempts { get; set; }
    public int FailedQuizAttempts { get; set; }
    public int QuizPassRatePercent { get; set; }
    public int AverageQuizScorePercent { get; set; }

    // === 4. KPI: Bài tập nộp & Chấm điểm (Assignments) ===
    public int TotalSubmissions { get; set; }
    public int GradedSubmissions { get; set; }
    public int PendingGradingCount { get; set; }
    public int? AverageAssignmentGrade { get; set; }

    // === 5. Danh sách chi tiết cho Biểu đồ, Hàng đợi & Bảng ===
    public List<DashboardInstructorOptionDto> Instructors { get; set; } = new();
    public List<CourseAnalyticsDto> CourseAnalytics { get; set; } = new();
    public List<PendingSubmissionItemDto> PendingSubmissions { get; set; } = new();
    public List<StudentPerformanceItemDto> StudentPerformances { get; set; } = new();
}
