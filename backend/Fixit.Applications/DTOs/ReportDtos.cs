using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record CreateReportRequest(
    [Required, MaxLength(160)] string Title,
    [Required, MaxLength(3000)] string Description,
    [Required] Guid CategoryId,
    [Range(-90, 90)] decimal Latitude,
    [Range(-180, 180)] decimal Longitude,
    [Required, MaxLength(300)] string AddressDescription,
    [MaxLength(120)] string? AreaOrWard = null,
    ReportPriority? Priority = null,
    [MaxLength(100)] string? ClientSubmissionKey = null,
    Guid? WardId = null,
    [MaxLength(120)] string? TownOrSuburb = null
);

public record UpdateReportRequest(
    [Required, MaxLength(160)] string Title,
    [Required, MaxLength(3000)] string Description,
    [Required] Guid CategoryId,
    [Range(-90, 90)] decimal Latitude,
    [Range(-180, 180)] decimal Longitude,
    [Required, MaxLength(300)] string AddressDescription,
    [MaxLength(120)] string? AreaOrWard = null,
    ReportPriority? Priority = null,
    Guid? WardId = null,
    [MaxLength(120)] string? TownOrSuburb = null
);

public record AppendResidentInfoRequest(
    [Required, MaxLength(1500)] string AdditionalInformation,
    [MaxLength(300)] string? UpdatedAddressDescription
);

public record AssignReportRequest(
    [Required] Guid TeamId,
    Guid? WorkerId,
    ReportPriority? Priority,
    [MaxLength(1000)] string? Instructions
);

public record UpdateReportStatusRequest(
    [Required] ReportStatus Status,
    [Required, MaxLength(1500)] string Notes,
    ReportPriority? Priority,
    bool IsPublic = true,
    string? RejectionReason = null,
    Guid? DuplicateOfReportId = null,
    string? ResolutionNotes = null,
    string? ObstacleNotes = null
);

public record AddReportCommentRequest(
    [Required, MaxLength(1500)] string Content,
    bool IsInternal = false
);

public record ReportQueryFilter(
    string? Search = null,
    ReportStatus? Status = null,
    Guid? CategoryId = null,
    ReportPriority? Priority = null,
    Guid? AssignedTeamId = null,
    Guid? AssignedWorkerId = null,
    string? AreaOrWard = null,
    DateTime? FromDateUtc = null,
    DateTime? ToDateUtc = null,
    decimal? MinLat = null,
    decimal? MaxLat = null,
    decimal? MinLng = null,
    decimal? MaxLng = null,
    string SortBy = "SubmittedAtUtc",
    bool SortDescending = true,
    int PageNumber = 1,
    int PageSize = 12,
    Guid? MunicipalityId = null,
    bool? RequiresCentralReview = null
);

public record ReportSummaryDto(
    Guid Id,
    string ReferenceNumber,
    string Title,
    string DescriptionSnippet,
    Guid CategoryId,
    string CategoryName,
    ReportPriority Priority,
    ReportStatus Status,
    decimal Latitude,
    decimal Longitude,
    string AddressDescription,
    string? AreaOrWard,
    Guid? MunicipalityId,
    string? MunicipalityName,
    Guid? WardId,
    string? WardName,
    string? TownOrSuburb,
    bool RequiresCentralReview,
    Guid ResidentId,
    string? ResidentName,
    Guid? AssignedTeamId,
    string? AssignedTeamName,
    Guid? AssignedWorkerId,
    string? AssignedWorkerName,
    int PhotoCount,
    bool IsOverdue,
    DateTime SubmittedAtUtc,
    DateTime? DueAtUtc,
    DateTime? ResolvedAtUtc
);

public record ReportPhotoDto(
    Guid Id,
    Guid ReportId,
    PhotoType PhotoType,
    string OriginalFileName,
    string ContentType,
    long FileSizeBytes,
    string? Caption,
    string UploadedByName,
    DateTime UploadedAtUtc,
    string DownloadUrl,
    string ThumbnailUrl
);

public record ReportStatusHistoryDto(
    Guid Id,
    ReportStatus? FromStatus,
    ReportStatus ToStatus,
    string Notes,
    bool IsPublic,
    string ChangedByName,
    DateTime ChangedAtUtc
);

