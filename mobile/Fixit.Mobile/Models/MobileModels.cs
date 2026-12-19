namespace Fixit.Mobile.Models;

public class SelectedPhotoFile
{
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = "image/jpeg";
    public byte[] Bytes { get; set; } = [];
    public long SizeBytes => Bytes.LongLength;
    public string DataUrl => $"data:{ContentType};base64,{Convert.ToBase64String(Bytes)}";
}

public class OfflineReportDraft
{
    public string DraftId { get; set; } = Guid.NewGuid().ToString("N");
    public string Title { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string AddressDescription { get; set; } = string.Empty;
    public string? AreaOrWard { get; set; }
    public DateTime SavedAtUtc { get; set; } = DateTime.UtcNow;
}

public enum DeviceLocationStatus
{
    Success,
    PermissionDenied,
    LocationDisabled,
    Unsupported,
    Timeout,
    Unavailable
}

public sealed record DeviceLocationResult(
    bool Success,
    DeviceLocationStatus Status,
    decimal? Latitude,
    decimal? Longitude,
    double? AccuracyMeters,
    string Message
);

public enum DevicePhotoStatus
{
    Success,
    Cancelled,
    PermissionDenied,
    Unavailable,
    ValidationFailed
}

public sealed record DevicePhotoResult(
    bool Success,
    DevicePhotoStatus Status,
    SelectedPhotoFile? Photo,
    string? Message
);
