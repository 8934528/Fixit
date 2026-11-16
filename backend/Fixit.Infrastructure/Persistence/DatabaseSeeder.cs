using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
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

        // Ensure IP addresses are never stored on audit logs
        await db.AuditLogs
            .Where(a => a.IpAddress != null)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.IpAddress, (string?)null), ct);

        // 1. Seed Roles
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

        // 2. Seed Mandatory Initial Report Categories (Section 6.7)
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

        // 3. Ensure Initial Demo Users (Admin, Staff, Workers, Residents) always exist and are active
        var rolesByName = await db.Roles.ToDictionaryAsync(r => r.Name, ct);

        async Task<User> EnsureSeededUserAsync(string fullName, string email, string phone, string areaOrDept, string roleName, string password)
        {
            var normalizedEmail = email.Trim().ToLowerInvariant();
            var existingUser = await db.Users
                .Include(u => u.UserRoles)
                .Include(u => u.NotificationPreference)
                .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

            var targetRole = rolesByName[roleName];

            if (existingUser is null)
            {
                var u = new User
                {
                    FullName = fullName,
                    Email = normalizedEmail,
                    PhoneNumber = phone,
                    ResidentialArea = roleName == RoleNames.Resident ? areaOrDept : "Central District",
                    Department = roleName != RoleNames.Resident ? areaOrDept : null,
                    PasswordHash = passwordHasher.HashPassword(password),
                    Status = AccountStatus.Active,
                    CreatedAtUtc = DateTime.UtcNow.AddDays(-30),
                    UpdatedAtUtc = DateTime.UtcNow
                };
                u.UserRoles.Add(new UserRole { User = u, Role = targetRole });
                u.NotificationPreference = new NotificationPreference { User = u };
                db.Users.Add(u);
                return u;
            }

            existingUser.Status = AccountStatus.Active;
            existingUser.FailedLoginAttempts = 0;
            existingUser.LockoutEndUtc = null;
            if (!passwordHasher.VerifyPassword(password, existingUser.PasswordHash))
            {
                existingUser.PasswordHash = passwordHasher.HashPassword(password);
            }
            if (!existingUser.UserRoles.Any(ur => ur.RoleId == targetRole.Id))
            {
                existingUser.UserRoles.Add(new UserRole { UserId = existingUser.Id, RoleId = targetRole.Id, Role = targetRole });
            }
            existingUser.NotificationPreference ??= new NotificationPreference { User = existingUser };
            return existingUser;
        }

        var admin = await EnsureSeededUserAsync("Sipho Ndlovu", "admin@fixit.gov.za", "+27 11 555 0100", "Municipal ICT & Operations", RoleNames.Administrator, "Admin@Fixit2026!");
        var staff = await EnsureSeededUserAsync("Lerato Mokoena", "staff@fixit.gov.za", "+27 11 555 0101", "Civil Engineering Dispatch", RoleNames.MunicipalStaff, "Staff@Fixit2026!");
        var worker1 = await EnsureSeededUserAsync("Thabo Dlamini", "worker@fixit.gov.za", "+27 82 555 0144", "Roads & Stormwater Unit", RoleNames.MaintenanceWorker, "Worker@Fixit2026!");
        var worker2 = await EnsureSeededUserAsync("Zanele Khumalo", "zanele.worker@fixit.gov.za", "+27 83 555 0188", "Water & Electrical Rapid Response", RoleNames.MaintenanceWorker, "Worker@Fixit2026!");
        var resident1 = await EnsureSeededUserAsync("Mihlali Mabaso", "resident@fixit.co.za", "+27 72 555 0199", "Ward 12 - Rosebank", RoleNames.Resident, "Resident@Fixit2026!");
        var resident2 = await EnsureSeededUserAsync("Naledi Sithole", "naledi@fixit.co.za", "+27 76 555 0211", "Ward 8 - Braamfontein", RoleNames.Resident, "Resident@Fixit2026!");

        await db.SaveChangesAsync(ct);

        if (!await db.MaintenanceTeams.AnyAsync(ct) && !await db.CommunityReports.AnyAsync(ct))
        {
            var roadsTeam = new MaintenanceTeam
            {
                Name = "Civil Roads & Drainage Alpha",
                Code = "TEAM-RD01",
                Department = "Roads & Stormwater",
                Description = "Primary road resurfacing, pothole patching, and stormwater clearing squad.",
                CoverageArea = "Wards 1 - 15 (Northern & Central Corridor)",
                SupervisorId = staff.Id,
                IsActive = true
            };
            roadsTeam.Members.Add(new MaintenanceTeamMember
            {
                Team = roadsTeam,
                WorkerId = worker1.Id,
                RoleInTeam = "Senior Road Technician",
                IsActive = true
            });

            var utilitiesTeam = new MaintenanceTeam
            {
                Name = "Water & Streetlight Rapid Response",
                Code = "TEAM-UT02",
                Department = "Water & Electrical Utilities",
                Description = "24/7 rapid response crew for burst water mains, sewage leaks, and streetlight outages.",
                CoverageArea = "All Municipal Wards",
                SupervisorId = staff.Id,
                IsActive = true
            };
            utilitiesTeam.Members.Add(new MaintenanceTeamMember
            {
                Team = utilitiesTeam,
                WorkerId = worker2.Id,
                RoleInTeam = "Lead Utility Specialist",
                IsActive = true
            });

            db.MaintenanceTeams.AddRange(roadsTeam, utilitiesTeam);
            await db.SaveChangesAsync(ct);

            var cats = await db.ReportCategories.ToDictionaryAsync(c => c.Code, ct);
            var now = DateTime.UtcNow;

            var sampleReports = new List<CommunityReport>
            {
                new()
                {
                    ReferenceNumber = "FXT-20261110-10421",
                    Title = "Deep pothole damaging tyres on Oxford Road",
                    Description = "Large pothole approximately 80cm wide in the left northbound lane near the traffic intersection. Multiple vehicles have struck it during peak traffic.",
                    CategoryId = cats["ROADS"].Id,
                    ResidentId = resident1.Id,
                    Priority = ReportPriority.High,
                    Status = ReportStatus.InProgress,
                    Latitude = -26.1467100m,
                    Longitude = 28.0436300m,
                    AddressDescription = "142 Oxford Road, Rosebank, Johannesburg",
                    AreaOrWard = "Ward 12 - Rosebank",
                    AssignedTeamId = roadsTeam.Id,
                    AssignedWorkerId = worker1.Id,
                    SubmittedAtUtc = now.AddDays(-4),
                    VerifiedAtUtc = now.AddDays(-3).AddHours(2),
                    AssignedAtUtc = now.AddDays(-3).AddHours(4),
                    InProgressAtUtc = now.AddDays(-2),
                    DueAtUtc = now.AddDays(1),
                    UpdatedAtUtc = now.AddDays(-1)
                },
                new()
                {
                    ReferenceNumber = "FXT-20261112-20894",
                    Title = "Burst water main flooding pedestrian walkway",
                    Description = "Clean municipal water is gushing from a ruptured underground pipe along Jorissen Street, causing low water pressure in nearby buildings.",
                    CategoryId = cats["WATER"].Id,
                    ResidentId = resident1.Id,
                    Priority = ReportPriority.Critical,
                    Status = ReportStatus.Assigned,
                    Latitude = -26.1928500m,
                    Longitude = 28.0341200m,
                    AddressDescription = "78 Jorissen Street, Braamfontein, Johannesburg",
                    AreaOrWard = "Ward 8 - Braamfontein",
                    AssignedTeamId = utilitiesTeam.Id,
                    AssignedWorkerId = worker2.Id,
                    SubmittedAtUtc = now.AddDays(-2),
                    VerifiedAtUtc = now.AddDays(-2).AddHours(1),
                    AssignedAtUtc = now.AddDays(-2).AddHours(2),
                    DueAtUtc = now.AddHours(10),
                    UpdatedAtUtc = now.AddDays(-1)
                },
                new()
                {
                    ReferenceNumber = "FXT-20261105-33109",
                    Title = "Row of 4 streetlights out along Jan Smuts Avenue",
                    Description = "Four consecutive streetlights have been dark for over a week, creating a safety risk for evening commuters.",
                    CategoryId = cats["LIGHTS"].Id,
                    ResidentId = resident1.Id,
                    Priority = ReportPriority.Medium,
                    Status = ReportStatus.Resolved,
                    Latitude = -26.1589000m,
                    Longitude = 28.0378000m,
                    AddressDescription = "Jan Smuts Avenue & Bolton Road Corner, Rosebank",
                    AreaOrWard = "Ward 12 - Rosebank",
                    AssignedTeamId = utilitiesTeam.Id,
                    AssignedWorkerId = worker2.Id,
                    ResolutionNotes = "Replaced corroded circuit breaker and restored power to all four luminaire poles.",
                    SubmittedAtUtc = now.AddDays(-9),
                    VerifiedAtUtc = now.AddDays(-8),
                    AssignedAtUtc = now.AddDays(-8).AddHours(3),
                    InProgressAtUtc = now.AddDays(-7),
                    ResolvedAtUtc = now.AddDays(-6),
                    DueAtUtc = now.AddDays(-5),
                    UpdatedAtUtc = now.AddDays(-6)
                },
                new()
                {
                    ReferenceNumber = "FXT-20261114-49012",
                    Title = "Blocked stormwater grate causing intersection pooling",
                    Description = "Stormwater inlet is completely choked with branches and plastic debris ahead of forecasted rain.",
                    CategoryId = cats["DRAIN"].Id,
                    ResidentId = resident2.Id,
                    Priority = ReportPriority.High,
                    Status = ReportStatus.Submitted,
                    Latitude = -26.1852000m,
                    Longitude = 28.0195000m,
                    AddressDescription = "22 Stanley Avenue, Milpark, Johannesburg",
                    AreaOrWard = "Ward 8 - Braamfontein",
                    SubmittedAtUtc = now.AddHours(-6),
                    DueAtUtc = now.AddHours(30),
                    UpdatedAtUtc = now.AddHours(-6)
                },
                new()
                {
                    ReferenceNumber = "FXT-20261113-51203",
                    Title = "Illegal construction rubble dumped on public verge",
                    Description = "Approximately two truckloads of broken bricks and tiles dumped overnight blocking the sidewalk.",
                    CategoryId = cats["DUMPING"].Id,
                    ResidentId = resident2.Id,
                    Priority = ReportPriority.Medium,
                    Status = ReportStatus.Verified,
                    Latitude = -26.2041000m,
                    Longitude = 28.0473000m,
                    AddressDescription = "Corner Main & Berea Street, City & Suburban",
                    AreaOrWard = "Ward 10 - Inner City",
                    SubmittedAtUtc = now.AddDays(-1),
                    VerifiedAtUtc = now.AddHours(-8),
                    DueAtUtc = now.AddDays(3),
                    UpdatedAtUtc = now.AddHours(-8)
                }
            };

            foreach (var rep in sampleReports)
            {
                rep.StatusHistory.Add(new ReportStatusHistory
                {
                    Report = rep,
                    FromStatus = null,
                    ToStatus = ReportStatus.Submitted,
                    Notes = "Report submitted by resident.",
                    IsPublic = true,
                    ChangedByUserId = rep.ResidentId,
                    ChangedAtUtc = rep.SubmittedAtUtc
                });

                if (rep.VerifiedAtUtc.HasValue)
                {
                    rep.StatusHistory.Add(new ReportStatusHistory
                    {
                        Report = rep,
                        FromStatus = ReportStatus.Submitted,
                        ToStatus = ReportStatus.Verified,
                        Notes = "Report verified by municipal dispatch supervisor.",
                        IsPublic = true,
                        ChangedByUserId = staff.Id,
                        ChangedAtUtc = rep.VerifiedAtUtc.Value
                    });
                }

                if (rep.AssignedAtUtc.HasValue && rep.AssignedTeamId.HasValue)
                {
                    rep.StatusHistory.Add(new ReportStatusHistory
                    {
                        Report = rep,
                        FromStatus = ReportStatus.Verified,
                        ToStatus = ReportStatus.Assigned,
                        Notes = "Assigned to field maintenance team.",
                        IsPublic = true,
                        ChangedByUserId = staff.Id,
                        ChangedAtUtc = rep.AssignedAtUtc.Value
                    });

                    rep.Assignments.Add(new ReportAssignment
                    {
                        Report = rep,
                        TeamId = rep.AssignedTeamId.Value,
                        WorkerId = rep.AssignedWorkerId,
                        AssignedByUserId = staff.Id,
                        Instructions = "Inspect site, secure perimeter, and complete repair per municipal standard.",
                        IsAcknowledged = rep.InProgressAtUtc.HasValue,
                        AcknowledgedAtUtc = rep.InProgressAtUtc,
                        IsActive = true,
                        AssignedAtUtc = rep.AssignedAtUtc.Value
                    });
                }

                if (rep.InProgressAtUtc.HasValue)
                {
                    rep.StatusHistory.Add(new ReportStatusHistory
                    {
                        Report = rep,
                        FromStatus = ReportStatus.Assigned,
                        ToStatus = ReportStatus.InProgress,
                        Notes = "Maintenance technician on site and repair work is underway.",
                        IsPublic = true,
                        ChangedByUserId = rep.AssignedWorkerId ?? staff.Id,
                        ChangedAtUtc = rep.InProgressAtUtc.Value
                    });
                }

                if (rep.ResolvedAtUtc.HasValue)
                {
                    rep.StatusHistory.Add(new ReportStatusHistory
                    {
                        Report = rep,
                        FromStatus = ReportStatus.InProgress,
                        ToStatus = ReportStatus.Resolved,
                        Notes = rep.ResolutionNotes ?? "Issue resolved.",
                        IsPublic = true,
                        ChangedByUserId = rep.AssignedWorkerId ?? staff.Id,
                        ChangedAtUtc = rep.ResolvedAtUtc.Value
                    });
                }
            }

            db.CommunityReports.AddRange(sampleReports);

            db.Notifications.AddRange(
                new Notification
                {
                    UserId = resident1.Id,
                    Report = sampleReports[0],
                    Title = "Work Started on FXT-20261110-10421",
                    Message = "Civil Roads & Drainage Alpha has begun repairing the pothole on Oxford Road.",
                    Type = NotificationType.ReportInProgress,
                    DeliveryStatus = NotificationDeliveryStatus.Delivered,
                    DeliveredAtUtc = now.AddDays(-2),
                    CreatedAtUtc = now.AddDays(-2)
                },
                new Notification
                {
                    UserId = resident1.Id,
                    Report = sampleReports[2],
                    Title = "Report FXT-20261105-33109 Resolved",
                    Message = "The streetlight outage on Jan Smuts Avenue has been resolved.",
                    Type = NotificationType.ReportResolved,
                    DeliveryStatus = NotificationDeliveryStatus.Read,
                    IsRead = true,
                    DeliveredAtUtc = now.AddDays(-6),
                    ReadAtUtc = now.AddDays(-5),
                    CreatedAtUtc = now.AddDays(-6)
                });

            db.AuditLogs.Add(new AuditLog
            {
                UserId = admin.Id,
                UserEmail = admin.Email,
                UserRole = RoleNames.Administrator,
                Action = "SystemSeeded",
                EntityName = "System",
                EntityId = "INIT",
                ChangeSummary = "Initial roles, categories, maintenance teams, and sample community reports seeded.",
                IpAddress = null,
                TimestampUtc = now
            });

            await db.SaveChangesAsync(ct);
            logger.LogInformation("Database seeding completed successfully.");
        }
    }
}

