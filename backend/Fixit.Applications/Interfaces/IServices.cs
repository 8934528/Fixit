using Fixit.Applications.DTOs;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;

namespace Fixit.Applications.Interfaces;

public interface IPasswordHasher
{
    string HashPassword(string password);
    bool VerifyPassword(string password, string passwordHash);
    string HashToken(string rawToken);
}

public interface IJwtTokenGenerator
{
    (string Token, DateTime ExpiresAtUtc) GenerateAccessToken(User user, IReadOnlyList<string> roles);
    string GenerateSecureRandomToken();
}

public interface IFileStorageService
{
    Task<(string StoredFileName, string RelativePath, string ValidatedContentType)> SaveVerifiedImageAsync(
        UploadedFileDescriptor file,
        string subDirectory,
        CancellationToken ct = default);

    Task<(Stream Stream, string ContentType, string FileName)> OpenReadAsync(
        string relativePath,
        string contentType,
        string downloadName,
        CancellationToken ct = default);
}

public interface IAuditService
{
    Task LogAsync(
        Guid? userId,
        string? userEmail,
        string? userRole,
        string action,
        string entityName,
        string? entityId,
        string changeSummary,
        string? ipAddress = null,
        CancellationToken ct = default);

    Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(AuditQueryFilter filter, CancellationToken ct = default);
}

public interface IAuthService
{
    Task<AuthResponseDto> RegisterAsync(RegisterRequest request, string? ipAddress, CancellationToken ct = default);
    Task<AuthResponseDto> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default);
    Task<AuthResponseDto> RefreshTokenAsync(RefreshTokenRequest request, string? ipAddress, CancellationToken ct = default);
    Task LogoutAsync(Guid userId, string? refreshToken, string? ipAddress, CancellationToken ct = default);
    Task<string> RequestPasswordResetAsync(ForgotPasswordRequest request, string? ipAddress, CancellationToken ct = default);
    Task ResetPasswordAsync(ResetPasswordRequest request, string? ipAddress, CancellationToken ct = default);
    Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, string? ipAddress, CancellationToken ct = default);
}

public interface IUserService
{
    Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken ct = default);
    Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, string? ipAddress, CancellationToken ct = default);
    Task<PagedResult<UserProfileDto>> GetUsersAsync(UserQueryFilter filter, CancellationToken ct = default);
    Task<UserProfileDto> CreateStaffUserAsync(CreateStaffUserRequest request, Guid adminId, string adminEmail, string? ipAddress, CancellationToken ct = default);
    Task<UserProfileDto> AdminUpdateUserAsync(Guid targetUserId, AdminUpdateUserRequest request, Guid adminId, string adminEmail, string? ipAddress, CancellationToken ct = default);
    Task<UserProfileDto> SetAccountStatusAsync(Guid targetUserId, AccountStatus status, Guid adminId, string adminEmail, string? ipAddress, CancellationToken ct = default);
}

public interface ICategoryService
{
    Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<CategoryDto> CreateCategoryAsync(UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<CategoryDto> UpdateCategoryAsync(Guid id, UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
}

public interface ITeamService
{
    Task<IReadOnlyList<MaintenanceTeamDto>> GetTeamsAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<MaintenanceTeamDto> GetTeamByIdAsync(Guid teamId, CancellationToken ct = default);
    Task<MaintenanceTeamDto> CreateTeamAsync(UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default);
    Task<MaintenanceTeamDto> UpdateTeamAsync(Guid teamId, UpsertMaintenanceTeamRequest request, Guid actorId, string actorEmail, CancellationToken ct = default);
    Task<MaintenanceTeamDto> AddMemberAsync(Guid teamId, AddTeamMemberRequest request, Guid actorId, string actorEmail, CancellationToken ct = default);
    Task<MaintenanceTeamDto> RemoveMemberAsync(Guid teamId, Guid workerId, Guid actorId, string actorEmail, CancellationToken ct = default);
}

public interface INotificationService
{
    Task CreateNotificationAsync(
        Guid userId,
        Guid? reportId,
        string title,
        string message,
        NotificationType type,
        CancellationToken ct = default);

    Task<IReadOnlyList<NotificationDto>> GetUserNotificationsAsync(Guid userId, bool unreadOnly = false, CancellationToken ct = default);
    Task<PagedResult<NotificationDto>> GetAllNotificationsAsync(NotificationDeliveryStatus? status, int pageNumber, int pageSize, CancellationToken ct = default);
    Task MarkAsReadAsync(Guid userId, Guid notificationId, CancellationToken ct = default);
    Task MarkAllAsReadAsync(Guid userId, CancellationToken ct = default);
    Task<NotificationDto> RetryNotificationAsync(Guid notificationId, Guid actorId, string actorEmail, CancellationToken ct = default);
    Task<NotificationPreferenceDto> GetPreferencesAsync(Guid userId, CancellationToken ct = default);
    Task<NotificationPreferenceDto> UpdatePreferencesAsync(Guid userId, NotificationPreferenceDto request, CancellationToken ct = default);
}

public interface IReportService
{
    Task<ReportDetailDto> CreateReportAsync(
        CreateReportRequest request,
        IReadOnlyList<UploadedFileDescriptor> files,
        Guid userId,
        string userEmail,
        string userRole,
        CancellationToken ct = default);

    Task<PagedResult<ReportSummaryDto>> GetReportsAsync(
        ReportQueryFilter filter,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<ReportDetailDto> GetReportByIdAsync(
        Guid reportId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<ReportDetailDto> UpdateReportAsync(
        Guid reportId,
        UpdateReportRequest request,
        Guid currentUserId,
        string userEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<ReportDetailDto> AppendResidentInfoAsync(
        Guid reportId,
        AppendResidentInfoRequest request,
        Guid residentId,
        string residentEmail,
        CancellationToken ct = default);

    Task WithdrawReportAsync(
        Guid reportId,
        string? reason,
        Guid residentId,
        string residentEmail,
        CancellationToken ct = default);

    Task<ReportDetailDto> AssignReportAsync(
        Guid reportId,
        AssignReportRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<ReportDetailDto> AcknowledgeAssignmentAsync(
        Guid reportId,
        Guid workerId,
        string workerEmail,
        CancellationToken ct = default);

    Task<ReportDetailDto> UpdateStatusAsync(
        Guid reportId,
        UpdateReportStatusRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<ReportCommentDto> AddCommentAsync(
        Guid reportId,
        AddReportCommentRequest request,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<IReadOnlyList<ReportPhotoDto>> UploadPhotosAsync(
        Guid reportId,
        PhotoType photoType,
        string? caption,
        IReadOnlyList<UploadedFileDescriptor> files,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<(Stream Stream, string ContentType, string FileName)> GetPhotoFileAsync(
        Guid reportId,
        Guid photoId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<IReadOnlyList<MapReportMarkerDto>> GetMapMarkersAsync(
        ReportQueryFilter filter,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<DashboardStatisticsDto> GetDashboardStatisticsAsync(
        Guid currentUserId,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);

    Task<string> ExportReportsCsvAsync(
        ReportQueryFilter filter,
        Guid actorId,
        string actorEmail,
        IReadOnlyList<string> roles,
        CancellationToken ct = default);
}

