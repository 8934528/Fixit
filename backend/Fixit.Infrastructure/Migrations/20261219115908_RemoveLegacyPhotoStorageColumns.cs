using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fixit.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveLegacyPhotoStorageColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RelativeStoragePath",
                table: "ReportPhotos");

            migrationBuilder.DropColumn(
                name: "StoredFileName",
                table: "ReportPhotos");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "RelativeStoragePath",
                table: "ReportPhotos",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "StoredFileName",
                table: "ReportPhotos",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);
        }
    }
}
