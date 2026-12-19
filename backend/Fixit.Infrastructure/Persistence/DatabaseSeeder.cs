using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fixit.Infrastructure.Persistence;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(
        FixitDbContext db,
        IPasswordHasher passwordHasher,
        ILogger logger,
        CancellationToken ct = default)
    {
        await db.Database.MigrateAsync(ct);

        // Seed official South African municipalities
        await MunicipalityDataSeeder.SeedAsync(db, logger, ct);

        // Ensure IP addresses are never stored on audit logs
        await db.AuditLogs
            .Where(a => a.IpAddress != null)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.IpAddress, (string?)null), ct);

        // Seed System Roles
        var existingRoles = await db.Roles.ToListAsync(ct);
        var roleDefinitions = new (string Name, string Description)[]
        {
            (RoleNames.Administrator, "Full system management and configuration permissions."),
            (RoleNames.MunicipalStaff, "Departmental report verification, assignment, and monitoring permissions."),
            (RoleNames.MaintenanceWorker, "Field maintenance task execution, progress updates, and completion photo uploads."),
            (RoleNames.Resident, "Community member reporting infrastructure issues and tracking resolution progress.")
        };

        foreach (var (name, desc) in roleDefinitions)
        {
            if (!existingRoles.Any(r => r.Name == name))
            {
                db.Roles.Add(new Role { Name = name, Description = desc });
            }
        }
        await db.SaveChangesAsync(ct);

        // Seed Mandatory Initial Report Categories
        if (!await db.ReportCategories.AnyAsync(ct))
        {
            var categories = new List<ReportCategory>
            {
                new() { Name = "Roads and potholes", Code = "ROADS", Description = "Potholes, damaged road surfaces, sinkholes, and tar defects.", DefaultPriority = ReportPriority.High, TargetResolutionHours = 48 },
                new() { Name = "Streetlights", Code = "LIGHTS", Description = "Broken streetlights, exposed electrical wiring, and dark public corridors.", DefaultPriority = ReportPriority.Medium, TargetResolutionHours = 72 },
                new() { Name = "Water and sanitation", Code = "WATER", Description = "Burst water pipes, leaks, water outages, and sewage overflows.", DefaultPriority = ReportPriority.Critical, TargetResolutionHours = 24 },
                new() { Name = "Illegal dumping", Code = "DUMPING", Description = "Unauthorised waste disposal, rubble, and hazardous littering.", DefaultPriority = ReportPriority.Medium, TargetResolutionHours = 96 },
                new() { Name = "Drainage", Code = "DRAIN", Description = "Blocked stormwater drains, flooding hazards, and missing manhole covers.", DefaultPriority = ReportPriority.High, TargetResolutionHours = 36 },
                new() { Name = "Public facilities", Code = "FACILITY", Description = "Damaged parks, benches, community halls, and public restrooms.", DefaultPriority = ReportPriority.Low, TargetResolutionHours = 120 },
                new() { Name = "Trees and vegetation", Code = "TREES", Description = "Fallen trees obstructing roads, overgrown verges, and hazardous branches.", DefaultPriority = ReportPriority.Medium, TargetResolutionHours = 48 },
                new() { Name = "Road signs", Code = "SIGNS", Description = "Damaged, missing, or obstructed traffic and street signage.", DefaultPriority = ReportPriority.Medium, TargetResolutionHours = 72 },
                new() { Name = "Public safety", Code = "SAFETY", Description = "Immediate public safety hazards, collapsed barriers, and open trenches.", DefaultPriority = ReportPriority.Critical, TargetResolutionHours = 12 },
                new() { Name = "Other", Code = "OTHER", Description = "General municipal infrastructure and environmental community issues.", DefaultPriority = ReportPriority.Low, TargetResolutionHours = 120 }
            };

            db.ReportCategories.AddRange(categories);
            await db.SaveChangesAsync(ct);
        }

        // Seed Only Default Administrator Account
        var adminRole = await db.Roles.FirstAsync(r => r.Name == RoleNames.Administrator, ct);
        const string adminEmail = "admin@fixit.gov.za";
        const string defaultAdminPassword = "Admin@Fixit2026!";

        var existingAdmin = await db.Users
            .Include(u => u.UserRoles)
            .Include(u => u.NotificationPreference)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == adminEmail, ct);

        if (existingAdmin is null)
        {
            var admin = new User
            {
                FullName = "System Administrator",
                Email = adminEmail,
                PhoneNumber = "+27 11 555 0100",
                Department = "Municipal ICT & Operations",
                ResidentialArea = null,
                PasswordHash = passwordHasher.HashPassword(defaultAdminPassword),
                Status = AccountStatus.Active,
                CreatedAtUtc = DateTime.UtcNow,
                UpdatedAtUtc = DateTime.UtcNow
            };
            admin.UserRoles.Add(new UserRole { User = admin, Role = adminRole });
            admin.NotificationPreference = new NotificationPreference { User = admin };
            db.Users.Add(admin);

            db.AuditLogs.Add(new AuditLog
            {
                UserId = admin.Id,
                UserEmail = admin.Email,
                UserRole = RoleNames.Administrator,
                Action = "SystemSeeded",
                EntityName = "System",
                EntityId = "INIT",
                ChangeSummary = "Initial system roles, report categories, and default administrator account provisioned.",
                IpAddress = null,
                TimestampUtc = DateTime.UtcNow
            });

            await db.SaveChangesAsync(ct);
            logger.LogInformation("Database seeding completed: default administrator account provisioned.");
        }
        else
        {
            existingAdmin.FullName = "System Administrator";
            existingAdmin.Department = "Municipal ICT & Operations";
            existingAdmin.ResidentialArea = null;
            existingAdmin.MunicipalityId = null;
            existingAdmin.WardId = null;
            existingAdmin.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
            existingAdmin.RequiresMunicipalityReview = false;
            existingAdmin.Status = AccountStatus.Active;
            existingAdmin.FailedLoginAttempts = 0;
            existingAdmin.LockoutEndUtc = null;
            if (!passwordHasher.VerifyPassword(defaultAdminPassword, existingAdmin.PasswordHash))
            {
                existingAdmin.PasswordHash = passwordHasher.HashPassword(defaultAdminPassword);
            }
            if (!existingAdmin.UserRoles.Any(ur => ur.RoleId == adminRole.Id))
            {
                existingAdmin.UserRoles.Add(new UserRole
                {
                    UserId = existingAdmin.Id,
                    RoleId = adminRole.Id,
                    Role = adminRole
                });
            }
            existingAdmin.NotificationPreference ??= new NotificationPreference { User = existingAdmin };
            await db.SaveChangesAsync(ct);
        }
    }
}
