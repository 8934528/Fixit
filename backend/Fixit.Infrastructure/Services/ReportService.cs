using System.Text;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Domain.Rules;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class ReportService(
    FixitDbContext db,
    IAccessControlService accessControl,
    IImageProcessingService imageProcessor,
    INotificationService notificationService,
    IAuditService auditService) : IReportService
{
    public async Task<ReportDetailDto> CreateReportAsync(
        CreateReportRequest request,
        IReadOnlyList<UploadedFileDescriptor> files,
        Guid userId,
        string userEmail,
        string userRole,
        CancellationToken ct = default)
    {
        if (!ReportWorkflowRules.AreValidCoordinates(request.Latitude, request.Longitude))
        {
            throw new AppValidationException("Provided GPS coordinates are outside valid geographical bounds.");
        }

        if (files.Count > AppConstants.MaxPhotosPerUpload)
        {
            throw new AppValidationException($"A maximum of {AppConstants.MaxPhotosPerUpload} photographs may be uploaded at once.");
        }

        var context = await accessControl.GetUserContextAsync(userId, ct);

        var category = await db.ReportCategories.FirstOrDefaultAsync(c => c.Id == request.CategoryId && c.IsActive, ct)
            ?? throw new AppValidationException("Selected report category does not exist or is inactive.");

        // Prevent accidental duplicate submissions
        if (!string.IsNullOrWhiteSpace(request.ClientSubmissionKey))
        {
            var existingByKey = await db.CommunityReports
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.ResidentId == userId && r.ClientSubmissionKey == request.ClientSubmissionKey, ct);

            if (existingByKey is not null)
            {
                return await GetReportByIdAsync(existingByKey.Id, userId, context.Roles, ct);
            }
        }

        var twoMinutesAgo = DateTime.UtcNow.AddMinutes(-2);
        var normalizedTitle = request.Title.Trim().ToLower();
        var recentDuplicate = await db.CommunityReports
            .AsNoTracking()
            .AnyAsync(r =>
                r.ResidentId == userId &&
                r.CategoryId == request.CategoryId &&
                r.Title.ToLower() == normalizedTitle &&
                r.SubmittedAtUtc >= twoMinutesAgo, ct);

        if (recentDuplicate)
        {
            throw new ConflictException("A report with the same title and category was just submitted. Please check 'My Reports'.");
        }

        // Server-side municipality resolution from trusted user identity (never trust client-supplied MunicipalityId)
        var submitter = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.MunicipalityId, u.WardId, u.TownOrSuburb, u.MunicipalityVerificationStatus })
            .FirstAsync(ct);

        Guid? effectiveMunicipalityId = null;
        Guid? effectiveWardId = null;
        bool requiresCentralReview;

        if (submitter.MunicipalityId.HasValue && submitter.MunicipalityVerificationStatus == MunicipalityVerificationStatus.Verified)
        {
            var activeMunicipality = await db.Municipalities
                .AsNoTracking()
                .AnyAsync(m => m.Id == submitter.MunicipalityId.Value && m.IsActive && !m.IsArchived, ct);

            if (!activeMunicipality)
            {
                requiresCentralReview = true;
            }
            else
            {
                effectiveMunicipalityId = submitter.MunicipalityId.Value;
                requiresCentralReview = false;

                var requestedWardId = request.WardId ?? submitter.WardId;
                if (requestedWardId.HasValue)
                {
                    var validWard = await db.Wards
                        .AsNoTracking()
                        .AnyAsync(w => w.Id == requestedWardId.Value && w.MunicipalityId == effectiveMunicipalityId.Value && w.IsActive, ct);

                    if (!validWard && request.WardId.HasValue)
                    {
                        throw new AppValidationException("Selected ward does not belong to your verified municipality.");
                    }

                    effectiveWardId = validWard ? requestedWardId.Value : null;
                }
            }
        }
        else
        {
            // Resident awaiting municipal verification: route strictly to central review, never to another municipality's queue
            requiresCentralReview = true;
        }

        var now = DateTime.UtcNow;
        var referenceNumber = await GenerateUniqueReferenceNumberAsync(now, ct);
        var effectivePriority = context.IsMunicipalStaff && request.Priority.HasValue
            ? request.Priority.Value
            : category.DefaultPriority;

        var report = new CommunityReport
        {
            ReferenceNumber = referenceNumber,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            CategoryId = category.Id,
            ResidentId = userId,
            MunicipalityId = effectiveMunicipalityId,
            WardId = effectiveWardId,
            TownOrSuburb = request.TownOrSuburb?.Trim() ?? submitter.TownOrSuburb,
            RequiresCentralReview = requiresCentralReview,
            Priority = effectivePriority,
            Status = ReportStatus.Submitted,
            Latitude = Math.Round(request.Latitude, 7),
            Longitude = Math.Round(request.Longitude, 7),
            AddressDescription = request.AddressDescription.Trim(),
            AreaOrWard = request.AreaOrWard?.Trim(),
            ClientSubmissionKey = request.ClientSubmissionKey?.Trim(),
            SubmittedAtUtc = now,
            DueAtUtc = now.AddHours(category.TargetResolutionHours),
            UpdatedAtUtc = now
        };

        report.StatusHistory.Add(new ReportStatusHistory
        {
            Report = report,
            FromStatus = null,
            ToStatus = ReportStatus.Submitted,
            Notes = requiresCentralReview
                ? "Report submitted by resident awaiting municipal verification and flagged for central review."
                : "Report submitted by resident and logged for municipal review.",
            IsPublic = true,
            ChangedByUserId = userId,
            ChangedAtUtc = now
        });

        var processedPhotos = new List<ProcessedImageResult>(files.Count);
        foreach (var file in files)
        {
            processedPhotos.Add(await imageProcessor.ProcessImageAsync(file, ct));
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        db.CommunityReports.Add(report);

        foreach (var processed in processedPhotos)
        {
            var photo = new ReportPhoto
            {
                Report = report,
                UploadedByUserId = userId,
                PhotoType = PhotoType.Submission,
                OriginalFileName = processed.SanitizedFileName,
                ContentType = processed.ContentType,
                FileSizeBytes = processed.FileSizeBytes,
                Caption = "Initial submission photograph",
                UploadedAtUtc = DateTime.UtcNow,
                Content = new ReportPhotoContent
                {
                    ImageData = processed.ImageData,
                    ThumbnailData = processed.ThumbnailData,
                    ThumbnailContentType = processed.ThumbnailContentType
                }
            };

            db.ReportPhotos.Add(photo);
        }

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        await notificationService.CreateNotificationAsync(
            userId,
            report.Id,
            $"Report {report.ReferenceNumber} Submitted",
            requiresCentralReview
                ? $"Your report '{report.Title}' ({report.ReferenceNumber}) has been received and routed for central review while your municipality is being verified."
                : $"Your report '{report.Title}' has been received and assigned reference number {report.ReferenceNumber}.",
            NotificationType.ReportSubmitted,
            ct);

        // Notify active Municipal Staff in the report's verified municipality only
        if (effectiveMunicipalityId.HasValue && !requiresCentralReview)
        {
            var staffUserIds = await db.Users
                .AsNoTracking()
                .Where(u =>
                    u.MunicipalityId == effectiveMunicipalityId.Value &&
                    u.Status == AccountStatus.Active &&
                    u.Id != userId &&
                    u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MunicipalStaff))
                .Select(u => u.Id)
                .ToListAsync(ct);

            foreach (var staffId in staffUserIds)
            {
                await notificationService.CreateNotificationAsync(
                    staffId,
                    report.Id,
                    $"New Report Received: {report.ReferenceNumber}",
                    $"A new {category.Name} report '{report.Title}' was submitted at {report.AddressDescription}.",
                    NotificationType.ReportReceived,
                    ct);
            }
        }

        await auditService.LogAsync(
            userId,
            userEmail,
            context.PrimaryRole,
            "ReportCreated",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Created report {report.ReferenceNumber} ({report.Title}) in category '{category.Name}' (MunicipalityId={effectiveMunicipalityId?.ToString() ?? "CentralReview"}).",
            ct: ct);

        return await GetReportByIdAsync(report.Id, userId, context.Roles, ct);
    }

    public async Task<PagedResult<ReportSummaryDto>> GetReportsAsync(
        ReportQueryFilter filter,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        var query = ApplyVisibilityScope(db.CommunityReports.AsNoTracking(), context, filter);
        query = ApplyReportFilters(query, filter);

        query = filter.SortBy?.ToLowerInvariant() switch
        {
            "priority" => filter.SortDescending
                ? query.OrderByDescending(r => r.Priority).ThenByDescending(r => r.SubmittedAtUtc)
                : query.OrderBy(r => r.Priority).ThenBy(r => r.SubmittedAtUtc),
            "status" => filter.SortDescending
                ? query.OrderByDescending(r => r.Status).ThenByDescending(r => r.SubmittedAtUtc)
                : query.OrderBy(r => r.Status).ThenBy(r => r.SubmittedAtUtc),
            "referencenumber" => filter.SortDescending
                ? query.OrderByDescending(r => r.ReferenceNumber)
                : query.OrderBy(r => r.ReferenceNumber),
            _ => filter.SortDescending
                ? query.OrderByDescending(r => r.SubmittedAtUtc)
                : query.OrderBy(r => r.SubmittedAtUtc)
        };

        var page = Math.Max(1, filter.PageNumber);
        var size = Math.Clamp(filter.PageSize, 1, 100);
        var total = await query.CountAsync(ct);
        var now = DateTime.UtcNow;
        var isAdminOrStaff = context.IsAdministrator || context.IsMunicipalStaff;

        var rows = await query
            .Skip((page - 1) * size)
            .Take(size)
            .Select(r => new
            {
                r.Id,
                r.ReferenceNumber,
                r.Title,
                r.Description,
                r.CategoryId,
                CategoryName = r.Category.Name,
                r.Priority,
                r.Status,
                r.Latitude,
                r.Longitude,
                r.AddressDescription,
                r.AreaOrWard,
                r.MunicipalityId,
                MunicipalityName = r.Municipality != null ? r.Municipality.Name : null,
                r.WardId,
                WardName = r.Ward != null ? r.Ward.Name : null,
                r.TownOrSuburb,
                r.RequiresCentralReview,
                r.ResidentId,
                ResidentFullName = r.Resident.FullName,
                r.AssignedTeamId,
                AssignedTeamName = r.AssignedTeam != null ? r.AssignedTeam.Name : null,
                r.AssignedWorkerId,
                AssignedWorkerFullName = r.AssignedWorker != null ? r.AssignedWorker.FullName : null,
                PhotoCount = r.Photos.Count(),
                r.SubmittedAtUtc,
                r.DueAtUtc,
                r.ResolvedAtUtc
            })
            .ToListAsync(ct);

        var items = rows.Select(r => new ReportSummaryDto(
            r.Id,
            r.ReferenceNumber,
            r.Title,
            r.Description.Length > 140 ? r.Description[..140] + "..." : r.Description,
            r.CategoryId,
            r.CategoryName,
            r.Priority,
            r.Status,
            r.Latitude,
            r.Longitude,
            r.AddressDescription,
            r.AreaOrWard,
            r.MunicipalityId,
            r.MunicipalityName,
            r.WardId,
            r.WardName,
            r.TownOrSuburb,
            r.RequiresCentralReview,
            r.ResidentId,
            isAdminOrStaff || r.ResidentId == currentUserId ? r.ResidentFullName : "Community Resident",
            r.AssignedTeamId,
            r.AssignedTeamName,
            r.AssignedWorkerId,
            r.AssignedWorkerFullName,
            r.PhotoCount,
            r.DueAtUtc.HasValue && r.DueAtUtc.Value < now &&
                r.Status is not (ReportStatus.Resolved or ReportStatus.Rejected or ReportStatus.Duplicate or ReportStatus.Withdrawn),
            r.SubmittedAtUtc,
            r.DueAtUtc,
            r.ResolvedAtUtc)).ToList();

        return new PagedResult<ReportSummaryDto>
        {
            Items = items,
            PageNumber = page,
            PageSize = size,
            TotalCount = total
        };
    }

    public async Task<ReportDetailDto> GetReportByIdAsync(
        Guid reportId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);

        var report = await db.CommunityReports
            .AsNoTracking()
            .AsSplitQuery()
            .Include(r => r.Category)
            .Include(r => r.Municipality)
            .Include(r => r.Ward)
            .Include(r => r.Resident)
            .Include(r => r.AssignedTeam)
            .Include(r => r.AssignedWorker)
            .Include(r => r.DuplicateOfReport)
            .Include(r => r.Photos)
            .ThenInclude(p => p.UploadedByUser)
            .Include(r => r.StatusHistory)
            .ThenInclude(h => h.ChangedByUser)
            .Include(r => r.Comments)
            .ThenInclude(c => c.Author)
            .ThenInclude(a => a.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(r => r.Assignments)
            .ThenInclude(a => a.Team)
            .Include(r => r.Assignments)
            .ThenInclude(a => a.Worker)
            .Include(r => r.Assignments)
            .ThenInclude(a => a.AssignedByUser)
            .FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Community report not found.");

        accessControl.EnsureCanAccessReport(context, report);

        var isAdminOrStaff = context.IsAdministrator || context.IsMunicipalStaff;
        var canSeeInternal = isAdminOrStaff || context.IsMaintenanceWorker;
        var canSeeResidentContact = isAdminOrStaff || report.ResidentId == currentUserId;
        var now = DateTime.UtcNow;

        return new ReportDetailDto(
            report.Id,
            report.ReferenceNumber,
            report.Title,
            report.Description,
            report.CategoryId,
            report.Category.Name,
            report.Priority,
            report.Status,
            report.Latitude,
            report.Longitude,
            report.AddressDescription,
            report.AreaOrWard,
            report.MunicipalityId,
            report.Municipality?.Name,
            report.WardId,
            report.Ward?.Name,
            report.TownOrSuburb,
            report.RequiresCentralReview,
            report.ResidentId,
            canSeeResidentContact ? report.Resident.FullName : "Resident",
            canSeeResidentContact ? report.Resident.Email : null,
            canSeeResidentContact ? report.Resident.PhoneNumber : null,
            report.AssignedTeamId,
            report.AssignedTeam?.Name,
            report.AssignedWorkerId,
            report.AssignedWorker?.FullName,
            report.DuplicateOfReportId,
            report.DuplicateOfReport?.ReferenceNumber,
            report.RejectionReason,
            report.ResolutionNotes,
            report.ObstacleNotes,
            IsReportOverdue(report, now),
            report.SubmittedAtUtc,
            report.VerifiedAtUtc,
            report.AssignedAtUtc,
            report.InProgressAtUtc,
            report.ResolvedAtUtc,
            report.DueAtUtc,
            report.Photos
                .OrderByDescending(p => p.UploadedAtUtc)
                .Select(p => new ReportPhotoDto(
                    p.Id,
                    p.ReportId,
                    p.PhotoType,
                    p.OriginalFileName,
                    p.ContentType,
                    p.FileSizeBytes,
                    p.Caption,
                    p.UploadedByUser.FullName,
                    p.UploadedAtUtc,
                    $"/api/reports/{report.Id}/photos/{p.Id}/file",
                    $"/api/reports/{report.Id}/photos/{p.Id}/file?thumbnail=true"))
                .ToList(),
            report.StatusHistory
                .Where(h => canSeeInternal || h.IsPublic)
                .OrderBy(h => h.ChangedAtUtc)
                .Select(h => new ReportStatusHistoryDto(
                    h.Id,
                    h.FromStatus,
                    h.ToStatus,
                    h.Notes,
                    h.IsPublic,
                    h.ChangedByUser.FullName,
                    h.ChangedAtUtc))
                .ToList(),
            report.Comments
                .Where(c => canSeeInternal || !c.IsInternal)
                .OrderBy(c => c.CreatedAtUtc)
                .Select(c => new ReportCommentDto(
                    c.Id,
                    c.AuthorId,
                    c.Author.FullName,
                    c.Author.UserRoles.Select(ur => ur.Role.Name).FirstOrDefault() ?? RoleNames.Resident,
                    c.Content,
                    c.IsInternal,
                    c.CreatedAtUtc))
                .ToList(),
            report.Assignments
                .OrderByDescending(a => a.AssignedAtUtc)
                .Select(a => new ReportAssignmentDto(
                    a.Id,
                    a.TeamId,
                    a.Team.Name,
                    a.WorkerId,
                    a.Worker?.FullName,
                    a.AssignedByUser.FullName,
                    a.Instructions,
                    a.IsAcknowledged,
                    a.AcknowledgedAtUtc,
                    a.IsActive,
                    a.AssignedAtUtc))
                .ToList());
    }

    public async Task<ReportDetailDto> UpdateReportAsync(
        Guid reportId,
        UpdateReportRequest request,
        Guid currentUserId,
        string userEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        if (!ReportWorkflowRules.AreValidCoordinates(request.Latitude, request.Longitude))
        {
            throw new AppValidationException("Invalid GPS coordinates.");
        }

        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        if (context.IsMunicipalStaff)
        {
            accessControl.EnsureCanManageReport(context, report);
        }
        else if (context.IsResident && report.ResidentId == currentUserId)
        {
            if (!ReportWorkflowRules.CanResidentAppendInfo(report.Status))
            {
                throw new AppValidationException($"Reports in status '{report.Status}' cannot be edited directly by residents.");
            }
        }
        else
        {
            throw new ForbiddenAccessException("You are not authorised to modify this report.");
        }

        var category = await db.ReportCategories.FirstOrDefaultAsync(c => c.Id == request.CategoryId && c.IsActive, ct)
            ?? throw new AppValidationException("Selected category is invalid.");

        if (request.WardId.HasValue)
        {
            if (!report.MunicipalityId.HasValue)
            {
                throw new AppValidationException("Cannot assign a ward before the report has a verified municipality.");
            }

            var validWard = await db.Wards
                .AsNoTracking()
                .AnyAsync(w => w.Id == request.WardId.Value && w.MunicipalityId == report.MunicipalityId.Value && w.IsActive, ct);

            if (!validWard)
            {
                throw new AppValidationException("Selected ward does not belong to the report's municipality.");
            }

            report.WardId = request.WardId.Value;
        }

        report.Title = request.Title.Trim();
        report.Description = request.Description.Trim();
        report.CategoryId = category.Id;
        report.Latitude = Math.Round(request.Latitude, 7);
        report.Longitude = Math.Round(request.Longitude, 7);
        report.AddressDescription = request.AddressDescription.Trim();
        report.AreaOrWard = request.AreaOrWard?.Trim();
        report.TownOrSuburb = request.TownOrSuburb?.Trim() ?? report.TownOrSuburb;

        if (context.IsMunicipalStaff && request.Priority.HasValue)
        {
            report.Priority = request.Priority.Value;
        }

        report.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            currentUserId,
            userEmail,
            context.PrimaryRole,
            "ReportUpdated",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Updated details for report {report.ReferenceNumber}.",
            ct: ct);

        return await GetReportByIdAsync(report.Id, currentUserId, context.Roles, ct);
    }

    public async Task<ReportDetailDto> AppendResidentInfoAsync(
        Guid reportId,
        AppendResidentInfoRequest request,
        Guid residentId,
        string residentEmail,
        CancellationToken ct = default)
    {
        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        if (report.ResidentId != residentId)
        {
            throw new ForbiddenAccessException("You can only add information to your own submitted reports.");
        }

        if (!ReportWorkflowRules.CanResidentAppendInfo(report.Status))
        {
            throw new AppValidationException($"Cannot append information when report status is '{report.Status}'.");
        }

        var now = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(request.UpdatedAddressDescription))
        {
            report.AddressDescription = request.UpdatedAddressDescription.Trim();
        }

        db.ReportComments.Add(new ReportComment
        {
            ReportId = report.Id,
            AuthorId = residentId,
            Content = $"[Additional Resident Information]: {request.AdditionalInformation.Trim()}",
            IsInternal = false,
            CreatedAtUtc = now
        });

        if (report.Status == ReportStatus.AwaitingInformation)
        {
            var previousStatus = report.Status;
            report.Status = ReportStatus.UnderReview;
            db.ReportStatusHistories.Add(new ReportStatusHistory
            {
                ReportId = report.Id,
                FromStatus = previousStatus,
                ToStatus = ReportStatus.UnderReview,
                Notes = "Resident provided requested additional information.",
                IsPublic = true,
                ChangedByUserId = residentId,
                ChangedAtUtc = now
            });
        }

        report.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            residentId,
            residentEmail,
            RoleNames.Resident,
            "ResidentAppendedInfo",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Resident added supplemental information to report {report.ReferenceNumber}.",
            ct: ct);

        return await GetReportByIdAsync(report.Id, residentId, [RoleNames.Resident], ct);
    }

    public async Task WithdrawReportAsync(
        Guid reportId,
        string? reason,
        Guid residentId,
        string residentEmail,
        CancellationToken ct = default)
    {
        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        if (report.ResidentId != residentId)
        {
            throw new ForbiddenAccessException("You can only withdraw your own submitted reports.");
        }

        if (!ReportWorkflowRules.CanResidentWithdraw(report.Status))
        {
            throw new AppValidationException(
                $"Report '{report.ReferenceNumber}' has already entered '{report.Status}' and can no longer be withdrawn.");
        }

        var previous = report.Status;
        var now = DateTime.UtcNow;
        report.Status = ReportStatus.Withdrawn;
        report.UpdatedAtUtc = now;

        db.ReportStatusHistories.Add(new ReportStatusHistory
        {
            ReportId = report.Id,
            FromStatus = previous,
            ToStatus = ReportStatus.Withdrawn,
            Notes = string.IsNullOrWhiteSpace(reason)
                ? "Report withdrawn by the submitting resident."
                : $"Withdrawn by resident: {reason.Trim()}",
            IsPublic = true,
            ChangedByUserId = residentId,
            ChangedAtUtc = now
        });

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            residentId,
            residentEmail,
            RoleNames.Resident,
            "ReportWithdrawn",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Resident withdrew report {report.ReferenceNumber} from status {previous}.",
            ct: ct);
    }

    public async Task<ReportDetailDto> AssignReportAsync(
        Guid reportId,
        AssignReportRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        // Strictly Municipal Staff of the report's municipality (Administrators cannot perform operational assignments)
        accessControl.EnsureCanManageReport(context, report);

        if (report.Status is ReportStatus.Rejected or ReportStatus.Duplicate or ReportStatus.Withdrawn)
        {
            throw new AppValidationException($"Cannot assign a report that is currently '{report.Status}'. Reopen it first.");
        }

        var team = await db.MaintenanceTeams
            .Include(t => t.Members)
            .ThenInclude(m => m.Worker)
            .FirstOrDefaultAsync(t => t.Id == request.TeamId && t.IsActive, ct)
            ?? throw new NotFoundException("Selected maintenance team was not found or is inactive.");

        if (team.MunicipalityId != report.MunicipalityId)
        {
            throw new ForbiddenAccessException("Cannot assign a report to a maintenance team from another municipality.");
        }

        if (request.WorkerId.HasValue)
        {
            var member = team.Members.FirstOrDefault(m => m.WorkerId == request.WorkerId.Value && m.IsActive);
            if (member is null)
            {
                throw new AppValidationException("Selected maintenance worker is not an active member of the chosen team.");
            }

            if (member.Worker.MunicipalityId != team.MunicipalityId)
            {
                throw new ForbiddenAccessException("Selected maintenance worker does not belong to the team's municipality.");
            }
        }

        var now = DateTime.UtcNow;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var activeAssignments = await db.ReportAssignments
            .Where(a => a.ReportId == reportId && a.IsActive)
            .ToListAsync(ct);

        foreach (var oldAssignment in activeAssignments)
        {
            oldAssignment.IsActive = false;
            oldAssignment.UnassignedAtUtc = now;
        }

        db.ReportAssignments.Add(new ReportAssignment
        {
            ReportId = report.Id,
            TeamId = team.Id,
            WorkerId = request.WorkerId,
            AssignedByUserId = actorId,
            Instructions = request.Instructions?.Trim(),
            IsActive = true,
            AssignedAtUtc = now
        });

        var previousStatus = report.Status;
        report.AssignedTeamId = team.Id;
        report.AssignedWorkerId = request.WorkerId;
        report.AssignedAtUtc = now;
        report.VerifiedAtUtc ??= now;
        report.UpdatedAtUtc = now;

        if (request.Priority.HasValue)
        {
            report.Priority = request.Priority.Value;
        }

        if (report.Status is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.Verified or ReportStatus.Reopened)
        {
            report.Status = ReportStatus.Assigned;
        }

        var noteText = string.IsNullOrWhiteSpace(request.Instructions)
            ? $"Assigned to maintenance team '{team.Name}'."
            : $"Assigned to maintenance team '{team.Name}'. Instructions: {request.Instructions.Trim()}";

        db.ReportStatusHistories.Add(new ReportStatusHistory
        {
            ReportId = report.Id,
            FromStatus = previousStatus,
            ToStatus = report.Status,
            Notes = noteText,
            IsPublic = true,
            ChangedByUserId = actorId,
            ChangedAtUtc = now
        });

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        await notificationService.CreateNotificationAsync(
            report.ResidentId,
            report.Id,
            $"Report {report.ReferenceNumber} Assigned",
            $"Your report '{report.Title}' has been assigned to {team.Name} for maintenance action.",
            NotificationType.ReportAssigned,
            ct);

        // Notify the assigned worker or all active team members in this municipality's team
        var teamMemberIds = team.Members
            .Where(m => m.IsActive && m.Worker.Status == AccountStatus.Active && m.Worker.MunicipalityId == team.MunicipalityId)
            .Select(m => m.WorkerId)
            .Distinct()
            .ToList();

        if (request.WorkerId.HasValue)
        {
            await notificationService.CreateNotificationAsync(
                request.WorkerId.Value,
                report.Id,
                $"New Task Assigned: {report.ReferenceNumber}",
                $"You have been assigned to report '{report.Title}' at {report.AddressDescription}.",
                NotificationType.ReportAssigned,
                ct);
        }

        foreach (var memberId in teamMemberIds.Where(id => id != request.WorkerId))
        {
            await notificationService.CreateNotificationAsync(
                memberId,
                report.Id,
                $"Team Task Assigned: {report.ReferenceNumber}",
                $"Report '{report.Title}' at {report.AddressDescription} has been assigned to your team ({team.Name}).",
                NotificationType.ReportAssigned,
                ct);
        }

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.MunicipalStaff,
            "ReportAssigned",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Assigned report {report.ReferenceNumber} to team '{team.Name}' (WorkerId={request.WorkerId}).",
            ct: ct);

        return await GetReportByIdAsync(report.Id, actorId, context.Roles, ct);
    }

    public async Task<ReportDetailDto> AssignReportMunicipalityAsync(
        Guid reportId,
        AssignReportMunicipalityRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(adminId, ct);
        if (!context.IsAdministrator)
        {
            throw new ForbiddenAccessException("Only Administrators can assign a municipality to reports in central review.");
        }

        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        var municipality = await db.Municipalities
            .FirstOrDefaultAsync(m => m.Id == request.MunicipalityId && m.IsActive && !m.IsArchived, ct)
            ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

        if (request.WardId.HasValue)
        {
            var validWard = await db.Wards
                .AsNoTracking()
                .AnyAsync(w => w.Id == request.WardId.Value && w.MunicipalityId == municipality.Id && w.IsActive, ct);

            if (!validWard)
            {
                throw new AppValidationException("Selected ward does not belong to the chosen municipality.");
            }
        }

        var now = DateTime.UtcNow;
        var previousMunicipalityId = report.MunicipalityId;
        report.MunicipalityId = municipality.Id;
        report.WardId = request.WardId ?? report.WardId;
        report.RequiresCentralReview = false;
        report.UpdatedAtUtc = now;

        db.ReportStatusHistories.Add(new ReportStatusHistory
        {
            ReportId = report.Id,
            FromStatus = report.Status,
            ToStatus = report.Status,
            Notes = string.IsNullOrWhiteSpace(request.Notes)
                ? $"Report routed to {municipality.Name} ({municipality.OfficialCode}) after central review."
                : request.Notes.Trim(),
            IsPublic = true,
            ChangedByUserId = adminId,
            ChangedAtUtc = now
        });

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "ReportMunicipalityAssigned",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Assigned report {report.ReferenceNumber} from municipality {previousMunicipalityId?.ToString() ?? "Unassigned"} to '{municipality.Name}' ({municipality.OfficialCode}).",
            ct: ct);

        return await GetReportByIdAsync(report.Id, adminId, context.Roles, ct);
    }

    public async Task<ReportDetailDto> AcknowledgeAssignmentAsync(
        Guid reportId,
        Guid workerId,
        string workerEmail,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(workerId, ct);
        var report = await db.CommunityReports
            .Include(r => r.Assignments)
            .FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        accessControl.EnsureWorkerCanActOnReport(context, report);

        var activeAssignment = report.Assignments.FirstOrDefault(a => a.IsActive)
            ?? throw new AppValidationException("No active assignment exists for this report.");

        activeAssignment.IsAcknowledged = true;
        activeAssignment.AcknowledgedAtUtc = DateTime.UtcNow;
        activeAssignment.WorkerId ??= workerId;
        report.AssignedWorkerId ??= workerId;
        report.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            workerId,
            workerEmail,
            RoleNames.MaintenanceWorker,
            "AssignmentAcknowledged",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Worker acknowledged assignment for report {report.ReferenceNumber}.",
            ct: ct);

        return await GetReportByIdAsync(report.Id, workerId, context.Roles, ct);
    }

    public async Task<ReportDetailDto> UpdateStatusAsync(
        Guid reportId,
        UpdateReportStatusRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);

        if (!context.IsMunicipalStaff && !context.IsMaintenanceWorker)
        {
            throw new ForbiddenAccessException("Only Municipal Staff and authorised Maintenance Workers may update operational report statuses.");
        }

        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        if (context.IsMunicipalStaff)
        {
            accessControl.EnsureCanManageReport(context, report);
        }
        else
        {
            accessControl.EnsureWorkerCanActOnReport(context, report);
            if (!ReportWorkflowRules.CanWorkerTransitionTo(request.Status))
            {
                throw new ForbiddenAccessException(
                    $"Maintenance workers cannot transition a report to '{request.Status}'. Allowed target statuses: InProgress, AwaitingInformation, Resolved.");
            }
        }

        if (!ReportWorkflowRules.CanTransition(report.Status, request.Status))
        {
            throw new AppValidationException(
                $"Invalid status transition from '{report.Status}' to '{request.Status}'.");
        }

        if (request.Status == ReportStatus.Rejected && string.IsNullOrWhiteSpace(request.RejectionReason))
        {
            throw new AppValidationException("A rejection reason is mandatory when rejecting a report.");
        }

        if (request.Status == ReportStatus.Duplicate && !request.DuplicateOfReportId.HasValue)
        {
            throw new AppValidationException("Marking a report as a duplicate requires referencing the original report ID.");
        }

        if (request.Status == ReportStatus.Resolved &&
            string.IsNullOrWhiteSpace(request.ResolutionNotes) &&
            string.IsNullOrWhiteSpace(request.Notes))
        {
            throw new AppValidationException("Resolution notes are required when marking a report as Resolved.");
        }

        var previousStatus = report.Status;
        var now = DateTime.UtcNow;

        report.Status = request.Status;
        report.UpdatedAtUtc = now;

        if (context.IsMunicipalStaff && request.Priority.HasValue)
        {
            report.Priority = request.Priority.Value;
        }

        switch (request.Status)
        {
            case ReportStatus.Verified:
                report.VerifiedAtUtc ??= now;
                break;
            case ReportStatus.InProgress:
                report.InProgressAtUtc ??= now;
                break;
            case ReportStatus.Resolved:
                report.ResolvedAtUtc = now;
                report.ResolutionNotes = (request.ResolutionNotes ?? request.Notes).Trim();
                break;
            case ReportStatus.Rejected:
                report.RejectionReason = request.RejectionReason!.Trim();
                break;
            case ReportStatus.Duplicate:
                var originalExists = await db.CommunityReports.AnyAsync(
                    r => r.Id == request.DuplicateOfReportId!.Value &&
                         r.Id != report.Id &&
                         r.MunicipalityId == report.MunicipalityId, ct);
                if (!originalExists)
                {
                    throw new AppValidationException("Referenced original report for duplicate marking does not exist in this municipality.");
                }
                report.DuplicateOfReportId = request.DuplicateOfReportId;
                break;
        }

        if (!string.IsNullOrWhiteSpace(request.ObstacleNotes))
        {
            report.ObstacleNotes = request.ObstacleNotes.Trim();
        }

        db.ReportStatusHistories.Add(new ReportStatusHistory
        {
            ReportId = report.Id,
            FromStatus = previousStatus,
            ToStatus = request.Status,
            Notes = request.Notes.Trim(),
            IsPublic = request.IsPublic,
            ChangedByUserId = actorId,
            ChangedAtUtc = now
        });

        await db.SaveChangesAsync(ct);

        if (request.IsPublic)
        {
            var (notifType, notifTitle) = request.Status switch
            {
                ReportStatus.Verified => (NotificationType.ReportVerified, $"Report {report.ReferenceNumber} Verified"),
                ReportStatus.InProgress => (NotificationType.ReportInProgress, $"Work Started on {report.ReferenceNumber}"),
                ReportStatus.AwaitingInformation => (NotificationType.InfoRequested, $"Information Needed for {report.ReferenceNumber}"),
                ReportStatus.Rejected => (NotificationType.ReportRejected, $"Report {report.ReferenceNumber} Rejected"),
                ReportStatus.Resolved => (NotificationType.ReportResolved, $"Report {report.ReferenceNumber} Resolved"),
                _ => (NotificationType.ReportReceived, $"Update on Report {report.ReferenceNumber}")
            };

            await notificationService.CreateNotificationAsync(
                report.ResidentId,
                report.Id,
                notifTitle,
                $"Status changed from {previousStatus} to {request.Status}. {request.Notes.Trim()}",
                notifType,
                ct);
        }

        // Notify Municipal Staff of the report's municipality when a worker updates progress or completes maintenance
        if (context.IsMaintenanceWorker && report.MunicipalityId.HasValue &&
            request.Status is ReportStatus.InProgress or ReportStatus.Resolved or ReportStatus.AwaitingInformation)
        {
            var staffIds = await db.Users
                .AsNoTracking()
                .Where(u =>
                    u.MunicipalityId == report.MunicipalityId.Value &&
                    u.Status == AccountStatus.Active &&
                    u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MunicipalStaff))
                .Select(u => u.Id)
                .ToListAsync(ct);

            var staffTitle = request.Status == ReportStatus.Resolved
                ? $"Maintenance Completed: {report.ReferenceNumber}"
                : $"Team Progress Updated: {report.ReferenceNumber}";

            foreach (var staffId in staffIds)
            {
                await notificationService.CreateNotificationAsync(
                    staffId,
                    report.Id,
                    staffTitle,
                    $"Report '{report.Title}' updated to {request.Status}. {request.Notes.Trim()}",
                    request.Status == ReportStatus.Resolved ? NotificationType.ReportResolved : NotificationType.ReportInProgress,
                    ct);
            }
        }

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            "ReportStatusChanged",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Report {report.ReferenceNumber} transitioned from {previousStatus} to {request.Status}.",
            ct: ct);

        return await GetReportByIdAsync(report.Id, actorId, context.Roles, ct);
    }

    public async Task<ReportCommentDto> AddCommentAsync(
        Guid reportId,
        AddReportCommentRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var report = await db.CommunityReports.FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        accessControl.EnsureCanAccessReport(context, report);

        var isInternal = !context.IsResident && request.IsInternal;

        var author = await db.Users.AsNoTracking().FirstAsync(u => u.Id == actorId, ct);
        var comment = new ReportComment
        {
            ReportId = report.Id,
            AuthorId = actorId,
            Content = request.Content.Trim(),
            IsInternal = isInternal,
            CreatedAtUtc = DateTime.UtcNow
        };

        db.ReportComments.Add(comment);
        report.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        if (!isInternal && actorId != report.ResidentId)
        {
            await notificationService.CreateNotificationAsync(
                report.ResidentId,
                report.Id,
                $"Public Update on {report.ReferenceNumber}",
                $"{author.FullName} posted an update: {comment.Content}",
                NotificationType.ReportReceived,
                ct);
        }

        return new ReportCommentDto(
            comment.Id,
            comment.AuthorId,
            author.FullName,
            context.PrimaryRole,
            comment.Content,
            comment.IsInternal,
            comment.CreatedAtUtc);
    }

    public async Task<IReadOnlyList<ReportPhotoDto>> UploadPhotosAsync(
        Guid reportId,
        PhotoType photoType,
        string? caption,
        IReadOnlyList<UploadedFileDescriptor> files,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        if (files.Count == 0)
        {
            throw new AppValidationException("Please select at least one photograph to upload.");
        }

        if (files.Count > AppConstants.MaxPhotosPerUpload)
        {
            throw new AppValidationException($"You may upload at most {AppConstants.MaxPhotosPerUpload} photographs per request.");
        }

        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var report = await db.CommunityReports
            .FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        accessControl.EnsureCanAccessReport(context, report);

        if (photoType is PhotoType.Progress or PhotoType.Resolution &&
            !context.IsMunicipalStaff && !context.IsMaintenanceWorker)
        {
            throw new ForbiddenAccessException("Only municipal staff and authorised maintenance workers can upload progress or resolution photographs.");
        }

        var existingPhotoCount = await db.ReportPhotos
            .AsNoTracking()
            .CountAsync(p => p.ReportId == reportId, ct);

        if (existingPhotoCount + files.Count > AppConstants.MaxReportPhotosTotal)
        {
            throw new AppValidationException($"A single report cannot exceed {AppConstants.MaxReportPhotosTotal} total photographs.");
        }

        var processedPhotos = new List<ProcessedImageResult>(files.Count);
        foreach (var file in files)
        {
            processedPhotos.Add(await imageProcessor.ProcessImageAsync(file, ct));
        }

        var user = await db.Users.AsNoTracking().FirstAsync(u => u.Id == actorId, ct);
        var createdPhotos = new List<ReportPhotoDto>(processedPhotos.Count);
        var uploadedAt = DateTime.UtcNow;

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        foreach (var processed in processedPhotos)
        {
            var photo = new ReportPhoto
            {
                ReportId = report.Id,
                UploadedByUserId = actorId,
                PhotoType = photoType,
                OriginalFileName = processed.SanitizedFileName,
                ContentType = processed.ContentType,
                FileSizeBytes = processed.FileSizeBytes,
                Caption = caption?.Trim(),
                UploadedAtUtc = uploadedAt,
                Content = new ReportPhotoContent
                {
                    ImageData = processed.ImageData,
                    ThumbnailData = processed.ThumbnailData,
                    ThumbnailContentType = processed.ThumbnailContentType
                }
            };

            db.ReportPhotos.Add(photo);
            createdPhotos.Add(new ReportPhotoDto(
                photo.Id,
                photo.ReportId,
                photo.PhotoType,
                photo.OriginalFileName,
                photo.ContentType,
                photo.FileSizeBytes,
                photo.Caption,
                user.FullName,
                photo.UploadedAtUtc,
                $"/api/reports/{report.Id}/photos/{photo.Id}/file",
                $"/api/reports/{report.Id}/photos/{photo.Id}/file?thumbnail=true"));
        }

        report.UpdatedAtUtc = uploadedAt;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            "ReportPhotosUploaded",
            nameof(CommunityReport),
            report.Id.ToString(),
            $"Uploaded {files.Count} {photoType} photograph(s) to report {report.ReferenceNumber}.",
            ct: ct);

        return createdPhotos;
    }

    public async Task<(byte[] Bytes, string ContentType, string FileName)> GetPhotoFileAsync(
        Guid reportId,
        Guid photoId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        bool thumbnail = false,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        var report = await db.CommunityReports
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == reportId, ct)
            ?? throw new NotFoundException("Report not found.");

        accessControl.EnsureCanAccessReport(context, report);

        if (thumbnail)
        {
            var thumb = await db.ReportPhotos
                .AsNoTracking()
                .Where(p => p.Id == photoId && p.ReportId == reportId && p.Content != null)
                .Select(p => new
                {
                    p.OriginalFileName,
                    p.Content!.ThumbnailData,
                    p.Content!.ThumbnailContentType
                })
                .FirstOrDefaultAsync(ct)
                ?? throw new NotFoundException("Photograph record not found.");

            if (thumb.ThumbnailData is { Length: > 0 })
            {
                return (
                    thumb.ThumbnailData,
                    thumb.ThumbnailContentType ?? "image/webp",
                    thumb.OriginalFileName);
            }
        }

        var photo = await db.ReportPhotos
            .AsNoTracking()
            .Where(p => p.Id == photoId && p.ReportId == reportId && p.Content != null)
            .Select(p => new
            {
                p.OriginalFileName,
                p.ContentType,
                p.Content!.ImageData
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Photograph record not found.");

        if (photo.ImageData is not { Length: > 0 })
        {
            throw new NotFoundException("Requested photograph binary content could not be found.");
        }

        return (photo.ImageData, photo.ContentType, photo.OriginalFileName);
    }

    public async Task<IReadOnlyList<MapReportMarkerDto>> GetMapMarkersAsync(
        ReportQueryFilter filter,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        var query = ApplyVisibilityScope(
            db.CommunityReports.AsNoTracking().Where(r => r.Status != ReportStatus.Withdrawn),
            context,
            filter);

        query = ApplyReportFilters(query, filter);

        return await query
            .OrderByDescending(r => r.SubmittedAtUtc)
            .Take(500)
            .Select(r => new MapReportMarkerDto(
                r.Id,
                r.ReferenceNumber,
                r.Title,
                r.CategoryId,
                r.Category.Name,
                r.Priority,
                r.Status,
                r.Latitude,
                r.Longitude,
                r.AddressDescription,
                r.AreaOrWard,
                r.MunicipalityId,
                r.Municipality != null ? r.Municipality.Name : null,
                r.RequiresCentralReview,
                r.AssignedTeam != null ? r.AssignedTeam.Name : null,
                r.SubmittedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<DashboardStatisticsDto> GetDashboardStatisticsAsync(
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var context = await accessControl.GetUserContextAsync(currentUserId, ct);
        var reportsQuery = ApplyVisibilityScope(db.CommunityReports.AsNoTracking(), context, null);

        var allReports = await reportsQuery
            .Select(r => new
            {
                r.Status,
                CategoryName = r.Category.Name,
                r.AreaOrWard,
                r.AssignedTeamId,
                r.SubmittedAtUtc,
                r.DueAtUtc,
                r.ResolvedAtUtc
            })
            .ToListAsync(ct);

        var totalReports = allReports.Count;
        var newReports = allReports.Count(r => r.Status == ReportStatus.Submitted);
        var pendingReports = allReports.Count(r =>
            r.Status is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.AwaitingInformation or ReportStatus.Reopened);
        var awaitingAssignment = allReports.Count(r =>
            r.Status is ReportStatus.Verified && !r.AssignedTeamId.HasValue);
        var inProgressReports = allReports.Count(r =>
            r.Status is ReportStatus.Assigned or ReportStatus.InProgress);
        var resolvedReports = allReports.Count(r => r.Status == ReportStatus.Resolved);
        var rejectedReports = allReports.Count(r =>
            r.Status is ReportStatus.Rejected or ReportStatus.Duplicate);
        var overdueReports = allReports.Count(r =>
            r.DueAtUtc.HasValue &&
            r.DueAtUtc.Value < now &&
            r.Status is not (ReportStatus.Resolved or ReportStatus.Rejected or ReportStatus.Duplicate or ReportStatus.Withdrawn));

        int totalResidents;
        int totalWorkers;
        int activeTeams;
        List<MaintenanceTeam> teams;

        if (context.IsAdministrator)
        {
            totalResidents = await db.UserRoles.AsNoTracking().CountAsync(ur => ur.Role.Name == RoleNames.Resident, ct);
            totalWorkers = await db.UserRoles.AsNoTracking().CountAsync(ur => ur.Role.Name == RoleNames.MaintenanceWorker, ct);
            teams = await db.MaintenanceTeams.AsNoTracking().Where(t => t.IsActive).ToListAsync(ct);
            activeTeams = teams.Count;
        }
        else if (context.IsMunicipalStaff && context.MunicipalityId.HasValue)
        {
            var munId = context.MunicipalityId.Value;
            totalResidents = await db.Users.AsNoTracking().CountAsync(u => u.MunicipalityId == munId && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.Resident), ct);
            totalWorkers = await db.Users.AsNoTracking().CountAsync(u => u.MunicipalityId == munId && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MaintenanceWorker), ct);
            teams = await db.MaintenanceTeams.AsNoTracking().Where(t => t.IsActive && t.MunicipalityId == munId).ToListAsync(ct);
            activeTeams = teams.Count;
        }
        else if (context.IsMaintenanceWorker && context.ActiveTeamId.HasValue && context.MunicipalityId.HasValue)
        {
            var teamId = context.ActiveTeamId.Value;
            totalResidents = 0;
            totalWorkers = await db.MaintenanceTeamMembers.AsNoTracking().CountAsync(m => m.TeamId == teamId && m.IsActive, ct);
            teams = await db.MaintenanceTeams.AsNoTracking().Where(t => t.Id == teamId && t.IsActive).ToListAsync(ct);
            activeTeams = teams.Count;
        }
        else
        {
            totalResidents = 0;
            totalWorkers = 0;
            teams = [];
            activeTeams = 0;
        }

        var byCategory = allReports
            .GroupBy(r => r.CategoryName)
            .Select(g => new ChartItemDto(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToList();

        var byStatus = allReports
            .GroupBy(r => r.Status.ToString())
            .Select(g => new ChartItemDto(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .ToList();

        var byArea = allReports
            .GroupBy(r => string.IsNullOrWhiteSpace(r.AreaOrWard) ? "Unspecified Area" : r.AreaOrWard!)
            .Select(g => new ChartItemDto(g.Key, g.Count()))
            .OrderByDescending(x => x.Count)
            .Take(8)
            .ToList();

        var months = Enumerable.Range(0, 6)
            .Select(offset => new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-5 + offset))
            .ToList();

        var submittedOverTime = months.Select(m => new TimeSeriesPointDto(
            m.ToString("MMM yyyy"),
            allReports.Count(r => r.SubmittedAtUtc.Year == m.Year && r.SubmittedAtUtc.Month == m.Month)))
            .ToList();

        var resolvedOverTime = months.Select(m => new TimeSeriesPointDto(
            m.ToString("MMM yyyy"),
            allReports.Count(r => r.ResolvedAtUtc.HasValue && r.ResolvedAtUtc.Value.Year == m.Year && r.ResolvedAtUtc.Value.Month == m.Month)))
            .ToList();

        var teamPerformance = teams.Select(t =>
        {
            var teamReports = allReports.Where(r => r.AssignedTeamId == t.Id).ToList();
            var resolvedTeamReports = teamReports.Where(r => r.Status == ReportStatus.Resolved && r.ResolvedAtUtc.HasValue).ToList();
            var avgHours = resolvedTeamReports.Count == 0
                ? 0
                : Math.Round(resolvedTeamReports.Average(r => (r.ResolvedAtUtc!.Value - r.SubmittedAtUtc).TotalHours), 1);

            return new TeamPerformanceDto(
                t.Id,
                t.Name,
                teamReports.Count(r => r.Status is ReportStatus.Assigned or ReportStatus.InProgress),
                resolvedTeamReports.Count,
                avgHours);
        }).ToList();

        return new DashboardStatisticsDto(
            totalReports,
            newReports,
            pendingReports,
            awaitingAssignment,
            inProgressReports,
            resolvedReports,
            rejectedReports,
            overdueReports,
            totalResidents,
            totalWorkers,
            activeTeams,
            byCategory,
            byStatus,
            submittedOverTime,
            resolvedOverTime,
            byArea,
            teamPerformance);
    }

    public async Task<string> ExportReportsCsvAsync(
        ReportQueryFilter filter,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        if (!context.IsAdministrator && !context.IsMunicipalStaff)
        {
            throw new ForbiddenAccessException("Only authorised municipal staff and administrators may export report data.");
        }

        var query = ApplyVisibilityScope(db.CommunityReports.AsNoTracking(), context, filter);
        query = ApplyReportFilters(query, filter);

        var reports = await query
            .OrderByDescending(r => r.SubmittedAtUtc)
            .Take(2000)
            .Select(r => new
            {
                r.ReferenceNumber,
                r.Title,
                CategoryName = r.Category.Name,
                MunicipalityName = r.Municipality != null ? r.Municipality.Name : "Central Review",
                r.Priority,
                r.Status,
                r.AreaOrWard,
                r.AddressDescription,
                r.Latitude,
                r.Longitude,
                AssignedTeamName = r.AssignedTeam != null ? r.AssignedTeam.Name : null,
                AssignedWorkerName = r.AssignedWorker != null ? r.AssignedWorker.FullName : null,
                r.SubmittedAtUtc,
                r.ResolvedAtUtc
            })
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("ReferenceNumber,Title,Category,Municipality,Priority,Status,AreaOrWard,AddressDescription,Latitude,Longitude,AssignedTeam,AssignedWorker,SubmittedAtUtc,ResolvedAtUtc");

        foreach (var r in reports)
        {
            sb.AppendLine(string.Join(",",
                EscapeCsv(r.ReferenceNumber),
                EscapeCsv(r.Title),
                EscapeCsv(r.CategoryName),
                EscapeCsv(r.MunicipalityName),
                EscapeCsv(r.Priority.ToString()),
                EscapeCsv(r.Status.ToString()),
                EscapeCsv(r.AreaOrWard ?? ""),
                EscapeCsv(r.AddressDescription),
                r.Latitude.ToString(System.Globalization.CultureInfo.InvariantCulture),
                r.Longitude.ToString(System.Globalization.CultureInfo.InvariantCulture),
                EscapeCsv(r.AssignedTeamName ?? "Unassigned"),
                EscapeCsv(r.AssignedWorkerName ?? "Unassigned"),
                r.SubmittedAtUtc.ToString("O"),
                r.ResolvedAtUtc?.ToString("O") ?? ""));
        }

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            "ReportsExported",
            nameof(CommunityReport),
            null,
            $"Exported {reports.Count} community report records to CSV.",
            ct: ct);

        return sb.ToString();
    }

    private static IQueryable<CommunityReport> ApplyVisibilityScope(
        IQueryable<CommunityReport> query,
        UserAccessContext context,
        ReportQueryFilter? filter)
    {
        if (context.IsAdministrator)
        {
            if (filter?.MunicipalityId is Guid filterMunId)
            {
                query = query.Where(r => r.MunicipalityId == filterMunId);
            }

            if (filter?.RequiresCentralReview is bool centralOnly)
            {
                query = query.Where(r => r.RequiresCentralReview == centralOnly);
            }

            return query;
        }

        if (context.IsMunicipalStaff)
        {
            if (!context.MunicipalityId.HasValue)
            {
                return query.Where(_ => false);
            }

            var munId = context.MunicipalityId.Value;
            return query.Where(r => !r.RequiresCentralReview && r.MunicipalityId == munId);
        }

        if (context.IsMaintenanceWorker)
        {
            if (!context.MunicipalityId.HasValue || !context.ActiveTeamId.HasValue)
            {
                return query.Where(_ => false);
            }

            var munId = context.MunicipalityId.Value;
            var teamId = context.ActiveTeamId.Value;
            var workerId = context.UserId;

            return query.Where(r =>
                !r.RequiresCentralReview &&
                r.MunicipalityId == munId &&
                r.AssignedTeamId == teamId &&
                (!r.AssignedWorkerId.HasValue || r.AssignedWorkerId.Value == workerId));
        }

        return query.Where(r => r.ResidentId == context.UserId);
    }

    private static IQueryable<CommunityReport> ApplyReportFilters(IQueryable<CommunityReport> query, ReportQueryFilter filter)
    {
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(r =>
                r.ReferenceNumber.ToLower().Contains(term) ||
                r.Title.ToLower().Contains(term) ||
                r.Description.ToLower().Contains(term) ||
                r.AddressDescription.ToLower().Contains(term) ||
                (r.AreaOrWard != null && r.AreaOrWard.ToLower().Contains(term)) ||
                (r.TownOrSuburb != null && r.TownOrSuburb.ToLower().Contains(term)));
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(r => r.Status == filter.Status.Value);
        }

        if (filter.CategoryId.HasValue)
        {
            query = query.Where(r => r.CategoryId == filter.CategoryId.Value);
        }

        if (filter.Priority.HasValue)
        {
            query = query.Where(r => r.Priority == filter.Priority.Value);
        }

        if (filter.AssignedTeamId.HasValue)
        {
            query = query.Where(r => r.AssignedTeamId == filter.AssignedTeamId.Value);
        }

        if (filter.AssignedWorkerId.HasValue)
        {
            query = query.Where(r => r.AssignedWorkerId == filter.AssignedWorkerId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.AreaOrWard))
        {
            var area = filter.AreaOrWard.Trim().ToLower();
            query = query.Where(r => r.AreaOrWard != null && r.AreaOrWard.ToLower().Contains(area));
        }

        if (filter.FromDateUtc.HasValue)
        {
            query = query.Where(r => r.SubmittedAtUtc >= filter.FromDateUtc.Value);
        }

        if (filter.ToDateUtc.HasValue)
        {
            query = query.Where(r => r.SubmittedAtUtc <= filter.ToDateUtc.Value);
        }

        if (filter.MinLat.HasValue)
        {
            query = query.Where(r => r.Latitude >= filter.MinLat.Value);
        }

        if (filter.MaxLat.HasValue)
        {
            query = query.Where(r => r.Latitude <= filter.MaxLat.Value);
        }

        if (filter.MinLng.HasValue)
        {
            query = query.Where(r => r.Longitude >= filter.MinLng.Value);
        }

        if (filter.MaxLng.HasValue)
        {
            query = query.Where(r => r.Longitude <= filter.MaxLng.Value);
        }

        return query;
    }

    private async Task<string> GenerateUniqueReferenceNumberAsync(DateTime now, CancellationToken ct)
    {
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var candidate = ReportWorkflowRules.GenerateReferenceNumber(now);
            if (!await db.CommunityReports.AnyAsync(r => r.ReferenceNumber == candidate, ct))
            {
                return candidate;
            }
        }

        return $"FXT-{now:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
    }

    private static bool IsReportOverdue(CommunityReport r, DateTime now) =>
        r.DueAtUtc.HasValue &&
        r.DueAtUtc.Value < now &&
        r.Status is not (ReportStatus.Resolved or ReportStatus.Rejected or ReportStatus.Duplicate or ReportStatus.Withdrawn);

    private static string EscapeCsv(string input)
    {
        if (input.Contains(',') || input.Contains('"') || input.Contains('\n') || input.Contains('\r'))
        {
            return $"\"{input.Replace("\"", "\"\"")}\"";
        }
        return input;
    }
}
