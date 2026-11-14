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
            .Include(c => c.Reports)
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

        return new CategoryDto(
            category.Id,
            category.Name,
            category.Code,
            category.Description,
            category.DefaultPriority,
            category.TargetResolutionHours,
            category.IsActive,
            category.Reports.Count);
    }
}

public class TeamService(FixitDbContext db, IAuditService auditService) : ITeamService
{
    public async Task<IReadOnlyList<MaintenanceTeamDto>> GetTeamsAsync(bool includeInactive = false, CancellationToken ct = default)
    {
        var query = db.MaintenanceTeams
            .AsNoTracking()
            .Include(t => t.Supervisor)
            .Include(t => t.Members)
            .ThenInclude(m => m.Worker)
            .Include(t => t.AssignedReports)
            .AsQueryable();

        if (!includeInactive)
        {
            query = query.Where(t => t.IsActive);
        }

        var teams = await query.OrderBy(t => t.Name).ToListAsync(ct);
        return teams.Select(MapTeam).ToList();
    }

    public async Task<MaintenanceTeamDto> GetTeamByIdAsync(Guid teamId, CancellationToken ct = default)
    {
        var team = await db.MaintenanceTeams
            .AsNoTracking()
            .Include(t => t.Supervisor)
            .Include(t => t.Members)
            .ThenInclude(m => m.Worker)
            .Include(t => t.AssignedReports)
            .FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        return MapTeam(team);
    }

    public async Task<MaintenanceTeamDto> CreateTeamAsync(UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.MaintenanceTeams.AnyAsync(t => t.Code == code, ct))
        {
            throw new ConflictException($"A maintenance team with code '{code}' already exists.");
        }

        var team = new MaintenanceTeam
        {
            Name = request.Name.Trim(),
            Code = code,
            Department = request.Department.Trim(),
            Description = request.Description.Trim(),
            CoverageArea = request.CoverageArea?.Trim(),
            SupervisorId = request.SupervisorId,
            IsActive = request.IsActive,
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow
        };

        db.MaintenanceTeams.Add(team);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.Administrator,
            "MaintenanceTeamCreated",
            nameof(MaintenanceTeam),
            team.Id.ToString(),
            $"Created maintenance team '{team.Name}' ({team.Code}).",
            ct: ct);

        return await GetTeamByIdAsync(team.Id, ct);
    }

    public async Task<MaintenanceTeamDto> UpdateTeamAsync(Guid teamId, UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var team = await db.MaintenanceTeams.FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.MaintenanceTeams.AnyAsync(t => t.Id != teamId && t.Code == code, ct))
        {
            throw new ConflictException($"Another maintenance team already uses code '{code}'.");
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
            RoleNames.Administrator,
            "MaintenanceTeamUpdated",
            nameof(MaintenanceTeam),
            team.Id.ToString(),
            $"Updated maintenance team '{team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(team.Id, ct);
    }

    public async Task<MaintenanceTeamDto> AddMemberAsync(Guid teamId, AddTeamMemberRequest request, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var team = await db.MaintenanceTeams.FirstOrDefaultAsync(t => t.Id == teamId, ct)
            ?? throw new NotFoundException("Maintenance team not found.");

        var worker = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == request.WorkerId, ct)
            ?? throw new NotFoundException("Worker user not found.");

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

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.Administrator,
            "TeamMemberAdded",
            nameof(MaintenanceTeam),
            teamId.ToString(),
            $"Added worker {worker.Email} to team '{team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(teamId, ct);
    }

    public async Task<MaintenanceTeamDto> RemoveMemberAsync(Guid teamId, Guid workerId, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var member = await db.MaintenanceTeamMembers
            .Include(m => m.Worker)
            .Include(m => m.Team)
            .FirstOrDefaultAsync(m => m.TeamId == teamId && m.WorkerId == workerId, ct)
            ?? throw new NotFoundException("Team member record not found.");

        db.MaintenanceTeamMembers.Remove(member);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.Administrator,
            "TeamMemberRemoved",
            nameof(MaintenanceTeam),
            teamId.ToString(),
            $"Removed worker {member.Worker.Email} from team '{member.Team.Name}'.",
            ct: ct);

        return await GetTeamByIdAsync(teamId, ct);
    }

    private static MaintenanceTeamDto MapTeam(MaintenanceTeam t)
    {
        var activeStatuses = new[]
        {
            ReportStatus.Assigned,
            ReportStatus.InProgress,
            ReportStatus.AwaitingInformation,
            ReportStatus.Reopened
        };

        return new MaintenanceTeamDto(
            t.Id,
            t.Name,
            t.Code,
            t.Department,
            t.Description,
            t.CoverageArea,
            t.IsActive,
            t.SupervisorId,
            t.Supervisor?.FullName,
            t.AssignedReports.Count(r => activeStatuses.Contains(r.Status)),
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
            t.CreatedAtUtc);
    }
}

