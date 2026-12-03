import axiosClient from './axiosClient';
import type {
  AssignCoursesToStudentDto,
  ChangeMyPasswordDto,
  CourseDto,
  CourseLearningDto,
  CreateStudentDto,
  CreateUpdateCourseDto,
  CreateUpdateLessonDto,
  CreateUpdateQuizQuestionDto,
  CreateLessonMaterialDto,
  DashboardSummaryDto,
  GradeLessonSubmissionDto,
  LessonDto,
  LessonMaterialDto,
  LessonSubmissionDto,
  QuizQuestionManageDto,
  QuizSubmitResultDto,
  RegisterInstructorDto,
  ResetStudentPasswordDto,
  StudentAccountDto,
  StudentQuizPaperDto,
  SubmitLessonAssignmentDto,
  SubmitQuizInputDto,
  UploadedFileResultDto,
} from '../types/lms';

/**
 * Tự động chuyển đổi mọi dạng link YouTube (watch?v=..., youtu.be/..., shorts/...)
 * sang chuẩn https://www.youtube.com/embed/... để thẻ <iframe> không bị lỗi Refused to connect.
 */
export function toEmbedVideoUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes('youtube.com')) {
      const videoId = url.searchParams.get('v');
      if (videoId) return `https://www.youtube.com/embed/${videoId}`;
      if (url.pathname.startsWith('/shorts/')) {
        const shortId = url.pathname.replace('/shorts/', '').split('/')[0];
        if (shortId) return `https://www.youtube.com/embed/${shortId}`;
      }
    }
    if (url.hostname === 'youtu.be') {
      const videoId = url.pathname.slice(1).split('/')[0];
      if (videoId) return `https://www.youtube.com/embed/${videoId}`;
    }
  } catch {
    // Nếu không phải URL tuyệt đối thì giữ nguyên
  }
  return trimmed;
}

/**
 * Chuẩn hóa đường dẫn file/ảnh tĩnh: nếu đường dẫn tương đối (bắt đầu bằng '/')
 * thì ghép với địa chỉ Backend https://localhost:44350.
 */
export function resolveFileUrl(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) {
    return `https://localhost:44350${trimmed}`;
  }
  if (/^uploads\//i.test(trimmed)) {
    return `https://localhost:44350/${trimmed}`;
  }
  return trimmed;
}

