using System.ComponentModel.DataAnnotations;

namespace Fixit.Mobile.DTOs;

public class ApiResponse<T>
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public T? Data { get; set; }
    public List<string>? Errors { get; set; }
}

public class PagedResult<T>
{
    public List<T> Items { get; set; } = [];
    public int PageNumber { get; set; }
    public int PageSize { get; set; }
    public int TotalCount { get; set; }
    public int TotalPages { get; set; }
    public bool HasPreviousPage { get; set; }
    public bool HasNextPage { get; set; }
}

public class UserProfileDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ResidentialArea { get; set; }
    public string? Department { get; set; }
    public string Status { get; set; } = "Active";
    public List<string> Roles { get; set; } = [];
    public DateTime CreatedAtUtc { get; set; }
}

public class AuthResponseDto
{
    public string AccessToken { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public UserProfileDto User { get; set; } = new();
}

public class CategoryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string DefaultPriority { get; set; } = "Medium";
    public int TargetResolutionHours { get; set; }
    public bool IsActive { get; set; }
}

public class ReportSummaryDto
{
    public Guid Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string DescriptionSnippet { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string Priority { get; set; } = "Medium";
    public string Status { get; set; } = "Submitted";
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string AddressDescription { get; set; } = string.Empty;
    public string? AreaOrWard { get; set; }
    public string? AssignedTeamName { get; set; }
    public int PhotoCount { get; set; }
    public bool IsOverdue { get; set; }
    public DateTime SubmittedAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
}

public class ReportPhotoDto
{
    public Guid Id { get; set; }
    public Guid ReportId { get; set; }
    public string PhotoType { get; set; } = "Submission";
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string? Caption { get; set; }
    public string UploadedByName { get; set; } = string.Empty;
    public DateTime UploadedAtUtc { get; set; }
    public string DownloadUrl { get; set; } = string.Empty;
    public string? ThumbnailUrl { get; set; }
}

public class ReportStatusHistoryDto
{
    public Guid Id { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public bool IsPublic { get; set; }
    public string ChangedByName { get; set; } = string.Empty;
    public DateTime ChangedAtUtc { get; set; }
}

public class ReportCommentDto
{
    public Guid Id { get; set; }
    public Guid AuthorId { get; set; }
    public string AuthorName { get; set; } = string.Empty;
    public string AuthorRole { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public bool IsInternal { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class ReportDetailDto
{
    public Guid Id { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string Priority { get; set; } = "Medium";
    public string Status { get; set; } = "Submitted";
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string AddressDescription { get; set; } = string.Empty;
    public string? AreaOrWard { get; set; }
    public string? AssignedTeamName { get; set; }
    public string? AssignedWorkerName { get; set; }
    public Guid? DuplicateOfReportId { get; set; }
    public string? DuplicateOfReferenceNumber { get; set; }
    public string? RejectionReason { get; set; }
    public string? ResolutionNotes { get; set; }
    public bool IsOverdue { get; set; }
    public DateTime SubmittedAtUtc { get; set; }
    public DateTime? VerifiedAtUtc { get; set; }
    public DateTime? AssignedAtUtc { get; set; }
    public DateTime? InProgressAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
    public List<ReportPhotoDto> Photos { get; set; } = [];
    public List<ReportStatusHistoryDto> StatusHistory { get; set; } = [];
    public List<ReportCommentDto> Comments { get; set; } = [];
}

public class NotificationDto
{
    public Guid Id { get; set; }
    public Guid? ReportId { get; set; }
    public string? ReportReferenceNumber { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string DeliveryStatus { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class NotificationPreferenceDto
{
    public bool EnableInAppNotifications { get; set; } = true;
    public bool EnablePushNotifications { get; set; } = true;
    public bool EnableEmailNotifications { get; set; } = true;
    public bool NotifyOnStatusChange { get; set; } = true;
    public bool NotifyOnComments { get; set; } = true;
    public bool NotifyOnResolution { get; set; } = true;
}

