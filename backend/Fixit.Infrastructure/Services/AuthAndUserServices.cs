using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.Infrastructure.Services;

public class AuthService(
    FixitDbContext db,
    IPasswordHasher passwordHasher,
    IJwtTokenGenerator jwtGenerator,
    IAuditService auditService) : IAuthService
{
    public async Task<AuthResponseDto> RegisterAsync(RegisterRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct))
        {
            throw new ConflictException("An account with this email address already exists.");
        }

        ValidatePasswordStrength(request.Password);

        var residentRole = await db.Roles.FirstOrDefaultAsync(r => r.Name == RoleNames.Resident, ct)
            ?? throw new InvalidOperationException("System Resident role is not configured.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            PhoneNumber = request.PhoneNumber?.Trim(),
            ResidentialArea = request.ResidentialArea?.Trim(),
            PasswordHash = passwordHasher.HashPassword(request.Password),
            Status = AccountStatus.Active,
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow,
            LastLoginAtUtc = DateTime.UtcNow
        };

        user.UserRoles.Add(new UserRole { User = user, Role = residentRole });
        user.NotificationPreference = new NotificationPreference { User = user };

        var rawRefreshToken = jwtGenerator.GenerateSecureRandomToken();
        user.RefreshTokens.Add(new RefreshToken
        {
            User = user,
            TokenHash = passwordHasher.HashToken(rawRefreshToken),
            ExpiresAtUtc = DateTime.UtcNow.AddDays(14),
            CreatedByIp = ipAddress
        });

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            user.Id,
            user.Email,
            RoleNames.Resident,
            "UserRegistered",
            nameof(User),
            user.Id.ToString(),
            $"Resident account registered for {user.Email}.",
            ipAddress: null,
            ct: ct);

        IReadOnlyList<string> roles = [RoleNames.Resident];
        var (accessToken, expiresAtUtc) = jwtGenerator.GenerateAccessToken(user, roles);

        return new AuthResponseDto(accessToken, rawRefreshToken, expiresAtUtc, MapUserProfile(user, roles));
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);

        if (user is null)
        {
            throw new UnauthorizedAppException("Invalid email address or password.");
        }

        if (user.Status == AccountStatus.Deactivated)
        {
            throw new ForbiddenAccessException("This account has been deactivated. Please contact an administrator.");
        }

        if (user.LockoutEndUtc.HasValue && user.LockoutEndUtc.Value > DateTime.UtcNow)
        {
            throw new ForbiddenAccessException("Account is temporarily locked due to repeated failed login attempts. Try again shortly.");
        }

        if (!passwordHasher.VerifyPassword(request.Password, user.PasswordHash))
        {
            user.FailedLoginAttempts += 1;
            if (user.FailedLoginAttempts >= 5)
            {
                user.LockoutEndUtc = DateTime.UtcNow.AddMinutes(15);
            }

            await db.SaveChangesAsync(ct);
            await auditService.LogAsync(
                user.Id,
                user.Email,
                null,
                "LoginFailed",
                nameof(User),
                user.Id.ToString(),
                $"Failed login attempt #{user.FailedLoginAttempts}.",
                ipAddress,
                ct);

            throw new UnauthorizedAppException("Invalid email address or password.");
        }

        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.LastLoginAtUtc = DateTime.UtcNow;

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        var (accessToken, expiresAtUtc) = jwtGenerator.GenerateAccessToken(user, roles);

        var rawRefreshToken = jwtGenerator.GenerateSecureRandomToken();
        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = passwordHasher.HashToken(rawRefreshToken),
            ExpiresAtUtc = DateTime.UtcNow.AddDays(14),
            CreatedByIp = ipAddress
        });

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            user.Id,
            user.Email,
            string.Join(",", roles),
            "UserLogin",
            nameof(User),
            user.Id.ToString(),
            $"User {user.Email} logged in successfully.",
            ipAddress: null,
            ct: ct);

        return new AuthResponseDto(accessToken, rawRefreshToken, expiresAtUtc, MapUserProfile(user, roles));
    }

    public async Task<AuthResponseDto> RefreshTokenAsync(RefreshTokenRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var tokenHash = passwordHasher.HashToken(request.RefreshToken);
        var storedToken = await db.RefreshTokens
            .Include(rt => rt.User)
            .ThenInclude(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, ct);

        if (storedToken is null || !storedToken.IsActive)
        {
            throw new UnauthorizedAppException("Invalid or expired refresh token.");
        }

        var user = storedToken.User;
        if (user.Status != AccountStatus.Active)
        {
            throw new ForbiddenAccessException("User account is not active.");
        }

        var newRawRefreshToken = jwtGenerator.GenerateSecureRandomToken();
        var newRefreshTokenHash = passwordHasher.HashToken(newRawRefreshToken);

        storedToken.RevokedAtUtc = DateTime.UtcNow;
        storedToken.ReplacedByTokenHash = newRefreshTokenHash;

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = newRefreshTokenHash,
            ExpiresAtUtc = DateTime.UtcNow.AddDays(14),
            CreatedByIp = ipAddress
        });

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        var (accessToken, expiresAtUtc) = jwtGenerator.GenerateAccessToken(user, roles);

        await db.SaveChangesAsync(ct);
        return new AuthResponseDto(accessToken, newRawRefreshToken, expiresAtUtc, MapUserProfile(user, roles));
    }

    public async Task LogoutAsync(Guid userId, string? refreshToken, string? ipAddress, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            var tokenHash = passwordHasher.HashToken(refreshToken);
            var stored = await db.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.UserId == userId && rt.TokenHash == tokenHash, ct);

            if (stored is not null && !stored.IsRevoked)
            {
                stored.RevokedAtUtc = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
            }
        }
        else
        {
            var activeTokens = await db.RefreshTokens
                .Where(rt => rt.UserId == userId && rt.RevokedAtUtc == null)
                .ToListAsync(ct);

            var now = DateTime.UtcNow;
            foreach (var t in activeTokens)
            {
                t.RevokedAtUtc = now;
            }

            if (activeTokens.Count > 0)
            {
                await db.SaveChangesAsync(ct);
            }
        }

        await auditService.LogAsync(
            userId,
            null,
            null,
            "UserLogout",
            nameof(User),
            userId.ToString(),
            "User logged out and revoked active refresh session.",
            ipAddress: null,
            ct: ct);
    }

    public async Task<string> RequestPasswordResetAsync(ForgotPasswordRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct);
        if (user is null || user.Status != AccountStatus.Active)
        {
            // Return generic token indicator without leaking account existence
            return "If an active account matches that email, a reset token has been generated.";
        }

        var rawResetCode = Random.Shared.Next(100000, 999999).ToString();
        user.PasswordResetTokenHash = passwordHasher.HashToken(rawResetCode);
        user.PasswordResetExpiresUtc = DateTime.UtcNow.AddMinutes(30);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            user.Id,
            user.Email,
            null,
            "PasswordResetRequested",
            nameof(User),
            user.Id.ToString(),
            "Password reset token generated.",
            ipAddress: null,
            ct: ct);

        return rawResetCode;
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, string? ipAddress, CancellationToken ct = default)
    {
        ValidatePasswordStrength(request.NewPassword);

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, ct)
            ?? throw new AppValidationException("Invalid password reset token or email.");

        var hashedCode = passwordHasher.HashToken(request.ResetToken.Trim());
        if (user.PasswordResetTokenHash != hashedCode ||
            !user.PasswordResetExpiresUtc.HasValue ||
            user.PasswordResetExpiresUtc.Value < DateTime.UtcNow)
        {
            throw new AppValidationException("Invalid or expired password reset token.");
        }

        user.PasswordHash = passwordHasher.HashPassword(request.NewPassword);
        user.PasswordResetTokenHash = null;
        user.PasswordResetExpiresUtc = null;
        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        user.UpdatedAtUtc = DateTime.UtcNow;

        var activeTokens = await db.RefreshTokens.Where(rt => rt.UserId == user.Id && rt.RevokedAtUtc == null).ToListAsync(ct);
        foreach (var token in activeTokens)
        {
            token.RevokedAtUtc = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            user.Id,
            user.Email,
            null,
            "PasswordResetCompleted",
            nameof(User),
            user.Id.ToString(),
            "User reset password using verification token.",
            ipAddress: null,
            ct: ct);
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, string? ipAddress, CancellationToken ct = default)
    {
        ValidatePasswordStrength(request.NewPassword);

        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("User account not found.");

        if (!passwordHasher.VerifyPassword(request.CurrentPassword, user.PasswordHash))
        {
            throw new AppValidationException("Current password is incorrect.");
        }

        user.PasswordHash = passwordHasher.HashPassword(request.NewPassword);
        user.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            user.Id,
            user.Email,
            null,
            "PasswordChanged",
            nameof(User),
            user.Id.ToString(),
            "User changed their password.",
            ipAddress: null,
            ct: ct);
    }

    internal static void ValidatePasswordStrength(string password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length < 8)
        {
            throw new AppValidationException("Password must be at least 8 characters long.");
        }

        if (!password.Any(char.IsUpper) || !password.Any(char.IsLower) || !password.Any(char.IsDigit))
        {
            throw new AppValidationException("Password must contain at least one uppercase letter, one lowercase letter, and one digit.");
        }
    }

    internal static UserProfileDto MapUserProfile(User user, IReadOnlyList<string> roles) =>
        new(
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            user.ResidentialArea,
            user.Department,
            user.Status,
            roles,
            user.CreatedAtUtc,
            user.LastLoginAtUtc);
}