export const lmsService = {
  // === LUỒNG HỌC VIÊN ===
  async getCourses(): Promise<CourseDto[]> {
    const response = await axiosClient.get<CourseDto[]>('/api/app/course');
    return response.data;
  },

  async getCourseById(courseId: string): Promise<CourseDto> {
    const response = await axiosClient.get<CourseDto>(`/api/app/course/${courseId}`);
    return response.data;
  },

  async getLearningCourse(courseId: string): Promise<CourseLearningDto> {
    const response = await axiosClient.get<CourseLearningDto>(
      `/api/app/enrollment/learning-course/${courseId}`
    );
    return response.data;
  },

  async toggleLessonProgress(
    courseId: string,
    lessonId: string,
    isCompleted: boolean
  ): Promise<CourseLearningDto> {
    const response = await axiosClient.post<CourseLearningDto>(
      '/api/app/enrollment/toggle-lesson-progress',
      { courseId, lessonId, isCompleted }
    );
    return response.data;
  },

  // === LUỒNG QUẢN TRỊ / GIẢNG VIÊN ===
  async getManageCourses(): Promise<CourseDto[]> {
    const response = await axiosClient.get<CourseDto[]>('/api/app/course/manage-list');
    return response.data;
  },

  async createCourse(input: CreateUpdateCourseDto): Promise<CourseDto> {
    const response = await axiosClient.post<CourseDto>('/api/app/course', input);
    return response.data;
  },

  async updateCourse(id: string, input: CreateUpdateCourseDto): Promise<CourseDto> {
    const response = await axiosClient.put<CourseDto>(`/api/app/course/${id}`, input);
    return response.data;
  },

  async deleteCourse(id: string): Promise<void> {
    await axiosClient.delete(`/api/app/course/${id}`);
  },

  async addLesson(input: CreateUpdateLessonDto): Promise<LessonDto> {
    const payload = { ...input, videoUrl: toEmbedVideoUrl(input.videoUrl) };
    const response = await axiosClient.post<LessonDto>('/api/app/course/lesson', payload);
    return response.data;
  },

  async updateLesson(lessonId: string, input: CreateUpdateLessonDto): Promise<LessonDto> {
    const payload = { ...input, videoUrl: toEmbedVideoUrl(input.videoUrl) };
    const response = await axiosClient.put<LessonDto>(`/api/app/course/lesson/${lessonId}`, payload);
    return response.data;
  },

  async deleteLesson(lessonId: string): Promise<void> {
    await axiosClient.delete(`/api/app/course/lesson/${lessonId}`);
  },

  // === LUỒNG ĐĂNG KÝ GIẢNG VIÊN, QUẢN LÝ HỌC VIÊN & ĐỔI MẬT KHẨU ===
  async registerInstructor(input: RegisterInstructorDto): Promise<void> {
    await axiosClient.post('/api/app/account-management/register-instructor', input);
  },

  async createStudent(input: CreateStudentDto): Promise<StudentAccountDto> {
    const response = await axiosClient.post<StudentAccountDto>(
      '/api/app/account-management/student',
      input
    );
    return response.data;
  },

  async getStudents(): Promise<StudentAccountDto[]> {
    const response = await axiosClient.get<StudentAccountDto[]>(
      '/api/app/account-management/students'
    );
    return response.data;
  },

  async assignCoursesToStudent(input: AssignCoursesToStudentDto): Promise<StudentAccountDto> {
    const response = await axiosClient.post<StudentAccountDto>(
      '/api/app/account-management/assign-courses',
      input
    );
    return response.data;
  },

  async resetStudentPassword(input: ResetStudentPasswordDto): Promise<void> {
    await axiosClient.post('/api/app/account-management/reset-student-password', input);
  },

  async deleteStudent(studentId: string): Promise<void> {
    await axiosClient.delete(`/api/app/account-management/student/${studentId}`);
  },

  async changeMyPassword(input: ChangeMyPasswordDto): Promise<void> {
    await axiosClient.post('/api/app/account-management/change-my-password', input);
  },

  // === LUỒNG BÀI KIỂM TRA TRẮC NGHIỆM (QUIZ & ASSESSMENT) ===
  async getManageQuizQuestions(lessonId: string): Promise<QuizQuestionManageDto[]> {
    const response = await axiosClient.get<QuizQuestionManageDto[]>(
      `/api/app/quiz/manage-questions/${lessonId}`
    );
    return response.data;
  },

  async createQuizQuestion(input: CreateUpdateQuizQuestionDto): Promise<QuizQuestionManageDto> {
    const response = await axiosClient.post<QuizQuestionManageDto>('/api/app/quiz/question', input);
    return response.data;
  },

  async updateQuizQuestion(
    id: string,
    input: CreateUpdateQuizQuestionDto
  ): Promise<QuizQuestionManageDto> {
    const response = await axiosClient.put<QuizQuestionManageDto>(
      `/api/app/quiz/question/${id}`,
      input
    );
    return response.data;
  },

  async deleteQuizQuestion(id: string): Promise<void> {
    await axiosClient.delete(`/api/app/quiz/question/${id}`);
  },

  async getStudentQuiz(lessonId: string): Promise<StudentQuizPaperDto> {
    const response = await axiosClient.get<StudentQuizPaperDto>(
      `/api/app/quiz/student-quiz/${lessonId}`
    );
    return response.data;
  },

  async submitQuiz(input: SubmitQuizInputDto): Promise<QuizSubmitResultDto> {
    const response = await axiosClient.post<QuizSubmitResultDto>('/api/app/quiz/submit-quiz', input);
    return response.data;
  },

  // === LUỒNG TÀI LIỆU ĐÍNH KÈM & BÀI TẬP NỘP FILE (ATTACHMENTS & SUBMISSIONS) ===
  async uploadFile(file: File): Promise<UploadedFileResultDto> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await axiosClient.post<UploadedFileResultDto>('/api/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async getLessonMaterials(lessonId: string): Promise<LessonMaterialDto[]> {
    const response = await axiosClient.get<LessonMaterialDto[]>(
      `/api/app/lesson-attachment/materials/${lessonId}`
    );
    return response.data;
  },

  async createLessonMaterial(input: CreateLessonMaterialDto): Promise<LessonMaterialDto> {
    const response = await axiosClient.post<LessonMaterialDto>(
      '/api/app/lesson-attachment/material',
      input
    );
    return response.data;
  },

  async deleteLessonMaterial(id: string): Promise<void> {
    await axiosClient.delete(`/api/app/lesson-attachment/material/${id}`);
  },

  async getMySubmission(lessonId: string): Promise<LessonSubmissionDto | null> {
    const response = await axiosClient.get<LessonSubmissionDto | null>(
      `/api/app/lesson-attachment/my-submission/${lessonId}`
    );
    return response.data || null;
  },

  async submitAssignment(input: SubmitLessonAssignmentDto): Promise<LessonSubmissionDto> {
    const response = await axiosClient.post<LessonSubmissionDto>(
      '/api/app/lesson-attachment/submit-assignment',
      input
    );
    return response.data;
  },

  async getLessonSubmissions(lessonId: string): Promise<LessonSubmissionDto[]> {
    const response = await axiosClient.get<LessonSubmissionDto[]>(
      `/api/app/lesson-attachment/lesson-submissions/${lessonId}`
    );
    return response.data;
  },

  async gradeSubmission(input: GradeLessonSubmissionDto): Promise<LessonSubmissionDto> {
    const response = await axiosClient.post<LessonSubmissionDto>(
      '/api/app/lesson-attachment/grade-submission',
      input
    );
    return response.data;
  },

  // === LUỒNG DASHBOARD THỐNG KÊ (GIẢNG VIÊN & ADMIN) ===
  async getDashboardSummary(instructorId?: string | null): Promise<DashboardSummaryDto> {
    const params = instructorId ? { instructorId } : undefined;
    const response = await axiosClient.get<DashboardSummaryDto>('/api/app/dashboard/summary', {
      params,
    });
    return response.data;
  },




    // === LUỒNG BẢO MẬT: CẤU HÌNH GMAIL, ĐĂNG KÝ MAIL, OTP LOGIN, QUÊN MẬT KHẨU ===
  async getEmailSetting() {
    const res = await axiosClient.get('/api/app/auth-security/email-setting');
    return res.data;
  },
  async updateEmailSetting(input: {
    smtpHost: string;
    smtpPort: number;
    senderName: string;
    senderEmail: string;
    appPassword?: string;
    enableSsl: boolean;
    isEnabled: boolean;
  }) {
    const res = await axiosClient.put('/api/app/auth-security/email-setting', input);
    return res.data;
  },
  async testSendEmail(toEmail: string) {
    await axiosClient.post(`/api/app/auth-security/test-send-email?toEmail=${encodeURIComponent(toEmail)}`);
  },
  async requestInstructorRegister(input: { userName: string; email: string; inviteCode: string }) {
    await axiosClient.post('/api/app/auth-security/request-instructor-register', input);
  },
  async completeRegisterPassword(input: { token: string; password: string }): Promise<string> {
    const res = await axiosClient.post<string>('/api/app/auth-security/complete-register-password', input);
    return res.data;
  },
  async requestLoginOtp(input: { userName: string; password: string }): Promise<{
    requiresOtp: boolean;
    maskedEmail: string;
    message: string;
  }> {
    const res = await axiosClient.post('/api/app/auth-security/request-login-otp', input);
    return res.data;
  },
  async verifyLoginOtp(input: { userName: string; otpCode: string }) {
    await axiosClient.post('/api/app/auth-security/verify-login-otp', input);
  },
  async forgotPassword(email: string) {
    await axiosClient.post('/api/app/auth-security/forgot-password', { email });
  },
  async resetPasswordByToken(input: { token: string; newPassword: string }) {
    await axiosClient.post('/api/app/auth-security/reset-password-by-token', input);
  },
};



