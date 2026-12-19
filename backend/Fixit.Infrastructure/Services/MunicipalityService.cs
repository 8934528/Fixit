using System.Text.RegularExpressions;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class MunicipalityService(
    FixitDbContext db,
    INotificationService notificationService,
    IAuditService auditService) : IMunicipalityService
{
    public async Task<IReadOnlyList<MunicipalityDto>> GetMunicipalitiesAsync(
        MunicipalityQueryFilter filter,
        bool isAdmin,
        CancellationToken ct = default)
    {
        var query = db.Municipalities.AsNoTracking().AsQueryable();

        if (!isAdmin || !filter.IncludeInactive)
        {
            query = query.Where(m => m.IsActive && !m.IsArchived);
        }

        if (filter.Province.HasValue)
        {
            query = query.Where(m => m.Province == filter.Province.Value);
        }

        if (filter.Type.HasValue)
        {
            query = query.Where(m => m.Type == filter.Type.Value);
        }

        if (filter.DistrictMunicipalityId.HasValue)
        {
            query = query.Where(m => m.DistrictMunicipalityId == filter.DistrictMunicipalityId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(m =>
                m.Name.ToLower().Contains(term) ||
                m.OfficialCode.ToLower().Contains(term));
        }

        return await ProjectMunicipalitiesToDto(query
                .OrderBy(m => m.Province)
                .ThenBy(m => m.Type)
                .ThenBy(m => m.Name))
            .ToListAsync(ct);
    }

    public async Task<MunicipalityDto> GetMunicipalityByIdAsync(Guid id, CancellationToken ct = default)
    {
        return await ProjectMunicipalitiesToDto(db.Municipalities.AsNoTracking().Where(m => m.Id == id))
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Municipality not found.");
    }

    public async Task<MunicipalitySummaryDto> GetMunicipalitySummaryAsync(Guid id, CancellationToken ct = default)
    {
        var municipality = await GetMunicipalityByIdAsync(id, ct);

        var reportStatuses = await db.CommunityReports
            .AsNoTracking()
            .Where(r => r.MunicipalityId == id && !r.RequiresCentralReview)
            .Select(r => r.Status)
            .ToListAsync(ct);

        var totalReports = reportStatuses.Count;
        var resolvedReports = reportStatuses.Count(s => s == ReportStatus.Resolved);
        var inProgressReports = reportStatuses.Count(s => s is ReportStatus.Assigned or ReportStatus.InProgress);
        var openReports = reportStatuses.Count(s => s is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.Verified or ReportStatus.AwaitingInformation or ReportStatus.Reopened);

        var residentCount = await db.Users
            .AsNoTracking()
            .CountAsync(u => u.MunicipalityId == id && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.Resident), ct);

        var staff = await db.Users
            .AsNoTracking()
            .Where(u => u.MunicipalityId == id && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MunicipalStaff))
            .OrderBy(u => u.FullName)
            .Select(u => new UserProfileDto(
                u.Id,
                u.FullName,
                u.Email,
                u.PhoneNumber,
                u.ResidentialArea,
                u.TownOrSuburb,
                u.Department,
                u.Status,
                u.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList(),
                u.MunicipalityId,
                u.Municipality != null ? u.Municipality.Name : null,
                u.Municipality != null ? u.Municipality.OfficialCode : null,
                u.Municipality != null ? u.Municipality.Province : null,
                u.WardId,
                u.Ward != null ? u.Ward.Name : null,
                u.MunicipalityVerificationStatus,
                u.RequiresMunicipalityReview,
                u.CreatedAtUtc,
                u.LastLoginAtUtc))
            .ToListAsync(ct);

        var workers = await db.Users
            .AsNoTracking()
            .Where(u => u.MunicipalityId == id && u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MaintenanceWorker))
            .OrderBy(u => u.FullName)
            .Select(u => new UserProfileDto(
                u.Id,
                u.FullName,
                u.Email,
                u.PhoneNumber,
                u.ResidentialArea,
                u.TownOrSuburb,
                u.Department,
                u.Status,
                u.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList(),
                u.MunicipalityId,
                u.Municipality != null ? u.Municipality.Name : null,
                u.Municipality != null ? u.Municipality.OfficialCode : null,
                u.Municipality != null ? u.Municipality.Province : null,
                u.WardId,
                u.Ward != null ? u.Ward.Name : null,
                u.MunicipalityVerificationStatus,
                u.RequiresMunicipalityReview,
                u.CreatedAtUtc,
                u.LastLoginAtUtc))
            .ToListAsync(ct);

        var teams = await db.MaintenanceTeams
            .AsNoTracking()
            .Where(t => t.MunicipalityId == id)
            .OrderBy(t => t.Name)
            .Select(t => new MaintenanceTeamDto(
                t.Id,
                t.Name,
                t.Code,
                t.Department,
                t.Description,
                t.CoverageArea,
                t.IsActive,
                t.MunicipalityId,
                t.Municipality != null ? t.Municipality.Name : null,
                t.CreatedByUserId,
                t.CreatedByUser != null ? t.CreatedByUser.FullName : null,
                t.RequiresMunicipalityReview,
                t.SupervisorId,
                t.Supervisor != null ? t.Supervisor.FullName : null,
                t.AssignedReports.Count(r =>
                    r.Status == ReportStatus.Assigned ||
                    r.Status == ReportStatus.InProgress ||
                    r.Status == ReportStatus.AwaitingInformation ||
                    r.Status == ReportStatus.Reopened),
                t.AssignedReports.Count(r => r.Status == ReportStatus.Resolved),
                t.Members
                    .Where(m => m.IsActive)
                    .OrderBy(m => m.Worker.FullName)
                    .Select(m => new TeamMemberDto(
                        m.Id,
                        m.WorkerId,
                        m.Worker.FullName,
                        m.Worker.Email,
                        m.Worker.PhoneNumber,
                        m.RoleInTeam,
                        m.IsActive,
                        m.JoinedAtUtc))
                    .ToList(),
                t.CreatedAtUtc))
            .ToListAsync(ct);

        return new MunicipalitySummaryDto(
            municipality,
            totalReports,
            openReports,
            inProgressReports,
            resolvedReports,
            residentCount,
            staff,
            workers,
            teams);
    }

    public async Task<MunicipalityDto> CreateMunicipalityAsync(
        UpsertMunicipalityRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var code = request.OfficialCode.Trim().ToUpperInvariant();
        var name = request.Name.Trim();

        await ValidateMunicipalityRulesAsync(null, code, name, request.Province, request.Type, request.DistrictMunicipalityId, ct);

        var now = DateTime.UtcNow;
        var municipality = new Municipality
        {
            OfficialCode = code,
            Name = name,
            Province = request.Province,
            Type = request.Type,
            DistrictMunicipalityId = request.Type == MunicipalityType.Local ? request.DistrictMunicipalityId : null,
            IsActive = request.IsActive,
            IsArchived = false,
            DataSource = "Administrator",
            DataVersion = $"ADMIN-{now:yyyyMMdd}",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.Municipalities.Add(municipality);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "MunicipalityCreated",
            nameof(Municipality),
            municipality.Id.ToString(),
            $"Created municipality '{municipality.Name}' ({municipality.OfficialCode}, {municipality.Type}, {municipality.Province}).",
            ct: ct);

        return await GetMunicipalityByIdAsync(municipality.Id, ct);
    }

    public async Task<MunicipalityDto> UpdateMunicipalityAsync(
        Guid id,
        UpsertMunicipalityRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var municipality = await db.Municipalities.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new NotFoundException("Municipality not found.");

        var code = request.OfficialCode.Trim().ToUpperInvariant();
        var name = request.Name.Trim();

        await ValidateMunicipalityRulesAsync(id, code, name, request.Province, request.Type, request.DistrictMunicipalityId, ct);

        municipality.OfficialCode = code;
        municipality.Name = name;
        municipality.Province = request.Province;
        municipality.Type = request.Type;
        municipality.DistrictMunicipalityId = request.Type == MunicipalityType.Local ? request.DistrictMunicipalityId : null;
        municipality.IsActive = request.IsActive;
        municipality.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "MunicipalityUpdated",
            nameof(Municipality),
            municipality.Id.ToString(),
            $"Updated municipality '{municipality.Name}' ({municipality.OfficialCode}, Active={municipality.IsActive}).",
            ct: ct);

        return await GetMunicipalityByIdAsync(municipality.Id, ct);
    }

    public async Task<MunicipalityDto> DeactivateMunicipalityAsync(
        Guid id,
        bool archive,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var municipality = await db.Municipalities.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new NotFoundException("Municipality not found.");

        municipality.IsActive = false;
        if (archive)
        {
            municipality.IsArchived = true;
        }
        municipality.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            archive ? "MunicipalityArchived" : "MunicipalityDeactivated",
            nameof(Municipality),
            municipality.Id.ToString(),
            $"{(archive ? "Archived" : "Deactivated")} municipality '{municipality.Name}' ({municipality.OfficialCode}). Existing users, teams, and reports preserved.",
            ct: ct);

        return await GetMunicipalityByIdAsync(municipality.Id, ct);
    }

    public async Task<MunicipalityDto> ActivateMunicipalityAsync(
        Guid id,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var municipality = await db.Municipalities.FirstOrDefaultAsync(m => m.Id == id, ct)
            ?? throw new NotFoundException("Municipality not found.");

        municipality.IsActive = true;
        municipality.IsArchived = false;
        municipality.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "MunicipalityActivated",
            nameof(Municipality),
            municipality.Id.ToString(),
            $"Activated municipality '{municipality.Name}' ({municipality.OfficialCode}).",
            ct: ct);

        return await GetMunicipalityByIdAsync(municipality.Id, ct);
    }

    public async Task<IReadOnlyList<WardDto>> GetWardsAsync(Guid municipalityId, bool includeInactive = false, CancellationToken ct = default)
    {
        if (!await db.Municipalities.AsNoTracking().AnyAsync(m => m.Id == municipalityId, ct))
        {
            throw new NotFoundException("Municipality not found.");
        }

        var query = db.Wards.AsNoTracking().Where(w => w.MunicipalityId == municipalityId);
        if (!includeInactive)
        {
            query = query.Where(w => w.IsActive);
        }

        return await query
            .OrderBy(w => w.WardNumber)
            .Select(w => new WardDto(
                w.Id,
                w.MunicipalityId,
                w.Municipality.Name,
                w.WardNumber,
                w.OfficialCode,
                w.Name,
                w.IsActive,
                w.CreatedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<WardDto> CreateWardAsync(
        Guid municipalityId,
        UpsertWardRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var municipality = await db.Municipalities.FirstOrDefaultAsync(m => m.Id == municipalityId, ct)
            ?? throw new NotFoundException("Municipality not found.");

        if (await db.Wards.AnyAsync(w => w.MunicipalityId == municipalityId && w.WardNumber == request.WardNumber, ct))
        {
            throw new ConflictException($"Ward {request.WardNumber} already exists in {municipality.Name}.");
        }

        var now = DateTime.UtcNow;
        var ward = new Ward
        {
            MunicipalityId = municipalityId,
            WardNumber = request.WardNumber,
            OfficialCode = request.OfficialCode?.Trim().ToUpperInvariant(),
            Name = request.Name.Trim(),
            IsActive = request.IsActive,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.Wards.Add(ward);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "WardCreated",
            nameof(Ward),
            ward.Id.ToString(),
            $"Created Ward {ward.WardNumber} ('{ward.Name}') in municipality '{municipality.Name}'.",
            ct: ct);

        return new WardDto(ward.Id, ward.MunicipalityId, municipality.Name, ward.WardNumber, ward.OfficialCode, ward.Name, ward.IsActive, ward.CreatedAtUtc);
    }

    public async Task<WardDto> UpdateWardAsync(
        Guid municipalityId,
        Guid wardId,
        UpsertWardRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var ward = await db.Wards
            .Include(w => w.Municipality)
            .FirstOrDefaultAsync(w => w.Id == wardId && w.MunicipalityId == municipalityId, ct)
            ?? throw new NotFoundException("Ward not found in the specified municipality.");

        if (await db.Wards.AnyAsync(w => w.Id != wardId && w.MunicipalityId == municipalityId && w.WardNumber == request.WardNumber, ct))
        {
            throw new ConflictException($"Another ward with number {request.WardNumber} already exists in {ward.Municipality.Name}.");
        }

        ward.WardNumber = request.WardNumber;
        ward.OfficialCode = request.OfficialCode?.Trim().ToUpperInvariant();
        ward.Name = request.Name.Trim();
        ward.IsActive = request.IsActive;
        ward.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "WardUpdated",
            nameof(Ward),
            ward.Id.ToString(),
            $"Updated Ward {ward.WardNumber} ('{ward.Name}') in municipality '{ward.Municipality.Name}'.",
            ct: ct);

        return new WardDto(ward.Id, ward.MunicipalityId, ward.Municipality.Name, ward.WardNumber, ward.OfficialCode, ward.Name, ward.IsActive, ward.CreatedAtUtc);
    }

    public async Task<MunicipalitySuggestionDto> CreateSuggestionAsync(
        CreateMunicipalitySuggestionRequest request,
        Guid userId,
        string userEmail,
        CancellationToken ct = default)
    {
        if (request.MunicipalityType.HasValue && !Enum.IsDefined(typeof(MunicipalityType), request.MunicipalityType.Value))
        {
            throw new AppValidationException("Municipality type must be District or Local.");
        }

        var trimmedName = request.SuggestedName.Trim();
        var normalized = NormalizeName(trimmedName);

        var existingOfficial = await db.Municipalities
            .AsNoTracking()
            .FirstOrDefaultAsync(m =>
                m.Province == request.Province &&
                m.IsActive &&
                !m.IsArchived &&
                m.Name.ToLower() == normalized, ct);

        if (existingOfficial is not null)
        {
            throw new ConflictException($"'{existingOfficial.Name}' already exists in {request.Province}. Please select it from the official list.");
        }

        var duplicatePending = await db.MunicipalitySuggestions
            .AsNoTracking()
            .AnyAsync(s =>
                s.Province == request.Province &&
                s.NormalizedName == normalized &&
                s.Status == MunicipalitySuggestionStatus.Pending, ct);

        if (duplicatePending)
        {
            throw new ConflictException($"A pending municipality suggestion for '{trimmedName}' in {request.Province} already exists and is awaiting review.");
        }

        var now = DateTime.UtcNow;
        var suggestion = new MunicipalitySuggestion
        {
            SuggestedName = trimmedName,
            NormalizedName = normalized,
            Province = request.Province,
            MunicipalityType = request.MunicipalityType,
            SubmittedByUserId = userId,
            Status = MunicipalitySuggestionStatus.Pending,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.MunicipalitySuggestions.Add(suggestion);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            userId,
            userEmail,
            RoleNames.Resident,
            "MunicipalitySuggested",
            nameof(MunicipalitySuggestion),
            suggestion.Id.ToString(),
            $"Submitted municipality suggestion '{suggestion.SuggestedName}' ({suggestion.Province}).",
            ct: ct);

        return await GetSuggestionByIdAsync(suggestion.Id, ct);
    }

    public async Task<IReadOnlyList<MunicipalitySuggestionDto>> GetSuggestionsAsync(
        MunicipalitySuggestionStatus? status = null,
        SouthAfricanProvince? province = null,
        CancellationToken ct = default)
    {
        var query = db.MunicipalitySuggestions.AsNoTracking().AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(s => s.Status == status.Value);
        }

        if (province.HasValue)
        {
            query = query.Where(s => s.Province == province.Value);
        }

        return await ProjectSuggestionsToDto(query.OrderByDescending(s => s.CreatedAtUtc)).ToListAsync(ct);
    }

    public async Task<MunicipalitySuggestionDto> ReviewSuggestionAsync(
        Guid suggestionId,
        ReviewMunicipalitySuggestionRequest request,
        Guid adminId,
        string adminEmail,
        CancellationToken ct = default)
    {
        var suggestion = await db.MunicipalitySuggestions
            .Include(s => s.SubmittedByUser)
            .FirstOrDefaultAsync(s => s.Id == suggestionId, ct)
            ?? throw new NotFoundException("Municipality suggestion not found.");

        if (suggestion.Status != MunicipalitySuggestionStatus.Pending)
        {
            throw new AppValidationException($"This municipality suggestion has already been reviewed ({suggestion.Status}).");
        }

        if (request.Decision == MunicipalitySuggestionStatus.Pending)
        {
            throw new AppValidationException("Review decision must be Approved, Merged, or Rejected.");
        }

        var now = DateTime.UtcNow;
        Municipality? resolvedMunicipality = null;

        if (request.Decision is MunicipalitySuggestionStatus.Approved or MunicipalitySuggestionStatus.Merged)
        {
            if (request.TargetMunicipalityId.HasValue)
            {
                resolvedMunicipality = await db.Municipalities
                    .FirstOrDefaultAsync(m => m.Id == request.TargetMunicipalityId.Value && m.IsActive && !m.IsArchived, ct)
                    ?? throw new NotFoundException("Target municipality was not found or is inactive.");
            }
            else if (request.Decision == MunicipalitySuggestionStatus.Approved)
            {
                if (string.IsNullOrWhiteSpace(request.NewMunicipalityCode) || !request.NewMunicipalityType.HasValue)
                {
                    throw new AppValidationException("To approve and create a new municipality, provide either TargetMunicipalityId or NewMunicipalityCode and NewMunicipalityType.");
                }

                var newCode = request.NewMunicipalityCode.Trim().ToUpperInvariant();
                var newName = string.IsNullOrWhiteSpace(request.NewMunicipalityName)
                    ? suggestion.SuggestedName
                    : request.NewMunicipalityName.Trim();

                await ValidateMunicipalityRulesAsync(
                    null,
                    newCode,
                    newName,
                    suggestion.Province,
                    request.NewMunicipalityType.Value,
                    request.NewDistrictMunicipalityId,
                    ct);

                resolvedMunicipality = new Municipality
                {
                    OfficialCode = newCode,
                    Name = newName,
                    Province = suggestion.Province,
                    Type = request.NewMunicipalityType.Value,
                    DistrictMunicipalityId = request.NewMunicipalityType.Value == MunicipalityType.Local
                        ? request.NewDistrictMunicipalityId
                        : null,
                    IsActive = true,
                    IsArchived = false,
                    DataSource = "Administrator (Suggestion Approved)",
                    DataVersion = $"ADMIN-{now:yyyyMMdd}",
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };

                db.Municipalities.Add(resolvedMunicipality);
                await db.SaveChangesAsync(ct);
            }
            else
            {
                throw new AppValidationException("Merging a suggestion requires specifying TargetMunicipalityId.");
            }

            suggestion.ApprovedMunicipalityId = resolvedMunicipality.Id;

            // Link the submitting resident to the approved municipality
            var resident = suggestion.SubmittedByUser;
            resident.MunicipalityId = resolvedMunicipality.Id;
            resident.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
            resident.RequiresMunicipalityReview = false;
            resident.UpdatedAtUtc = now;

            if (request.LinkPendingReports)
            {
                var pendingReports = await db.CommunityReports
                    .Where(r => r.ResidentId == resident.Id && r.RequiresCentralReview && r.MunicipalityId == null)
                    .ToListAsync(ct);

                foreach (var pendingReport in pendingReports)
                {
                    pendingReport.MunicipalityId = resolvedMunicipality.Id;
                    pendingReport.RequiresCentralReview = false;
                    pendingReport.UpdatedAtUtc = now;
                }
            }
        }

        suggestion.Status = request.Decision;
        suggestion.ReviewNotes = request.ReviewNotes?.Trim();
        suggestion.ReviewedByAdminId = adminId;
        suggestion.ReviewedAtUtc = now;
        suggestion.UpdatedAtUtc = now;

        await db.SaveChangesAsync(ct);

        if (resolvedMunicipality is not null)
        {
            await notificationService.CreateNotificationAsync(
                suggestion.SubmittedByUserId,
                null,
                "Municipality Verification Approved",
                $"Your municipality request '{suggestion.SuggestedName}' has been verified and linked to {resolvedMunicipality.Name}.",
                NotificationType.SystemAlert,
                ct);
        }
        else if (request.Decision == MunicipalitySuggestionStatus.Rejected)
        {
            await notificationService.CreateNotificationAsync(
                suggestion.SubmittedByUserId,
                null,
                "Municipality Suggestion Reviewed",
                $"Your municipality suggestion '{suggestion.SuggestedName}' was not approved. {request.ReviewNotes ?? "Please update your municipality in your profile."}",
                NotificationType.SystemAlert,
                ct);
        }

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "MunicipalitySuggestionReviewed",
            nameof(MunicipalitySuggestion),
            suggestion.Id.ToString(),
            $"Reviewed suggestion '{suggestion.SuggestedName}' ({suggestion.Province}): Decision={request.Decision}, Municipality={resolvedMunicipality?.Name ?? "None"}.",
            ct: ct);

        return await GetSuggestionByIdAsync(suggestion.Id, ct);
    }

    public async Task<IReadOnlyList<ReferenceDataImportDto>> GetSeedMetadataAsync(CancellationToken ct = default)
    {
        return await db.ReferenceDataImports
            .AsNoTracking()
            .OrderByDescending(i => i.ImportedAtUtc)
            .Select(i => new ReferenceDataImportDto(
                i.Id,
                i.DatasetName,
                i.Source,
                i.Version,
                i.RecordCount,
                i.ImportedAtUtc))
            .ToListAsync(ct);
    }

    internal static string NormalizeName(string input) =>
        Regex.Replace(input.Trim().ToLowerInvariant(), @"\s+", " ");

    private async Task ValidateMunicipalityRulesAsync(
        Guid? excludeId,
        string officialCode,
        string name,
        SouthAfricanProvince province,
        MunicipalityType type,
        Guid? districtMunicipalityId,
        CancellationToken ct)
    {
        var codeExists = await db.Municipalities.AnyAsync(
            m => (!excludeId.HasValue || m.Id != excludeId.Value) && m.OfficialCode == officialCode, ct);

        if (codeExists)
        {
            throw new ConflictException($"A municipality with official code '{officialCode}' already exists.");
        }

        if (!Enum.IsDefined(typeof(MunicipalityType), type))
        {
            throw new AppValidationException("Municipality type must be District or Local.");
        }

        if (type == MunicipalityType.District && districtMunicipalityId.HasValue)
        {
            throw new AppValidationException("A district municipality cannot belong to another district municipality.");
        }

        if (type == MunicipalityType.Local)
        {
            if (!districtMunicipalityId.HasValue)
            {
                throw new AppValidationException("A local municipality must belong to a valid district municipality.");
            }

            if (excludeId.HasValue && districtMunicipalityId.Value == excludeId.Value)
            {
                throw new AppValidationException("A municipality cannot be its own district municipality.");
            }

            var district = await db.Municipalities
                .AsNoTracking()
                .FirstOrDefaultAsync(m => m.Id == districtMunicipalityId.Value, ct)
                ?? throw new AppValidationException("Selected district municipality does not exist.");

            if (district.Type != MunicipalityType.District)
            {
                throw new AppValidationException("Parent municipality for a local municipality must have type District.");
            }

            if (district.Province != province)
            {
                throw new AppValidationException("A local municipality must belong to a district municipality in the same province.");
            }
        }
    }

    private async Task<MunicipalitySuggestionDto> GetSuggestionByIdAsync(Guid id, CancellationToken ct)
    {
        return await ProjectSuggestionsToDto(db.MunicipalitySuggestions.AsNoTracking().Where(s => s.Id == id))
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Municipality suggestion not found.");
    }

    private static IQueryable<MunicipalityDto> ProjectMunicipalitiesToDto(IQueryable<Municipality> query) =>
        query.Select(m => new MunicipalityDto(
            m.Id,
            m.OfficialCode,
            m.Name,
            m.Province,
            m.Type,
            m.DistrictMunicipalityId,
            m.DistrictMunicipality != null ? m.DistrictMunicipality.Name : null,
            m.DistrictMunicipality != null ? m.DistrictMunicipality.OfficialCode : null,
            m.IsActive,
            m.IsArchived,
            m.DataSource,
            m.DataVersion,
            m.Wards.Count(w => w.IsActive),
            m.LocalMunicipalities.Count(l => l.IsActive && !l.IsArchived),
            m.CreatedAtUtc,
            m.UpdatedAtUtc));

    private static IQueryable<MunicipalitySuggestionDto> ProjectSuggestionsToDto(IQueryable<MunicipalitySuggestion> query) =>
        query.Select(s => new MunicipalitySuggestionDto(
            s.Id,
            s.SuggestedName,
            s.Province,
            s.MunicipalityType,
            s.SubmittedByUserId,
            s.SubmittedByUser.FullName,
            s.SubmittedByUser.Email,
            s.Status,
            s.ReviewNotes,
            s.ReviewedByAdminId,
            s.ReviewedByAdmin != null ? s.ReviewedByAdmin.FullName : null,
            s.ReviewedAtUtc,
            s.ApprovedMunicipalityId,
            s.ApprovedMunicipality != null ? s.ApprovedMunicipality.Name : null,
            s.CreatedAtUtc));
}
