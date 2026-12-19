using Fixit.Applications.DTOs;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;

namespace Fixit.Applications.Interfaces;

public sealed record UserAccessContext(
    Guid UserId,
    string Email,
    IReadOnlyList<string> Roles,
    Guid? MunicipalityId,
    MunicipalityVerificationStatus MunicipalityVerificationStatus,
    AccountStatus AccountStatus,
    Guid? ActiveTeamId)
{
    public bool IsAdministrator => Roles.Contains(RoleNames.Administrator);
    public bool IsMunicipalStaff => !IsAdministrator && Roles.Contains(RoleNames.MunicipalStaff);
    public bool IsMaintenanceWorker => !IsAdministrator && !IsMunicipalStaff && Roles.Contains(RoleNames.MaintenanceWorker);
    public bool IsResident => !IsAdministrator && !IsMunicipalStaff && !IsMaintenanceWorker;
    public string PrimaryRole => Roles.FirstOrDefault() ?? RoleNames.Resident;
}

public interface IAccessControlService
{
    Task<UserAccessContext> GetUserContextAsync(Guid userId, CancellationToken ct = default);
    Guid RequireMunicipalStaffMunicipality(UserAccessContext context);
    void EnsureCanViewTeam(UserAccessContext context, MaintenanceTeam team);
    void EnsureCanManageTeam(UserAccessContext context, MaintenanceTeam team);
    void EnsureCanAccessReport(UserAccessContext context, CommunityReport report);
    void EnsureCanManageReport(UserAccessContext context, CommunityReport report);
    void EnsureWorkerCanActOnReport(UserAccessContext context, CommunityReport report);
}

public interface IMunicipalityService
{
    Task<IReadOnlyList<MunicipalityDto>> GetMunicipalitiesAsync(MunicipalityQueryFilter filter, bool isAdmin, CancellationToken ct = default);
    Task<MunicipalityDto> GetMunicipalityByIdAsync(Guid id, CancellationToken ct = default);
    Task<MunicipalitySummaryDto> GetMunicipalitySummaryAsync(Guid id, CancellationToken ct = default);
    Task<MunicipalityDto> CreateMunicipalityAsync(UpsertMunicipalityRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<MunicipalityDto> UpdateMunicipalityAsync(Guid id, UpsertMunicipalityRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<MunicipalityDto> DeactivateMunicipalityAsync(Guid id, bool archive, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<MunicipalityDto> ActivateMunicipalityAsync(Guid id, Guid adminId, string adminEmail, CancellationToken ct = default);

    Task<IReadOnlyList<WardDto>> GetWardsAsync(Guid municipalityId, bool includeInactive = false, CancellationToken ct = default);
    Task<WardDto> CreateWardAsync(Guid municipalityId, UpsertWardRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<WardDto> UpdateWardAsync(Guid municipalityId, Guid wardId, UpsertWardRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);

    Task<MunicipalitySuggestionDto> CreateSuggestionAsync(CreateMunicipalitySuggestionRequest request, Guid userId, string userEmail, CancellationToken ct = default);
    Task<IReadOnlyList<MunicipalitySuggestionDto>> GetSuggestionsAsync(MunicipalitySuggestionStatus? status = null, SouthAfricanProvince? province = null, CancellationToken ct = default);
    Task<MunicipalitySuggestionDto> ReviewSuggestionAsync(Guid suggestionId, ReviewMunicipalitySuggestionRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);

    Task<IReadOnlyList<ReferenceDataImportDto>> GetSeedMetadataAsync(CancellationToken ct = default);
}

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

public interface IImageProcessingService
{
    Task<ProcessedImageResult> ProcessImageAsync(
        UploadedFileDescriptor file,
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
    Task<PagedResult<UserProfileDto>> GetUsersAsync(UserQueryFilter filter, Guid actorId, CancellationToken ct = default);
    Task<UserProfileDto> CreateStaffUserAsync(CreateStaffUserRequest request, Guid actorId, string actorEmail, string? ipAddress, CancellationToken ct = default);
    Task<UserProfileDto> AdminUpdateUserAsync(Guid targetUserId, AdminUpdateUserRequest request, Guid actorId, string actorEmail, string? ipAddress, CancellationToken ct = default);
    Task<UserProfileDto> SetAccountStatusAsync(Guid targetUserId, AccountStatus status, Guid actorId, string actorEmail, string? ipAddress, CancellationToken ct = default);
}

public interface ICategoryService
{
    Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool includeInactive = false, CancellationToken ct = default);
    Task<CategoryDto> CreateCategoryAsync(UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
    Task<CategoryDto> UpdateCategoryAsync(Guid id, UpsertCategoryRequest request, Guid adminId, string adminEmail, CancellationToken ct = default);
}

public interface ITeamService
{
    Task<IReadOnlyList<MaintenanceTeamDto>> GetTeamsAsync(Guid actorId, bool includeInactive = false, Guid? municipalityIdFilter = null, CancellationToken ct = default);
    Task<MaintenanceTeamDto> GetTeamByIdAsync(Guid teamId, Guid actorId, CancellationToken ct = default);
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

    Task<ReportDetailDto> AssignReportMunicipalityAsync(
        Guid reportId,
        AssignReportMunicipalityRequest request,
        Guid adminId,
        string adminEmail,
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

    Task<(byte[] Bytes, string ContentType, string FileName)> GetPhotoFileAsync(
        Guid reportId,
        Guid photoId,
        Guid currentUserId,
        IReadOnlyList<string> roles,
        bool thumbnail = false,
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

public interface IGeocodingService
{
    Task<ReverseGeocodeResultDto> ReverseGeocodeAsync(
        decimal latitude,
        decimal longitude,
        CancellationToken ct = default);
}

public interface IOfficialPdfGenerator
{
    byte[] GeneratePdf(OfficialPdfPayload payload);
}

public interface IOfficialDocumentService
{
    Task<IReadOnlyList<OfficialDocumentCategoryInfoDto>> GetAvailableCategoriesAsync(
        Guid currentUserId,
        CancellationToken ct = default);

    Task<GeneratedPdfDocumentResult> GenerateDocumentAsync(
        GenerateOfficialDocumentRequest request,
        Guid currentUserId,
        string? ipAddress,
        CancellationToken ct = default);

    Task<PagedResult<OfficialDocumentRecordDto>> GetHistoryAsync(
        Guid currentUserId,
        OfficialDocumentCategory? category = null,
        Guid? municipalityId = null,
        int pageNumber = 1,
        int pageSize = 10,
        CancellationToken ct = default);
}
