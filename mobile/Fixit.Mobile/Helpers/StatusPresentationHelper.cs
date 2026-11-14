namespace Fixit.Mobile.Helpers;

public static class StatusPresentationHelper
{
    public static readonly string[] StandardLifecycleSteps =
    [
        "Submitted",
        "UnderReview",
        "Verified",
        "Assigned",
        "InProgress",
        "Resolved"
    ];

    public static (string BadgeClass, string IconClass, string Label) GetStatusMeta(string status) =>
        status switch
        {
            "Submitted" => ("fixit-badge-neutral", "bi-inbox", "Submitted"),
            "UnderReview" => ("fixit-badge-soft-orange", "bi-eye", "Under Review"),
            "Verified" => ("fixit-badge-soft-orange", "bi-patch-check", "Verified"),
            "Assigned" => ("fixit-badge-orange", "bi-person-check", "Assigned"),
            "InProgress" => ("fixit-badge-orange", "bi-tools", "In Progress"),
            "AwaitingInformation" => ("fixit-badge-soft-orange", "bi-question-circle", "Awaiting Info"),
            "Resolved" => ("fixit-badge-charcoal", "bi-check2-circle", "Resolved"),
            "Rejected" => ("fixit-badge-neutral", "bi-x-circle", "Rejected"),
            "Duplicate" => ("fixit-badge-neutral", "bi-files", "Duplicate"),
            "Reopened" => ("fixit-badge-soft-orange", "bi-arrow-counterclockwise", "Reopened"),
            "Withdrawn" => ("fixit-badge-neutral", "bi-slash-circle", "Withdrawn"),
            _ => ("fixit-badge-neutral", "bi-circle", status)
        };

    public static int GetTimelineStageIndex(string status) =>
        status switch
        {
            "Submitted" => 0,
            "UnderReview" or "AwaitingInformation" or "Reopened" => 1,
            "Verified" => 2,
            "Assigned" => 3,
            "InProgress" => 4,
            "Resolved" => 5,
            _ => -1
        };

    public static bool CanWithdraw(string status) =>
        status is "Submitted" or "UnderReview" or "AwaitingInformation";
}

