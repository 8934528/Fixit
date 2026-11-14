namespace Fixit.Domain.Enums;

public enum AccountStatus
{
    Active = 1,
    Deactivated = 2,
    Locked = 3,
    PendingVerification = 4
}

public enum ReportStatus
{
    Submitted = 1,
    UnderReview = 2,
    Verified = 3,
    Assigned = 4,
    InProgress = 5,
    AwaitingInformation = 6,
    Resolved = 7,
    Rejected = 8,
    Duplicate = 9,
    Reopened = 10,
    Withdrawn = 11
}

public enum ReportPriority
{
    Low = 1,
    Medium = 2,
    High = 3,
    Critical = 4
}

public enum PhotoType
{
    Submission = 1,
    Progress = 2,
    Resolution = 3
}

public enum NotificationType
{
    ReportSubmitted = 1,
    ReportReceived = 2,
    ReportVerified = 3,
    ReportAssigned = 4,
    ReportInProgress = 5,
    InfoRequested = 6,
    ReportRejected = 7,
    ReportResolved = 8,
    SystemAlert = 9
}

public enum NotificationDeliveryStatus
{
    Pending = 1,
    Delivered = 2,
    Failed = 3,
    Read = 4
}

