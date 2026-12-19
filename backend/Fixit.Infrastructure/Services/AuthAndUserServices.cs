using System.Security.Cryptography;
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

        Municipality? selectedMunicipality = null;
        Ward? selectedWard = null;
        MunicipalityVerificationStatus verificationStatus;
        bool requiresMunicipalityReview;
        string? normalizedSuggestionName = null;

        if (request.MunicipalityNotListed)
        {
            if (string.IsNullOrWhiteSpace(request.SuggestedMunicipalityName) || !request.SuggestedProvince.HasValue)
            {
                throw new AppValidationException(
                    "When selecting 'Other / Municipality not listed', you must enter the municipality name and select the province.");
            }

            normalizedSuggestionName = MunicipalityService.NormalizeName(request.SuggestedMunicipalityName);

            var matchingOfficial = await db.Municipalities
                .AsNoTracking()
                .FirstOrDefaultAsync(m =>
                    m.Province == request.SuggestedProvince.Value &&
                    m.IsActive &&
                    !m.IsArchived &&
                    m.Name.ToLower() == normalizedSuggestionName, ct);

            if (matchingOfficial is not null)
            {
                throw new ConflictException(
                    $"'{matchingOfficial.Name}' is already listed in {request.SuggestedProvince.Value}. Please select it from the municipality list.");
            }

            verificationStatus = MunicipalityVerificationStatus.PendingVerification;
            requiresMunicipalityReview = true;
        }
        else if (request.MunicipalityId.HasValue)
        {
            selectedMunicipality = await db.Municipalities
                .FirstOrDefaultAsync(m => m.Id == request.MunicipalityId.Value && m.IsActive && !m.IsArchived, ct)
                ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

            if (selectedMunicipality.Type != MunicipalityType.Local)
            {
                throw new AppValidationException("Residents must select a Local Municipality.");
            }

            if (request.WardId.HasValue)
            {
                selectedWard = await db.Wards
                    .FirstOrDefaultAsync(w =>
                        w.Id == request.WardId.Value &&
                        w.MunicipalityId == selectedMunicipality.Id &&
                        w.IsActive, ct)
                    ?? throw new AppValidationException("Selected ward does not belong to the chosen municipality or is inactive.");
            }

            verificationStatus = MunicipalityVerificationStatus.Verified;
            requiresMunicipalityReview = false;
        }
        else
        {
            throw new AppValidationException(
                "Please select your municipality, or choose 'Other / Municipality not listed' to submit a municipality suggestion.");
        }

        var now = DateTime.UtcNow;
        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            PhoneNumber = request.PhoneNumber?.Trim(),
            ResidentialArea = request.ResidentialArea?.Trim(),
            TownOrSuburb = request.TownOrSuburb?.Trim(),
            MunicipalityId = selectedMunicipality?.Id,
            Municipality = selectedMunicipality,
            WardId = selectedWard?.Id,
            Ward = selectedWard,
            MunicipalityVerificationStatus = verificationStatus,
            RequiresMunicipalityReview = requiresMunicipalityReview,
            PasswordHash = passwordHasher.HashPassword(request.Password),
            Status = AccountStatus.Active,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            LastLoginAtUtc = now
        };

        user.UserRoles.Add(new UserRole { User = user, Role = residentRole });
        user.NotificationPreference = new NotificationPreference { User = user };

        var rawRefreshToken = jwtGenerator.GenerateSecureRandomToken();
        user.RefreshTokens.Add(new RefreshToken
        {
            User = user,
            TokenHash = passwordHasher.HashToken(rawRefreshToken),
            ExpiresAtUtc = now.AddDays(14),
            CreatedByIp = ipAddress
        });

        db.Users.Add(user);

        if (request.MunicipalityNotListed && normalizedSuggestionName is not null && request.SuggestedProvince.HasValue)
        {
            var existingPending = await db.MunicipalitySuggestions
                .AsNoTracking()
                .AnyAsync(s =>
                    s.Province == request.SuggestedProvince.Value &&
                    s.NormalizedName == normalizedSuggestionName &&
                    s.Status == MunicipalitySuggestionStatus.Pending, ct);

            if (!existingPending)
            {
                db.MunicipalitySuggestions.Add(new MunicipalitySuggestion
                {
                    SuggestedName = request.SuggestedMunicipalityName!.Trim(),
                    NormalizedName = normalizedSuggestionName,
                    Province = request.SuggestedProvince.Value,
                    MunicipalityType = request.SuggestedMunicipalityType,
                    SubmittedByUser = user,
                    Status = MunicipalitySuggestionStatus.Pending,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                });
            }
        }

        await db.SaveChangesAsync(ct);

        var summary = selectedMunicipality is not null
            ? $"Resident account registered for {user.Email} in municipality '{selectedMunicipality.Name}' ({selectedMunicipality.OfficialCode})."
            : $"Resident account registered for {user.Email} with pending municipality verification (suggested '{request.SuggestedMunicipalityName?.Trim()}', {request.SuggestedProvince}).";

        await auditService.LogAsync(
            user.Id,
            user.Email,
            RoleNames.Resident,
            "UserRegistered",
            nameof(User),
            user.Id.ToString(),
            summary,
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
            .Include(u => u.Municipality)
            .Include(u => u.Ward)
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
            .Include(rt => rt.User)
            .ThenInclude(u => u.Municipality)
            .Include(rt => rt.User)
            .ThenInclude(u => u.Ward)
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
            await RevokeAllUserRefreshTokensAsync(db, userId, ct);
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
            return "If an active account matches that email, a reset token has been generated.";
        }

        var rawResetCode = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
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

        await db.SaveChangesAsync(ct);
        await RevokeAllUserRefreshTokensAsync(db, user.Id, ct);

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
        await RevokeAllUserRefreshTokensAsync(db, user.Id, ct);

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

    internal static Task RevokeAllUserRefreshTokensAsync(FixitDbContext db, Guid userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        return db.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(rt => rt.RevokedAtUtc, now), ct);
    }

    internal static UserProfileDto MapUserProfile(User user, IReadOnlyList<string> roles) =>
        new(
            user.Id,
            user.FullName,
            user.Email,
            user.PhoneNumber,
            user.ResidentialArea,
            user.TownOrSuburb,
            user.Department,
            user.Status,
            roles,
            user.MunicipalityId,
            user.Municipality?.Name,
            user.Municipality?.OfficialCode,
            user.Municipality?.Province,
            user.WardId,
            user.Ward?.Name,
            user.MunicipalityVerificationStatus,
            user.RequiresMunicipalityReview,
            user.CreatedAtUtc,
            user.LastLoginAtUtc);
}

