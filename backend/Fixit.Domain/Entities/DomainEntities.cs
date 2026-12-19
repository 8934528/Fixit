using Fixit.Domain.Enums;

namespace Fixit.Domain.Entities;

public class User
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string? ResidentialArea { get; set; }
    public string? Department { get; set; }
    public string PasswordHash { get; set; } = string.Empty;
    public AccountStatus Status { get; set; } = AccountStatus.Active;
    public int FailedLoginAttempts { get; set; }
    public DateTime? LockoutEndUtc { get; set; }
    public string? PasswordResetTokenHash { get; set; }
    public DateTime? PasswordResetExpiresUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? LastLoginAtUtc { get; set; }

    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
    public ICollection<CommunityReport> SubmittedReports { get; set; } = new List<CommunityReport>();
    public ICollection<MaintenanceTeamMember> TeamMemberships { get; set; } = new List<MaintenanceTeamMember>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
    public NotificationPreference? NotificationPreference { get; set; }
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}

public class Role
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();
}

public class UserRole
{
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid RoleId { get; set; }
    public Role Role { get; set; } = null!;

    public DateTime AssignedAtUtc { get; set; } = DateTime.UtcNow;
}

public class ReportCategory
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public ReportPriority DefaultPriority { get; set; } = ReportPriority.Medium;
    public int TargetResolutionHours { get; set; } = 72;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<CommunityReport> Reports { get; set; } = new List<CommunityReport>();
}

public class CommunityReport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string ReferenceNumber { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public Guid CategoryId { get; set; }
    public ReportCategory Category { get; set; } = null!;

    public Guid ResidentId { get; set; }
    public User Resident { get; set; } = null!;

    public ReportPriority Priority { get; set; } = ReportPriority.Medium;
    public ReportStatus Status { get; set; } = ReportStatus.Submitted;

    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string AddressDescription { get; set; } = string.Empty;
    public string? AreaOrWard { get; set; }

    public Guid? AssignedTeamId { get; set; }
    public MaintenanceTeam? AssignedTeam { get; set; }

    public Guid? AssignedWorkerId { get; set; }
    public User? AssignedWorker { get; set; }

    public Guid? DuplicateOfReportId { get; set; }
    public CommunityReport? DuplicateOfReport { get; set; }

    public string? RejectionReason { get; set; }
    public string? ResolutionNotes { get; set; }
    public string? ObstacleNotes { get; set; }
    public string? ClientSubmissionKey { get; set; }

    public DateTime SubmittedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? VerifiedAtUtc { get; set; }
    public DateTime? AssignedAtUtc { get; set; }
    public DateTime? InProgressAtUtc { get; set; }
    public DateTime? ResolvedAtUtc { get; set; }
    public DateTime? DueAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public uint RowVersion { get; set; }

    public ICollection<ReportPhoto> Photos { get; set; } = new List<ReportPhoto>();
    public ICollection<ReportAssignment> Assignments { get; set; } = new List<ReportAssignment>();
    public ICollection<ReportStatusHistory> StatusHistory { get; set; } = new List<ReportStatusHistory>();
    public ICollection<ReportComment> Comments { get; set; } = new List<ReportComment>();
}

public class ReportPhoto
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReportId { get; set; }
    public CommunityReport Report { get; set; } = null!;

    public Guid UploadedByUserId { get; set; }
    public User UploadedByUser { get; set; } = null!;

    public PhotoType PhotoType { get; set; } = PhotoType.Submission;
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string? Caption { get; set; }
    public DateTime UploadedAtUtc { get; set; } = DateTime.UtcNow;

    public ReportPhotoContent? Content { get; set; }
}

public class ReportPhotoContent
{
    public Guid PhotoId { get; set; }
    public ReportPhoto Photo { get; set; } = null!;

    public byte[] ImageData { get; set; } = [];
    public byte[]? ThumbnailData { get; set; }
    public string? ThumbnailContentType { get; set; }
}

