using System;
using Fixit.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Fixit.Infrastructure.Migrations;

[DbContext(typeof(FixitDbContext))]
[Migration("20261114180000_InitialCreate")]
public partial class InitialCreate : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AuditLogs",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<Guid>(type: "uuid", nullable: true),
                UserEmail = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: true),
                UserRole = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                Action = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                EntityName = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                EntityId = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: true),
                ChangeSummary = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                IpAddress = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                TimestampUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AuditLogs", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "ReportCategories",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Code = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                DefaultPriority = table.Column<int>(type: "integer", nullable: false),
                TargetResolutionHours = table.Column<int>(type: "integer", nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReportCategories", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Roles",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                Description = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Roles", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Users",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                FullName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Email = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: false),
                PhoneNumber = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                ResidentialArea = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                Department = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                PasswordHash = table.Column<string>(type: "text", nullable: false),
                Status = table.Column<int>(type: "integer", nullable: false),
                FailedLoginAttempts = table.Column<int>(type: "integer", nullable: false),
                LockoutEndUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                PasswordResetTokenHash = table.Column<string>(type: "text", nullable: true),
                PasswordResetExpiresUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                LastLoginAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Users", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "MaintenanceTeams",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Code = table.Column<string>(type: "character varying(25)", maxLength: 25, nullable: false),
                Department = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                CoverageArea = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                SupervisorId = table.Column<Guid>(type: "uuid", nullable: true),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_MaintenanceTeams", x => x.Id);
                table.ForeignKey(
                    name: "FK_MaintenanceTeams_Users_SupervisorId",
                    column: x => x.SupervisorId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateTable(
            name: "NotificationPreferences",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                EnableInAppNotifications = table.Column<bool>(type: "boolean", nullable: false),
                EnablePushNotifications = table.Column<bool>(type: "boolean", nullable: false),
                EnableEmailNotifications = table.Column<bool>(type: "boolean", nullable: false),
                NotifyOnStatusChange = table.Column<bool>(type: "boolean", nullable: false),
                NotifyOnComments = table.Column<bool>(type: "boolean", nullable: false),
                NotifyOnResolution = table.Column<bool>(type: "boolean", nullable: false),
                UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_NotificationPreferences", x => x.Id);
                table.ForeignKey(
                    name: "FK_NotificationPreferences_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "RefreshTokens",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                TokenHash = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                ExpiresAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                RevokedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                ReplacedByTokenHash = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                CreatedByIp = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_RefreshTokens", x => x.Id);
                table.ForeignKey(
                    name: "FK_RefreshTokens_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "UserRoles",
            columns: table => new
            {
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                RoleId = table.Column<Guid>(type: "uuid", nullable: false),
                AssignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_UserRoles", x => new { x.UserId, x.RoleId });
                table.ForeignKey(
                    name: "FK_UserRoles_Roles_RoleId",
                    column: x => x.RoleId,
                    principalTable: "Roles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_UserRoles_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "CommunityReports",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ReferenceNumber = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                Title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Description = table.Column<string>(type: "character varying(3000)", maxLength: 3000, nullable: false),
                CategoryId = table.Column<Guid>(type: "uuid", nullable: false),
                ResidentId = table.Column<Guid>(type: "uuid", nullable: false),
                Priority = table.Column<int>(type: "integer", nullable: false),
                Status = table.Column<int>(type: "integer", nullable: false),
                Latitude = table.Column<decimal>(type: "numeric(10,7)", precision: 10, scale: 7, nullable: false),
                Longitude = table.Column<decimal>(type: "numeric(10,7)", precision: 10, scale: 7, nullable: false),
                AddressDescription = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                AreaOrWard = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                AssignedTeamId = table.Column<Guid>(type: "uuid", nullable: true),
                AssignedWorkerId = table.Column<Guid>(type: "uuid", nullable: true),
                DuplicateOfReportId = table.Column<Guid>(type: "uuid", nullable: true),
                RejectionReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                ResolutionNotes = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: true),
                ObstacleNotes = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: true),
                ClientSubmissionKey = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                SubmittedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                VerifiedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                AssignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                InProgressAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                ResolvedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                DueAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CommunityReports", x => x.Id);
                table.ForeignKey(
                    name: "FK_CommunityReports_CommunityReports_DuplicateOfReportId",
                    column: x => x.DuplicateOfReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_CommunityReports_MaintenanceTeams_AssignedTeamId",
                    column: x => x.AssignedTeamId,
                    principalTable: "MaintenanceTeams",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_CommunityReports_ReportCategories_CategoryId",
                    column: x => x.CategoryId,
                    principalTable: "ReportCategories",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_CommunityReports_Users_AssignedWorkerId",
                    column: x => x.AssignedWorkerId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_CommunityReports_Users_ResidentId",
                    column: x => x.ResidentId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "MaintenanceTeamMembers",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                TeamId = table.Column<Guid>(type: "uuid", nullable: false),
                WorkerId = table.Column<Guid>(type: "uuid", nullable: false),
                RoleInTeam = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                JoinedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_MaintenanceTeamMembers", x => x.Id);
                table.ForeignKey(
                    name: "FK_MaintenanceTeamMembers_MaintenanceTeams_TeamId",
                    column: x => x.TeamId,
                    principalTable: "MaintenanceTeams",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_MaintenanceTeamMembers_Users_WorkerId",
                    column: x => x.WorkerId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "Notifications",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<Guid>(type: "uuid", nullable: false),
                ReportId = table.Column<Guid>(type: "uuid", nullable: true),
                Title = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: false),
                Message = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                Type = table.Column<int>(type: "integer", nullable: false),
                DeliveryStatus = table.Column<int>(type: "integer", nullable: false),
                IsRead = table.Column<bool>(type: "boolean", nullable: false),
                RetryCount = table.Column<int>(type: "integer", nullable: false),
                FailureReason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                DeliveredAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                ReadAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Notifications", x => x.Id);
                table.ForeignKey(
                    name: "FK_Notifications_CommunityReports_ReportId",
                    column: x => x.ReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_Notifications_Users_UserId",
                    column: x => x.UserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "ReportAssignments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ReportId = table.Column<Guid>(type: "uuid", nullable: false),
                TeamId = table.Column<Guid>(type: "uuid", nullable: false),
                WorkerId = table.Column<Guid>(type: "uuid", nullable: true),
                AssignedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                Instructions = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                IsAcknowledged = table.Column<bool>(type: "boolean", nullable: false),
                AcknowledgedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                AssignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                UnassignedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReportAssignments", x => x.Id);
                table.ForeignKey(
                    name: "FK_ReportAssignments_CommunityReports_ReportId",
                    column: x => x.ReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_ReportAssignments_MaintenanceTeams_TeamId",
                    column: x => x.TeamId,
                    principalTable: "MaintenanceTeams",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_ReportAssignments_Users_AssignedByUserId",
                    column: x => x.AssignedByUserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_ReportAssignments_Users_WorkerId",
                    column: x => x.WorkerId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
            });

        migrationBuilder.CreateTable(
            name: "ReportComments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ReportId = table.Column<Guid>(type: "uuid", nullable: false),
                AuthorId = table.Column<Guid>(type: "uuid", nullable: false),
                Content = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: false),
                IsInternal = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReportComments", x => x.Id);
                table.ForeignKey(
                    name: "FK_ReportComments_CommunityReports_ReportId",
                    column: x => x.ReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_ReportComments_Users_AuthorId",
                    column: x => x.AuthorId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "ReportPhotos",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ReportId = table.Column<Guid>(type: "uuid", nullable: false),
                UploadedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                PhotoType = table.Column<int>(type: "integer", nullable: false),
                OriginalFileName = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                StoredFileName = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                RelativeStoragePath = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                ContentType = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                FileSizeBytes = table.Column<long>(type: "bigint", nullable: false),
                Caption = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                UploadedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReportPhotos", x => x.Id);
                table.ForeignKey(
                    name: "FK_ReportPhotos_CommunityReports_ReportId",
                    column: x => x.ReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_ReportPhotos_Users_UploadedByUserId",
                    column: x => x.UploadedByUserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "ReportStatusHistories",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ReportId = table.Column<Guid>(type: "uuid", nullable: false),
                FromStatus = table.Column<int>(type: "integer", nullable: true),
                ToStatus = table.Column<int>(type: "integer", nullable: false),
                Notes = table.Column<string>(type: "character varying(1500)", maxLength: 1500, nullable: false),
                IsPublic = table.Column<bool>(type: "boolean", nullable: false),
                ChangedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                ChangedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ReportStatusHistories", x => x.Id);
                table.ForeignKey(
                    name: "FK_ReportStatusHistories_CommunityReports_ReportId",
                    column: x => x.ReportId,
                    principalTable: "CommunityReports",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_ReportStatusHistories_Users_ChangedByUserId",
                    column: x => x.ChangedByUserId,
                    principalTable: "Users",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(name: "IX_AuditLogs_EntityName_Action", table: "AuditLogs", columns: new[] { "EntityName", "Action" });
        migrationBuilder.CreateIndex(name: "IX_AuditLogs_TimestampUtc", table: "AuditLogs", column: "TimestampUtc");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_AssignedTeamId", table: "CommunityReports", column: "AssignedTeamId");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_AssignedWorkerId", table: "CommunityReports", column: "AssignedWorkerId");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_CategoryId", table: "CommunityReports", column: "CategoryId");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_DuplicateOfReportId", table: "CommunityReports", column: "DuplicateOfReportId");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_Latitude_Longitude", table: "CommunityReports", columns: new[] { "Latitude", "Longitude" });
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_Priority", table: "CommunityReports", column: "Priority");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_ReferenceNumber", table: "CommunityReports", column: "ReferenceNumber", unique: true);
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_ResidentId_ClientSubmissionKey", table: "CommunityReports", columns: new[] { "ResidentId", "ClientSubmissionKey" });
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_Status", table: "CommunityReports", column: "Status");
        migrationBuilder.CreateIndex(name: "IX_CommunityReports_SubmittedAtUtc", table: "CommunityReports", column: "SubmittedAtUtc");
        migrationBuilder.CreateIndex(name: "IX_MaintenanceTeamMembers_TeamId_WorkerId", table: "MaintenanceTeamMembers", columns: new[] { "TeamId", "WorkerId" }, unique: true);
        migrationBuilder.CreateIndex(name: "IX_MaintenanceTeamMembers_WorkerId", table: "MaintenanceTeamMembers", column: "WorkerId");
        migrationBuilder.CreateIndex(name: "IX_MaintenanceTeams_Code", table: "MaintenanceTeams", column: "Code", unique: true);
        migrationBuilder.CreateIndex(name: "IX_MaintenanceTeams_SupervisorId", table: "MaintenanceTeams", column: "SupervisorId");
        migrationBuilder.CreateIndex(name: "IX_NotificationPreferences_UserId", table: "NotificationPreferences", column: "UserId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_Notifications_ReportId", table: "Notifications", column: "ReportId");
        migrationBuilder.CreateIndex(name: "IX_Notifications_UserId_IsRead_CreatedAtUtc", table: "Notifications", columns: new[] { "UserId", "IsRead", "CreatedAtUtc" });
        migrationBuilder.CreateIndex(name: "IX_RefreshTokens_TokenHash", table: "RefreshTokens", column: "TokenHash", unique: true);
        migrationBuilder.CreateIndex(name: "IX_RefreshTokens_UserId", table: "RefreshTokens", column: "UserId");
        migrationBuilder.CreateIndex(name: "IX_ReportAssignments_AssignedByUserId", table: "ReportAssignments", column: "AssignedByUserId");
        migrationBuilder.CreateIndex(name: "IX_ReportAssignments_ReportId_IsActive", table: "ReportAssignments", columns: new[] { "ReportId", "IsActive" });
        migrationBuilder.CreateIndex(name: "IX_ReportAssignments_TeamId", table: "ReportAssignments", column: "TeamId");
        migrationBuilder.CreateIndex(name: "IX_ReportAssignments_WorkerId", table: "ReportAssignments", column: "WorkerId");
        migrationBuilder.CreateIndex(name: "IX_ReportCategories_Code", table: "ReportCategories", column: "Code", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ReportCategories_Name", table: "ReportCategories", column: "Name", unique: true);
        migrationBuilder.CreateIndex(name: "IX_ReportComments_AuthorId", table: "ReportComments", column: "AuthorId");
        migrationBuilder.CreateIndex(name: "IX_ReportComments_ReportId_CreatedAtUtc", table: "ReportComments", columns: new[] { "ReportId", "CreatedAtUtc" });
        migrationBuilder.CreateIndex(name: "IX_ReportPhotos_ReportId", table: "ReportPhotos", column: "ReportId");
        migrationBuilder.CreateIndex(name: "IX_ReportPhotos_UploadedByUserId", table: "ReportPhotos", column: "UploadedByUserId");
        migrationBuilder.CreateIndex(name: "IX_ReportStatusHistories_ChangedByUserId", table: "ReportStatusHistories", column: "ChangedByUserId");
        migrationBuilder.CreateIndex(name: "IX_ReportStatusHistories_ReportId_ChangedAtUtc", table: "ReportStatusHistories", columns: new[] { "ReportId", "ChangedAtUtc" });
        migrationBuilder.CreateIndex(name: "IX_Roles_Name", table: "Roles", column: "Name", unique: true);
        migrationBuilder.CreateIndex(name: "IX_UserRoles_RoleId", table: "UserRoles", column: "RoleId");
        migrationBuilder.CreateIndex(name: "IX_Users_Email", table: "Users", column: "Email", unique: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(name: "AuditLogs");
        migrationBuilder.DropTable(name: "MaintenanceTeamMembers");
        migrationBuilder.DropTable(name: "NotificationPreferences");
        migrationBuilder.DropTable(name: "Notifications");
        migrationBuilder.DropTable(name: "RefreshTokens");
        migrationBuilder.DropTable(name: "ReportAssignments");
        migrationBuilder.DropTable(name: "ReportComments");
        migrationBuilder.DropTable(name: "ReportPhotos");
        migrationBuilder.DropTable(name: "ReportStatusHistories");
        migrationBuilder.DropTable(name: "UserRoles");
        migrationBuilder.DropTable(name: "CommunityReports");
        migrationBuilder.DropTable(name: "Roles");
        migrationBuilder.DropTable(name: "MaintenanceTeams");
        migrationBuilder.DropTable(name: "ReportCategories");
        migrationBuilder.DropTable(name: "Users");
    }
}

