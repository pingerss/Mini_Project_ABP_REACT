using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using MiniLms.Attachments;
using MiniLms.Courses;
using MiniLms.Dashboards.Dtos;
using MiniLms.Enrollments;
using MiniLms.Quizzes;
using Volo.Abp.Application.Services;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Identity;
using Volo.Abp.Users;

namespace MiniLms.Dashboards;

/// <summary>
/// Dịch vụ Tổng hợp & Phân tích Dữ liệu (Analytics Dashboard) dành cho Giảng viên và Admin.
/// Автоматически sinh REST API bởi ABP Conventional Controllers:
/// GET /api/app/dashboard/summary?instructorId=...
/// </summary>
[Authorize]
public class DashboardAppService : ApplicationService, IDashboardAppService
{
    private readonly IRepository<Course, Guid> _courseRepository;
    private readonly IRepository<Lesson, Guid> _lessonRepository;
    private readonly IRepository<Enrollment, Guid> _enrollmentRepository;
    private readonly IRepository<LessonProgress, Guid> _progressRepository;
    private readonly IRepository<QuizQuestion, Guid> _quizQuestionRepository;
    private readonly IRepository<QuizAttempt, Guid> _quizAttemptRepository;
    private readonly IRepository<LessonSubmission, Guid> _submissionRepository;
    private readonly IRepository<IdentityUser, Guid> _userRepository;
    private readonly IdentityUserManager _userManager;

    public DashboardAppService(
        IRepository<Course, Guid> courseRepository,
        IRepository<Lesson, Guid> lessonRepository,
        IRepository<Enrollment, Guid> enrollmentRepository,
        IRepository<LessonProgress, Guid> progressRepository,
        IRepository<QuizQuestion, Guid> quizQuestionRepository,
        IRepository<QuizAttempt, Guid> quizAttemptRepository,
        IRepository<LessonSubmission, Guid> submissionRepository,
        IRepository<IdentityUser, Guid> userRepository,
        IdentityUserManager userManager)
    {
        _courseRepository = courseRepository;
        _lessonRepository = lessonRepository;
        _enrollmentRepository = enrollmentRepository;
        _progressRepository = progressRepository;
        _quizQuestionRepository = quizQuestionRepository;
        _quizAttemptRepository = quizAttemptRepository;
        _submissionRepository = submissionRepository;
        _userRepository = userRepository;
        _userManager = userManager;
    }

