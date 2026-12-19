using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fixit.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddReportPhotoContents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "StoredFileName",
                table: "ReportPhotos",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(120)",
                oldMaxLength: 120);

            migrationBuilder.AlterColumn<string>(
                name: "RelativeStoragePath",
                table: "ReportPhotos",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(300)",
                oldMaxLength: 300);

            migrationBuilder.CreateTable(
                name: "ReportPhotoContents",
                columns: table => new
                {
                    PhotoId = table.Column<Guid>(type: "uuid", nullable: false),
                    ImageData = table.Column<byte[]>(type: "bytea", nullable: false),
                    ThumbnailData = table.Column<byte[]>(type: "bytea", nullable: true),
                    ThumbnailContentType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReportPhotoContents", x => x.PhotoId);
                    table.ForeignKey(
                        name: "FK_ReportPhotoContents_ReportPhotos_PhotoId",
                        column: x => x.PhotoId,
                        principalTable: "ReportPhotos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ReportPhotos_ReportId_UploadedAtUtc",
                table: "ReportPhotos",
                columns: new[] { "ReportId", "UploadedAtUtc" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ReportPhotoContents");

            migrationBuilder.DropIndex(
                name: "IX_ReportPhotos_ReportId_UploadedAtUtc",
                table: "ReportPhotos");

            migrationBuilder.AlterColumn<string>(
                name: "StoredFileName",
                table: "ReportPhotos",
                type: "character varying(120)",
                maxLength: 120,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(120)",
                oldMaxLength: 120,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "RelativeStoragePath",
                table: "ReportPhotos",
                type: "character varying(300)",
                maxLength: 300,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(300)",
                oldMaxLength: 300,
                oldNullable: true);
        }
    }
}
