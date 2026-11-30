import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { lmsService, resolveFileUrl } from '../api/lmsService';
import { useAuth } from '../context/AuthContext';
import type { CourseAnalyticsDto, DashboardSummaryDto } from '../types/lms';

const COURSE_STATUS_LABELS: Record<number, { text: string; bg: string; color: string }> = {
  0: { text: 'Bản nháp', bg: '#fef3c7', color: '#92400e' },
  1: { text: 'Đã xuất bản', bg: '#dcfce7', color: '#166534' },
  2: { text: 'Lưu trữ', bg: '#e2e8f0', color: '#475569' },
};

type MetricTabKey = 'progress' | 'quizScore' | 'assignmentGrade' | 'students';

/**
 * Biểu đồ hình vành khuyên (Donut Chart) vẽ thuần bằng SVG (<circle>), không phụ thuộc bất kỳ thư viện ngoài nào.
 *
 * // WHY (Giải thích toán học & kỹ thuật vẽ SVG Donut Chart bằng strokeDasharray):
 * 1. Một đường tròn có bán kính r (ở đây r = 52) sẽ có chu vi là:
 *      C = 2 * π * r ≈ 2 * 3.14159 * 52 ≈ 326.72px
 * 2. Thuộc tính `strokeDasharray="${filledLength} ${circumference}"` của thẻ <circle> trong SVG
 *    cho phép tạo nét đứt gồm:
 *      - Đoạn có màu dài bằng `filledLength = (percent / 100) * C`
 *      - Khoảng trống còn lại dài bằng chu vi `C`
 * 3. Mặc định góc 0 độ của SVG <circle> nằm ở hướng 3 giờ (bên phải).
 *    Ta dùng `transform="rotate(-90 70 70)"` quanh tâm (70, 70) để đưa điểm bắt đầu lên hướng 12 giờ!
 */
