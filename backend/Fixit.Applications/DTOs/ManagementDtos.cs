using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record CategoryDto(
    Guid Id,
    string Name,
    string Code,
    string Description,
    ReportPriority DefaultPriority,
    int TargetResolutionHours,
    bool IsActive,
    int TotalReportsCount
);

public record UpsertCategoryRequest(
    [Required, MaxLength(100)] string Name,
    [Required, MaxLength(20)] string Code,
    [Required, MaxLength(500)] string Description,
    ReportPriority DefaultPriority = ReportPriority.Medium,
    [Range(1, 720)] int TargetResolutionHours = 72,
    bool IsActive = true
);

public record TeamMemberDto(
    Guid Id,
    Guid WorkerId,
    string WorkerName,
    string WorkerEmail,
    string? WorkerPhone,
    string RoleInTeam,
    bool IsActive,
    DateTime JoinedAtUtc
);

public record MaintenanceTeamDto(
    Guid Id,
    string Name,
    string Code,
    string Department,
    string Description,
    string? CoverageArea,
    bool IsActive,
    Guid? MunicipalityId,
    string? MunicipalityName,
    Guid? CreatedByUserId,
    string? CreatedByName,
    bool RequiresMunicipalityReview,
    Guid? SupervisorId,
    string? SupervisorName,
    int ActiveReportCount,
    int ResolvedReportCount,
    IReadOnlyList<TeamMemberDto> Members,
    DateTime CreatedAtUtc
);

public record UpsertMaintenanceTeamRequest(
    [Required, MaxLength(120)] string Name,
    [Required, MaxLength(25)] string Code,
    [Required, MaxLength(120)] string Department,
    [Required, MaxLength(500)] string Description,
    [MaxLength(150)] string? CoverageArea,
    Guid? SupervisorId,
    bool IsActive = true
);

public record AddTeamMemberRequest(
    [Required] Guid WorkerId,
    [Required, MaxLength(80)] string RoleInTeam = "Technician"
);

public record NotificationDto(
    Guid Id,
    Guid UserId,
    string UserEmail,
    Guid? ReportId,
    string? ReportReferenceNumber,
    string Title,
    string Message,
    NotificationType Type,
    NotificationDeliveryStatus DeliveryStatus,
    bool IsRead,
    int RetryCount,
    string? FailureReason,
    DateTime CreatedAtUtc,
    DateTime? DeliveredAtUtc,
    DateTime? ReadAtUtc
);

public record NotificationPreferenceDto(
    bool EnableInAppNotifications,
    bool EnablePushNotifications,
    bool EnableEmailNotifications,
    bool NotifyOnStatusChange,
    bool NotifyOnComments,
    bool NotifyOnResolution
);

public record AuditLogDto(
    Guid Id,
    Guid? UserId,
    string? UserEmail,
    string? UserRole,
    string Action,
    string EntityName,
    string? EntityId,
    string ChangeSummary,
    string? IpAddress,
    DateTime TimestampUtc
);

public record AuditQueryFilter(
    string? Search = null,
    string? Action = null,
    string? EntityName = null,
    int PageNumber = 1,
    int PageSize = 20
);

public record UploadedFileDescriptor(
    string OriginalFileName,
    string ContentType,
    long Length,
    Stream ContentStream
);

public record ProcessedImageResult(
    byte[] ImageData,
    string ContentType,
    long FileSizeBytes,
    byte[] ThumbnailData,
    string ThumbnailContentType,
    string SanitizedFileName
);

