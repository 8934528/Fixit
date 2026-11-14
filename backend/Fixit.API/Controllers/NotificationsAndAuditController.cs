using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController(INotificationService notificationService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<NotificationDto>>>> GetMyNotifications(
        [FromQuery] bool unreadOnly = false,
        CancellationToken ct = default)
    {
        var list = await notificationService.GetUserNotificationsAsync(this.GetCurrentUserId(), unreadOnly, ct);
        return Ok(ApiResponse<IReadOnlyList<NotificationDto>>.Ok(list));
    }

    [HttpGet("admin")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<PagedResult<NotificationDto>>>> GetAllNotifications(
        [FromQuery] NotificationDeliveryStatus? status = null,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var result = await notificationService.GetAllNotificationsAsync(status, pageNumber, pageSize, ct);
        return Ok(ApiResponse<PagedResult<NotificationDto>>.Ok(result));
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<ActionResult<ApiResponse<object?>>> MarkAsRead(Guid id, CancellationToken ct)
    {
        await notificationService.MarkAsReadAsync(this.GetCurrentUserId(), id, ct);
        return Ok(ApiResponse<object?>.Ok(null, "Notification marked as read."));
    }

    [HttpPatch("read-all")]
    public async Task<ActionResult<ApiResponse<object?>>> MarkAllAsRead(CancellationToken ct)
    {
        await notificationService.MarkAllAsReadAsync(this.GetCurrentUserId(), ct);
        return Ok(ApiResponse<object?>.Ok(null, "All notifications marked as read."));
    }

    [HttpPost("{id:guid}/retry")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<NotificationDto>>> RetryNotification(Guid id, CancellationToken ct)
    {
        var updated = await notificationService.RetryNotificationAsync(
            id,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<NotificationDto>.Ok(updated, "Notification delivery retried."));
    }

    [HttpGet("preferences")]
    public async Task<ActionResult<ApiResponse<NotificationPreferenceDto>>> GetPreferences(CancellationToken ct)
    {
        var prefs = await notificationService.GetPreferencesAsync(this.GetCurrentUserId(), ct);
        return Ok(ApiResponse<NotificationPreferenceDto>.Ok(prefs));
    }

    [HttpPut("preferences")]
    public async Task<ActionResult<ApiResponse<NotificationPreferenceDto>>> UpdatePreferences(
        [FromBody] NotificationPreferenceDto request,
        CancellationToken ct)
    {
        var prefs = await notificationService.UpdatePreferencesAsync(this.GetCurrentUserId(), request, ct);
        return Ok(ApiResponse<NotificationPreferenceDto>.Ok(prefs, "Notification preferences saved."));
    }
}

[ApiController]
[Route("api/audit-logs")]
[Authorize(Policy = "AdminOnly")]
public class AuditLogsController(IAuditService auditService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<AuditLogDto>>>> GetAuditLogs(
        [FromQuery] string? search = null,
        [FromQuery] string? action = null,
        [FromQuery] string? entityName = null,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var logs = await auditService.GetAuditLogsAsync(
            new AuditQueryFilter(search, action, entityName, pageNumber, pageSize),
            ct);

        return Ok(ApiResponse<PagedResult<AuditLogDto>>.Ok(logs));
    }
}

