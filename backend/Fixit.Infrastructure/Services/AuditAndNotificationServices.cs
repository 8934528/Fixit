using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class AuditService(FixitDbContext db) : IAuditService
{
    public async Task LogAsync(
        Guid? userId,
        string? userEmail,
        string? userRole,
        string action,
        string entityName,
        string? entityId,
        string changeSummary,
        string? ipAddress = null,
        CancellationToken ct = default)
    {
        var log = new AuditLog
        {
            UserId = userId,
            UserEmail = userEmail,
            UserRole = userRole,
            Action = action,
            EntityName = entityName,
            EntityId = entityId,
            ChangeSummary = changeSummary.Length > 2000 ? changeSummary[..2000] : changeSummary,
            IpAddress = null,
            TimestampUtc = DateTime.UtcNow
        };

        db.AuditLogs.Add(log);
        await db.SaveChangesAsync(ct);
    }

    public async Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(AuditQueryFilter filter, CancellationToken ct = default)
    {
        var query = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(a =>
                (a.UserEmail != null && a.UserEmail.ToLower().Contains(term)) ||
                a.Action.ToLower().Contains(term) ||
                a.EntityName.ToLower().Contains(term) ||
                a.ChangeSummary.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            query = query.Where(a => a.Action == filter.Action);
        }

        if (!string.IsNullOrWhiteSpace(filter.EntityName))
        {
            query = query.Where(a => a.EntityName == filter.EntityName);
        }

        var pageNumber = Math.Max(1, filter.PageNumber);
        var pageSize = Math.Clamp(filter.PageSize, 1, 100);
        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(a => a.TimestampUtc)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new AuditLogDto(
                a.Id,
                a.UserId,
                a.UserEmail,
                a.UserRole,
                a.Action,
                a.EntityName,
                a.EntityId,
                a.ChangeSummary,
                null,
                a.TimestampUtc))
            .ToListAsync(ct);

        return new PagedResult<AuditLogDto>
        {
            Items = items,
            PageNumber = pageNumber,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }
}

public class NotificationService(FixitDbContext db, IAuditService auditService) : INotificationService
{
    public async Task CreateNotificationAsync(
        Guid userId,
        Guid? reportId,
        string title,
        string message,
        NotificationType type,
        CancellationToken ct = default)
    {
        var prefs = await db.NotificationPreferences.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId, ct);

        if (prefs is not null)
        {
            if (!prefs.EnableInAppNotifications && !prefs.EnablePushNotifications)
            {
                return;
            }

            if (type == NotificationType.ReportResolved && !prefs.NotifyOnResolution)
            {
                return;
            }

            if (type is NotificationType.ReportVerified
                or NotificationType.ReportAssigned
                or NotificationType.ReportInProgress
                or NotificationType.ReportRejected
                or NotificationType.InfoRequested
                && !prefs.NotifyOnStatusChange)
            {
                return;
            }

            if (type == NotificationType.ReportReceived && !prefs.NotifyOnComments)
            {
                return;
            }
        }

        var now = DateTime.UtcNow;
        var dedupeCutoff = now.AddSeconds(-60);
        var isDuplicate = await db.Notifications
            .AsNoTracking()
            .AnyAsync(n =>
                n.UserId == userId &&
                n.ReportId == reportId &&
                n.Type == type &&
                n.Title == title &&
                n.CreatedAtUtc >= dedupeCutoff, ct);

        if (isDuplicate)
        {
            return;
        }

        var notification = new Notification
        {
            UserId = userId,
            ReportId = reportId,
            Title = title,
            Message = message,
            Type = type,
            DeliveryStatus = NotificationDeliveryStatus.Delivered,
            DeliveredAtUtc = now,
            CreatedAtUtc = now
        };

        db.Notifications.Add(notification);
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<NotificationDto>> GetUserNotificationsAsync(
        Guid userId,
        bool unreadOnly = false,
        CancellationToken ct = default)
    {
        var query = db.Notifications
            .AsNoTracking()
            .Where(n => n.UserId == userId);

        if (unreadOnly)
        {
            query = query.Where(n => !n.IsRead);
        }

        return await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Take(50)
            .Select(n => new NotificationDto(
                n.Id,
                n.UserId,
                n.User.Email,
                n.ReportId,
                n.Report != null ? n.Report.ReferenceNumber : null,
                n.Title,
                n.Message,
                n.Type,
                n.DeliveryStatus,
                n.IsRead,
                n.RetryCount,
                n.FailureReason,
                n.CreatedAtUtc,
                n.DeliveredAtUtc,
                n.ReadAtUtc))
            .ToListAsync(ct);
    }