public class UserService(
    FixitDbContext db,
    IPasswordHasher passwordHasher,
    IAuditService auditService) : IUserService
{
    public async Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("User not found.");

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        return AuthService.MapUserProfile(user, roles);
    }

    public async Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("User not found.");

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber?.Trim();
        user.ResidentialArea = request.ResidentialArea?.Trim();
        user.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        await auditService.LogAsync(
            user.Id,
            user.Email,
            string.Join(",", roles),
            "ProfileUpdated",
            nameof(User),
            user.Id.ToString(),
            $"User {user.Email} updated their personal profile.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, roles);
    }

    public async Task<PagedResult<UserProfileDto>> GetUsersAsync(UserQueryFilter filter, CancellationToken ct = default)
    {
        var query = db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(u =>
                u.FullName.ToLower().Contains(term) ||
                u.Email.ToLower().Contains(term) ||
                (u.Department != null && u.Department.ToLower().Contains(term)) ||
                (u.ResidentialArea != null && u.ResidentialArea.ToLower().Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(filter.Role))
        {
            if (filter.Role == "StaffAndWorkers")
            {
                query = query.Where(u => u.UserRoles.Any(ur =>
                    ur.Role.Name == RoleNames.MunicipalStaff ||
                    ur.Role.Name == RoleNames.MaintenanceWorker));
            }
            else
            {
                query = query.Where(u => u.UserRoles.Any(ur => ur.Role.Name == filter.Role));
            }
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(u => u.Status == filter.Status.Value);
        }

        var page = Math.Max(1, filter.PageNumber);
        var size = Math.Clamp(filter.PageSize, 1, 100);
        var total = await query.CountAsync(ct);

        var users = await query
            .OrderByDescending(u => u.CreatedAtUtc)
            .Skip((page - 1) * size)
            .Take(size)
            .ToListAsync(ct);

        var items = users
            .Select(u => AuthService.MapUserProfile(u, u.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList()))
            .ToList();

        return new PagedResult<UserProfileDto>
        {
            Items = items,
            PageNumber = page,
            PageSize = size,
            TotalCount = total
        };
    }

    public async Task<UserProfileDto> CreateStaffUserAsync(
        CreateStaffUserRequest request,
        Guid adminId,
        string adminEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (!RoleNames.All.Contains(request.Role))
        {
            throw new AppValidationException($"Invalid role '{request.Role}'.");
        }

        AuthService.ValidatePasswordStrength(request.Password);

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct))
        {
            throw new ConflictException("An account with this email already exists.");
        }

        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == request.Role, ct)
            ?? throw new NotFoundException($"Role '{request.Role}' not found.");

        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            PhoneNumber = request.PhoneNumber?.Trim(),
            Department = request.Department?.Trim(),
            PasswordHash = passwordHasher.HashPassword(request.Password),
            Status = AccountStatus.Active,
            CreatedAtUtc = DateTime.UtcNow,
            UpdatedAtUtc = DateTime.UtcNow
        };

        user.UserRoles.Add(new UserRole { User = user, Role = role });
        user.NotificationPreference = new NotificationPreference { User = user };

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "StaffAccountCreated",
            nameof(User),
            user.Id.ToString(),
            $"Created account {user.Email} with role {request.Role}.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, [role.Name]);
    }

    public async Task<UserProfileDto> AdminUpdateUserAsync(
        Guid targetUserId,
        AdminUpdateUserRequest request,
        Guid adminId,
        string adminEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (!RoleNames.All.Contains(request.Role))
        {
            throw new AppValidationException($"Invalid role '{request.Role}'.");
        }

        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == targetUserId, ct)
            ?? throw new NotFoundException("Target user not found.");

        if (targetUserId == adminId && request.Role != RoleNames.Administrator)
        {
            throw new AppValidationException("Administrators cannot remove their own Administrator role.");
        }

        if (targetUserId == adminId && request.Status != AccountStatus.Active)
        {
            throw new AppValidationException("Administrators cannot deactivate their own account.");
        }

        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == request.Role, ct)
            ?? throw new NotFoundException($"Role '{request.Role}' not found.");

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber?.Trim();
        user.ResidentialArea = request.ResidentialArea?.Trim();
        user.Department = request.Department?.Trim();
        user.Status = request.Status;
        user.UpdatedAtUtc = DateTime.UtcNow;

        db.UserRoles.RemoveRange(user.UserRoles);
        user.UserRoles.Clear();
        user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, Role = role });

        if (user.Status != AccountStatus.Active)
        {
            var activeTokens = await db.RefreshTokens.Where(rt => rt.UserId == user.Id && rt.RevokedAtUtc == null).ToListAsync(ct);
            foreach (var token in activeTokens)
            {
                token.RevokedAtUtc = DateTime.UtcNow;
            }
        }

        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "UserAccountUpdated",
            nameof(User),
            user.Id.ToString(),
            $"Updated user {user.Email}: Role={request.Role}, Status={request.Status}.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, [role.Name]);
    }

    public async Task<UserProfileDto> SetAccountStatusAsync(
        Guid targetUserId,
        AccountStatus status,
        Guid adminId,
        string adminEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (targetUserId == adminId && status != AccountStatus.Active)
        {
            throw new AppValidationException("Administrators cannot deactivate their own account.");
        }

        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == targetUserId, ct)
            ?? throw new NotFoundException("User not found.");

        user.Status = status;
        user.UpdatedAtUtc = DateTime.UtcNow;

        if (status == AccountStatus.Active)
        {
            user.FailedLoginAttempts = 0;
            user.LockoutEndUtc = null;
        }
        else
        {
            var tokens = await db.RefreshTokens.Where(rt => rt.UserId == user.Id && rt.RevokedAtUtc == null).ToListAsync(ct);
            foreach (var t in tokens)
            {
                t.RevokedAtUtc = DateTime.UtcNow;
            }
        }

        await db.SaveChangesAsync(ct);

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        await auditService.LogAsync(
            adminId,
            adminEmail,
            RoleNames.Administrator,
            "AccountStatusChanged",
            nameof(User),
            user.Id.ToString(),
            $"Changed status of {user.Email} to {status}.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, roles);
    }
}

