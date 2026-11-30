using System;
using Volo.Abp;
using Volo.Abp.Domain.Entities.Auditing;

namespace MiniLms.Quizzes;

/// <summary>
/// Bảng QuizQuestions: Lưu bộ câu hỏi trắc nghiệm (4 đáp án A, B, C, D) gắn với từng bài học (Lesson).
/// </summary>
public class QuizQuestion : FullAuditedEntity<Guid>
{
    public Guid LessonId { get; private set; }
    public string QuestionText { get; private set; } = string.Empty;
    public string? QuestionImageUrl { get; private set; }
    public string OptionA { get; private set; } = string.Empty;
    public string? OptionAImageUrl { get; private set; }
    public string OptionB { get; private set; } = string.Empty;
    public string? OptionBImageUrl { get; private set; }
    public string OptionC { get; private set; } = string.Empty;
    public string? OptionCImageUrl { get; private set; }
    public string OptionD { get; private set; } = string.Empty;
    public string? OptionDImageUrl { get; private set; }

    /// <summary>
    /// Đáp án đúng ("A", "B", "C", hoặc "D") — Chỉ lưu và đối chiếu ở Backend, không trả về cho Học viên trước khi nộp bài.
    /// </summary>
    public string CorrectOption { get; private set; } = "A";

    public int OrderIndex { get; private set; }

    protected QuizQuestion() { }

    public QuizQuestion(
        Guid id,
        Guid lessonId,
        string questionText,
        string? optionA,
        string? optionB,
        string? optionC,
        string? optionD,
        string correctOption,
        int orderIndex = 1,
        string? questionImageUrl = null,
        string? optionAImageUrl = null,
        string? optionBImageUrl = null,
        string? optionCImageUrl = null,
        string? optionDImageUrl = null)
        : base(id)
    {
        LessonId = lessonId;
        Update(
            questionText,
            optionA,
            optionB,
            optionC,
            optionD,
            correctOption,
            orderIndex,
            questionImageUrl,
            optionAImageUrl,
            optionBImageUrl,
            optionCImageUrl,
            optionDImageUrl);
    }

    public void Update(
        string questionText,
        string? optionA,
        string? optionB,
        string? optionC,
        string? optionD,
        string correctOption,
        int orderIndex,
        string? questionImageUrl = null,
        string? optionAImageUrl = null,
        string? optionBImageUrl = null,
        string? optionCImageUrl = null,
        string? optionDImageUrl = null)
    {
        QuestionText = Check.NotNullOrWhiteSpace(questionText, nameof(questionText), maxLength: 1000);
        QuestionImageUrl = NormalizeOptionalUrl(questionImageUrl, nameof(questionImageUrl), maxLength: 1000);

        OptionA = NormalizeOptionalText(optionA, nameof(optionA), maxLength: 500);
        OptionAImageUrl = NormalizeOptionalUrl(optionAImageUrl, nameof(optionAImageUrl), maxLength: 1000);
        EnsureOptionHasContent("A", OptionA, OptionAImageUrl);

        OptionB = NormalizeOptionalText(optionB, nameof(optionB), maxLength: 500);
        OptionBImageUrl = NormalizeOptionalUrl(optionBImageUrl, nameof(optionBImageUrl), maxLength: 1000);
        EnsureOptionHasContent("B", OptionB, OptionBImageUrl);

        OptionC = NormalizeOptionalText(optionC, nameof(optionC), maxLength: 500);
        OptionCImageUrl = NormalizeOptionalUrl(optionCImageUrl, nameof(optionCImageUrl), maxLength: 1000);
        EnsureOptionHasContent("C", OptionC, OptionCImageUrl);

        OptionD = NormalizeOptionalText(optionD, nameof(optionD), maxLength: 500);
        OptionDImageUrl = NormalizeOptionalUrl(optionDImageUrl, nameof(optionDImageUrl), maxLength: 1000);
        EnsureOptionHasContent("D", OptionD, OptionDImageUrl);

        var normalizedCorrect = (correctOption ?? "A").Trim().ToUpperInvariant();
        if (normalizedCorrect != "A" && normalizedCorrect != "B" && normalizedCorrect != "C" && normalizedCorrect != "D")
        {
            normalizedCorrect = "A";
        }

        CorrectOption = normalizedCorrect;
        OrderIndex = orderIndex > 0 ? orderIndex : 1;
    }

    private static string NormalizeOptionalText(string? value, string paramName, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var trimmed = value.Trim();
        Check.Length(trimmed, paramName, maxLength);
        return trimmed;
    }

    private static string? NormalizeOptionalUrl(string? value, string paramName, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        Check.Length(trimmed, paramName, maxLength);
        return trimmed;
    }

    private static void EnsureOptionHasContent(string optionLabel, string text, string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(text) && string.IsNullOrWhiteSpace(imageUrl))
        {
            throw new UserFriendlyException($"Lựa chọn {optionLabel} phải có ít nhất nội dung văn bản hoặc hình ảnh.");
        }
    }
}
