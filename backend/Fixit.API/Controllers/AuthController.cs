using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/auth")]
[EnableRateLimiting("auth")]
public class AuthController(IAuthService authService) : ControllerBase
{
    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var result = await authService.RegisterAsync(request, this.GetClientIp(), ct);
        return StatusCode(StatusCodes.Status201Created, ApiResponse<AuthResponseDto>.Ok(result, "Registration successful."));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var result = await authService.LoginAsync(request, this.GetClientIp(), ct);
        return Ok(ApiResponse<AuthResponseDto>.Ok(result, "Login successful."));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<AuthResponseDto>>> Refresh([FromBody] RefreshTokenRequest request, CancellationToken ct)
    {
        var result = await authService.RefreshTokenAsync(request, this.GetClientIp(), ct);
        return Ok(ApiResponse<AuthResponseDto>.Ok(result, "Session refreshed."));
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object?>>> Logout([FromBody] RefreshTokenRequest? request, CancellationToken ct)
    {
        await authService.LogoutAsync(this.GetCurrentUserId(), request?.RefreshToken, this.GetClientIp(), ct);
        return Ok(ApiResponse<object?>.Ok(null, "Logged out successfully."));
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<object>>> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken ct)
    {
        var tokenInfo = await authService.RequestPasswordResetAsync(request, this.GetClientIp(), ct);
        return Ok(ApiResponse<object>.Ok(
            new { ResetCodeDemoHint = tokenInfo },
            "If an active account matches that email, a password reset code has been generated."));
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<object?>>> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        await authService.ResetPasswordAsync(request, this.GetClientIp(), ct);
        return Ok(ApiResponse<object?>.Ok(null, "Password has been reset successfully. You may now log in."));
    }

    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<object?>>> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        await authService.ChangePasswordAsync(this.GetCurrentUserId(), request, this.GetClientIp(), ct);
        return Ok(ApiResponse<object?>.Ok(null, "Password updated successfully."));
    }
}