    /// <summary>
    /// API: GET /api/app/dashboard/summary?instructorId=...
    /// </summary>
    public async Task<DashboardSummaryDto> GetSummaryAsync(GetDashboardSummaryInputDto input)
    {
        var instructorId = input?.InstructorId;
        var isAdmin = CurrentUser.IsInRole("admin");
        var isInstructor = CurrentUser.IsInRole("Instructor");

        if (!isAdmin && !isInstructor)
        {
            throw new AbpAuthorizationException("Chỉ Giảng viên hoặc Admin mới được phép truy cập Dashboard thống kê.");
        }

        var currentUserId = CurrentUser.GetId();

        // WHY (Data Isolation - Cô lập dữ liệu theo Vai trò):
        // - Nếu người dùng là Giảng viên (không phải Admin): BẮT BUỘC ép bộ lọc theo chính ID của họ (currentUserId),
        //   bỏ qua mọi tham số instructorId truyền từ URL để ngăn chặn lỗ hổng IDOR (Insecure Direct Object Reference).
        // - Nếu người dùng là Admin: Cho phép xem toàn bộ hệ thống (targetInstructorId = null) hoặc lọc theo 1 Giảng viên bất kỳ.
        Guid? targetInstructorId = isAdmin ? instructorId : currentUserId;

        // 1. Tải danh sách Khóa học theo phạm vi phân quyền
        var allCourses = await _courseRepository.GetListAsync();
        var scopedCourses = targetInstructorId.HasValue
            ? allCourses.Where(c => c.InstructorId == targetInstructorId.Value).ToList()
            : allCourses;

        var scopedCourseIds = scopedCourses.Select(c => c.Id).ToList();

        // 2. Xây dựng danh sách Giảng viên (chỉ phục vụ Dropdown lọc trên giao diện của Admin)
        var instructorOptions = new List<DashboardInstructorOptionDto>();
        var instructorIdsInAllCourses = allCourses.Select(c => c.InstructorId).Distinct().ToList();
        var instructorUsers = new List<IdentityUser>();

        if (isAdmin)
        {
            var roleInstructors = await _userManager.GetUsersInRoleAsync("Instructor");
            var extraCreators = instructorIdsInAllCourses.Count > 0
                ? await _userRepository.GetListAsync(u => instructorIdsInAllCourses.Contains(u.Id))
                : new List<IdentityUser>();

            instructorUsers = roleInstructors
                .Concat(extraCreators)
                .GroupBy(u => u.Id)
                .Select(g => g.First())
                .OrderBy(u => u.UserName)
                .ToList();

            var courseCountByInstructor = allCourses
                .GroupBy(c => c.InstructorId)
                .ToDictionary(g => g.Key, g => g.Count());

            instructorOptions = instructorUsers
                .Select(u => new DashboardInstructorOptionDto
                {
                    Id = u.Id,
                    UserName = u.UserName,
                    Email = u.Email,
                    CourseCount = courseCountByInstructor.TryGetValue(u.Id, out var cnt) ? cnt : 0
                })
                .ToList();
        }
        else if (scopedCourseIds.Count > 0)
        {
            var scopedInstructorIds = scopedCourses.Select(c => c.InstructorId).Distinct().ToList();
            instructorUsers = await _userRepository.GetListAsync(u => scopedInstructorIds.Contains(u.Id));
        }

        // WHY (Tránh lỗi N+1 Query Problem trong ORM / EF Core):
        // Thay vì lặp qua từng Khóa học (foreach course) rồi gọi SQL SELECT đếm số bài học, học viên, bài nộp...
        // (nếu có 50 khóa học sẽ sinh ra 50 * 5 = 250 câu lệnh SQL làm nghẽn Database),
        // ta dùng mệnh đề WHERE IN (`scopedCourseIds.Contains(...)`) để tải toàn bộ dữ liệu liên quan
        // chỉ trong đúng 6 câu truy vấn批次 (Batch Queries), sau đó gom nhóm trên RAM bằng Dictionary/Lookup với độ phức tạp O(1).
        var lessons = scopedCourseIds.Count > 0
            ? await _lessonRepository.GetListAsync(l => scopedCourseIds.Contains(l.CourseId))
            : new List<Lesson>();

        var lessonIds = lessons.Select(l => l.Id).ToList();
        var lessonIdSet = lessonIds.ToHashSet();

        var quizQuestions = lessonIds.Count > 0
            ? await _quizQuestionRepository.GetListAsync(q => lessonIds.Contains(q.LessonId))
            : new List<QuizQuestion>();

        var enrollments = scopedCourseIds.Count > 0
            ? await _enrollmentRepository.GetListAsync(e => scopedCourseIds.Contains(e.CourseId))
            : new List<Enrollment>();

        var enrollmentIds = enrollments.Select(e => e.Id).ToList();

        // Chỉ tính các dữ liệu tiến độ, lượt làm quiz và bài nộp thuộc các bài học đang còn hoạt động (lessonIdSet)
        // để tránh sai lệch số liệu khi một bài học cũ đã bị xóa mềm (Soft Delete).
        var completedProgresses = (enrollmentIds.Count > 0 && lessonIds.Count > 0)
            ? (await _progressRepository.GetListAsync(p => enrollmentIds.Contains(p.EnrollmentId) && p.IsCompleted))
                .Where(p => lessonIdSet.Contains(p.LessonId))
                .ToList()
            : new List<LessonProgress>();

        var quizAttempts = (enrollmentIds.Count > 0 && lessonIds.Count > 0)
            ? (await _quizAttemptRepository.GetListAsync(a => enrollmentIds.Contains(a.EnrollmentId)))
                .Where(a => lessonIdSet.Contains(a.LessonId))
                .ToList()
            : new List<QuizAttempt>();

        var submissions = (enrollmentIds.Count > 0 && lessonIds.Count > 0)
            ? (await _submissionRepository.GetListAsync(s => enrollmentIds.Contains(s.EnrollmentId)))
                .Where(s => lessonIdSet.Contains(s.LessonId))
                .ToList()
            : new List<LessonSubmission>();

        // 3. Tải danh sách Học viên thuộc phạm vi quản lý
        // Bao gồm các học viên đã được gán vào khóa học (enrollments) HOẶC do chính Giảng viên đó tạo ra (CreatorId)
        var enrolledStudentIds = enrollments.Select(e => e.StudentId).Distinct().ToHashSet();
        var roleStudents = await _userManager.GetUsersInRoleAsync("Student");

        var visibleStudents = roleStudents
            .Where(s =>
                enrolledStudentIds.Contains(s.Id) ||
                (!targetInstructorId.HasValue) ||
                (s.CreatorId == targetInstructorId.Value))
            .ToList();

        // Phòng trường hợp có tài khoản được gán vào Enrollment nhưng chưa nằm trong roleStudents
        var missingStudentIds = enrolledStudentIds
            .Except(visibleStudents.Select(s => s.Id))
            .ToList();

        if (missingStudentIds.Count > 0)
        {
            var extraUsers = await _userRepository.GetListAsync(u => missingStudentIds.Contains(u.Id));
            visibleStudents.AddRange(extraUsers);
        }

        // WHY (In-Memory Hash Join / Dictionary Lookup O(1)):
        // Chuyển các danh sách phẳng (List<T>) thành Dictionary/Lookup theo khóa ngoại (CourseId, LessonId, EnrollmentId).
        // Khi tra cứu trong vòng lặp, Dictionary.TryGetValue hoặc Lookup[key] chỉ tốn thời gian O(1) thay vì O(N) như .Where().
        var instructorNameMap = instructorUsers.ToDictionary(u => u.Id, u => u.UserName);
        var studentMap = visibleStudents.GroupBy(u => u.Id).ToDictionary(g => g.Key, g => g.First());
        var courseMap = scopedCourses.ToDictionary(c => c.Id);
        var lessonMap = lessons.ToDictionary(l => l.Id);

        var lessonsByCourse = lessons.ToLookup(l => l.CourseId);
        var questionsByLesson = quizQuestions.ToLookup(q => q.LessonId);
        var enrollmentsByCourse = enrollments.ToLookup(e => e.CourseId);
        var enrollmentsByStudent = enrollments.ToLookup(e => e.StudentId);
        var completedCountByEnrollment = completedProgresses
            .GroupBy(p => p.EnrollmentId)
            .ToDictionary(g => g.Key, g => g.Count());
        var completedProgressesByEnrollment = completedProgresses.ToLookup(p => p.EnrollmentId);
        var attemptsByEnrollment = quizAttempts.ToLookup(a => a.EnrollmentId);
        var submissionsByEnrollment = submissions.ToLookup(s => s.EnrollmentId);

        // Hàm nội bộ tính % tiến độ của 1 lượt đăng ký (Enrollment)
        int CalculateEnrollmentProgressPercent(Enrollment enrollment)
        {
            var totalCourseLessons = lessonsByCourse[enrollment.CourseId].Count();
            if (totalCourseLessons <= 0) return 0;

            var doneLessons = completedCountByEnrollment.TryGetValue(enrollment.Id, out var c) ? c : 0;
            var pct = (int)Math.Round((double)doneLessons * 100 / totalCourseLessons);
            return Math.Clamp(pct, 0, 100);
        }

        // Hàm nội bộ kiểm tra lượt đăng ký đã hoàn thành khóa học hay chưa (dựa trên cả Status lẫn tiến độ thực tế 100% khi khóa học có bài giảng)
        bool IsEnrollmentCompleted(Enrollment enrollment)
        {
            var totalCourseLessons = lessonsByCourse[enrollment.CourseId].Count();
            if (totalCourseLessons <= 0) return false;

            if (enrollment.Status == EnrollmentStatus.Completed) return true;
            var doneLessons = completedCountByEnrollment.TryGetValue(enrollment.Id, out var c) ? c : 0;
            return doneLessons >= totalCourseLessons;
        }

        // 4. Tính toán số liệu phân tích cho từng Khóa học (CourseAnalyticsDto)
        var courseAnalyticsList = scopedCourses
            .OrderByDescending(c => c.CreationTime)
            .Select(course =>
            {
                var courseLessons = lessonsByCourse[course.Id].ToList();
                var courseQuestionCount = courseLessons.Sum(l => questionsByLesson[l.Id].Count());
                var courseEnrollments = enrollmentsByCourse[course.Id].ToList();

                var avgProgress = courseEnrollments.Count > 0
                    ? (int)Math.Round(courseEnrollments.Average(CalculateEnrollmentProgressPercent))
                    : 0;

                var courseAttempts = courseEnrollments
                    .SelectMany(e => attemptsByEnrollment[e.Id])
                    .ToList();

                var coursePassRate = courseAttempts.Count > 0
                    ? (int)Math.Round((double)courseAttempts.Count(a => a.IsPassed) * 100 / courseAttempts.Count)
                    : 0;

                var courseAvgQuizScore = courseAttempts.Count > 0
                    ? (int)Math.Round(courseAttempts.Average(a => a.ScorePercent))
                    : 0;

                var courseSubmissions = courseEnrollments
                    .SelectMany(e => submissionsByEnrollment[e.Id])
                    .ToList();

                var gradedCourseSubmissions = courseSubmissions
                    .Where(s => s.Grade.HasValue)
                    .ToList();

                var courseAvgGrade = gradedCourseSubmissions.Count > 0
                    ? (int?)Math.Round(gradedCourseSubmissions.Average(s => s.Grade!.Value))
                    : null;

                return new CourseAnalyticsDto
                {
                    CourseId = course.Id,
                    Title = course.Title,
                    InstructorName = instructorNameMap.TryGetValue(course.InstructorId, out var iName)
                        ? iName
                        : "Giảng viên",
                    Status = course.Status,
                    LessonCount = courseLessons.Count,
                    QuizQuestionCount = courseQuestionCount,
                    StudentCount = courseEnrollments.Count,
                    CompletedStudentCount = courseEnrollments.Count(IsEnrollmentCompleted),
                    ActiveStudentCount = courseEnrollments.Count(e => !IsEnrollmentCompleted(e)),
                    AverageProgressPercent = avgProgress,
                    QuizAttemptCount = courseAttempts.Count,
                    QuizPassRatePercent = coursePassRate,
                    AverageQuizScorePercent = courseAvgQuizScore,
                    SubmissionCount = courseSubmissions.Count,
                    PendingGradingCount = courseSubmissions.Count(s => !s.Grade.HasValue),
                    AverageAssignmentGrade = courseAvgGrade
                };
            })
            .ToList();

        // 5. Xây dựng hàng đợi "Bài tập đang chờ chấm điểm" (Grade == null)
        var pendingSubmissions = submissions
            .Where(s => !s.Grade.HasValue)
            .OrderByDescending(s => s.SubmittedAt)
            .Select(s =>
            {
                lessonMap.TryGetValue(s.LessonId, out var lesson);
                Course? course = null;
                if (lesson != null)
                {
                    courseMap.TryGetValue(lesson.CourseId, out course);
                }
                studentMap.TryGetValue(s.StudentId, out var student);

                return new PendingSubmissionItemDto
                {
                    SubmissionId = s.Id,
                    CourseId = course?.Id ?? Guid.Empty,
                    CourseTitle = course?.Title ?? "Khóa học",
                    LessonId = s.LessonId,
                    LessonTitle = lesson?.Title ?? "Bài học",
                    StudentId = s.StudentId,
                    StudentUserName = student?.UserName ?? "Học viên",
                    StudentEmail = student?.Email ?? string.Empty,
                    SubmissionUrl = s.SubmissionUrl,
                    Note = s.Note,
                    SubmittedAt = s.SubmittedAt
                };
            })
            .Where(item => item.CourseId != Guid.Empty)
            .ToList();

        // 6. Xây dựng bảng Theo dõi Tiến độ & Điểm số của từng Học viên (StudentPerformanceItemDto)
        var studentPerformances = visibleStudents
            .OrderByDescending(s => s.CreationTime)
            .Select(student =>
            {
                var studentEnrollments = enrollmentsByStudent[student.Id].ToList();
                var avgStudentProgress = studentEnrollments.Count > 0
                    ? (int)Math.Round(studentEnrollments.Average(CalculateEnrollmentProgressPercent))
                    : 0;

                var studentAttempts = studentEnrollments
                    .SelectMany(e => attemptsByEnrollment[e.Id])
                    .ToList();

                var avgStudentQuiz = studentAttempts.Count > 0
                    ? (int?)Math.Round(studentAttempts.Average(a => a.ScorePercent))
                    : null;

                var studentSubmissions = studentEnrollments
                    .SelectMany(e => submissionsByEnrollment[e.Id])
                    .ToList();

                var gradedStudentSubmissions = studentSubmissions
                    .Where(s => s.Grade.HasValue)
                    .ToList();

                var avgStudentGrade = gradedStudentSubmissions.Count > 0
                    ? (int?)Math.Round(gradedStudentSubmissions.Average(s => s.Grade!.Value))
                    : null;

                // Xác định thời điểm hoạt động gần nhất của Học viên (đăng ký, hoàn thành bài, làm quiz, nộp bài)
                var activityDates = new List<DateTime>();
                activityDates.AddRange(studentEnrollments.Select(e => e.EnrolledAt));
                activityDates.AddRange(
                    studentEnrollments
                        .SelectMany(e => completedProgressesByEnrollment[e.Id])
                        .Where(p => p.CompletedAt.HasValue)
                        .Select(p => p.CompletedAt!.Value));
                activityDates.AddRange(studentAttempts.Select(a => a.SubmittedAt));
                activityDates.AddRange(studentSubmissions.Select(s => s.SubmittedAt));

                return new StudentPerformanceItemDto
                {
                    StudentId = student.Id,
                    UserName = student.UserName,
                    Email = student.Email,
                    EnrolledCoursesCount = studentEnrollments.Count,
                    CompletedCoursesCount = studentEnrollments.Count(IsEnrollmentCompleted),
                    AverageProgressPercent = avgStudentProgress,
                    QuizAttemptCount = studentAttempts.Count,
                    AverageQuizScorePercent = avgStudentQuiz,
                    SubmittedAssignmentsCount = studentSubmissions.Count,
                    GradedAssignmentsCount = gradedStudentSubmissions.Count,
                    AverageAssignmentGrade = avgStudentGrade,
                    LastActivityAt = activityDates.Count > 0 ? activityDates.Max() : null
                };
            })
            .ToList();

        // 7. Tổng hợp các chỉ số KPI toàn cục
        var totalEnrollments = enrollments.Count;
        var completedEnrollments = enrollments.Count(IsEnrollmentCompleted);
        var activeEnrollments = totalEnrollments - completedEnrollments;
        var overallAvgProgress = totalEnrollments > 0
            ? (int)Math.Round(enrollments.Average(CalculateEnrollmentProgressPercent))
            : 0;

        var totalQuizAttempts = quizAttempts.Count;
        var passedQuizAttempts = quizAttempts.Count(a => a.IsPassed);
        var failedQuizAttempts = totalQuizAttempts - passedQuizAttempts;
        var overallQuizPassRate = totalQuizAttempts > 0
            ? (int)Math.Round((double)passedQuizAttempts * 100 / totalQuizAttempts)
            : 0;
        var overallAvgQuizScore = totalQuizAttempts > 0
            ? (int)Math.Round(quizAttempts.Average(a => a.ScorePercent))
            : 0;

        var gradedSubmissionsAll = submissions.Where(s => s.Grade.HasValue).ToList();
        var overallAvgAssignmentGrade = gradedSubmissionsAll.Count > 0
            ? (int?)Math.Round(gradedSubmissionsAll.Average(s => s.Grade!.Value))
            : null;

        return new DashboardSummaryDto
        {
            IsAdminView = isAdmin,
            SelectedInstructorId = targetInstructorId,

            TotalCourses = scopedCourses.Count,
            PublishedCourses = scopedCourses.Count(c => c.Status == CourseStatus.Published),
            DraftCourses = scopedCourses.Count(c => c.Status == CourseStatus.Draft),
            ArchivedCourses = scopedCourses.Count(c => c.Status == CourseStatus.Archived),
            TotalLessons = lessons.Count,
            TotalQuizQuestions = quizQuestions.Count,

            TotalUniqueStudents = visibleStudents.Count,
            TotalEnrollments = totalEnrollments,
            CompletedEnrollments = completedEnrollments,
            ActiveEnrollments = activeEnrollments,
            AverageProgressPercent = overallAvgProgress,

            TotalQuizAttempts = totalQuizAttempts,
            PassedQuizAttempts = passedQuizAttempts,
            FailedQuizAttempts = failedQuizAttempts,
            QuizPassRatePercent = overallQuizPassRate,
            AverageQuizScorePercent = overallAvgQuizScore,

            TotalSubmissions = submissions.Count,
            GradedSubmissions = gradedSubmissionsAll.Count,
            PendingGradingCount = submissions.Count - gradedSubmissionsAll.Count,
            AverageAssignmentGrade = overallAvgAssignmentGrade,

            Instructors = instructorOptions,
            CourseAnalytics = courseAnalyticsList,
            PendingSubmissions = pendingSubmissions,
            StudentPerformances = studentPerformances
        };
    }
}
