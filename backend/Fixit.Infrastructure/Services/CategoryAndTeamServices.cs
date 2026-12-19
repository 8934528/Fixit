using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class CategoryService(FixitDbContext db, IAuditService auditService) : ICategoryService
{
    public async Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool includeInactive = false, CancellationToken ct = default)
    {
        var query = db.ReportCategories.AsNoTracking().AsQueryable();
        if (!includeInactive)
        {
            query = query.Where(c => c.IsActive);
        }

        return await query
            .OrderBy(c => c.Name)
            .Select(c => new CategoryDto(
                c.Id,
                c.Name,
                c.Code,
                c.Description,
                c.DefaultPriority,
                c.TargetResolutionHours,
                c.IsActive,
                c.Reports.Count))
            .ToListAsync(ct);
    }

    public async Task<CategoryDto> CreateCategoryAsync(UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        var name = request.Name.Trim();

        if (await db.ReportCategories.AnyAsync(c => c.Code == code || c.Name.ToLower() == name.ToLower(), ct))
        {
            throw new ConflictException("A category with that name or code already exists.");
        }

        var category = new ReportCategory
        {
            Name = name,
            Code = code,
            Description = request.Description.Trim(),
            DefaultPriority = request.DefaultPriority,
            TargetResolutionHours = request.TargetResolutionHours,
            IsActive = request.IsActive,
            CreatedAtUtc = DateTime.UtcNow
        };

        db.ReportCategories.Add(category);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "CategoryCreated",
            nameof(ReportCategory),
            category.Id.ToString(),
            $"Created report category '{category.Name}' ({category.Code}).",
            ct: ct);

        return new CategoryDto(
            category.Id,
            category.Name,
            category.Code,
            category.Description,
            category.DefaultPriority,
            category.TargetResolutionHours,
            category.IsActive,
            0);
    }

    public async Task<CategoryDto> UpdateCategoryAsync(Guid id, UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default)
    {
        var category = await db.ReportCategories
            .FirstOrDefaultAsync(c => c.Id == id, ct)
            ?? throw new NotFoundException("Category not found.");

        var code = request.Code.Trim().ToUpperInvariant();
        var name = request.Name.Trim();

        if (await db.ReportCategories.AnyAsync(c => c.Id != id && (c.Code == code || c.Name.ToLower() == name.ToLower()), ct))
        {
            throw new ConflictException("Another category with that name or code already exists.");
        }

        category.Name = name;
        category.Code = code;
        category.Description = request.Description.Trim();
        category.DefaultPriority = request.DefaultPriority;
        category.TargetResolutionHours = request.TargetResolutionHours;
        category.IsActive = request.IsActive;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "CategoryUpdated",
            nameof(ReportCategory),
            category.Id.ToString(),
            $"Updated report category '{category.Name}' (Active={category.IsActive}).",
            ct: ct);

        var reportCount = await db.CommunityReports
            .AsNoTracking()
            .CountAsync(r => r.CategoryId == id, ct);

        return new CategoryDto(
            category.Id,
            category.Name,
            category.Code,
            category.Description,
            category.DefaultPriority,
            category.TargetResolutionHours,
            category.IsActive,
            reportCount);
    }
}