const SvgDonutChart: React.FC<{
  percent: number;
  primaryColor: string;
  trackColor?: string;
  centerLabel: string;
  centerSubLabel: string;
}> = ({ percent, primaryColor, trackColor = '#e2e8f0', centerLabel, centerSubLabel }) => {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const filledLength = (clampedPercent / 100) * circumference;

  return (
    <div style={{ position: 'relative', width: 140, height: 140, flexShrink: 0 }}>
      <svg width={140} height={140} viewBox="0 0 140 140">
        {/* Vòng tròn nền (Track) */}
        <circle
          cx={70}
          cy={70}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={14}
        />
        {/* Vòng tròn giá trị (Progress Arc) */}
        <circle
          cx={70}
          cy={70}
          r={radius}
          fill="none"
          stroke={primaryColor}
          strokeWidth={14}
          strokeLinecap="round"
          strokeDasharray={`${filledLength} ${circumference}`}
          transform="rotate(-90 70 70)"
          style={{ transition: 'stroke-dasharray 0.5s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontSize: 22, fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
          {centerLabel}
        </span>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', marginTop: 2 }}>
          {centerSubLabel}
        </span>
      </div>
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { userName } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState<DashboardSummaryDto | null>(null);
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tab chỉ số của Biểu đồ cột so sánh các Khóa học
  const [activeMetricTab, setActiveMetricTab] = useState<MetricTabKey>('progress');

  // Bộ lọc & tìm kiếm cho Bảng theo dõi học viên
  const [studentSearch, setStudentSearch] = useState('');
  const [studentProgressFilter, setStudentProgressFilter] = useState<'all' | 'completed' | 'in_progress' | 'no_course'>('all');

  // Bật/tắt hộp kiến thức kỹ thuật (Educational Architecture Note)
  const [showLearningTips, setShowLearningTips] = useState(false);

  const loadDashboard = async (instructorFilter?: string) => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await lmsService.getDashboardSummary(instructorFilter || null);
      setSummary(data);
    } catch (err: any) {
      setError(
        err.response?.data?.error?.message ||
          'Không thể tải dữ liệu Dashboard. Hãy đảm bảo tài khoản của bạn có quyền Giảng viên hoặc Admin.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard(selectedInstructorId);
  }, [selectedInstructorId]);

  const filteredStudents = useMemo(() => {
    if (!summary) return [];
    const q = studentSearch.trim().toLowerCase();

    return summary.studentPerformances.filter((s) => {
      const matchesSearch =
        !q ||
        s.userName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (studentProgressFilter === 'completed') {
        return (
          s.enrolledCoursesCount > 0 &&
          (s.completedCoursesCount === s.enrolledCoursesCount || s.averageProgressPercent === 100)
        );
      }
      if (studentProgressFilter === 'in_progress') {
        return (
          s.enrolledCoursesCount > 0 &&
          s.completedCoursesCount < s.enrolledCoursesCount &&
          s.averageProgressPercent < 100
        );
      }
      if (studentProgressFilter === 'no_course') {
        return s.enrolledCoursesCount === 0;
      }
      return true;
    });
  }, [summary, studentSearch, studentProgressFilter]);

  const maxStudentsInCourse = useMemo(() => {
    if (!summary || summary.courseAnalytics.length === 0) return 1;
    return Math.max(1, ...summary.courseAnalytics.map((c) => c.studentCount));
  }, [summary]);

  const getCourseBarConfig = (course: CourseAnalyticsDto) => {
    if (activeMetricTab === 'progress') {
      return {
        percentWidth: course.averageProgressPercent,
        label: `${course.averageProgressPercent}%`,
        subText: `${course.completedStudentCount}/${course.studentCount} HV hoàn thành`,
        color: '#2563eb',
        bg: '#dbeafe',
      };
    }
    if (activeMetricTab === 'quizScore') {
      return {
        percentWidth: course.averageQuizScorePercent,
        label: course.quizAttemptCount > 0 ? `${course.averageQuizScorePercent}%` : 'Chưa thi',
        subText: `${course.quizAttemptCount} lượt nộp • Tỷ lệ đỗ ${course.quizPassRatePercent}%`,
        color: '#7c3aed',
        bg: '#ede9fe',
      };
    }
    if (activeMetricTab === 'assignmentGrade') {
      const grade = course.averageAssignmentGrade ?? 0;
      return {
        percentWidth: grade,
        label:
          course.averageAssignmentGrade !== null && course.averageAssignmentGrade !== undefined
            ? `${course.averageAssignmentGrade}/100`
            : 'Chưa chấm',
        subText: `${course.submissionCount} bài nộp (${course.pendingGradingCount} chờ chấm)`,
        color: '#059669',
        bg: '#d1fae5',
      };
    }
    const widthPct = Math.round((course.studentCount / maxStudentsInCourse) * 100);
    return {
      percentWidth: widthPct,
      label: `${course.studentCount} học viên`,
      subText: `${course.lessonCount} bài giảng • ${course.quizQuestionCount} câu quiz`,
      color: '#ea580c',
      bg: '#ffedd5',
    };
  };

  if (isLoading && !summary) {
    return (
      <div style={{ maxWidth: 1180, margin: '36px auto', padding: '0 20px' }}>
        <div
          style={{
            padding: 36,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            textAlign: 'center',
            color: '#475569',
            fontWeight: 600,
          }}
        >
          Đang tổng hợp số liệu thống kê Dashboard...
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div style={{ maxWidth: 1180, margin: '36px auto', padding: '0 20px' }}>
        <div
          style={{
            padding: 20,
            backgroundColor: '#fef2f2',
            color: '#dc2626',
            borderRadius: 12,
            border: '1px solid #fecaca',
            fontWeight: 600,
          }}
        >
          {error || 'Không thể tải dữ liệu Dashboard.'}
        </div>
      </div>
    );
  }

  const enrollmentCompletionRate =
    summary.totalEnrollments > 0
      ? Math.round((summary.completedEnrollments * 100) / summary.totalEnrollments)
      : 0;

  return (
    <div style={{ maxWidth: 1180, width: '100%', margin: '28px auto 60px auto', padding: '0 20px' }}>
      {/* ================= HEADER & FILTER BAR ================= */}
      <div
        style={{
          padding: '22px 24px',
          background: 'linear-gradient(135deg, #1e3a8a 0%, #1dd8d5ff 100%)',
          color: '#ffffff',
          borderRadius: 16,
          marginBottom: 24,
          boxShadow: '0 10px 25px rgba(30, 58, 138, 0.16)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 16,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.18)',
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 0.4,
              }}
            >
              {summary.isAdminView ? 'QUẢN TRỊ HỆ THỐNG (ADMIN)' : 'BẢNG ĐIỀU KHIỂN GIẢNG VIÊN'}
            </span>
            <button
              type="button"
              onClick={() => setShowLearningTips(!showLearningTips)}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                border: '1px solid rgba(254, 240, 138, 0.6)',
                backgroundColor: 'rgba(254, 240, 138, 0.15)',
                color: '#fef08a',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {showLearningTips ? 'Ẩn Giải thích Kiến trúc' : 'Xem Kiến thức Kỹ thuật từ Dashboard'}
            </button>
          </div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
            Dashboard Phân tích & Quản lý Học tập
          </h1>
          <p style={{ margin: '6px 0 0 0', color: '#dbeafe', fontSize: 14 }}>
            Xin chào <b>{userName}</b>! Theo dõi toàn diện tiến độ khóa học, tỷ lệ đỗ trắc nghiệm và chấm bài tập thực hành.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {/* Dropdown lọc theo Giảng viên (Chỉ hiển thị cho tài khoản Admin) */}
          {summary.isAdminView && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11.5, color: '#bfdbfe', fontWeight: 600 }}>
                Lọc số liệu theo Giảng viên:
              </label>
              <select
                value={selectedInstructorId}
                onChange={(e) => setSelectedInstructorId(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.35)',
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                  fontSize: 13.5,
                  fontWeight: 600,
                  minWidth: 230,
                  cursor: 'pointer',
                }}
              >
                <option value="">Toàn bộ hệ thống ({summary.instructors.length} GV)</option>
                {summary.instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.userName} ({inst.courseCount} khóa học)
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => loadDashboard(selectedInstructorId)}
            style={{
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.35)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#ffffff',
              fontWeight: 600,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            Làm mới
          </button>

          <Link
            to="/admin"
            style={{
              padding: '9px 16px',
              borderRadius: 8,
              backgroundColor: '#f7eda5ff',
              color: '#1e3a8a',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: 13.5,
            }}
          >
            Quản lý Khóa học →
          </Link>
        </div>
      </div>

      {/* ================= HỘP KIẾN THỨC KỸ THUẬT (EDUCATIONAL BOX) ================= */}
      {showLearningTips && (
        <div
          style={{
            padding: 20,
            marginBottom: 24,
            backgroundColor: '#f8fafc',
            borderRadius: 12,
            border: '1px solid #93c5fd',
            borderLeft: '5px solid #2563eb',
            fontSize: 13.5,
            lineHeight: 1.65,
            color: '#1e293b',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 15, color: '#1e3a8a', marginBottom: 8 }}>
            Góc Học Tập: 3 Kỹ thuật Full-stack quan trọng được áp dụng trong Dashboard này
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
            <div style={{ padding: 12, backgroundColor: '#ffffff', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <b style={{ color: '#2563eb' }}>1. Tránh lỗi N+1 Query & In-Memory Lookup (Backend):</b>
              <p style={{ margin: '6px 0 0 0', color: '#475569' }}>
                Trong <code>DashboardAppService.cs</code>, thay vì lặp <code>foreach</code> qua từng khóa học rồi gọi SQL đếm bài học/bài nộp, hệ thống tải dữ liệu theo lô (Batch Query với <code>Contains</code>) rồi dùng <code>ToLookup()</code> / <code>ToDictionary()</code> giúp tra cứu trên RAM với độ phức tạp <b>O(1)</b>.
              </p>
            </div>
            <div style={{ padding: 12, backgroundColor: '#ffffff', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <b style={{ color: '#059669' }}>2. Data Isolation & Chống lỗ hổng IDOR (Security):</b>
              <p style={{ margin: '6px 0 0 0', color: '#475569' }}>
                Dù API <code>GetSummaryAsync(Guid? instructorId)</code> có tham số lọc theo giảng viên, Backend luôn kiểm tra <code>CurrentUser.IsInRole("admin")</code>. Nếu là Giảng viên thường, hệ thống cưỡng bức lọc theo <code>CurrentUser.GetId()</code>.
              </p>
            </div>
            <div style={{ padding: 12, backgroundColor: '#ffffff', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <b style={{ color: '#7c3aed' }}>3. Vẽ Biểu đồ SVG Donut không cần thư viện (Frontend):</b>
              <p style={{ margin: '6px 0 0 0', color: '#475569' }}>
                Biểu đồ tròn dùng công thức chu vi hình tròn <code>C = 2 * π * r</code> kết hợp thuộc tính SVG <code>strokeDasharray</code> để vẽ cung tròn theo tỷ lệ phần trăm mà không tốn hàng trăm KB cài thư viện ngoài.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ================= SECTION 1: 4 KPI OVERVIEW CARDS ================= */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        {/* Card 1: Khóa học & Học liệu */}
        <div
          style={{
            padding: 20,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Khóa học & Nội dung
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                backgroundColor: '#eff6ff',
                color: '#1d4ed8',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              Học liệu
            </span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', margin: '10px 0 6px 0' }}>
            {summary.totalCourses}{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>khóa học</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534', fontWeight: 600 }}>
              {summary.publishedCourses} Đã xuất bản
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#fef3c7', color: '#92400e', fontWeight: 600 }}>
              {summary.draftCourses} Bản nháp
            </span>
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 13, color: '#475569' }}>
            Tổng <b>{summary.totalLessons}</b> bài giảng • <b>{summary.totalQuizQuestions}</b> câu hỏi Quiz
          </div>
        </div>

        {/* Card 2: Học viên & Tiến độ */}
        <div
          style={{
            padding: 20,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Học viên & Tiến độ
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                backgroundColor: '#ecfdf5',
                color: '#047857',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              Học viên
            </span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', margin: '10px 0 6px 0' }}>
            {summary.totalUniqueStudents}{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>học viên</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}>
              {summary.totalEnrollments} Lượt ghi danh
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534', fontWeight: 600 }}>
              {summary.completedEnrollments} Hoàn thành
            </span>
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 13, color: '#475569' }}>
            Tiến độ học trung bình: <b style={{ color: '#2563eb' }}>{summary.averageProgressPercent}%</b>
          </div>
        </div>

        {/* Card 3: Hiệu suất Quiz trắc nghiệm */}
        <div
          style={{
            padding: 20,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Kiểm tra Trắc nghiệm
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                backgroundColor: '#f3e8ff',
                color: '#6d28d9',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              Quiz
            </span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', margin: '10px 0 6px 0' }}>
            {summary.quizPassRatePercent}%{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>tỷ lệ đỗ</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534', fontWeight: 600 }}>
              {summary.passedQuizAttempts} Đạt (≥70%)
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#fee2e2', color: '#b91c1c', fontWeight: 600 }}>
              {summary.failedQuizAttempts} Chưa đạt
            </span>
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 13, color: '#475569' }}>
            Tổng <b>{summary.totalQuizAttempts}</b> lượt thi • Điểm TB: <b>{summary.averageQuizScorePercent}%</b>
          </div>
        </div>

        {/* Card 4: Bài tập & Chấm điểm */}
        <div
          style={{
            padding: 20,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: summary.pendingGradingCount > 0 ? '2px solid #f59e0b' : '1px solid #e2e8f0',
            boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
              Bài tập & Chấm điểm
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                backgroundColor: summary.pendingGradingCount > 0 ? '#fef3c7' : '#f1f5f9',
                color: summary.pendingGradingCount > 0 ? '#b45309' : '#475569',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {summary.pendingGradingCount > 0 ? `${summary.pendingGradingCount} chờ chấm` : 'Đã chấm hết'}
            </span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: '#0f172a', margin: '10px 0 6px 0' }}>
            {summary.totalSubmissions}{' '}
            <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>bài nộp</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#dcfce7', color: '#166534', fontWeight: 600 }}>
              {summary.gradedSubmissions} Đã chấm điểm
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 6, backgroundColor: '#fef3c7', color: '#92400e', fontWeight: 600 }}>
              {summary.pendingGradingCount} Chờ chấm
            </span>
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #f1f5f9', fontSize: 13, color: '#475569' }}>
            Điểm bài tập trung bình:{' '}
            <b style={{ color: '#059669' }}>
              {summary.averageAssignmentGrade !== null && summary.averageAssignmentGrade !== undefined
                ? `${summary.averageAssignmentGrade}/100`
                : 'Chưa có'}
            </b>
          </div>
        </div>
      </div>

      {/* ================= SECTION 2: BIỂU ĐỒ TRỰC QUAN (PURE REACT + SVG/CSS CHARTS) ================= */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 20,
          marginBottom: 24,
        }}
      >
        {/* Cột trái: 2 Biểu đồ Donut SVG */}
        <div
          style={{
            padding: 22,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 17, color: '#0f172a' }}>
              Tỷ lệ Hoàn thành & Kết quả Trắc nghiệm
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#64748b' }}>
              Biểu đồ SVG Donut tổng hợp trên toàn bộ các khóa học đang hiển thị.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 16,
              alignItems: 'center',
            }}
          >
            {/* Donut 1: Tỷ lệ hoàn thành khóa học */}
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <SvgDonutChart
                percent={enrollmentCompletionRate}
                primaryColor="#2563eb"
                centerLabel={`${enrollmentCompletionRate}%`}
                centerSubLabel="Hoàn thành"
              />
              <div style={{ fontSize: 13 }}>
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                  Trạng thái Ghi danh
                </div>
                <div style={{ color: '#166534', fontWeight: 600, marginBottom: 4 }}>
                  Hoàn thành: {summary.completedEnrollments}
                </div>
                <div style={{ color: '#2563eb', fontWeight: 600, marginBottom: 4 }}>
                  Đang học: {summary.activeEnrollments}
                </div>
                <div style={{ color: '#64748b', fontSize: 12 }}>
                  Tiến độ TB: <b>{summary.averageProgressPercent}%</b>
                </div>
              </div>
            </div>

            {/* Donut 2: Tỷ lệ đỗ Quiz */}
            <div
              style={{
                padding: 16,
                borderRadius: 12,
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <SvgDonutChart
                percent={summary.quizPassRatePercent}
                primaryColor="#7c3aed"
                centerLabel={`${summary.quizPassRatePercent}%`}
                centerSubLabel="Đạt Quiz"
              />
              <div style={{ fontSize: 13 }}>
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 6 }}>
                  Lượt làm bài Quiz
                </div>
                <div style={{ color: '#059669', fontWeight: 600, marginBottom: 4 }}>
                  Đạt (≥70%): {summary.passedQuizAttempts}
                </div>
                <div style={{ color: '#dc2626', fontWeight: 600, marginBottom: 4 }}>
                  Trượt (&lt;70%): {summary.failedQuizAttempts}
                </div>
                <div style={{ color: '#64748b', fontSize: 12 }}>
                  Điểm Quiz TB: <b>{summary.averageQuizScorePercent}%</b>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải: Biểu đồ thanh ngang so sánh hiệu suất từng Khóa học */}
        <div
          style={{
            padding: 22,
            backgroundColor: '#ffffff',
            borderRadius: 14,
            border: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 17, color: '#0f172a' }}>
                Biểu đồ So sánh Hiệu suất theo Khóa học
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, color: '#64748b' }}>
                Chuyển đổi chỉ số bên dưới để so sánh giữa các khóa học.
              </p>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(
                [
                  { key: 'progress', label: 'Tiến độ (%)' },
                  { key: 'quizScore', label: 'Điểm Quiz (%)' },
                  { key: 'assignmentGrade', label: 'Điểm Bài tập' },
                  { key: 'students', label: 'Số học viên' },
                ] as Array<{ key: MetricTabKey; label: string }>
              ).map((tab) => {
                const isActive = activeMetricTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveMetricTab(tab.key)}
                    style={{
                      padding: '6px 10px',
                      borderRadius: 8,
                      border: isActive ? 'none' : '1px solid #cbd5e1',
                      backgroundColor: isActive ? '#1e3a8a' : '#ffffff',
                      color: isActive ? '#ffffff' : '#334155',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {summary.courseAnalytics.length === 0 ? (
            <div
              style={{
                padding: 28,
                textAlign: 'center',
                color: '#64748b',
                backgroundColor: '#f8fafc',
                borderRadius: 10,
              }}
            >
              Chưa có khóa học nào để hiển thị biểu đồ.
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                maxHeight: 280,
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {summary.courseAnalytics.map((course) => {
                const bar = getCourseBarConfig(course);
                const statusBadge = COURSE_STATUS_LABELS[course.status] || COURSE_STATUS_LABELS[0];
                return (
                  <div
                    key={course.courseId}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <Link
                          to={`/admin/courses/${course.courseId}/lessons`}
                          style={{
                            fontWeight: 700,
                            fontSize: 13.5,
                            color: '#0f172a',
                            textDecoration: 'none',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={course.title}
                        >
                          {course.title}
                        </Link>
                        <span
                          style={{
                            padding: '1px 7px',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                            backgroundColor: statusBadge.bg,
                            color: statusBadge.color,
                            flexShrink: 0,
                          }}
                        >
                          {statusBadge.text}
                        </span>
                      </div>
                      <span style={{ fontWeight: 800, fontSize: 13.5, color: bar.color, flexShrink: 0 }}>
                        {bar.label}
                      </span>
                    </div>

                    {/* Thanh Bar Chart */}
                    <div
                      style={{
                        width: '100%',
                        height: 10,
                        backgroundColor: '#e2e8f0',
                        borderRadius: 999,
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(0, Math.min(100, bar.percentWidth))}%`,
                          height: '100%',
                          backgroundColor: bar.color,
                          borderRadius: 999,
                          transition: 'width 0.4s ease',
                        }}
                      />
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginTop: 6,
                        fontSize: 11.5,
                        color: '#64748b',
                      }}
                    >
                      <span>GV: {course.instructorName}</span>
                      <span>{bar.subText}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ================= SECTION 3: HÀNG ĐỢI BÀI TẬP CHỜ CHẤM ĐIỂM ================= */}
      <div
        style={{
          padding: 22,
          backgroundColor: '#ffffff',
          borderRadius: 14,
          border: summary.pendingSubmissions.length > 0 ? '2px solid #f59e0b' : '1px solid #e2e8f0',
          marginBottom: 24,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 8 }}>
              Bài tập đang chờ chấm điểm
              <span
                style={{
                  padding: '2px 10px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: 700,
                  backgroundColor: summary.pendingSubmissions.length > 0 ? '#fef3c7' : '#dcfce7',
                  color: summary.pendingSubmissions.length > 0 ? '#b45309' : '#166534',
                }}
              >
                {summary.pendingSubmissions.length} bài
              </span>
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 13.5, color: '#64748b' }}>
              Danh sách bài tập thực hành do Học viên nộp lên chưa có điểm. Bấm <b>"Chấm điểm ngay →"</b> để mở thẳng bài học đó.
            </p>
          </div>
        </div>

        {summary.pendingSubmissions.length === 0 ? (
          <div
            style={{
              padding: 24,
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: 10,
              color: '#166534',
              textAlign: 'center',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Tuyệt vời! Không có bài nộp nào đang tồn đọng chờ chấm điểm.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#fffbeb', borderBottom: '1px solid #fde68a', textAlign: 'left' }}>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#92400e' }}>Học viên</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#92400e' }}>Khóa học & Bài học</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#92400e' }}>File bài làm & Ghi chú</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#92400e', width: 150 }}>Thời gian nộp</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#92400e', width: 170 }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {summary.pendingSubmissions.map((item) => (
                  <tr key={item.submissionId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 13.5 }}>
                        {item.studentUserName}
                      </div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{item.studentEmail}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 600, color: '#1e3a8a', fontSize: 13.5 }}>
                        {item.courseTitle}
                      </div>
                      <div style={{ fontSize: 12.5, color: '#475569' }}>{item.lessonTitle}</div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <a
                        href={resolveFileUrl(item.submissionUrl)}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          color: '#2563eb',
                          fontWeight: 600,
                          fontSize: 13,
                          textDecoration: 'none',
                        }}
                      >
                        Xem / Tải bài làm ↗
                      </a>
                      {item.note && (
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>
                          Ghi chú: "{item.note}"
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569' }}>
                      {new Date(item.submittedAt).toLocaleString('vi-VN')}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/admin/courses/${item.courseId}/lessons?openAttachments=${item.lessonId}`
                          )
                        }
                        style={{
                          padding: '7px 12px',
                          borderRadius: 8,
                          border: 'none',
                          backgroundColor: '#d97706',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: 12.5,
                          cursor: 'pointer',
                        }}
                      >
                        Chấm điểm ngay →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ================= SECTION 4: BẢNG THEO DÕI TIẾN ĐỘ & KẾT QUẢ HỌC VIÊN ================= */}
      <div
        style={{
          padding: 22,
          backgroundColor: '#ffffff',
          borderRadius: 14,
          border: '1px solid #e2e8f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 18, color: '#0f172a' }}>
              Bảng Theo dõi Tiến độ & Điểm số Học viên ({filteredStudents.length})
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: 13.5, color: '#64748b' }}>
              Tổng hợp tiến độ hoàn thành bài giảng, điểm trung bình Quiz và điểm bài tập của từng học viên.
            </p>
          </div>

          <Link
            to="/admin/students"
            style={{
              padding: '8px 14px',
              borderRadius: 8,
              backgroundColor: '#0f172a',
              color: '#ffffff',
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: 13,
            }}
          >
            + Cấp TK / Gán khóa học
          </Link>
        </div>

        {/* Bộ lọc tìm kiếm học viên */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <input
            type="text"
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
            placeholder="Tìm học viên theo tên đăng nhập hoặc email..."
            style={{
              flex: 1,
              minWidth: 240,
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              fontSize: 13.5,
            }}
          />
          <select
            value={studentProgressFilter}
            onChange={(e) => setStudentProgressFilter(e.target.value as any)}
            style={{
              padding: '9px 14px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: 13.5,
            }}
          >
            <option value="all">Tất cả học viên ({summary.studentPerformances.length})</option>
            <option value="completed">Đã hoàn thành 100% khóa học</option>
            <option value="in_progress">Đang trong quá trình học (&lt;100%)</option>
            <option value="no_course">Chưa được gán khóa học</option>
          </select>
        </div>

        {filteredStudents.length === 0 ? (
          <div
            style={{
              padding: 28,
              textAlign: 'center',
              backgroundColor: '#f8fafc',
              borderRadius: 10,
              color: '#64748b',
            }}
          >
            Không tìm thấy học viên nào khớp với điều kiện lọc.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569' }}>Học viên</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569', width: 140 }}>Khóa học</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569', width: 200 }}>Tiến độ học TB</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569', width: 170 }}>Kết quả Quiz</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569', width: 170 }}>Bài tập & Điểm</th>
                  <th style={{ padding: '12px 14px', fontSize: 12.5, color: '#475569', width: 150 }}>Hoạt động cuối</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => (
                  <tr key={st.studentId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a', fontSize: 13.5 }}>{st.userName}</div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>{st.email}</div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      <div>
                        Đã gán: <b>{st.enrolledCoursesCount}</b> khóa
                      </div>
                      <div style={{ fontSize: 12, color: '#059669', fontWeight: 600 }}>
                        Hoàn thành: {st.completedCoursesCount}
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                        <span style={{ color: st.averageProgressPercent === 100 ? '#166534' : '#1e3a8a' }}>
                          {st.averageProgressPercent}%
                        </span>
                        <span style={{ color: '#64748b', fontWeight: 500 }}>
                          {st.averageProgressPercent === 100 ? 'Hoàn tất' : 'Đang học'}
                        </span>
                      </div>
                      <div
                        style={{
                          width: '100%',
                          height: 8,
                          backgroundColor: '#e2e8f0',
                          borderRadius: 999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${st.averageProgressPercent}%`,
                            height: '100%',
                            backgroundColor: st.averageProgressPercent === 100 ? '#10b981' : '#2563eb',
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      {st.quizAttemptCount === 0 ? (
                        <span style={{ color: '#94a3b8', fontSize: 12.5 }}>Chưa làm Quiz</span>
                      ) : (
                        <>
                          <div>
                            Điểm TB:{' '}
                            <b
                              style={{
                                color:
                                  (st.averageQuizScorePercent ?? 0) >= 70 ? '#059669' : '#d97706',
                              }}
                            >
                              {st.averageQuizScorePercent}%
                            </b>
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {st.quizAttemptCount} lượt nộp bài
                          </div>
                        </>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 13 }}>
                      {st.submittedAssignmentsCount === 0 ? (
                        <span style={{ color: '#94a3b8', fontSize: 12.5 }}>Chưa nộp bài tập</span>
                      ) : (
                        <>
                          <div>
                            Điểm TB:{' '}
                            <b style={{ color: '#059669' }}>
                              {st.averageAssignmentGrade !== null && st.averageAssignmentGrade !== undefined
                                ? `${st.averageAssignmentGrade}/100`
                                : 'Chờ chấm'}
                            </b>
                          </div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            Đã chấm {st.gradedAssignmentsCount}/{st.submittedAssignmentsCount} bài
                          </div>
                        </>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px', fontSize: 12.5, color: '#64748b' }}>
                      {st.lastActivityAt
                        ? new Date(st.lastActivityAt).toLocaleDateString('vi-VN')
                        : 'Chưa có'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
