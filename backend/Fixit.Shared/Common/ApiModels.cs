namespace Fixit.Shared.Common;

public class ApiResponse<T>
{
    public bool Success { get; init; }
    public string Message { get; init; } = string.Empty;
    public T? Data { get; init; }
    public IReadOnlyList<string>? Errors { get; init; }
    public DateTime TimestampUtc { get; init; } = DateTime.UtcNow;

    public static ApiResponse<T> Ok(T data, string message = "Operation completed successfully.") =>
        new() { Success = true, Message = message, Data = data };

    public static ApiResponse<T> Fail(string message, IReadOnlyList<string>? errors = null) =>
        new() { Success = false, Message = message, Errors = errors };
}

public class PagedResult<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];
    public int PageNumber { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }
    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling((double)TotalCount / PageSize);
    public bool HasPreviousPage => PageNumber > 1;
    public bool HasNextPage => PageNumber < TotalPages;
}

public static class RoleNames
{
    public const string Administrator = "Administrator";
    public const string MunicipalStaff = "MunicipalStaff";
    public const string MaintenanceWorker = "MaintenanceWorker";
    public const string Resident = "Resident";

    public static readonly string[] All =
    [
        Administrator,
        MunicipalStaff,
        MaintenanceWorker,
        Resident
    ];
}

public static class AppConstants
{
    public const long MaxPhotoFileSizeBytes = 5 * 1024 * 1024; // 5 MB
    public const int MaxPhotosPerUpload = 5;
    public const int MaxReportPhotosTotal = 10;
    public static readonly string[] AllowedImageMimeTypes = ["image/jpeg", "image/png", "image/webp"];
    public static readonly string[] AllowedImageExtensions = [".jpg", ".jpeg", ".png", ".webp"];
}

