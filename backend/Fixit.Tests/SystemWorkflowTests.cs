using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Fixit.Applications.DTOs;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Fixit.Tests;

public class SystemWorkflowTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly WebApplicationFactory<Program> _factory;

    public SystemWorkflowTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task AuthenticationLifecycle_Register_Login_Refresh_PasswordRecovery_Logout()
    {
        using var client = _factory.CreateClient();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var email = $"auth.{suffix}@fixit.test";
        Guid? userId = null;

        try
        {
            // 1. Register
            var regRes = await client.PostAsJsonAsync("/api/auth/register", new
            {
                fullName = "Auth Test Resident",
                email,
                password = "InitialPass123!",
                residentialArea = "Ward 5"
            });
            Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);
            var regPayload = (await regRes.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts))!;
            Assert.True(regPayload.Success);
            userId = regPayload.Data!.User.Id;
            var initialRefresh = regPayload.Data.RefreshToken;

            // 2. Refresh token (rotates token)
            var refreshRes = await client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = initialRefresh });
            Assert.Equal(HttpStatusCode.OK, refreshRes.StatusCode);
            var refreshPayload = (await refreshRes.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts))!;
            Assert.NotEqual(initialRefresh, refreshPayload.Data!.RefreshToken);

            // Reusing the rotated refresh token must fail
            var reuseRes = await client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = initialRefresh });
            Assert.Equal(HttpStatusCode.Unauthorized, reuseRes.StatusCode);

            // 3. Password recovery (forgot-password + reset-password)
            var forgotRes = await client.PostAsJsonAsync("/api/auth/forgot-password", new { email });
            Assert.Equal(HttpStatusCode.OK, forgotRes.StatusCode);
            var forgotJson = await forgotRes.Content.ReadFromJsonAsync<JsonElement>();
            var verificationCode = forgotJson.GetProperty("data").GetProperty("verificationCode").GetString();
            Assert.False(string.IsNullOrWhiteSpace(verificationCode));

            var resetRes = await client.PostAsJsonAsync("/api/auth/reset-password", new
            {
                email,
                resetToken = verificationCode,
                newPassword = "RecoveredPass456!"
            });
            Assert.Equal(HttpStatusCode.OK, resetRes.StatusCode);

            // 4. Login with new password
            var loginRes = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "RecoveredPass456!" });
            Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);
            var loginPayload = (await loginRes.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts))!;
            var accessToken = loginPayload.Data!.AccessToken;
            var activeRefresh = loginPayload.Data.RefreshToken;

            // 5. Logout revokes refresh token
            using (var logoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout")
            {
                Content = JsonContent.Create(new { refreshToken = activeRefresh })
            })
            {
                logoutReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
                var logoutRes = await client.SendAsync(logoutReq);
                Assert.Equal(HttpStatusCode.OK, logoutRes.StatusCode);
            }

            var postLogoutRefresh = await client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken = activeRefresh });
            Assert.Equal(HttpStatusCode.Unauthorized, postLogoutRefresh.StatusCode);
        }
        finally
        {
            if (userId.HasValue)
            {
                using var scope = _factory.Services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();
                await db.AuditLogs.Where(a => a.UserId == userId.Value || a.EntityId == userId.Value.ToString()).ExecuteDeleteAsync();
                await db.Users.Where(u => u.Id == userId.Value).ExecuteDeleteAsync();
            }
        }
    }

    [Fact]
    public async Task FullRoleWorkflow_Admin_Staff_Worker_Resident_Notifications_AndAuditLogs()
    {
        using var client = _factory.CreateClient();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var createdUsers = new List<Guid>();
        Guid? createdCategoryId = null;
        Guid? createdTeamId = null;
        Guid? createdReportId = null;

        try
        {
            // Admin login
            var adminToken = await LoginAsync(client, "admin@fixit.gov.za", "Admin@Fixit2026!");

            // Admin: create & update category
            var catCode = $"TST{suffix[..4].ToUpperInvariant()}";
            using (var catReq = AuthorizedJson(HttpMethod.Post, "/api/categories", adminToken, new
            {
                name = $"Test Category {suffix}",
                code = catCode,
                description = "Automated workflow test category",
                defaultPriority = ReportPriority.Medium,
                targetResolutionHours = 48,
                isActive = true
            }))
            {
                var catRes = await client.SendAsync(catReq);
                Assert.Equal(HttpStatusCode.Created, catRes.StatusCode);
                createdCategoryId = (await catRes.Content.ReadFromJsonAsync<ApiResponse<CategoryDto>>(JsonOpts))!.Data!.Id;
            }

            using (var catUpd = AuthorizedJson(HttpMethod.Put, $"/api/categories/{createdCategoryId}", adminToken, new
            {
                name = $"Test Category {suffix}",
                code = catCode,
                description = "Updated description",
                defaultPriority = ReportPriority.High,
                targetResolutionHours = 24,
                isActive = true
            }))
            {
                var updRes = await client.SendAsync(catUpd);
                Assert.Equal(HttpStatusCode.OK, updRes.StatusCode);
            }

            // Admin: create staff & worker users, verify user list projection
            var staffEmail = $"wf.staff.{suffix}@fixit.test";
            var workerEmail = $"wf.worker.{suffix}@fixit.test";
            var residentEmail = $"wf.resident.{suffix}@fixit.test";

            var staffId = await CreateUserAsync(client, adminToken, "Workflow Staff", staffEmail, "WfPass123!", RoleNames.MunicipalStaff);
            createdUsers.Add(staffId);
            var workerId = await CreateUserAsync(client, adminToken, "Workflow Worker", workerEmail, "WfPass123!", RoleNames.MaintenanceWorker);
            createdUsers.Add(workerId);

            using (var usersReq = Authorized(HttpMethod.Get, $"/api/users?search={suffix}", adminToken))
            {
                var usersRes = await client.SendAsync(usersReq);
                Assert.Equal(HttpStatusCode.OK, usersRes.StatusCode);
                var raw = await usersRes.Content.ReadAsStringAsync();
                Assert.DoesNotContain("passwordHash", raw, StringComparison.OrdinalIgnoreCase);
                var paged = JsonSerializer.Deserialize<ApiResponse<PagedResult<UserProfileDto>>>(raw, JsonOpts)!;
                Assert.True(paged.Data!.TotalCount >= 2);
            }

            // Admin: create team and add worker
            using (var teamReq = AuthorizedJson(HttpMethod.Post, "/api/teams", adminToken, new
            {
                name = $"Workflow Team {suffix}",
                code = $"WT{suffix[..4].ToUpperInvariant()}",
                department = "Engineering",
                description = "Workflow test squad",
                isActive = true
            }))
            {
                var teamRes = await client.SendAsync(teamReq);
                Assert.Equal(HttpStatusCode.Created, teamRes.StatusCode);
                createdTeamId = (await teamRes.Content.ReadFromJsonAsync<ApiResponse<MaintenanceTeamDto>>(JsonOpts))!.Data!.Id;
            }

            using (var addMemReq = AuthorizedJson(HttpMethod.Post, $"/api/teams/{createdTeamId}/members", adminToken, new
            {
                workerId,
                roleInTeam = "Lead Technician"
            }))
            {
                var addMemRes = await client.SendAsync(addMemReq);
                Assert.Equal(HttpStatusCode.OK, addMemRes.StatusCode);
            }

            // Resident: register and submit report
            var regRes = await client.PostAsJsonAsync("/api/auth/register", new
            {
                fullName = "Workflow Resident",
                email = residentEmail,
                password = "WfPass123!",
                residentialArea = "Ward 9"
            });
            var regPayload = (await regRes.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts))!;
            createdUsers.Add(regPayload.Data!.User.Id);
            var residentToken = regPayload.Data.AccessToken;
            var staffToken = await LoginAsync(client, staffEmail, "WfPass123!");
            var workerToken = await LoginAsync(client, workerEmail, "WfPass123!");

            using (var createRep = AuthorizedJson(HttpMethod.Post, "/api/reports", residentToken, new
            {
                title = $"Burst Pipe {suffix}",
                description = "Water leaking across the roadway.",
                categoryId = createdCategoryId,
                latitude = -26.195m,
                longitude = 28.034m,
                addressDescription = "55 Main Street",
                areaOrWard = "Ward 9",
                clientSubmissionKey = $"wf-{suffix}"
            }))
            {
                var repRes = await client.SendAsync(createRep);
                Assert.Equal(HttpStatusCode.Created, repRes.StatusCode);
                createdReportId = (await repRes.Content.ReadFromJsonAsync<ApiResponse<ReportDetailDto>>(JsonOpts))!.Data!.Id;
            }

            // Staff: verify report & assign team + worker
            using (var verifyReq = AuthorizedJson(HttpMethod.Patch, $"/api/reports/{createdReportId}/status", staffToken, new
            {
                status = ReportStatus.Verified,
                notes = "Verified by municipal staff.",
                isPublic = true
            }))
            {
                var verifyRes = await client.SendAsync(verifyReq);
                Assert.Equal(HttpStatusCode.OK, verifyRes.StatusCode);
            }

            using (var assignReq = AuthorizedJson(HttpMethod.Post, $"/api/reports/{createdReportId}/assign", staffToken, new
            {
                teamId = createdTeamId,
                workerId,
                priority = ReportPriority.Critical,
                instructions = "Shut off valve and replace pipe section."
            }))
            {
                var assignRes = await client.SendAsync(assignReq);
                Assert.Equal(HttpStatusCode.OK, assignRes.StatusCode);
            }

            // Worker: view assigned reports, acknowledge, start work, resolve
            using (var workerListReq = Authorized(HttpMethod.Get, $"/api/reports?search={suffix}", workerToken))
            {
                var workerListRes = await client.SendAsync(workerListReq);
                Assert.Equal(HttpStatusCode.OK, workerListRes.StatusCode);
                var list = (await workerListRes.Content.ReadFromJsonAsync<ApiResponse<PagedResult<ReportSummaryDto>>>(JsonOpts))!;
                Assert.Single(list.Data!.Items, r => r.Id == createdReportId);
            }

            using (var ackReq = Authorized(HttpMethod.Post, $"/api/reports/{createdReportId}/acknowledge", workerToken))
            {
                var ackRes = await client.SendAsync(ackReq);
                Assert.Equal(HttpStatusCode.OK, ackRes.StatusCode);
            }

            using (var startReq = AuthorizedJson(HttpMethod.Patch, $"/api/reports/{createdReportId}/status", workerToken, new
            {
                status = ReportStatus.InProgress,
                notes = "On site repairing pipe.",
                isPublic = true
            }))
            {
                var startRes = await client.SendAsync(startReq);
                Assert.Equal(HttpStatusCode.OK, startRes.StatusCode);
            }

            using (var resolveReq = AuthorizedJson(HttpMethod.Patch, $"/api/reports/{createdReportId}/status", workerToken, new
            {
                status = ReportStatus.Resolved,
                notes = "Pipe replaced and pressure tested.",
                resolutionNotes = "Replaced 2m PVC pipe section; leak fully resolved.",
                isPublic = true
            }))
            {
                var resolveRes = await client.SendAsync(resolveReq);
                Assert.Equal(HttpStatusCode.OK, resolveRes.StatusCode);
                var resolved = (await resolveRes.Content.ReadFromJsonAsync<ApiResponse<ReportDetailDto>>(JsonOpts))!.Data!;
                Assert.Equal(ReportStatus.Resolved, resolved.Status);
                Assert.True(resolved.StatusHistory.Count >= 4);
            }

            // Resident: verify notifications received & mark all read (bulk ExecuteUpdateAsync)
            using (var notifReq = Authorized(HttpMethod.Get, "/api/notifications", residentToken))
            {
                var notifRes = await client.SendAsync(notifReq);
                Assert.Equal(HttpStatusCode.OK, notifRes.StatusCode);
                var notifs = (await notifRes.Content.ReadFromJsonAsync<ApiResponse<List<NotificationDto>>>(JsonOpts))!.Data!;
                Assert.Contains(notifs, n => n.ReportId == createdReportId && n.Type == NotificationType.ReportResolved);
            }

            using (var readAllReq = Authorized(HttpMethod.Patch, "/api/notifications/read-all", residentToken))
            {
                var readAllRes = await client.SendAsync(readAllReq);
                Assert.Equal(HttpStatusCode.OK, readAllRes.StatusCode);
            }

            // Staff/Admin: verify dashboard statistics & audit logs
            using (var statsReq = Authorized(HttpMethod.Get, "/api/reports/statistics", staffToken))
            {
                var statsRes = await client.SendAsync(statsReq);
                Assert.Equal(HttpStatusCode.OK, statsRes.StatusCode);
                var stats = (await statsRes.Content.ReadFromJsonAsync<ApiResponse<DashboardStatisticsDto>>(JsonOpts))!.Data!;
                Assert.True(stats.TotalReports >= 1);
            }

            using (var auditReq = Authorized(HttpMethod.Get, "/api/audit-logs?pageNumber=1&pageSize=10", adminToken))
            {
                var auditRes = await client.SendAsync(auditReq);
                Assert.Equal(HttpStatusCode.OK, auditRes.StatusCode);
                var logs = (await auditRes.Content.ReadFromJsonAsync<ApiResponse<PagedResult<AuditLogDto>>>(JsonOpts))!.Data!;
                Assert.True(logs.TotalCount > 0);
                Assert.All(logs.Items, l => Assert.Null(l.IpAddress));
            }
        }
        finally
        {
            using var scope = _factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();

            if (createdReportId.HasValue)
            {
                await db.AuditLogs.Where(a => a.EntityId == createdReportId.Value.ToString()).ExecuteDeleteAsync();
                await db.Notifications.Where(n => n.ReportId == createdReportId.Value).ExecuteDeleteAsync();
                await db.CommunityReports.Where(r => r.Id == createdReportId.Value).ExecuteDeleteAsync();
            }

            if (createdTeamId.HasValue)
            {
                await db.AuditLogs.Where(a => a.EntityId == createdTeamId.Value.ToString()).ExecuteDeleteAsync();
                await db.MaintenanceTeams.Where(t => t.Id == createdTeamId.Value).ExecuteDeleteAsync();
            }

            if (createdCategoryId.HasValue)
            {
                await db.AuditLogs.Where(a => a.EntityId == createdCategoryId.Value.ToString()).ExecuteDeleteAsync();
                await db.ReportCategories.Where(c => c.Id == createdCategoryId.Value).ExecuteDeleteAsync();
            }

            if (createdUsers.Count > 0)
            {
                var idStrings = createdUsers.Select(id => id.ToString()).ToList();
                await db.AuditLogs.Where(a => (a.UserId.HasValue && createdUsers.Contains(a.UserId.Value)) || (a.EntityId != null && idStrings.Contains(a.EntityId))).ExecuteDeleteAsync();
                await db.Users.Where(u => createdUsers.Contains(u.Id)).ExecuteDeleteAsync();
            }
        }
    }

    private static HttpRequestMessage Authorized(HttpMethod method, string url, string token)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return req;
    }

    private static HttpRequestMessage AuthorizedJson(HttpMethod method, string url, string token, object body)
    {
        var req = Authorized(method, url, token);
        req.Content = JsonContent.Create(body);
        return req;
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var res = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts))!.Data!.AccessToken;
    }

    private static async Task<Guid> CreateUserAsync(HttpClient client, string adminToken, string fullName, string email, string password, string role)
    {
        using var req = AuthorizedJson(HttpMethod.Post, "/api/users", adminToken, new { fullName, email, password, department = "Operations", role });
        var res = await client.SendAsync(req);
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<ApiResponse<UserProfileDto>>(JsonOpts))!.Data!.Id;
    }
}
