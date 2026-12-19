using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class AccessControlService(FixitDbContext db) : IAccessControlService
{
    public async Task<UserAccessContext> GetUserContextAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new
            {
                u.Id,
                u.Email,
                u.MunicipalityId,
                u.MunicipalityVerificationStatus,
                u.Status,
                Roles = u.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList(),
                ActiveTeamId = u.TeamMemberships
                    .Where(m => m.IsActive && m.Team.IsActive && m.Team.MunicipalityId == u.MunicipalityId)
                    .OrderByDescending(m => m.JoinedAtUtc)
                    .Select(m => (Guid?)m.TeamId)
                    .FirstOrDefault()
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new UnauthorizedAppException("Authenticated user account was not found.");

        if (user.Status is AccountStatus.Deactivated or AccountStatus.Locked)
        {
            throw new ForbiddenAccessException("This account is not active.");
        }

        return new UserAccessContext(
            user.Id,
            user.Email,
            user.Roles,
            user.MunicipalityId,
            user.MunicipalityVerificationStatus,
            user.Status,
            user.ActiveTeamId);
    }

    public Guid RequireMunicipalStaffMunicipality(UserAccessContext context)
    {
        if (!context.IsMunicipalStaff)
        {
            throw new ForbiddenAccessException("Only Municipal Staff may perform municipal maintenance operations.");
        }

        if (!context.MunicipalityId.HasValue)
        {
            throw new ForbiddenAccessException("Your Municipal Staff account is not linked to a verified municipality.");
        }

        return context.MunicipalityId.Value;
    }

    public void EnsureCanViewTeam(UserAccessContext context, MaintenanceTeam team)
    {
        if (context.IsAdministrator)
        {
            return;
        }

        if (context.IsMunicipalStaff)
        {
            if (context.MunicipalityId.HasValue && team.MunicipalityId == context.MunicipalityId.Value)
            {
                return;
            }

            throw new ForbiddenAccessException("You cannot access maintenance teams belonging to another municipality.");
        }

        if (context.IsMaintenanceWorker)
        {
            if (context.MunicipalityId.HasValue &&
                context.ActiveTeamId.HasValue &&
                team.Id == context.ActiveTeamId.Value &&
                team.MunicipalityId == context.MunicipalityId.Value)
            {
                return;
            }

            throw new ForbiddenAccessException("Maintenance workers can only access their own assigned team.");
        }

        throw new ForbiddenAccessException("You do not have permission to view maintenance teams.");
    }

    public void EnsureCanManageTeam(UserAccessContext context, MaintenanceTeam team)
    {
        var staffMunicipalityId = RequireMunicipalStaffMunicipality(context);
        if (team.MunicipalityId != staffMunicipalityId)
        {
            throw new ForbiddenAccessException("You can only manage maintenance teams within your own municipality.");
        }
    }

    public void EnsureCanAccessReport(UserAccessContext context, CommunityReport report)
    {
        if (context.IsAdministrator)
        {
            return;
        }

        if (context.IsMunicipalStaff)
        {
            if (context.MunicipalityId.HasValue &&
                !report.RequiresCentralReview &&
                report.MunicipalityId == context.MunicipalityId.Value)
            {
                return;
            }

            throw new ForbiddenAccessException("You do not have permission to access reports outside your municipality.");
        }

        if (context.IsMaintenanceWorker)
        {
            if (CanWorkerAccessReport(context, report))
            {
                return;
            }

            throw new ForbiddenAccessException("Maintenance workers can only access reports assigned to their active team.");
        }

        if (report.ResidentId == context.UserId)
        {
            return;
        }

        throw new ForbiddenAccessException("You do not have permission to access this report.");
    }

    public void EnsureCanManageReport(UserAccessContext context, CommunityReport report)
    {
        var staffMunicipalityId = RequireMunicipalStaffMunicipality(context);
        if (report.RequiresCentralReview || report.MunicipalityId != staffMunicipalityId)
        {
            throw new ForbiddenAccessException("You can only manage operational reports belonging to your own municipality.");
        }
    }

    public void EnsureWorkerCanActOnReport(UserAccessContext context, CommunityReport report)
    {
        if (!context.IsMaintenanceWorker || !CanWorkerAccessReport(context, report))
        {
            throw new ForbiddenAccessException("Maintenance workers can only update reports assigned to their active team.");
        }
    }

    private static bool CanWorkerAccessReport(UserAccessContext context, CommunityReport report)
    {
        if (!context.MunicipalityId.HasValue || !context.ActiveTeamId.HasValue)
        {
            return false;
        }

        if (report.RequiresCentralReview || report.MunicipalityId != context.MunicipalityId.Value)
        {
            return false;
        }

        if (report.AssignedTeamId != context.ActiveTeamId.Value)
        {
            return false;
        }

        return !report.AssignedWorkerId.HasValue || report.AssignedWorkerId.Value == context.UserId;
    }
}