public class MaintenanceTeam
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Department { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string? CoverageArea { get; set; }
    public bool IsActive { get; set; } = true;

    public Guid? SupervisorId { get; set; }
    public User? Supervisor { get; set; }

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<MaintenanceTeamMember> Members { get; set; } = new List<MaintenanceTeamMember>();
    public ICollection<CommunityReport> AssignedReports { get; set; } = new List<CommunityReport>();
    public ICollection<ReportAssignment> ReportAssignments { get; set; } = new List<ReportAssignment>();
}

public class MaintenanceTeamMember
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TeamId { get; set; }
    public MaintenanceTeam Team { get; set; } = null!;

    public Guid WorkerId { get; set; }
    public User Worker { get; set; } = null!;

    public string RoleInTeam { get; set; } = "Technician";
    public bool IsActive { get; set; } = true;
    public DateTime JoinedAtUtc { get; set; } = DateTime.UtcNow;
}

public class ReportAssignment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReportId { get; set; }
    public CommunityReport Report { get; set; } = null!;

    public Guid TeamId { get; set; }
    public MaintenanceTeam Team { get; set; } = null!;

    public Guid? WorkerId { get; set; }
    public User? Worker { get; set; }

    public Guid AssignedByUserId { get; set; }
    public User AssignedByUser { get; set; } = null!;

    public string? Instructions { get; set; }
    public bool IsAcknowledged { get; set; }
    public DateTime? AcknowledgedAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime AssignedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? UnassignedAtUtc { get; set; }
}

public class ReportStatusHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReportId { get; set; }
    public CommunityReport Report { get; set; } = null!;

    public ReportStatus? FromStatus { get; set; }
    public ReportStatus ToStatus { get; set; }
    public string Notes { get; set; } = string.Empty;
    public bool IsPublic { get; set; } = true;

    public Guid ChangedByUserId { get; set; }
    public User ChangedByUser { get; set; } = null!;

    public DateTime ChangedAtUtc { get; set; } = DateTime.UtcNow;
}

public class ReportComment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid ReportId { get; set; }
    public CommunityReport Report { get; set; } = null!;

    public Guid AuthorId { get; set; }
    public User Author { get; set; } = null!;

    public string Content { get; set; } = string.Empty;
    public bool IsInternal { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class Notification
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public Guid? ReportId { get; set; }
    public CommunityReport? Report { get; set; }

    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public NotificationType Type { get; set; } = NotificationType.SystemAlert;
    public NotificationDeliveryStatus DeliveryStatus { get; set; } = NotificationDeliveryStatus.Pending;
    public bool IsRead { get; set; }
    public int RetryCount { get; set; }
    public string? FailureReason { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? DeliveredAtUtc { get; set; }
    public DateTime? ReadAtUtc { get; set; }
}

public class NotificationPreference
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public bool EnableInAppNotifications { get; set; } = true;
    public bool EnablePushNotifications { get; set; } = true;
    public bool EnableEmailNotifications { get; set; } = true;
    public bool NotifyOnStatusChange { get; set; } = true;
    public bool NotifyOnComments { get; set; } = true;
    public bool NotifyOnResolution { get; set; } = true;
    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid? UserId { get; set; }
    public string? UserEmail { get; set; }
    public string? UserRole { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string ChangeSummary { get; set; } = string.Empty;
    public string? IpAddress { get; set; }
    public DateTime TimestampUtc { get; set; } = DateTime.UtcNow;
}

public class RefreshToken
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;

    public string TokenHash { get; set; } = string.Empty;
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? RevokedAtUtc { get; set; }
    public string? ReplacedByTokenHash { get; set; }
    public string? CreatedByIp { get; set; }

    public bool IsExpired => DateTime.UtcNow >= ExpiresAtUtc;
    public bool IsRevoked => RevokedAtUtc.HasValue;
    public bool IsActive => !IsRevoked && !IsExpired;
}

