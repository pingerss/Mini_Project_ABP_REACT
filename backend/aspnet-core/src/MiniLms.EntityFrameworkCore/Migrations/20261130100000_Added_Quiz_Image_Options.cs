using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MiniLms.Migrations
{
    /// <inheritdoc />
    public partial class Added_Quiz_Image_Options : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "QuestionImageUrl",
                table: "QuizQuestions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OptionAImageUrl",
                table: "QuizQuestions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OptionBImageUrl",
                table: "QuizQuestions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OptionCImageUrl",
                table: "QuizQuestions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OptionDImageUrl",
                table: "QuizQuestions",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "QuestionImageUrl",
                table: "QuizQuestions");

            migrationBuilder.DropColumn(
                name: "OptionAImageUrl",
                table: "QuizQuestions");

            migrationBuilder.DropColumn(
                name: "OptionBImageUrl",
                table: "QuizQuestions");

            migrationBuilder.DropColumn(
                name: "OptionCImageUrl",
                table: "QuizQuestions");

            migrationBuilder.DropColumn(
                name: "OptionDImageUrl",
                table: "QuizQuestions");
        }
    }
}
