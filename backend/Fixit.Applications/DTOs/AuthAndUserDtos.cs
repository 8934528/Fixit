using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record RegisterRequest(
    [Required, MaxLength(120)] string FullName,
    [Required, EmailAddress, MaxLength(180)] string Email,
    [Required, MinLength(8), MaxLength(100)] string Password,
    [MaxLength(30)] string? PhoneNumber = null,
    [MaxLength(120)] string? ResidentialArea = null,
    Guid? MunicipalityId = null,
    Guid? WardId = null,
    [MaxLength(120)] string? TownOrSuburb = null,
    bool MunicipalityNotListed = false,
    [MaxLength(150)] string? SuggestedMunicipalityName = null,
    SouthAfricanProvince? SuggestedProvince = null,
    MunicipalityType? SuggestedMunicipalityType = null
);

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record RefreshTokenRequest(
    [Required] string RefreshToken
);

public record ForgotPasswordRequest(
    [Required, EmailAddress] string Email
);

public record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required] string ResetToken,
    [Required, MinLength(8), MaxLength(100)] string NewPassword
);

public record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, MinLength(8), MaxLength(100)] string NewPassword
);

public record AuthResponseDto(
    string AccessToken,
    string RefreshToken,
    DateTime ExpiresAtUtc,
    UserProfileDto User
);

public record UserProfileDto(
    Guid Id,
    string FullName,
    string Email,
    string? PhoneNumber,
    string? ResidentialArea,
    string? TownOrSuburb,
    string? Department,
    AccountStatus Status,
    IReadOnlyList<string> Roles,
    Guid? MunicipalityId,
    string? MunicipalityName,
    string? MunicipalityCode,
    SouthAfricanProvince? Province,
    Guid? WardId,
    string? WardName,
    MunicipalityVerificationStatus MunicipalityVerificationStatus,
    bool RequiresMunicipalityReview,
    DateTime CreatedAtUtc,
    DateTime? LastLoginAtUtc
);

public record UpdateProfileRequest(
    [Required, MaxLength(120)] string FullName,
    [MaxLength(30)] string? PhoneNumber = null,
    [MaxLength(120)] string? ResidentialArea = null,
    [MaxLength(120)] string? TownOrSuburb = null,
    Guid? MunicipalityId = null,
    Guid? WardId = null,
    bool MunicipalityNotListed = false,
    [MaxLength(150)] string? SuggestedMunicipalityName = null,
    SouthAfricanProvince? SuggestedProvince = null,
    MunicipalityType? SuggestedMunicipalityType = null
);

public record CreateStaffUserRequest(
    [Required, MaxLength(120)] string FullName,
    [Required, EmailAddress, MaxLength(180)] string Email,
    [Required, MinLength(8), MaxLength(100)] string Password,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? Department,
    [Required] string Role,
    Guid? MunicipalityId = null
);

public record AdminUpdateUserRequest(
    [Required, MaxLength(120)] string FullName,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? ResidentialArea,
    [MaxLength(120)] string? Department,
    AccountStatus Status,
    [Required] string Role,
    Guid? MunicipalityId = null,
    Guid? WardId = null,
    [MaxLength(120)] string? TownOrSuburb = null
);

public record UserQueryFilter(
    string? Search = null,
    string? Role = null,
    AccountStatus? Status = null,
    Guid? MunicipalityId = null,
    int PageNumber = 1,
    int PageSize = 15
);
