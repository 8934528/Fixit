using System.Security.Claims;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

public static class ControllerExtensions
{
    public static Guid GetCurrentUserId(this ControllerBase controller)
    {
        var claim = controller.User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? controller.User.FindFirstValue("sub");

        if (Guid.TryParse(claim, out var userId))
        {
            return userId;
        }

        throw new UnauthorizedAppException("Authenticated user identifier is missing or invalid.");
    }

    public static string GetCurrentUserEmail(this ControllerBase controller) =>
        controller.User.FindFirstValue(ClaimTypes.Email) ?? "unknown@fixit.local";

    public static IReadOnlyList<string> GetCurrentUserRoles(this ControllerBase controller) =>
        controller.User.FindAll(ClaimTypes.Role).Select(c => c.Value).Distinct().ToList();

    public static string? GetClientIp(this ControllerBase controller) =>
        controller.HttpContext.Connection.RemoteIpAddress?.ToString();

    public static List<UploadedFileDescriptor> ToFileDescriptors(this IFormFileCollection? files)
    {
        if (files is null || files.Count == 0)
        {
            return [];
        }

        return files.Select(f => new UploadedFileDescriptor(
            f.FileName,
            f.ContentType,
            f.Length,
            f.OpenReadStream())).ToList();
    }
}