public class TeamService(
    FixitDbContext db,
    IAccessControlService accessControl,
    INotificationService notificationService,
    IAuditService auditService) : ITeamService
{
    public async Task<IReadOnlyList<MaintenanceTeamDto>> GetTeamsAsync(
        Guid actorId,
        bool includeInactive = false,
        Guid? municipalityIdFilter = null,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var query = db.MaintenanceTeams.AsNoTracking().AsQueryable();

        if (context.IsAdministrator)
        {
            if (municipalityIdFilter.HasValue)
            {
                query = query.Where(t => t.MunicipalityId == municipalityIdFilter.Value);
            }

            if (!includeInactive)
            {
                query = query.Where(t => t.IsActive);
            }
        }
        else if (context.IsMunicipalStaff)
        {
            var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);
            query = query.Where(t => t.MunicipalityId == staffMunicipalityId);

            if (!includeInactive)
            {
                query = query.Where(t => t.IsActive);
            }
        }
        else if (context.IsMaintenanceWorker)
        {
            if (!context.ActiveTeamId.HasValue || !context.MunicipalityId.HasValue)
            {
                return [];
            }

            var activeTeamId = context.ActiveTeamId.Value;
            var workerMunicipalityId = context.MunicipalityId.Value;
            query = query.Where(t =>
                t.Id == activeTeamId &&
                t.MunicipalityId == workerMunicipalityId &&
                t.IsActive);
        }
        else
        {
            throw new ForbiddenAccessException("You do not have permission to view maintenance teams.");
        }

        return await ProjectTeamsToDto(query.OrderBy(t => t.Name)).ToListAsync(ct);
    }

    public async Task<MaintenanceTeamDto> GetTeamByIdAsync(Guid teamId, Guid actorId, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var teamEntity = await db.MaintenanceTeams.AsNoTracking().FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        accessControl.EnsureCanViewTeam(context, teamEntity);

        return await ProjectTeamsToDto(db.MaintenanceTeams.AsNoTracking().Where(t => t.Id == teamId))
            .FirstAsync(ct);
    }

    public async Task<MaintenanceTeamDto> CreateTeamAsync(UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);

        var staffMunicipality = await db.Municipalities
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Id == staffMunicipalityId && m.IsActive && !m.IsArchived, ct)
            ?? throw new ForbiddenAccessException("Your municipality is not active.");

        if (staffMunicipality.Type != MunicipalityType.Local)
        {
            throw new AppValidationException("Maintenance Teams must belong to a Local Municipality.");
        }

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.MaintenanceTeams.AnyAsync(t => t.MunicipalityId == staffMunicipalityId && t.Code == code, ct))
        {
            throw new ConflictException($"A maintenance team with code '{code}' already exists in your municipality.");
        }

        if (request.SupervisorId.HasValue)
        {
            var validSupervisor = await db.Users
                .AsNoTracking()
                .AnyAsync(u =>
                    u.Id == request.SupervisorId.Value &&
                    u.MunicipalityId == staffMunicipalityId &&
                    u.Status == AccountStatus.Active, ct);

            if (!validSupervisor)
            {
                throw new AppValidationException("Selected supervisor must be an active user belonging to your municipality.");
            }
        }

        var now = DateTime.UtcNow;
        var team = new MaintenanceTeam
        {
            Name = request.Name.Trim(),
            Code = code,
            Department = request.Department.Trim(),
            Description = request.Description.Trim(),
            CoverageArea = request.CoverageArea?.Trim(),
            MunicipalityId = staffMunicipalityId,
            CreatedByUserId = actorId,
            RequiresMunicipalityReview = false,
            SupervisorId = request.SupervisorId,
            IsActive = request.IsActive,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.MaintenanceTeams.Add(team);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.MunicipalStaff,
            "MaintenanceTeamCreated",
            nameof(MaintenanceTeam),
            team.Id.ToString(),
            $"Created maintenance team '{team.Name}' ({team.Code}) in municipality {staffMunicipalityId}.",
            ct: ct);

        return await GetTeamByIdAsync(team.Id, actorId, ct);
    }

    public async Task<MaintenanceTeamDto> UpdateTeamAsync(Guid teamId, UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var team = await db.MaintenanceTeams.FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        accessControl.EnsureCanManageTeam(context, team);

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.MaintenanceTeams.AnyAsync(t => t.Id != teamId && t.MunicipalityId == team.MunicipalityId && t.Code == code, ct))
        {
            throw new ConflictException($"Another maintenance team in your municipality already uses code '{code}'.");
        }

        if (request.SupervisorId.HasValue)
        {
            var validSupervisor = await db.Users
                .AsNoTracking()
                .AnyAsync(u =>
                    u.Id == request.SupervisorId.Value &&
                    u.MunicipalityId == team.MunicipalityId &&
                    u.Status == AccountStatus.Active, ct);

            if (!validSupervisor)
            {
                throw new AppValidationException("Selected supervisor must be an active user belonging to your municipality.");
            }
        }

        team.Name = request.Name.Trim();
        team.Code = code;
        team.Department = request.Department.Trim();
        team.Description = request.Description.Trim();
        team.CoverageArea = request.CoverageArea?.Trim();
        team.SupervisorId = request.SupervisorId;
        team.IsActive = request.IsActive;
        team.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.MunicipalStaff,
            "MaintenanceTeamUpdated",
            nameof(MaintenanceTeam),
            team.Id.ToString(),
            $"Updated maintenance team '{team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(team.Id, actorId, ct);
    }

    public async Task<MaintenanceTeamDto> AddMemberAsync(Guid teamId, AddTeamMemberRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var team = await db.MaintenanceTeams.FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        accessControl.EnsureCanManageTeam(context, team);

        var worker = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == request.WorkerId)
            .Select(u => new
            {
                u.Id,
                u.Email,
                u.Status,
                u.MunicipalityId,
                IsMaintenanceWorker = u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MaintenanceWorker)
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Worker user not found.");

        if (!worker.IsMaintenanceWorker)
        {
            throw new AppValidationException("Only users with the MaintenanceWorker role can be added to a maintenance team.");
        }

        if (worker.Status != AccountStatus.Active)
        {
            throw new AppValidationException("Only active maintenance workers can be added to a maintenance team.");
        }

        if (worker.MunicipalityId != team.MunicipalityId)
        {
            throw new ForbiddenAccessException("Cannot add a maintenance worker from another municipality to this team.");
        }

        var activeInAnotherTeam = await db.MaintenanceTeamMembers
            .AsNoTracking()
            .AnyAsync(m => m.WorkerId == request.WorkerId && m.TeamId != teamId && m.IsActive, ct);

        if (activeInAnotherTeam)
        {
            throw new ConflictException("This maintenance worker is already assigned to another active team. Remove them from their current team before reassigning.");
        }

        var existing = await db.MaintenanceTeamMembers
            .FirstOrDefaultAsync(m => m.TeamId == teamId && m.WorkerId == request.WorkerId, ct);

        if (existing is not null)
        {
            existing.IsActive = true;
            existing.RoleInTeam = request.RoleInTeam.Trim();
        }
        else
        {
            db.MaintenanceTeamMembers.Add(new MaintenanceTeamMember
            {
                TeamId = teamId,
                WorkerId = request.WorkerId,
                RoleInTeam = request.RoleInTeam.Trim(),
                IsActive = true,
                JoinedAtUtc = DateTime.UtcNow
            });
        }

        await db.SaveChangesAsync(ct);

        await notificationService.CreateNotificationAsync(
            request.WorkerId,
            null,
            $"Assigned to Team: {team.Name}",
            $"You have been added to maintenance team '{team.Name}' ({team.Code}) as {request.RoleInTeam.Trim()}.",
            NotificationType.SystemAlert,
            ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.MunicipalStaff,
            "TeamMemberAdded",
            nameof(MaintenanceTeam),
            teamId.ToString(),
            $"Added worker {worker.Email} to team '{team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(teamId, actorId, ct);
    }

    public async Task<MaintenanceTeamDto> RemoveMemberAsync(Guid teamId, Guid workerId, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var team = await db.MaintenanceTeams.FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        accessControl.EnsureCanManageTeam(context, team);

        var member = await db.MaintenanceTeamMembers
            .Include(m => m.Worker)
            .FirstOrDefaultAsync(m => m.TeamId == teamId && m.WorkerId == workerId, ct)
            ?? throw new NotFoundException("Team member record not found.");

        db.MaintenanceTeamMembers.Remove(member);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.MunicipalStaff,
            "TeamMemberRemoved",
            nameof(MaintenanceTeam),
            teamId.ToString(),
            $"Removed worker {member.Worker.Email} from team '{team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(teamId, actorId, ct);
    }

    private static IQueryable<MaintenanceTeamDto> ProjectTeamsToDto(IQueryable<MaintenanceTeam> query) =>
        query.Select(t => new MaintenanceTeamDto(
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
            t.CreatedAtUtc));
}

