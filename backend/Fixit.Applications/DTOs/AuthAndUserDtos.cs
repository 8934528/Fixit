using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record RegisterRequest(
    [Required, MaxLength(120)] string FullName,
    [Required, EmailAddress, MaxLength(180)] string Email,
    [Required, MinLength(8), MaxLength(100)] string Password,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? ResidentialArea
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
    string? Department,
    AccountStatus Status,
    IReadOnlyList<string> Roles,
    DateTime CreatedAtUtc,
    DateTime? LastLoginAtUtc
);

public record UpdateProfileRequest(
    [Required, MaxLength(120)] string FullName,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? ResidentialArea
);

public record CreateStaffUserRequest(
    [Required, MaxLength(120)] string FullName,
    [Required, EmailAddress, MaxLength(180)] string Email,
    [Required, MinLength(8), MaxLength(100)] string Password,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? Department,
    [Required] string Role
);

public record AdminUpdateUserRequest(
    [Required, MaxLength(120)] string FullName,
    [MaxLength(30)] string? PhoneNumber,
    [MaxLength(120)] string? ResidentialArea,
    [MaxLength(120)] string? Department,
    AccountStatus Status,
    [Required] string Role
);

public record UserQueryFilter(
    string? Search = null,
    string? Role = null,
    AccountStatus? Status = null,
    int PageNumber = 1,
    int PageSize = 15
);