public record ReportCommentDto(
    Guid Id,
    Guid AuthorId,
    string AuthorName,
    string AuthorRole,
    string Content,
    bool IsInternal,
    DateTime CreatedAtUtc
);

public record ReportAssignmentDto(
    Guid Id,
    Guid TeamId,
    string TeamName,
    Guid? WorkerId,
    string? WorkerName,
    string AssignedByName,
    string? Instructions,
    bool IsAcknowledged,
    DateTime? AcknowledgedAtUtc,
    bool IsActive,
    DateTime AssignedAtUtc
);

public record ReportDetailDto(
    Guid Id,
    string ReferenceNumber,
    string Title,
    string Description,
    Guid CategoryId,
    string CategoryName,
    ReportPriority Priority,
    ReportStatus Status,
    decimal Latitude,
    decimal Longitude,
    string AddressDescription,
    string? AreaOrWard,
    Guid? MunicipalityId,
    string? MunicipalityName,
    Guid? WardId,
    string? WardName,
    string? TownOrSuburb,
    bool RequiresCentralReview,
    Guid ResidentId,
    string? ResidentName,
    string? ResidentEmail,
    string? ResidentPhone,
    Guid? AssignedTeamId,
    string? AssignedTeamName,
    Guid? AssignedWorkerId,
    string? AssignedWorkerName,
    Guid? DuplicateOfReportId,
    string? DuplicateOfReferenceNumber,
    string? RejectionReason,
    string? ResolutionNotes,
    string? ObstacleNotes,
    bool IsOverdue,
    DateTime SubmittedAtUtc,
    DateTime? VerifiedAtUtc,
    DateTime? AssignedAtUtc,
    DateTime? InProgressAtUtc,
    DateTime? ResolvedAtUtc,
    DateTime? DueAtUtc,
    IReadOnlyList<ReportPhotoDto> Photos,
    IReadOnlyList<ReportStatusHistoryDto> StatusHistory,
    IReadOnlyList<ReportCommentDto> Comments,
    IReadOnlyList<ReportAssignmentDto> Assignments
);

public record MapReportMarkerDto(
    Guid Id,
    string ReferenceNumber,
    string Title,
    Guid CategoryId,
    string CategoryName,
    ReportPriority Priority,
    ReportStatus Status,
    decimal Latitude,
    decimal Longitude,
    string AddressDescription,
    string? AreaOrWard,
    Guid? MunicipalityId,
    string? MunicipalityName,
    bool RequiresCentralReview,
    string? AssignedTeamName,
    DateTime SubmittedAtUtc
);

public record DashboardStatisticsDto(
    int TotalReports,
    int NewReports,
    int PendingReports,
    int AwaitingAssignmentReports,
    int InProgressReports,
    int ResolvedReports,
    int RejectedReports,
    int OverdueReports,
    int TotalRegisteredResidents,
    int TotalMaintenanceWorkers,
    int ActiveMaintenanceTeams,
    IReadOnlyList<ChartItemDto> ReportsByCategory,
    IReadOnlyList<ChartItemDto> ReportsByStatus,
    IReadOnlyList<TimeSeriesPointDto> ReportsSubmittedOverTime,
    IReadOnlyList<TimeSeriesPointDto> ReportsResolvedOverTime,
    IReadOnlyList<ChartItemDto> ReportsByArea,
    IReadOnlyList<TeamPerformanceDto> TeamPerformance
);

public record ChartItemDto(string Label, int Count);
public record TimeSeriesPointDto(string Period, int Count);
public record TeamPerformanceDto(
    Guid TeamId,
    string TeamName,
    int ActiveAssigned,
    int CompletedCount,
    double AverageResolutionHours
);

public record ReverseGeocodeResultDto(
    decimal Latitude,
    decimal Longitude,
    string? FormattedAddress,
    string? StreetAddress,
    string? Suburb,
    string? CityOrTown,
    string? Province,
    string? PostalCode,
    string? Country,
    string? Landmark,
    string Provider,
    bool Resolved
);
