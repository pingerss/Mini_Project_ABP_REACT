// WHY: Định nghĩa Interface khớp 1-1 với các DTO ở tầng Application.Contracts của ABP
// giúp TypeScript kiểm tra kiểu chặt chẽ và gợi ý code chính xác.

export interface LessonDto {
  id: string;
  courseId: string;
  title: string;
  videoUrl: string;
  content: string;
  orderIndex: number;
}

export interface CourseDto {
  id: string;
  title: string;
  description: string;
  instructorId: string;
  instructorName?: string;
  status: number;
  creationTime: string;
  totalLessons: number;
  completedLessons?: number;
  progressPercent?: number;
  enrollmentStatus?: number | null;
  isEnrolled: boolean;
  enrollmentId?: string | null;
  lessons: LessonDto[];
}

export interface EnrollmentDto {
  id: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  enrolledAt: string;
  status: number; // 0 = Active, 1 = Completed
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
}

export interface LessonWithProgressDto {
  lessonId: string;
  title: string;
  videoUrl: string;
  content: string;
  orderIndex: number;
  isCompleted: boolean;
  completedAt?: string | null;
  quizQuestionCount?: number;
}

export interface CourseLearningDto {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  status: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  lessons: LessonWithProgressDto[];
}

export interface CreateUpdateCourseDto {
  title: string;
  description: string;
  status: number; // 0 = Draft, 1 = Published, 2 = Archived
}

export interface CreateUpdateLessonDto {
  courseId: string;
  title: string;
  videoUrl: string;
  content: string;
  orderIndex: number;
}

export interface RegisterInstructorDto {
  userName: string;
  email: string;
  password: string;
  inviteCode: string;
}

export interface CreateStudentDto {
  userName: string;
  email: string;
  password: string;
  courseIds: string[];
}

export interface AssignCoursesToStudentDto {
  studentId: string;
  courseIds: string[];
}

export interface ResetStudentPasswordDto {
  studentId: string;
  newPassword: string;
}

export interface ChangeMyPasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface QuizQuestionManageDto {
  id: string;
  lessonId: string;
  questionText: string;
  questionImageUrl?: string | null;
  optionA: string;
  optionAImageUrl?: string | null;
  optionB: string;
  optionBImageUrl?: string | null;
  optionC: string;
  optionCImageUrl?: string | null;
  optionD: string;
  optionDImageUrl?: string | null;
  correctOption: 'A' | 'B' | 'C' | 'D' | string;
  orderIndex: number;
}

export interface CreateUpdateQuizQuestionDto {
  lessonId: string;
  questionText: string;
  questionImageUrl?: string | null;
  optionA: string;
  optionAImageUrl?: string | null;
  optionB: string;
  optionBImageUrl?: string | null;
  optionC: string;
  optionCImageUrl?: string | null;
  optionD: string;
  optionDImageUrl?: string | null;
  correctOption: 'A' | 'B' | 'C' | 'D' | string;
  orderIndex: number;
}

export interface StudentQuizQuestionItemDto {
  id: string;
  questionText: string;
  questionImageUrl?: string | null;
  optionA: string;
  optionAImageUrl?: string | null;
  optionB: string;
  optionBImageUrl?: string | null;
  optionC: string;
  optionCImageUrl?: string | null;
  optionD: string;
  optionDImageUrl?: string | null;
  orderIndex: number;
}

export interface StudentQuizPaperDto {
  lessonId: string;
  passingScorePercent: number;
  totalAttempts: number;
  bestScorePercent?: number | null;
  isPassed: boolean;
  questions: StudentQuizQuestionItemDto[];
}

export interface QuizAnswerSubmissionDto {
  questionId: string;
  selectedOption: string;
}

export interface SubmitQuizInputDto {
  courseId: string;
  lessonId: string;
  answers: QuizAnswerSubmissionDto[];
}

