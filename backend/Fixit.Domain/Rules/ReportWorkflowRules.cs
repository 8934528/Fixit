using Fixit.Domain.Enums;

namespace Fixit.Domain.Rules;

public static class ReportWorkflowRules
{
    private static readonly Dictionary<ReportStatus, HashSet<ReportStatus>> AllowedTransitions = new()
    {
        [ReportStatus.Submitted] =
        [
            ReportStatus.UnderReview,
            ReportStatus.Verified,
            ReportStatus.AwaitingInformation,
            ReportStatus.Rejected,
            ReportStatus.Duplicate,
            ReportStatus.Withdrawn
        ],
        [ReportStatus.UnderReview] =
        [
            ReportStatus.Verified,
            ReportStatus.Assigned,
            ReportStatus.AwaitingInformation,
            ReportStatus.Rejected,
            ReportStatus.Duplicate,
            ReportStatus.Withdrawn
        ],
        [ReportStatus.AwaitingInformation] =
        [
            ReportStatus.UnderReview,
            ReportStatus.Verified,
            ReportStatus.Rejected,
            ReportStatus.Withdrawn
        ],
        [ReportStatus.Verified] =
        [
            ReportStatus.Assigned,
            ReportStatus.InProgress,
            ReportStatus.Rejected,
            ReportStatus.Duplicate
        ],
        [ReportStatus.Assigned] =
        [
            ReportStatus.InProgress,
            ReportStatus.AwaitingInformation,
            ReportStatus.Resolved,
            ReportStatus.Verified,
            ReportStatus.Rejected
        ],
        [ReportStatus.InProgress] =
        [
            ReportStatus.Resolved,
            ReportStatus.AwaitingInformation,
            ReportStatus.Assigned
        ],
        [ReportStatus.Resolved] =
        [
            ReportStatus.Reopened
        ],
        [ReportStatus.Rejected] =
        [
            ReportStatus.Reopened,
            ReportStatus.UnderReview
        ],
        [ReportStatus.Duplicate] =
        [
            ReportStatus.Reopened,
            ReportStatus.UnderReview
        ],
        [ReportStatus.Reopened] =
        [
            ReportStatus.UnderReview,
            ReportStatus.Verified,
            ReportStatus.Assigned,
            ReportStatus.InProgress
        ],
        [ReportStatus.Withdrawn] = []
    };

    public static bool CanTransition(ReportStatus current, ReportStatus next)
    {
        if (current == next)
        {
            return true;
        }

        return AllowedTransitions.TryGetValue(current, out var validTargets) &&
               validTargets.Contains(next);
    }

    public static bool CanResidentWithdraw(ReportStatus current) =>
        current is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.AwaitingInformation;

    public static bool CanResidentAppendInfo(ReportStatus current) =>
        current is ReportStatus.Submitted or ReportStatus.UnderReview or ReportStatus.AwaitingInformation or ReportStatus.Reopened;

    public static bool CanWorkerTransitionTo(ReportStatus next) =>
        next is ReportStatus.InProgress or ReportStatus.AwaitingInformation or ReportStatus.Resolved;

    public static string GenerateReferenceNumber(DateTime timestampUtc)
    {
        var randomSuffix = Random.Shared.Next(10000, 99999);
        return $"FXT-{timestampUtc:yyyyMMdd}-{randomSuffix}";
    }

    public static bool AreValidCoordinates(decimal latitude, decimal longitude) =>
        latitude is >= -90m and <= 90m && longitude is >= -180m and <= 180m;
}