public class UserService(
    FixitDbContext db,
    IPasswordHasher passwordHasher,
    IAccessControlService accessControl,
    IAuditService auditService) : IUserService
{
    public async Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken ct = default)
    {
        return await ProjectUsersToDto(db.Users.AsNoTracking().Where(u => u.Id == userId))
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("User not found.");
    }

    public async Task<UserProfileDto> UpdateProfileAsync(Guid userId, UpdateProfileRequest request, string? ipAddress, CancellationToken ct = default)
    {
        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(u => u.Municipality)
            .Include(u => u.Ward)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException("User not found.");

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        var isResident = roles.Contains(RoleNames.Resident) &&
                         !roles.Contains(RoleNames.Administrator) &&
                         !roles.Contains(RoleNames.MunicipalStaff) &&
                         !roles.Contains(RoleNames.MaintenanceWorker);

        var oldMunicipalityId = user.MunicipalityId;
        var oldMunicipalityName = user.Municipality?.Name ?? "Unassigned";
        var municipalityChanged = false;

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber?.Trim();
        user.ResidentialArea = request.ResidentialArea?.Trim();
        user.TownOrSuburb = request.TownOrSuburb?.Trim();

        if (isResident)
        {
            if (request.MunicipalityNotListed)
            {
                if (string.IsNullOrWhiteSpace(request.SuggestedMunicipalityName) || !request.SuggestedProvince.HasValue)
                {
                    throw new AppValidationException("Please provide the suggested municipality name and province.");
                }

                var normalized = MunicipalityService.NormalizeName(request.SuggestedMunicipalityName);
                var existingPending = await db.MunicipalitySuggestions
                    .AsNoTracking()
                    .AnyAsync(s =>
                        s.Province == request.SuggestedProvince.Value &&
                        s.NormalizedName == normalized &&
                        s.Status == MunicipalitySuggestionStatus.Pending, ct);

                if (!existingPending)
                {
                    db.MunicipalitySuggestions.Add(new MunicipalitySuggestion
                    {
                        SuggestedName = request.SuggestedMunicipalityName.Trim(),
                        NormalizedName = normalized,
                        Province = request.SuggestedProvince.Value,
                        MunicipalityType = request.SuggestedMunicipalityType,
                        SubmittedByUserId = user.Id,
                        Status = MunicipalitySuggestionStatus.Pending,
                        CreatedAtUtc = DateTime.UtcNow,
                        UpdatedAtUtc = DateTime.UtcNow
                    });
                }

                if (user.MunicipalityId != null)
                {
                    municipalityChanged = true;
                }

                user.MunicipalityId = null;
                user.Municipality = null;
                user.WardId = null;
                user.Ward = null;
                user.MunicipalityVerificationStatus = MunicipalityVerificationStatus.PendingVerification;
                user.RequiresMunicipalityReview = true;
            }
            else if (request.MunicipalityId.HasValue)
            {
                var newMunicipality = await db.Municipalities
                    .FirstOrDefaultAsync(m => m.Id == request.MunicipalityId.Value && m.IsActive && !m.IsArchived, ct)
                    ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

                if (newMunicipality.Type != MunicipalityType.Local)
                {
                    throw new AppValidationException("Residents must select a Local Municipality.");
                }

                Ward? newWard = null;
                if (request.WardId.HasValue)
                {
                    newWard = await db.Wards
                        .FirstOrDefaultAsync(w =>
                            w.Id == request.WardId.Value &&
                            w.MunicipalityId == newMunicipality.Id &&
                            w.IsActive, ct)
                        ?? throw new AppValidationException("Selected ward does not belong to the chosen municipality or is inactive.");
                }

                if (oldMunicipalityId != newMunicipality.Id)
                {
                    municipalityChanged = true;
                }

                user.MunicipalityId = newMunicipality.Id;
                user.Municipality = newMunicipality;
                user.WardId = newWard?.Id;
                user.Ward = newWard;
                user.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
                user.RequiresMunicipalityReview = false;
            }
            else if (request.WardId.HasValue && user.MunicipalityId.HasValue)
            {
                var ward = await db.Wards
                    .FirstOrDefaultAsync(w =>
                        w.Id == request.WardId.Value &&
                        w.MunicipalityId == user.MunicipalityId.Value &&
                        w.IsActive, ct)
                    ?? throw new AppValidationException("Selected ward does not belong to your current municipality or is inactive.");

                user.WardId = ward.Id;
                user.Ward = ward;
            }
        }
        else if (request.MunicipalityId.HasValue && request.MunicipalityId != user.MunicipalityId)
        {
            throw new ForbiddenAccessException("Only residents may change their own municipality via profile settings.");
        }

        user.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        if (municipalityChanged)
        {
            var newMunicipalityName = user.Municipality?.Name ?? "Pending Verification";
            await auditService.LogAsync(
                user.Id,
                user.Email,
                string.Join(",", roles),
                "ResidentMunicipalityChanged",
                nameof(User),
                user.Id.ToString(),
                $"Resident {user.Email} changed municipality from '{oldMunicipalityName}' ({oldMunicipalityId?.ToString() ?? "None"}) to '{newMunicipalityName}' ({user.MunicipalityId?.ToString() ?? "Pending"}). Historical reports preserved under original municipality.",
                ipAddress: null,
                ct: ct);
        }
        else
        {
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
        }

        return AuthService.MapUserProfile(user, roles);
    }

    public async Task<PagedResult<UserProfileDto>> GetUsersAsync(UserQueryFilter filter, Guid actorId, CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);
        var query = db.Users.AsNoTracking().AsQueryable();

        if (context.IsAdministrator)
        {
            if (filter.MunicipalityId.HasValue)
            {
                query = query.Where(u => u.MunicipalityId == filter.MunicipalityId.Value);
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
        }
        else if (context.IsMunicipalStaff)
        {
            var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);

            // Municipal Staff must ONLY view Maintenance Workers in their own municipality (never other Municipal Staff accounts)
            query = query.Where(u =>
                u.MunicipalityId == staffMunicipalityId &&
                u.UserRoles.Any(ur => ur.Role.Name == RoleNames.MaintenanceWorker));
        }
        else if (context.IsMaintenanceWorker)
        {
            if (!context.ActiveTeamId.HasValue || !context.MunicipalityId.HasValue)
            {
                return new PagedResult<UserProfileDto>
                {
                    Items = [],
                    PageNumber = Math.Max(1, filter.PageNumber),
                    PageSize = Math.Clamp(filter.PageSize, 1, 100),
                    TotalCount = 0
                };
            }

            // Maintenance Workers must ONLY see other active workers in their own active team
            var activeTeamId = context.ActiveTeamId.Value;
            var workerMunicipalityId = context.MunicipalityId.Value;
            query = query.Where(u =>
                u.MunicipalityId == workerMunicipalityId &&
                u.TeamMemberships.Any(m => m.TeamId == activeTeamId && m.IsActive));
        }
        else
        {
            throw new ForbiddenAccessException("You do not have permission to list user accounts.");
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            query = query.Where(u =>
                u.FullName.ToLower().Contains(term) ||
                u.Email.ToLower().Contains(term) ||
                (u.Department != null && u.Department.ToLower().Contains(term)) ||
                (u.ResidentialArea != null && u.ResidentialArea.ToLower().Contains(term)) ||
                (u.TownOrSuburb != null && u.TownOrSuburb.ToLower().Contains(term)));
        }

        if (filter.Status.HasValue)
        {
            query = query.Where(u => u.Status == filter.Status.Value);
        }

        var page = Math.Max(1, filter.PageNumber);
        var size = Math.Clamp(filter.PageSize, 1, 100);
        var total = await query.CountAsync(ct);

        var items = await ProjectUsersToDto(query
                .OrderByDescending(u => u.CreatedAtUtc)
                .Skip((page - 1) * size)
                .Take(size))
            .ToListAsync(ct);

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
        Guid actorId,
        string actorEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (!RoleNames.All.Contains(request.Role))
        {
            throw new AppValidationException($"Invalid role '{request.Role}'.");
        }

        var context = await accessControl.GetUserContextAsync(actorId, ct);
        Guid? targetMunicipalityId;
        Municipality? targetMunicipality = null;

        if (context.IsAdministrator)
        {
            if (request.Role == RoleNames.MaintenanceWorker)
            {
                throw new ForbiddenAccessException(
                    "Administrators cannot create Maintenance Worker accounts. Maintenance Workers must be created by Municipal Staff.");
            }

            if (request.Role == RoleNames.Resident)
            {
                throw new AppValidationException("Residents must register via the resident registration flow.");
            }

            if (request.Role == RoleNames.MunicipalStaff)
            {
                if (!request.MunicipalityId.HasValue)
                {
                    throw new AppValidationException("A Municipal Staff account must belong to a valid active municipality.");
                }

                targetMunicipality = await db.Municipalities
                    .FirstOrDefaultAsync(m => m.Id == request.MunicipalityId.Value && m.IsActive && !m.IsArchived, ct)
                    ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

                targetMunicipalityId = targetMunicipality.Id;
            }
            else
            {
                // Administrator is system-wide and does not belong to a specific municipality
                targetMunicipalityId = null;
            }
        }
        else if (context.IsMunicipalStaff)
        {
            var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);

            if (request.Role != RoleNames.MaintenanceWorker)
            {
                throw new ForbiddenAccessException(
                    "Municipal Staff can only create Maintenance Worker accounts within their own municipality.");
            }

            targetMunicipality = await db.Municipalities
                .FirstOrDefaultAsync(m => m.Id == staffMunicipalityId && m.IsActive && !m.IsArchived, ct)
                ?? throw new ForbiddenAccessException("Your municipality is not active.");

            if (targetMunicipality.Type != MunicipalityType.Local)
            {
                throw new AppValidationException("Maintenance Workers must belong to a Local Municipality.");
            }

            targetMunicipalityId = staffMunicipalityId;
        }
        else
        {
            throw new ForbiddenAccessException("You do not have permission to create user accounts.");
        }

        AuthService.ValidatePasswordStrength(request.Password);

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email.ToLower() == normalizedEmail, ct))
        {
            throw new ConflictException("An account with this email already exists.");
        }

        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == request.Role, ct)
            ?? throw new NotFoundException($"Role '{request.Role}' not found.");

        var now = DateTime.UtcNow;
        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = normalizedEmail,
            PhoneNumber = request.PhoneNumber?.Trim(),
            Department = request.Department?.Trim(),
            MunicipalityId = targetMunicipalityId,
            Municipality = targetMunicipality,
            MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified,
            RequiresMunicipalityReview = false,
            CreatedByUserId = actorId,
            PasswordHash = passwordHasher.HashPassword(request.Password),
            Status = AccountStatus.Active,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        user.UserRoles.Add(new UserRole { User = user, Role = role });
        user.NotificationPreference = new NotificationPreference { User = user };

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            request.Role == RoleNames.MaintenanceWorker ? "MaintenanceWorkerCreated" : "StaffAccountCreated",
            nameof(User),
            user.Id.ToString(),
            $"Created account {user.Email} with role {request.Role} (Municipality={targetMunicipality?.Name ?? "System-wide"}).",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, [role.Name]);
    }

    public async Task<UserProfileDto> AdminUpdateUserAsync(
        Guid targetUserId,
        AdminUpdateUserRequest request,
        Guid actorId,
        string actorEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        if (!RoleNames.All.Contains(request.Role))
        {
            throw new AppValidationException($"Invalid role '{request.Role}'.");
        }

        var context = await accessControl.GetUserContextAsync(actorId, ct);

        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(u => u.Municipality)
            .Include(u => u.Ward)
            .FirstOrDefaultAsync(u => u.Id == targetUserId, ct)
            ?? throw new NotFoundException("Target user not found.");

        var existingRoles = user.UserRoles.Select(ur => ur.Role.Name).ToList();
        var targetIsWorker = existingRoles.Contains(RoleNames.MaintenanceWorker);

        if (context.IsAdministrator)
        {
            if (targetIsWorker || request.Role == RoleNames.MaintenanceWorker)
            {
                throw new ForbiddenAccessException(
                    "Administrators have visibility only over Maintenance Workers and cannot manage worker accounts.");
            }

            if (targetUserId == actorId && request.Role != RoleNames.Administrator)
            {
                throw new AppValidationException("Administrators cannot remove their own Administrator role.");
            }

            if (targetUserId == actorId && request.Status != AccountStatus.Active)
            {
                throw new AppValidationException("Administrators cannot deactivate their own account.");
            }

            if (request.Role == RoleNames.MunicipalStaff)
            {
                var effectiveMunId = request.MunicipalityId ?? user.MunicipalityId;
                if (!effectiveMunId.HasValue)
                {
                    throw new AppValidationException("Municipal Staff accounts must be assigned to a valid active municipality.");
                }

                var municipality = await db.Municipalities
                    .FirstOrDefaultAsync(m => m.Id == effectiveMunId.Value && m.IsActive && !m.IsArchived, ct)
                    ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

                user.MunicipalityId = municipality.Id;
                user.Municipality = municipality;
                user.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
                user.RequiresMunicipalityReview = false;
            }
            else if (request.Role == RoleNames.Administrator)
            {
                user.MunicipalityId = null;
                user.Municipality = null;
                user.WardId = null;
                user.Ward = null;
                user.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
                user.RequiresMunicipalityReview = false;
            }
            else if (request.Role == RoleNames.Resident && request.MunicipalityId.HasValue)
            {
                var municipality = await db.Municipalities
                    .FirstOrDefaultAsync(m => m.Id == request.MunicipalityId.Value && m.IsActive && !m.IsArchived, ct)
                    ?? throw new AppValidationException("Selected municipality does not exist or is inactive.");

                user.MunicipalityId = municipality.Id;
                user.Municipality = municipality;
                user.MunicipalityVerificationStatus = MunicipalityVerificationStatus.Verified;
                user.RequiresMunicipalityReview = false;

                if (request.WardId.HasValue)
                {
                    var ward = await db.Wards
                        .FirstOrDefaultAsync(w => w.Id == request.WardId.Value && w.MunicipalityId == municipality.Id && w.IsActive, ct)
                        ?? throw new AppValidationException("Selected ward does not belong to the chosen municipality.");

                    user.WardId = ward.Id;
                    user.Ward = ward;
                }
            }
        }
        else if (context.IsMunicipalStaff)
        {
            var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);

            if (!targetIsWorker || user.MunicipalityId != staffMunicipalityId)
            {
                throw new ForbiddenAccessException(
                    "Municipal Staff can only update Maintenance Workers belonging to their own municipality.");
            }

            if (request.Role != RoleNames.MaintenanceWorker)
            {
                throw new ForbiddenAccessException("Municipal Staff cannot change a Maintenance Worker's role.");
            }
        }
        else
        {
            throw new ForbiddenAccessException("You do not have permission to update user accounts.");
        }

        var role = await db.Roles.FirstOrDefaultAsync(r => r.Name == request.Role, ct)
            ?? throw new NotFoundException($"Role '{request.Role}' not found.");

        user.FullName = request.FullName.Trim();
        user.PhoneNumber = request.PhoneNumber?.Trim();
        user.ResidentialArea = request.ResidentialArea?.Trim();
        user.TownOrSuburb = request.TownOrSuburb?.Trim() ?? user.TownOrSuburb;
        user.Department = request.Department?.Trim();
        user.Status = request.Status;
        user.UpdatedAtUtc = DateTime.UtcNow;

        if (!existingRoles.Contains(role.Name) || existingRoles.Count != 1)
        {
            db.UserRoles.RemoveRange(user.UserRoles);
            user.UserRoles.Clear();
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, Role = role });
        }

        await db.SaveChangesAsync(ct);

        if (user.Status != AccountStatus.Active)
        {
            await AuthService.RevokeAllUserRefreshTokensAsync(db, user.Id, ct);
        }

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            "UserAccountUpdated",
            nameof(User),
            user.Id.ToString(),
            $"Updated user {user.Email}: Role={request.Role}, Status={request.Status}, Municipality={user.Municipality?.Name ?? "System-wide"}.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, [role.Name]);
    }

    public async Task<UserProfileDto> SetAccountStatusAsync(
        Guid targetUserId,
        AccountStatus status,
        Guid actorId,
        string actorEmail,
        string? ipAddress,
        CancellationToken ct = default)
    {
        var context = await accessControl.GetUserContextAsync(actorId, ct);

        if (targetUserId == actorId && status != AccountStatus.Active)
        {
            throw new AppValidationException("You cannot deactivate your own account.");
        }

        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .Include(u => u.Municipality)
            .Include(u => u.Ward)
            .FirstOrDefaultAsync(u => u.Id == targetUserId, ct)
            ?? throw new NotFoundException("User not found.");

        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        var targetIsWorker = roles.Contains(RoleNames.MaintenanceWorker);

        if (context.IsAdministrator)
        {
            if (targetIsWorker)
            {
                throw new ForbiddenAccessException(
                    "Administrators cannot deactivate or modify Maintenance Workers. Worker management belongs to Municipal Staff.");
            }
        }
        else if (context.IsMunicipalStaff)
        {
            var staffMunicipalityId = accessControl.RequireMunicipalStaffMunicipality(context);
            if (!targetIsWorker || user.MunicipalityId != staffMunicipalityId)
            {
                throw new ForbiddenAccessException(
                    "Municipal Staff can only change status for Maintenance Workers in their own municipality.");
            }
        }
        else
        {
            throw new ForbiddenAccessException("You do not have permission to change account status.");
        }

        user.Status = status;
        user.UpdatedAtUtc = DateTime.UtcNow;

        if (status == AccountStatus.Active)
        {
            user.FailedLoginAttempts = 0;
            user.LockoutEndUtc = null;
        }

        await db.SaveChangesAsync(ct);

        if (status != AccountStatus.Active)
        {
            await AuthService.RevokeAllUserRefreshTokensAsync(db, user.Id, ct);
        }

        await auditService.LogAsync(
            actorId,
            actorEmail,
            context.PrimaryRole,
            "AccountStatusChanged",
            nameof(User),
            user.Id.ToString(),
            $"Changed status of {user.Email} to {status}.",
            ipAddress: null,
            ct: ct);

        return AuthService.MapUserProfile(user, roles);
    }

    private static IQueryable<UserProfileDto> ProjectUsersToDto(IQueryable<User> query) =>
        query.Select(u => new UserProfileDto(
            u.Id,
            u.FullName,
            u.Email,
            u.PhoneNumber,
            u.ResidentialArea,
            u.TownOrSuburb,
            u.Department,
            u.Status,
            u.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList(),
            u.MunicipalityId,
            u.Municipality != null ? u.Municipality.Name : null,
            u.Municipality != null ? u.Municipality.OfficialCode : null,
            u.Municipality != null ? u.Municipality.Province : null,
            u.WardId,
            u.Ward != null ? u.Ward.Name : null,
            u.MunicipalityVerificationStatus,
            u.RequiresMunicipalityReview,
            u.CreatedAtUtc,
            u.LastLoginAtUtc));
}