export interface QuizQuestionFeedbackDto {
  questionId: string;
  selectedOption: string;
  isCorrect: boolean;
}

export interface QuizSubmitResultDto {
  lessonId: string;
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
  passingScorePercent: number;
  isPassed: boolean;
  message: string;
  questionFeedbacks: QuizQuestionFeedbackDto[];
}

export interface UploadedFileResultDto {
  fileName: string;
  fileUrl: string;
  fileType: string;
}

export interface LessonMaterialDto {
  id: string;
  lessonId: string;
  title: string;
  fileUrl: string;
  fileType: string;
  creationTime: string;
}

export interface CreateLessonMaterialDto {
  lessonId: string;
  title: string;
  fileUrl: string;
  fileType: string;
}

export interface LessonSubmissionDto {
  id: string;
  enrollmentId: string;
  lessonId: string;
  studentId: string;
  studentUserName: string;
  studentEmail: string;
  submissionUrl: string;
  note: string;
  grade?: number | null;
  instructorFeedback: string;
  submittedAt: string;
  gradedAt?: string | null;
}

export interface SubmitLessonAssignmentDto {
  courseId: string;
  lessonId: string;
  submissionUrl: string;
  note: string;
}

export interface GradeLessonSubmissionDto {
  submissionId: string;
  grade: number;
  instructorFeedback: string;
}

export interface StudentEnrolledCourseItemDto {
  courseId: string;
  courseTitle: string;
  status: number;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
}

export interface StudentAccountDto {
  id: string;
  userName: string;
  email: string;
  creationTime: string;
  enrolledCourses: StudentEnrolledCourseItemDto[];
}

export interface DashboardInstructorOptionDto {
  id: string;
  userName: string;
  email: string;
  courseCount: number;
}

export interface CourseAnalyticsDto {
  courseId: string;
  title: string;
  instructorName: string;
  status: number;
  lessonCount: number;
  quizQuestionCount: number;
  studentCount: number;
  completedStudentCount: number;
  activeStudentCount: number;
  averageProgressPercent: number;
  quizAttemptCount: number;
  quizPassRatePercent: number;
  averageQuizScorePercent: number;
  submissionCount: number;
  pendingGradingCount: number;
  averageAssignmentGrade?: number | null;
}

export interface PendingSubmissionItemDto {
  submissionId: string;
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  studentId: string;
  studentUserName: string;
  studentEmail: string;
  submissionUrl: string;
  note: string;
  submittedAt: string;
}

export interface StudentPerformanceItemDto {
  studentId: string;
  userName: string;
  email: string;
  enrolledCoursesCount: number;
  completedCoursesCount: number;
  averageProgressPercent: number;
  quizAttemptCount: number;
  averageQuizScorePercent?: number | null;
  submittedAssignmentsCount: number;
  gradedAssignmentsCount: number;
  averageAssignmentGrade?: number | null;
  lastActivityAt?: string | null;
}

export interface DashboardSummaryDto {
  isAdminView: boolean;
  selectedInstructorId?: string | null;

  totalCourses: number;
  publishedCourses: number;
  draftCourses: number;
  archivedCourses: number;
  totalLessons: number;
  totalQuizQuestions: number;

  totalUniqueStudents: number;
  totalEnrollments: number;
  completedEnrollments: number;
  activeEnrollments: number;
  averageProgressPercent: number;

  totalQuizAttempts: number;
  passedQuizAttempts: number;
  failedQuizAttempts: number;
  quizPassRatePercent: number;
  averageQuizScorePercent: number;

  totalSubmissions: number;
  gradedSubmissions: number;
  pendingGradingCount: number;
  averageAssignmentGrade?: number | null;

  instructors: DashboardInstructorOptionDto[];
  courseAnalytics: CourseAnalyticsDto[];
  pendingSubmissions: PendingSubmissionItemDto[];
  studentPerformances: StudentPerformanceItemDto[];
}