    public async Task<PagedResult<NotificationDto>> GetAllNotificationsAsync(
        NotificationDeliveryStatus? status,
        int pageNumber,
        int pageSize,
        CancellationToken ct = default)
    {
        var query = db.Notifications
            .AsNoTracking()
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(n => n.DeliveryStatus == status.Value);
        }

        var page = Math.Max(1, pageNumber);
        var size = Math.Clamp(pageSize, 1, 100);
        var total = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip((page - 1) * size)
            .Take(size)
            .Select(n => new NotificationDto(
                n.Id,
                n.UserId,
                n.User.Email,
                n.ReportId,
                n.Report != null ? n.Report.ReferenceNumber : null,
                n.Title,
                n.Message,
                n.Type,
                n.DeliveryStatus,
                n.IsRead,
                n.RetryCount,
                n.FailureReason,
                n.CreatedAtUtc,
                n.DeliveredAtUtc,
                n.ReadAtUtc))
            .ToListAsync(ct);

        return new PagedResult<NotificationDto>
        {
            Items = items,
            PageNumber = page,
            PageSize = size,
            TotalCount = total
        };
    }

    public async Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken ct = default)
    {
        var notification = await db.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, ct)
            ?? throw new NotFoundException("Notification not found.");

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.ReadAtUtc = DateTime.UtcNow;
            notification.DeliveryStatus = NotificationDeliveryStatus.Read;
            await db.SaveChangesAsync(ct);
        }
    }

    public async Task MarkAllAsReadAsync(Guid userId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await db.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s
                .SetProperty(n => n.IsRead, true)
                .SetProperty(n => n.ReadAtUtc, now)
                .SetProperty(n => n.DeliveryStatus, NotificationDeliveryStatus.Read), ct);
    }

    public async Task<NotificationDto> RetryNotificationAsync(Guid notificationId, Guid actorId, string actorEmail, CancellationToken ct = default)
    {
        var notification = await db.Notifications
            .Include(n => n.User)
            .Include(n => n.Report)
            .FirstOrDefaultAsync(n => n.Id == notificationId, ct)
            ?? throw new NotFoundException("Notification not found.");

        notification.RetryCount += 1;
        notification.DeliveryStatus = NotificationDeliveryStatus.Delivered;
        notification.DeliveredAtUtc = DateTime.UtcNow;
        notification.FailureReason = null;

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            RoleNames.Administrator,
            "RetryNotification",
            nameof(Notification),
            notification.Id.ToString(),
            $"Retried delivery for notification '{notification.Title}' to {notification.User.Email}.",
            ct: ct);

        return new NotificationDto(
            notification.Id,
            notification.UserId,
            notification.User.Email,
            notification.ReportId,
            notification.Report?.ReferenceNumber,
            notification.Title,
            notification.Message,
            notification.Type,
            notification.DeliveryStatus,
            notification.IsRead,
            notification.RetryCount,
            notification.FailureReason,
            notification.CreatedAtUtc,
            notification.DeliveredAtUtc,
            notification.ReadAtUtc);
    }

    public async Task<NotificationPreferenceDto> GetPreferencesAsync(Guid userId, CancellationToken ct = default)
    {
        var prefs = await db.NotificationPreferences
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId, ct);

        if (prefs is null)
        {
            return new NotificationPreferenceDto(true, true, true, true, true, true);
        }

        return new NotificationPreferenceDto(
            prefs.EnableInAppNotifications,
            prefs.EnablePushNotifications,
            prefs.EnableEmailNotifications,
            prefs.NotifyOnStatusChange,
            prefs.NotifyOnComments,
            prefs.NotifyOnResolution);
    }

    public async Task<NotificationPreferenceDto> UpdatePreferencesAsync(
        Guid userId,
        NotificationPreferenceDto request,
        CancellationToken ct = default)
    {
        var prefs = await db.NotificationPreferences.FirstOrDefaultAsync(p => p.UserId == userId, ct);
        if (prefs is null)
        {
            prefs = new NotificationPreference { UserId = userId };
            db.NotificationPreferences.Add(prefs);
        }

        prefs.EnableInAppNotifications = request.EnableInAppNotifications;
        prefs.EnablePushNotifications = request.EnablePushNotifications;
        prefs.EnableEmailNotifications = request.EnableEmailNotifications;
        prefs.NotifyOnStatusChange = request.NotifyOnStatusChange;
        prefs.NotifyOnComments = request.NotifyOnComments;
        prefs.NotifyOnResolution = request.NotifyOnResolution;
        prefs.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return request;
    }
}

