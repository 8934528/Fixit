using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public sealed class OfficialDocumentService(
    FixitDbContext db,
    IAccessControlService accessControl,
    IOfficialPdfGenerator pdfGenerator,
    IAuditService auditService) : IOfficialDocumentService
{
    private static readonly OfficialDocumentCategory[] MunicipalStaffAllowedCategories =
    [
        OfficialDocumentCategory.MunicipalityOverview,
        OfficialDocumentCategory.ReportsAndInfrastructure,
        OfficialDocumentCategory.MaintenanceOperations
    ];

    public async Task<IReadOnlyList<OfficialDocumentCategoryInfoDto>> GetAvailableCategoriesAsync(
        Guid currentUserId,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        EnsureAuthorisedRole(context);

        if (context.IsAdministrator)
        {
            return
            [
                BuildCategoryInfo(OfficialDocumentCategory.MunicipalityOverview, supportsMunicipalityFilter: true),
                BuildCategoryInfo(OfficialDocumentCategory.ReportsAndInfrastructure, supportsMunicipalityFilter: true),
                BuildCategoryInfo(OfficialDocumentCategory.MaintenanceOperations, supportsMunicipalityFilter: true),
                BuildCategoryInfo(OfficialDocumentCategory.UsersAndSystemActivity, supportsMunicipalityFilter: true),
                BuildCategoryInfo(OfficialDocumentCategory.SystemSummaryAndPerformance, supportsMunicipalityFilter: false)
            ];
        }

        // Municipal Staff: strictly 3 of 5 categories, automatically scoped to their assigned municipality
        accessControl.RequireMunicipalStaffMunicipality(context);
        return
        [
            BuildCategoryInfo(OfficialDocumentCategory.MunicipalityOverview, supportsMunicipalityFilter: false),
            BuildCategoryInfo(OfficialDocumentCategory.ReportsAndInfrastructure, supportsMunicipalityFilter: false),
            BuildCategoryInfo(OfficialDocumentCategory.MaintenanceOperations, supportsMunicipalityFilter: false)
        ];
    }

    public async Task<GeneratedPdfDocumentResult> GenerateDocumentAsync(
        GenerateOfficialDocumentRequest request,
        Guid currentUserId,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (!Enum.IsDefined(request.Category))
        {
            throw new AppValidationException("Invalid official document category.");
        }

        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        EnsureAuthorisedRole(context);

        var isAdmin = context.IsAdministrator;
        var roleLabel = isAdmin ? "Administrator" : "Municipal Staff";
        var roleCode = isAdmin ? "ADM" : "MST";

        // Enforce category permissions strictly on the backend
        if (!isAdmin && !MunicipalStaffAllowedCategories.Contains(request.Category))
        {
            await auditService.LogAsync(
                context.UserId,
                context.Email,
                roleLabel,
                "OfficialDocumentDenied",
                nameof(OfficialDocumentRecord),
                null,
                $"Municipal Staff user attempted to generate restricted document category '{request.Category}'.",
                ipAddress,
                ct);

            throw new ForbiddenAccessException(
                "Municipal Staff are not authorised to generate this official document category.");
        }

        // Resolve authenticated user's full name directly from server-side account record
        var generatorAccount = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == context.UserId)
            .Select(u => new { u.FullName, u.Email, u.MunicipalityId })
            .FirstOrDefaultAsync(ct)
            ?? throw new UnauthorizedAppException("Authenticated user account was not found.");

        var generatorFullName = string.IsNullOrWhiteSpace(generatorAccount.FullName)
            ? generatorAccount.Email
            : generatorAccount.FullName.Trim();

        // Enforce municipality scope strictly on the backend
        Guid? effectiveMunicipalityId = null;
        string? effectiveMunicipalityName = null;

        if (!isAdmin)
        {
            var staffMunId = accessControl.RequireMunicipalStaffMunicipality(context);
            if (request.MunicipalityId.HasValue && request.MunicipalityId.Value != staffMunId)
            {
                await auditService.LogAsync(
                    context.UserId,
                    context.Email,
                    roleLabel,
                    "OfficialDocumentDenied",
                    nameof(OfficialDocumentRecord),
                    null,
                    $"Municipal Staff attempted to generate document for another municipality ({request.MunicipalityId.Value}).",
                    ipAddress,
                    ct);

                throw new ForbiddenAccessException(
                    "Municipal Staff may only generate official documents for their assigned municipality.");
            }

            effectiveMunicipalityId = staffMunId;
            effectiveMunicipalityName = await db.Municipalities
                .AsNoTracking()
                .Where(m => m.Id == staffMunId)
                .Select(m => m.Name)
                .FirstOrDefaultAsync(ct);
        }
        else if (request.MunicipalityId.HasValue)
        {
            var requestedMun = await db.Municipalities
                .AsNoTracking()
                .Where(m => m.Id == request.MunicipalityId.Value)
                .Select(m => new { m.Id, m.Name })
                .FirstOrDefaultAsync(ct)
                ?? throw new AppValidationException("Selected municipality does not exist.");

            effectiveMunicipalityId = requestedMun.Id;
            effectiveMunicipalityName = requestedMun.Name;
        }

        var nowUtc = DateTime.UtcNow;
        var documentNumber = await AllocateDocumentNumberAsync(roleCode, nowUtc.Year, ct);
        var categoryLabel = GetCategoryTitle(request.Category);
        var documentTitle = effectiveMunicipalityName is not null
            ? $"{categoryLabel} — {effectiveMunicipalityName}"
            : $"{categoryLabel} (System-Wide)";

        try
        {
            var payload = await BuildPayloadAsync(
                request.Category,
                documentNumber,
                documentTitle,
                categoryLabel,
                effectiveMunicipalityId,
                effectiveMunicipalityName,
                generatorFullName,
                roleLabel,
                nowUtc,
                ct);

            var pdfBytes = pdfGenerator.GeneratePdf(payload);

            var record = new OfficialDocumentRecord
            {
                Id = Guid.NewGuid(),
                DocumentNumber = documentNumber,
                Category = request.Category,
                DocumentTitle = documentTitle.Length > 160 ? documentTitle[..160] : documentTitle,
                GeneratedByUserId = context.UserId,
                GeneratedByFullName = generatorFullName,
                GeneratedByRole = roleLabel,
                MunicipalityId = effectiveMunicipalityId,
                MunicipalityName = effectiveMunicipalityName,
                Status = DocumentGenerationStatus.Completed,
                RecordCount = payload.Rows.Count,
                GeneratedAtUtc = nowUtc
            };

            db.OfficialDocumentRecords.Add(record);
            await db.SaveChangesAsync(ct);

            await auditService.LogAsync(
                context.UserId,
                context.Email,
                roleLabel,
                "OfficialDocumentGenerated",
                nameof(OfficialDocumentRecord),
                record.Id.ToString(),
                $"Generated official PDF '{record.DocumentNumber}' ({categoryLabel}, {payload.Rows.Count} rows){(effectiveMunicipalityName is not null ? $" for {effectiveMunicipalityName}" : " system-wide")}.",
                ipAddress,
                ct);

            var safeSlug = categoryLabel.Replace(" ", "_").Replace("&", "and");
            var fileName = $"{documentNumber}_{safeSlug}.pdf";

            return new GeneratedPdfDocumentResult(
                pdfBytes,
                fileName,
                documentNumber,
                ToDto(record));
        }
        catch (Exception ex) when (ex is not AppValidationException && ex is not ForbiddenAccessException && ex is not UnauthorizedAppException)
        {
            await TryRecordFailureAsync(
                documentNumber,
                request.Category,
                documentTitle,
                context.UserId,
                context.Email,
                generatorFullName,
                roleLabel,
                effectiveMunicipalityId,
                effectiveMunicipalityName,
                ex.Message,
                ipAddress,
                nowUtc,
                ct);
            throw;
        }
    }

    public async Task<PagedResult<OfficialDocumentRecordDto>> GetHistoryAsync(
        Guid currentUserId,
        OfficialDocumentCategory? category = null,
        Guid? municipalityId = null,
        int pageNumber = 1,
        int pageSize = 10,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        EnsureAuthorisedRole(context);

        var query = db.OfficialDocumentRecords.AsNoTracking();

        if (context.IsAdministrator)
        {
            if (municipalityId.HasValue)
            {
                query = query.Where(d => d.MunicipalityId == municipalityId.Value);
            }
        }
        else
        {
            var staffMunId = accessControl.RequireMunicipalStaffMunicipality(context);
            query = query.Where(d =>
                d.MunicipalityId == staffMunId &&
                MunicipalStaffAllowedCategories.Contains(d.Category));
        }

        if (category.HasValue)
        {
            query = query.Where(d => d.Category == category.Value);
        }

        var page = Math.Max(1, pageNumber);
        var size = Math.Clamp(pageSize, 1, 50);
        var total = await query.CountAsync(ct);

        var rows = await query
            .OrderByDescending(d => d.GeneratedAtUtc)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync(ct);

        return new PagedResult<OfficialDocumentRecordDto>
        {
            Items = rows.Select(ToDto).ToList(),
            PageNumber = page,
            PageSize = size,
            TotalCount = total
        };
    }

    private async Task<string> AllocateDocumentNumberAsync(string roleCode, int year, CancellationToken ct)
    {
        var scopeKey = $"{roleCode}-{year}";
        long nextNumber;

        if (db.Database.IsNpgsql())
        {
            var results = await db.Database
                .SqlQueryRaw<long>(
                    """
                    INSERT INTO "OfficialDocumentSequences" ("ScopeKey", "LastNumber")
                    VALUES ({0}, 1)
                    ON CONFLICT ("ScopeKey")
                    DO UPDATE SET "LastNumber" = "OfficialDocumentSequences"."LastNumber" + 1
                    RETURNING "LastNumber" AS "Value";
                    """,
                    scopeKey)
                .ToListAsync(ct);

            nextNumber = results.FirstOrDefault();
            if (nextNumber <= 0)
            {
                nextNumber = 1;
            }
        }
        else
        {
            var seq = await db.OfficialDocumentSequences.FirstOrDefaultAsync(s => s.ScopeKey == scopeKey, ct);
            if (seq is null)
            {
                seq = new OfficialDocumentSequence { ScopeKey = scopeKey, LastNumber = 1 };
                db.OfficialDocumentSequences.Add(seq);
            }
            else
            {
                seq.LastNumber += 1;
            }
            await db.SaveChangesAsync(ct);
            nextNumber = seq.LastNumber;
        }

        return $"FIXIT-{roleCode}-{year}-{nextNumber:D6}";
    }

    private Task<OfficialPdfPayload> BuildPayloadAsync(
        OfficialDocumentCategory category,
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        Guid? municipalityId,
        string? municipalityName,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct) =>
        category switch
        {
            OfficialDocumentCategory.MunicipalityOverview => BuildMunicipalityOverviewAsync(
                documentNumber, documentTitle, categoryLabel, municipalityId, municipalityName, generatedByFullName, generatedByRole, generatedAtUtc, ct),
            OfficialDocumentCategory.ReportsAndInfrastructure => BuildReportsAndInfrastructureAsync(
                documentNumber, documentTitle, categoryLabel, municipalityId, municipalityName, generatedByFullName, generatedByRole, generatedAtUtc, ct),
            OfficialDocumentCategory.MaintenanceOperations => BuildMaintenanceOperationsAsync(
                documentNumber, documentTitle, categoryLabel, municipalityId, municipalityName, generatedByFullName, generatedByRole, generatedAtUtc, ct),
            OfficialDocumentCategory.UsersAndSystemActivity => BuildUsersAndActivityAsync(
                documentNumber, documentTitle, categoryLabel, municipalityId, municipalityName, generatedByFullName, generatedByRole, generatedAtUtc, ct),
            OfficialDocumentCategory.SystemSummaryAndPerformance => BuildSystemSummaryAsync(
                documentNumber, documentTitle, categoryLabel, generatedByFullName, generatedByRole, generatedAtUtc, ct),
            _ => throw new AppValidationException("Unsupported document category.")
        };

    private async Task<OfficialPdfPayload> BuildMunicipalityOverviewAsync(
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        Guid? municipalityId,
        string? municipalityName,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct)
    {
        var munQuery = db.Municipalities.AsNoTracking();
        if (municipalityId.HasValue)
        {
            munQuery = munQuery.Where(m => m.Id == municipalityId.Value);
        }

        var municipalities = await munQuery
            .OrderBy(m => m.Name)
            .Select(m => new
            {
                m.Id,
                m.Name,
                m.OfficialCode,
                m.Province,
                m.Type,
                m.IsActive,
                m.IsArchived
            })
            .ToListAsync(ct);

        var munIds = municipalities.Select(m => m.Id).ToList();

        var residentCounts = await db.Users.AsNoTracking()
            .Where(u => u.MunicipalityId.HasValue && munIds.Contains(u.MunicipalityId.Value) &&
                        u.UserRoles.Any(ur => ur.Role.Name == RoleNames.Resident))
            .GroupBy(u => u.MunicipalityId!.Value)
            .Select(g => new { MunicipalityId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MunicipalityId, x => x.Count, ct);

        var workerCounts = await db.Users.AsNoTracking()
            .Where(u => u.MunicipalityId.HasValue && munIds.Contains(u.MunicipalityId.Value) &&
                        u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MaintenanceWorker))
            .GroupBy(u => u.MunicipalityId!.Value)
            .Select(g => new { MunicipalityId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MunicipalityId, x => x.Count, ct);

        var teamCounts = await db.MaintenanceTeams.AsNoTracking()
            .Where(t => t.MunicipalityId.HasValue && munIds.Contains(t.MunicipalityId.Value))
            .GroupBy(t => t.MunicipalityId!.Value)
            .Select(g => new { MunicipalityId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MunicipalityId, x => x.Count, ct);

        var rows = municipalities.Select(m => (IReadOnlyList<string>)
        [
            m.Name,
            m.OfficialCode,
            FormatProvince(m.Province),
            m.Type.ToString(),
            m.IsArchived ? "Archived" : m.IsActive ? "Active" : "Inactive",
            residentCounts.GetValueOrDefault(m.Id).ToString(),
            workerCounts.GetValueOrDefault(m.Id).ToString(),
            teamCounts.GetValueOrDefault(m.Id).ToString()
        ]).ToList();

        var summary = new List<KeyValuePair<string, string>>
        {
            new("Municipalities", municipalities.Count.ToString()),
            new("Registered Residents", residentCounts.Values.Sum().ToString()),
            new("Maintenance Workers", workerCounts.Values.Sum().ToString()),
            new("Maintenance Teams", teamCounts.Values.Sum().ToString())
        };

        return new OfficialPdfPayload(
            documentNumber,
            documentTitle,
            categoryLabel,
            municipalityName,
            generatedByFullName,
            generatedByRole,
            generatedAtUtc,
            summary,
            [
                new("Municipality", 2.4f),
                new("Code", 0.9f),
                new("Province", 1.4f),
                new("Type", 0.8f),
                new("Status", 0.8f),
                new("Residents", 0.8f, AlignRight: true),
                new("Workers", 0.8f, AlignRight: true),
                new("Teams", 0.8f, AlignRight: true)
            ],
            rows,
            "No municipality records were available for the selected criteria.");
    }

    private async Task<OfficialPdfPayload> BuildReportsAndInfrastructureAsync(
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        Guid? municipalityId,
        string? municipalityName,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct)
    {
        var query = db.CommunityReports.AsNoTracking();
        if (municipalityId.HasValue)
        {
            query = query.Where(r => !r.RequiresCentralReview && r.MunicipalityId == municipalityId.Value);
        }

        var reports = await query
            .OrderByDescending(r => r.SubmittedAtUtc)
            .Select(r => new
            {
                r.ReferenceNumber,
                CategoryName = r.Category.Name,
                r.Status,
                r.Priority,
                r.AddressDescription,
                MunicipalityName = r.Municipality != null ? r.Municipality.Name : "Central Review",
                r.SubmittedAtUtc,
                r.ResolvedAtUtc,
                r.ResolutionNotes
            })
            .ToListAsync(ct);

        var resolvedCount = reports.Count(r => r.Status == ReportStatus.Resolved);
        var inProgressCount = reports.Count(r => r.Status is ReportStatus.Assigned or ReportStatus.InProgress);
        var openCount = reports.Count(r => r.Status is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.Verified or ReportStatus.AwaitingInformation or ReportStatus.Reopened);
        var topCategory = reports
            .GroupBy(r => r.CategoryName)
            .OrderByDescending(g => g.Count())
            .Select(g => $"{g.Key} ({g.Count()})")
            .FirstOrDefault() ?? "None";

        var rows = reports.Select(r => (IReadOnlyList<string>)
        [
            r.ReferenceNumber,
            r.CategoryName,
            r.Status.ToString(),
            r.Priority.ToString(),
            Truncate(r.AddressDescription, 46),
            r.MunicipalityName,
            r.SubmittedAtUtc.ToLocalTime().ToString("yyyy-MM-dd"),
            r.ResolvedAtUtc.HasValue
                ? r.ResolvedAtUtc.Value.ToLocalTime().ToString("yyyy-MM-dd")
                : string.IsNullOrWhiteSpace(r.ResolutionNotes) ? "Pending" : Truncate(r.ResolutionNotes, 24)
        ]).ToList();

        var summary = new List<KeyValuePair<string, string>>
        {
            new("Total Reports", reports.Count.ToString()),
            new("Open / New", openCount.ToString()),
            new("Assigned / In Progress", inProgressCount.ToString()),
            new("Resolved", resolvedCount.ToString()),
            new("Top Category", topCategory)
        };

        return new OfficialPdfPayload(
            documentNumber,
            documentTitle,
            categoryLabel,
            municipalityName,
            generatedByFullName,
            generatedByRole,
            generatedAtUtc,
            summary,
            [
                new("Reference", 1.2f),
                new("Category", 1.4f),
                new("Status", 0.9f),
                new("Priority", 0.8f),
                new("Location", 2.2f),
                new("Municipality", 1.5f),
                new("Submitted", 0.9f),
                new("Resolved", 1.0f)
            ],
            rows,
            "No infrastructure reports were found for the selected criteria.");
    }

    private async Task<OfficialPdfPayload> BuildMaintenanceOperationsAsync(
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        Guid? municipalityId,
        string? municipalityName,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct)
    {
        var teamQuery = db.MaintenanceTeams.AsNoTracking();
        if (municipalityId.HasValue)
        {
            teamQuery = teamQuery.Where(t => t.MunicipalityId == municipalityId.Value);
        }

        var teams = await teamQuery
            .OrderBy(t => t.Name)
            .Select(t => new
            {
                t.Id,
                t.Name,
                t.Code,
                t.Department,
                MunicipalityName = t.Municipality != null ? t.Municipality.Name : "Unassigned",
                ActiveMembers = t.Members.Count(m => m.IsActive)
            })
            .ToListAsync(ct);

        var teamIds = teams.Select(t => t.Id).ToList();

        var teamReports = await db.CommunityReports.AsNoTracking()
            .Where(r => r.AssignedTeamId.HasValue && teamIds.Contains(r.AssignedTeamId.Value))
            .Select(r => new
            {
                TeamId = r.AssignedTeamId!.Value,
                r.Status,
                r.SubmittedAtUtc,
                r.ResolvedAtUtc
            })
            .ToListAsync(ct);

        var rows = new List<IReadOnlyList<string>>(teams.Count);
        var totalAssigned = 0;
        var totalCompleted = 0;
        var totalOutstanding = 0;

        foreach (var team in teams)
        {
            var scoped = teamReports.Where(r => r.TeamId == team.Id).ToList();
            var assigned = scoped.Count;
            var completed = scoped.Count(r => r.Status == ReportStatus.Resolved);
            var outstanding = scoped.Count(r => r.Status is not ReportStatus.Resolved and not ReportStatus.Rejected and not ReportStatus.Duplicate and not ReportStatus.Withdrawn);

            var resolvedWithTimes = scoped.Where(r => r.Status == ReportStatus.Resolved && r.ResolvedAtUtc.HasValue).ToList();
            var avgHours = resolvedWithTimes.Count > 0
                ? $"{resolvedWithTimes.Average(r => (r.ResolvedAtUtc!.Value - r.SubmittedAtUtc).TotalHours):F1} h"
                : "N/A";

            totalAssigned += assigned;
            totalCompleted += completed;
            totalOutstanding += outstanding;

            rows.Add(
            [
                team.Name,
                team.Code,
                team.Department,
                team.MunicipalityName,
                team.ActiveMembers.ToString(),
                assigned.ToString(),
                completed.ToString(),
                outstanding.ToString(),
                avgHours
            ]);
        }

        var summary = new List<KeyValuePair<string, string>>
        {
            new("Maintenance Teams", teams.Count.ToString()),
            new("Active Team Members", teams.Sum(t => t.ActiveMembers).ToString()),
            new("Assigned Tasks", totalAssigned.ToString()),
            new("Completed Tasks", totalCompleted.ToString()),
            new("Outstanding Tasks", totalOutstanding.ToString())
        };

        return new OfficialPdfPayload(
            documentNumber,
            documentTitle,
            categoryLabel,
            municipalityName,
            generatedByFullName,
            generatedByRole,
            generatedAtUtc,
            summary,
            [
                new("Team Name", 1.8f),
                new("Code", 0.8f),
                new("Department", 1.4f),
                new("Municipality", 1.6f),
                new("Members", 0.7f, AlignRight: true),
                new("Assigned", 0.7f, AlignRight: true),
                new("Completed", 0.8f, AlignRight: true),
                new("Outstanding", 0.8f, AlignRight: true),
                new("Avg Resolution", 0.9f, AlignRight: true)
            ],
            rows,
            "No maintenance teams or operational records were found for the selected criteria.");
    }

    private async Task<OfficialPdfPayload> BuildUsersAndActivityAsync(
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        Guid? municipalityId,
        string? municipalityName,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct)
    {
        var userQuery = db.Users.AsNoTracking();
        if (municipalityId.HasValue)
        {
            userQuery = userQuery.Where(u => u.MunicipalityId == municipalityId.Value);
        }

        var users = await userQuery
            .OrderBy(u => u.FullName)
            .Select(u => new
            {
                u.Id,
                u.FullName,
                u.Email,
                u.Status,
                u.CreatedAtUtc,
                MunicipalityName = u.Municipality != null ? u.Municipality.Name : "System-Wide / Pending",
                Roles = u.UserRoles.Select(ur => ur.Role.Name).ToList()
            })
            .ToListAsync(ct);

        var userIds = users.Select(u => u.Id).ToList();

        var latestActivity = await db.AuditLogs.AsNoTracking()
            .Where(a => a.UserId.HasValue && userIds.Contains(a.UserId.Value))
            .GroupBy(a => a.UserId!.Value)
            .Select(g => new
            {
                UserId = g.Key,
                Action = g.OrderByDescending(x => x.TimestampUtc).Select(x => x.Action).FirstOrDefault(),
                TimestampUtc = g.Max(x => x.TimestampUtc)
            })
            .ToDictionaryAsync(x => x.UserId, ct);

        var totalAuditCount = await db.AuditLogs.AsNoTracking().CountAsync(ct);

        var residentCount = users.Count(u => u.Roles.Contains(RoleNames.Resident));
        var staffCount = users.Count(u => u.Roles.Contains(RoleNames.MunicipalStaff));
        var workerCount = users.Count(u => u.Roles.Contains(RoleNames.MaintenanceWorker));

        var rows = users.Select(u =>
        {
            var primaryRole = u.Roles.FirstOrDefault() ?? "User";
            var activityText = latestActivity.TryGetValue(u.Id, out var act) && !string.IsNullOrWhiteSpace(act.Action)
                ? $"{act.Action} ({act.TimestampUtc.ToLocalTime():yyyy-MM-dd})"
                : "No recorded activity";

            return (IReadOnlyList<string>)
            [
                u.FullName,
                u.Email,
                primaryRole,
                u.MunicipalityName,
                u.Status.ToString(),
                u.CreatedAtUtc.ToLocalTime().ToString("yyyy-MM-dd"),
                Truncate(activityText, 36)
            ];
        }).ToList();

        var summary = new List<KeyValuePair<string, string>>
        {
            new("Total Users", users.Count.ToString()),
            new("Residents", residentCount.ToString()),
            new("Municipal Staff", staffCount.ToString()),
            new("Maintenance Workers", workerCount.ToString()),
            new("System Audit Events", totalAuditCount.ToString())
        };

        return new OfficialPdfPayload(
            documentNumber,
            documentTitle,
            categoryLabel,
            municipalityName,
            generatedByFullName,
            generatedByRole,
            generatedAtUtc,
            summary,
            [
                new("Full Name", 1.6f),
                new("Email", 1.8f),
                new("Role", 1.1f),
                new("Municipality", 1.6f),
                new("Status", 0.8f),
                new("Registered", 0.9f),
                new("Latest Activity", 1.8f)
            ],
            rows,
            "No user accounts were found for the selected criteria.");
    }

    private async Task<OfficialPdfPayload> BuildSystemSummaryAsync(
        string documentNumber,
        string documentTitle,
        string categoryLabel,
        string generatedByFullName,
        string generatedByRole,
        DateTime generatedAtUtc,
        CancellationToken ct)
    {
        var municipalities = await db.Municipalities.AsNoTracking()
            .Where(m => m.IsActive && !m.IsArchived)
            .OrderBy(m => m.Name)
            .Select(m => new { m.Id, m.Name, m.Province, m.Type })
            .ToListAsync(ct);

        var reports = await db.CommunityReports.AsNoTracking()
            .Select(r => new
            {
                r.MunicipalityId,
                r.Status,
                r.SubmittedAtUtc,
                r.ResolvedAtUtc
            })
            .ToListAsync(ct);

        var residentsByMun = await db.Users.AsNoTracking()
            .Where(u => u.MunicipalityId.HasValue && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.Resident))
            .GroupBy(u => u.MunicipalityId!.Value)
            .Select(g => new { MunicipalityId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MunicipalityId, x => x.Count, ct);

        var teamsByMun = await db.MaintenanceTeams.AsNoTracking()
            .Where(t => t.IsActive && t.MunicipalityId.HasValue)
            .GroupBy(t => t.MunicipalityId!.Value)
            .Select(g => new { MunicipalityId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.MunicipalityId, x => x.Count, ct);

        var rows = new List<IReadOnlyList<string>>();
        foreach (var mun in municipalities)
        {
            var munReports = reports.Where(r => r.MunicipalityId == mun.Id).ToList();
            var residentCount = residentsByMun.GetValueOrDefault(mun.Id);
            var teamCount = teamsByMun.GetValueOrDefault(mun.Id);

            // Only include municipalities with activity, teams, or residents so the comparison remains focused
            if (munReports.Count == 0 && residentCount == 0 && teamCount == 0)
            {
                continue;
            }

            var total = munReports.Count;
            var resolved = munReports.Count(r => r.Status == ReportStatus.Resolved);
            var open = munReports.Count(r => r.Status is not ReportStatus.Resolved and not ReportStatus.Rejected and not ReportStatus.Duplicate and not ReportStatus.Withdrawn);
            var rate = total > 0 ? $"{resolved * 100.0 / total:F1}%" : "0.0%";

            rows.Add(
            [
                mun.Name,
                FormatProvince(mun.Province),
                residentCount.ToString(),
                teamCount.ToString(),
                total.ToString(),
                open.ToString(),
                resolved.ToString(),
                rate
            ]);
        }

        var totalReportsAll = reports.Count;
        var resolvedAll = reports.Count(r => r.Status == ReportStatus.Resolved);
        var overallRate = totalReportsAll > 0 ? $"{resolvedAll * 100.0 / totalReportsAll:F1}%" : "0.0%";
        var resolvedTimed = reports.Where(r => r.Status == ReportStatus.Resolved && r.ResolvedAtUtc.HasValue).ToList();
        var avgHoursAll = resolvedTimed.Count > 0
            ? $"{resolvedTimed.Average(r => (r.ResolvedAtUtc!.Value - r.SubmittedAtUtc).TotalHours):F1} h"
            : "N/A";

        var summary = new List<KeyValuePair<string, string>>
        {
            new("Active Municipalities", municipalities.Count.ToString()),
            new("Total Reports", totalReportsAll.ToString()),
            new("Resolved Reports", resolvedAll.ToString()),
            new("Resolution Rate", overallRate),
            new("Avg Resolution Time", avgHoursAll)
        };

        return new OfficialPdfPayload(
            documentNumber,
            documentTitle,
            categoryLabel,
            null,
            generatedByFullName,
            generatedByRole,
            generatedAtUtc,
            summary,
            [
                new("Municipality", 2.3f),
                new("Province", 1.3f),
                new("Residents", 0.8f, AlignRight: true),
                new("Active Teams", 0.9f, AlignRight: true),
                new("Total Reports", 0.9f, AlignRight: true),
                new("Open", 0.7f, AlignRight: true),
                new("Resolved", 0.8f, AlignRight: true),
                new("Resolution Rate", 1.0f, AlignRight: true)
            ],
            rows,
            "No active municipality performance records were available at the time of generation.");
    }

    private async Task TryRecordFailureAsync(
        string documentNumber,
        OfficialDocumentCategory category,
        string documentTitle,
        Guid userId,
        string userEmail,
        string fullName,
        string roleLabel,
        Guid? municipalityId,
        string? municipalityName,
        string errorMessage,
        string? ipAddress,
        DateTime nowUtc,
        CancellationToken ct)
    {
        try
        {
            var failed = new OfficialDocumentRecord
            {
                Id = Guid.NewGuid(),
                DocumentNumber = documentNumber,
                Category = category,
                DocumentTitle = documentTitle.Length > 160 ? documentTitle[..160] : documentTitle,
                GeneratedByUserId = userId,
                GeneratedByFullName = fullName,
                GeneratedByRole = roleLabel,
                MunicipalityId = municipalityId,
                MunicipalityName = municipalityName,
                Status = DocumentGenerationStatus.Failed,
                RecordCount = 0,
                FailureReason = Truncate(errorMessage, 480),
                GeneratedAtUtc = nowUtc
            };

            db.OfficialDocumentRecords.Add(failed);
            await db.SaveChangesAsync(ct);

            await auditService.LogAsync(
                userId,
                userEmail,
                roleLabel,
                "OfficialDocumentFailed",
                nameof(OfficialDocumentRecord),
                failed.Id.ToString(),
                $"Failed to generate official PDF '{documentNumber}' ({category}): {Truncate(errorMessage, 300)}",
                ipAddress,
                ct);
        }
        catch
        {
            // Do not mask original exception if failure audit cannot be persisted
        }
    }

    private static void EnsureAuthorisedRole(UserAccessContext context)
    {
        if (!context.IsAdministrator && !context.IsMunicipalStaff)
        {
            throw new ForbiddenAccessException(
                "Only Administrators and Municipal Staff are authorised to access Official Documents.");
        }
    }

    private static OfficialDocumentCategoryInfoDto BuildCategoryInfo(
        OfficialDocumentCategory category,
        bool supportsMunicipalityFilter) =>
        category switch
        {
            OfficialDocumentCategory.MunicipalityOverview => new(
                category,
                "municipality-overview",
                "Municipality Overview",
                "Municipality details, province, type, status, registered residents, maintenance workers, and teams.",
                supportsMunicipalityFilter),
            OfficialDocumentCategory.ReportsAndInfrastructure => new(
                category,
                "reports-infrastructure",
                "Reports and Infrastructure Issues",
                "Submitted reports, statuses, issue categories, locations, submission dates, and resolution details.",
                supportsMunicipalityFilter),
            OfficialDocumentCategory.MaintenanceOperations => new(
                category,
                "maintenance-operations",
                "Maintenance Operations",
                "Maintenance teams, active members, assigned work, completed tasks, outstanding tasks, and average resolution times.",
                supportsMunicipalityFilter),
            OfficialDocumentCategory.UsersAndSystemActivity => new(
                category,
                "users-system-activity",
                "Users and System Activity",
                "Registered residents, Municipal Staff, Maintenance Workers, account statuses, and latest recorded system activity.",
                supportsMunicipalityFilter),
            OfficialDocumentCategory.SystemSummaryAndPerformance => new(
                category,
                "system-summary-performance",
                "System Summary and Performance",
                "System-wide municipality comparison, report volume, resolution statistics, and operational indicators.",
                supportsMunicipalityFilter),
            _ => throw new AppValidationException("Unsupported official document category.")
        };

    private static string GetCategoryTitle(OfficialDocumentCategory category) =>
        BuildCategoryInfo(category, false).Title;

    private static OfficialDocumentRecordDto ToDto(OfficialDocumentRecord record) =>
        new(
            record.Id,
            record.DocumentNumber,
            record.Category,
            GetCategoryTitle(record.Category),
            record.DocumentTitle,
            record.GeneratedByUserId,
            record.GeneratedByFullName,
            record.GeneratedByRole,
            record.MunicipalityId,
            record.MunicipalityName,
            record.Status,
            record.RecordCount,
            record.FailureReason,
            record.GeneratedAtUtc);

    private static string FormatProvince(SouthAfricanProvince province) =>
        province switch
        {
            SouthAfricanProvince.EasternCape => "Eastern Cape",
            SouthAfricanProvince.FreeState => "Free State",
            SouthAfricanProvince.Gauteng => "Gauteng",
            SouthAfricanProvince.KwaZuluNatal => "KwaZulu-Natal",
            SouthAfricanProvince.Limpopo => "Limpopo",
            SouthAfricanProvince.Mpumalanga => "Mpumalanga",
            SouthAfricanProvince.NorthernCape => "Northern Cape",
            SouthAfricanProvince.NorthWest => "North West",
            SouthAfricanProvince.WesternCape => "Western Cape",
            _ => province.ToString()
        };

    private static string Truncate(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..(maxLength - 1)] + "…";
    }
}
