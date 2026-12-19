using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/users")]
[Authorize]
public class UsersController(IUserService userService) : ControllerBase
{
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> GetMyProfile(CancellationToken ct)
    {
        var profile = await userService.GetProfileAsync(this.GetCurrentUserId(), ct);
        return Ok(ApiResponse<UserProfileDto>.Ok(profile));
    }

    [HttpPut("me")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> UpdateMyProfile([FromBody] UpdateProfileRequest request, CancellationToken ct)
    {
        var profile = await userService.UpdateProfileAsync(this.GetCurrentUserId(), request, this.GetClientIp(), ct);
        return Ok(ApiResponse<UserProfileDto>.Ok(profile, "Profile updated successfully."));
    }

    [HttpGet]
    [Authorize(Policy = "WorkerOrStaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<PagedResult<UserProfileDto>>>> GetUsers(
        [FromQuery] string? search,
        [FromQuery] string? role,
        [FromQuery] AccountStatus? status,
        [FromQuery] Guid? municipalityId,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken ct = default)
    {
        var result = await userService.GetUsersAsync(
            new UserQueryFilter(search, role, status, municipalityId, pageNumber, pageSize),
            this.GetCurrentUserId(),
            ct);
        return Ok(ApiResponse<PagedResult<UserProfileDto>>.Ok(result));
    }

    [HttpPost]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> CreateStaffUser([FromBody] CreateStaffUserRequest request, CancellationToken ct)
    {
        var created = await userService.CreateStaffUserAsync(
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetClientIp(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<UserProfileDto>.Ok(created, "User account created."));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> AdminUpdateUser(
        Guid id,
        [FromBody] AdminUpdateUserRequest request,
        CancellationToken ct)
    {
        var updated = await userService.AdminUpdateUserAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetClientIp(),
            ct);

        return Ok(ApiResponse<UserProfileDto>.Ok(updated, "User account updated."));
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<UserProfileDto>>> SetAccountStatus(
        Guid id,
        [FromQuery] AccountStatus status,
        CancellationToken ct)
    {
        var updated = await userService.SetAccountStatusAsync(
            id,
            status,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetClientIp(),
            ct);

        return Ok(ApiResponse<UserProfileDto>.Ok(updated, $"Account status changed to {status}."));
    }
}

