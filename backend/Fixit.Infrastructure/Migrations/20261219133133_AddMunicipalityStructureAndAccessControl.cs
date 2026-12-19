using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fixit.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddMunicipalityStructureAndAccessControl : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_MaintenanceTeams_Code",
                table: "MaintenanceTeams");

            migrationBuilder.AddColumn<Guid>(
                name: "CreatedByUserId",
                table: "Users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MunicipalityId",
                table: "Users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MunicipalityVerificationStatus",
                table: "Users",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "RequiresMunicipalityReview",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "TownOrSuburb",
                table: "Users",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WardId",
                table: "Users",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "CreatedByUserId",
                table: "MaintenanceTeams",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "MunicipalityId",
                table: "MaintenanceTeams",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RequiresMunicipalityReview",
                table: "MaintenanceTeams",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "MunicipalityId",
                table: "CommunityReports",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RequiresCentralReview",
                table: "CommunityReports",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "TownOrSuburb",
                table: "CommunityReports",
                type: "character varying(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WardId",
                table: "CommunityReports",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Municipalities",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OfficialCode = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Province = table.Column<int>(type: "integer", nullable: false),
                    Type = table.Column<int>(type: "integer", nullable: false),
                    DistrictMunicipalityId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    IsArchived = table.Column<bool>(type: "boolean", nullable: false),
                    DataSource = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    DataVersion = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Municipalities", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Municipalities_Municipalities_DistrictMunicipalityId",
                        column: x => x.DistrictMunicipalityId,
                        principalTable: "Municipalities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ReferenceDataImports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DatasetName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Source = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    RecordCount = table.Column<int>(type: "integer", nullable: false),
                    ImportedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReferenceDataImports", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "MunicipalitySuggestions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SuggestedName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    NormalizedName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Province = table.Column<int>(type: "integer", nullable: false),
                    MunicipalityType = table.Column<int>(type: "integer", nullable: true),
                    SubmittedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    ReviewNotes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    ReviewedByAdminId = table.Column<Guid>(type: "uuid", nullable: true),
                    ReviewedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ApprovedMunicipalityId = table.Column<Guid>(type: "uuid", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MunicipalitySuggestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_MunicipalitySuggestions_Municipalities_ApprovedMunicipality~",
                        column: x => x.ApprovedMunicipalityId,
                        principalTable: "Municipalities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MunicipalitySuggestions_Users_ReviewedByAdminId",
                        column: x => x.ReviewedByAdminId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_MunicipalitySuggestions_Users_SubmittedByUserId",
                        column: x => x.SubmittedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "Wards",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    MunicipalityId = table.Column<Guid>(type: "uuid", nullable: false),
                    WardNumber = table.Column<int>(type: "integer", nullable: false),
                    OfficialCode = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Wards", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Wards_Municipalities_MunicipalityId",
                        column: x => x.MunicipalityId,
                        principalTable: "Municipalities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Users_CreatedByUserId",
                table: "Users",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_MunicipalityId",
                table: "Users",
                column: "MunicipalityId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_MunicipalityVerificationStatus",
                table: "Users",
                column: "MunicipalityVerificationStatus");

            migrationBuilder.CreateIndex(
                name: "IX_Users_RequiresMunicipalityReview",
                table: "Users",
                column: "RequiresMunicipalityReview");

            migrationBuilder.CreateIndex(
                name: "IX_Users_WardId",
                table: "Users",
                column: "WardId");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceTeams_CreatedByUserId",
                table: "MaintenanceTeams",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceTeams_MunicipalityId",
                table: "MaintenanceTeams",
                column: "MunicipalityId");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceTeams_MunicipalityId_Code",
                table: "MaintenanceTeams",
                columns: new[] { "MunicipalityId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CommunityReports_MunicipalityId_Status",
                table: "CommunityReports",
                columns: new[] { "MunicipalityId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_CommunityReports_RequiresCentralReview",
                table: "CommunityReports",
                column: "RequiresCentralReview");

            migrationBuilder.CreateIndex(
                name: "IX_CommunityReports_WardId",
                table: "CommunityReports",
                column: "WardId");

            migrationBuilder.CreateIndex(
                name: "IX_Municipalities_DistrictMunicipalityId",
                table: "Municipalities",
                column: "DistrictMunicipalityId");

            migrationBuilder.CreateIndex(
                name: "IX_Municipalities_OfficialCode",
                table: "Municipalities",
                column: "OfficialCode",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Municipalities_Province_Type_IsActive",
                table: "Municipalities",
                columns: new[] { "Province", "Type", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_MunicipalitySuggestions_ApprovedMunicipalityId",
                table: "MunicipalitySuggestions",
                column: "ApprovedMunicipalityId");

            migrationBuilder.CreateIndex(
                name: "IX_MunicipalitySuggestions_Province_NormalizedName_Status",
                table: "MunicipalitySuggestions",
                columns: new[] { "Province", "NormalizedName", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_MunicipalitySuggestions_ReviewedByAdminId",
                table: "MunicipalitySuggestions",
                column: "ReviewedByAdminId");

            migrationBuilder.CreateIndex(
                name: "IX_MunicipalitySuggestions_Status",
                table: "MunicipalitySuggestions",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_MunicipalitySuggestions_SubmittedByUserId",
                table: "MunicipalitySuggestions",
                column: "SubmittedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_ReferenceDataImports_DatasetName_Version",
                table: "ReferenceDataImports",
                columns: new[] { "DatasetName", "Version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Wards_MunicipalityId_WardNumber",
                table: "Wards",
                columns: new[] { "MunicipalityId", "WardNumber" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_CommunityReports_Municipalities_MunicipalityId",
                table: "CommunityReports",
                column: "MunicipalityId",
                principalTable: "Municipalities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_CommunityReports_Wards_WardId",
                table: "CommunityReports",
                column: "WardId",
                principalTable: "Wards",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_MaintenanceTeams_Municipalities_MunicipalityId",
                table: "MaintenanceTeams",
                column: "MunicipalityId",
                principalTable: "Municipalities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_MaintenanceTeams_Users_CreatedByUserId",
                table: "MaintenanceTeams",
                column: "CreatedByUserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Municipalities_MunicipalityId",
                table: "Users",
                column: "MunicipalityId",
                principalTable: "Municipalities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Users_CreatedByUserId",
                table: "Users",
                column: "CreatedByUserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Users_Wards_WardId",
                table: "Users",
                column: "WardId",
                principalTable: "Wards",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            // Safe legacy data preservation: never assign random municipalities and never discard existing rows.
            // 1. Administrators are system-wide (Verified, no municipality required).
            migrationBuilder.Sql("""
                UPDATE "Users" u
                SET "MunicipalityVerificationStatus" = 1,
                    "RequiresMunicipalityReview" = FALSE
                WHERE EXISTS (
                    SELECT 1 FROM "UserRoles" ur
                    INNER JOIN "Roles" r ON r."Id" = ur."RoleId"
                    WHERE ur."UserId" = u."Id" AND r."Name" = 'Administrator'
                );
                """);

            // 2. Non-Administrator legacy users without a verified municipality are flagged for review.
            migrationBuilder.Sql("""
                UPDATE "Users" u
                SET "MunicipalityVerificationStatus" = 3,
                    "RequiresMunicipalityReview" = TRUE
                WHERE u."MunicipalityId" IS NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM "UserRoles" ur
                    INNER JOIN "Roles" r ON r."Id" = ur."RoleId"
                    WHERE ur."UserId" = u."Id" AND r."Name" = 'Administrator'
                  );
                """);

            // 3. Legacy reports without a verified municipality are routed to central review.
            migrationBuilder.Sql("""
                UPDATE "CommunityReports"
                SET "RequiresCentralReview" = TRUE
                WHERE "MunicipalityId" IS NULL;
                """);

            // 4. Legacy maintenance teams without a municipality are flagged for review.
            migrationBuilder.Sql("""
                UPDATE "MaintenanceTeams"
                SET "RequiresMunicipalityReview" = TRUE
                WHERE "MunicipalityId" IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CommunityReports_Municipalities_MunicipalityId",
                table: "CommunityReports");

            migrationBuilder.DropForeignKey(
                name: "FK_CommunityReports_Wards_WardId",
                table: "CommunityReports");

            migrationBuilder.DropForeignKey(
                name: "FK_MaintenanceTeams_Municipalities_MunicipalityId",
                table: "MaintenanceTeams");

            migrationBuilder.DropForeignKey(
                name: "FK_MaintenanceTeams_Users_CreatedByUserId",
                table: "MaintenanceTeams");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Municipalities_MunicipalityId",
                table: "Users");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Users_CreatedByUserId",
                table: "Users");

            migrationBuilder.DropForeignKey(
                name: "FK_Users_Wards_WardId",
                table: "Users");

            migrationBuilder.DropTable(
                name: "MunicipalitySuggestions");

            migrationBuilder.DropTable(
                name: "ReferenceDataImports");

            migrationBuilder.DropTable(
                name: "Wards");

            migrationBuilder.DropTable(
                name: "Municipalities");

            migrationBuilder.DropIndex(
                name: "IX_Users_CreatedByUserId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_MunicipalityId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_MunicipalityVerificationStatus",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_RequiresMunicipalityReview",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Users_WardId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_MaintenanceTeams_CreatedByUserId",
                table: "MaintenanceTeams");

            migrationBuilder.DropIndex(
                name: "IX_MaintenanceTeams_MunicipalityId",
                table: "MaintenanceTeams");

            migrationBuilder.DropIndex(
                name: "IX_MaintenanceTeams_MunicipalityId_Code",
                table: "MaintenanceTeams");

            migrationBuilder.DropIndex(
                name: "IX_CommunityReports_MunicipalityId_Status",
                table: "CommunityReports");

            migrationBuilder.DropIndex(
                name: "IX_CommunityReports_RequiresCentralReview",
                table: "CommunityReports");

            migrationBuilder.DropIndex(
                name: "IX_CommunityReports_WardId",
                table: "CommunityReports");

            migrationBuilder.DropColumn(
                name: "CreatedByUserId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "MunicipalityId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "MunicipalityVerificationStatus",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "RequiresMunicipalityReview",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "TownOrSuburb",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "WardId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "CreatedByUserId",
                table: "MaintenanceTeams");

            migrationBuilder.DropColumn(
                name: "MunicipalityId",
                table: "MaintenanceTeams");

            migrationBuilder.DropColumn(
                name: "RequiresMunicipalityReview",
                table: "MaintenanceTeams");

            migrationBuilder.DropColumn(
                name: "MunicipalityId",
                table: "CommunityReports");

            migrationBuilder.DropColumn(
                name: "RequiresCentralReview",
                table: "CommunityReports");

            migrationBuilder.DropColumn(
                name: "TownOrSuburb",
                table: "CommunityReports");

            migrationBuilder.DropColumn(
                name: "WardId",
                table: "CommunityReports");

            migrationBuilder.CreateIndex(
                name: "IX_MaintenanceTeams_Code",
                table: "MaintenanceTeams",
                column: "Code",
                unique: true);
        }
    }
}
