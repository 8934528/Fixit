using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Fixit.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RemoveMetropolitanMunicipalityType : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. Clear deprecated Metropolitan type (1) on municipality suggestions for Administrator review
            migrationBuilder.Sql("""
                UPDATE "MunicipalitySuggestions"
                SET "MunicipalityType" = NULL,
                    "UpdatedAtUtc" = NOW()
                WHERE "MunicipalityType" = 1;
                """);

            // 2. Preserve any Metropolitan municipality (Type = 1) that is referenced by existing records:
            //    flag linked users, reports, and teams for Administrator review, archive the municipality,
            //    and convert Type from 1 -> 3 (Local) so historical data remains intact without guessing a district.
            migrationBuilder.Sql("""
                UPDATE "Users"
                SET "RequiresMunicipalityReview" = TRUE,
                    "MunicipalityVerificationStatus" = 2,
                    "UpdatedAtUtc" = NOW()
                WHERE "MunicipalityId" IN (SELECT "Id" FROM "Municipalities" WHERE "Type" = 1);

                UPDATE "CommunityReports"
                SET "RequiresCentralReview" = TRUE,
                    "UpdatedAtUtc" = NOW()
                WHERE "MunicipalityId" IN (SELECT "Id" FROM "Municipalities" WHERE "Type" = 1);

                UPDATE "MaintenanceTeams"
                SET "RequiresMunicipalityReview" = TRUE,
                    "UpdatedAtUtc" = NOW()
                WHERE "MunicipalityId" IN (SELECT "Id" FROM "Municipalities" WHERE "Type" = 1);

                UPDATE "Municipalities" m
                SET "Type" = 3,
                    "IsActive" = FALSE,
                    "IsArchived" = TRUE,
                    "UpdatedAtUtc" = NOW()
                WHERE m."Type" = 1
                  AND (
                      EXISTS (SELECT 1 FROM "Users" u WHERE u."MunicipalityId" = m."Id")
                      OR EXISTS (SELECT 1 FROM "CommunityReports" r WHERE r."MunicipalityId" = m."Id")
                      OR EXISTS (SELECT 1 FROM "MaintenanceTeams" t WHERE t."MunicipalityId" = m."Id")
                      OR EXISTS (SELECT 1 FROM "Wards" w WHERE w."MunicipalityId" = m."Id")
                      OR EXISTS (SELECT 1 FROM "MunicipalitySuggestions" s WHERE s."ApprovedMunicipalityId" = m."Id")
                      OR EXISTS (SELECT 1 FROM "Municipalities" c WHERE c."DistrictMunicipalityId" = m."Id")
                  );

                -- 3. Remove unreferenced Metropolitan municipality rows
                DELETE FROM "Municipalities"
                WHERE "Type" = 1;
                """);

            migrationBuilder.AddCheckConstraint(
                name: "CK_MunicipalitySuggestions_Type_DistrictOrLocal",
                table: "MunicipalitySuggestions",
                sql: "\"MunicipalityType\" IS NULL OR \"MunicipalityType\" IN (2, 3)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Municipalities_Type_DistrictOrLocal",
                table: "Municipalities",
                sql: "\"Type\" IN (2, 3)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_MunicipalitySuggestions_Type_DistrictOrLocal",
                table: "MunicipalitySuggestions");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Municipalities_Type_DistrictOrLocal",
                table: "Municipalities");
        }
    }
}
