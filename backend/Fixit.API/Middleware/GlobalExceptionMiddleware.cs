using System.Net;
using System.Text.Json;
using Fixit.Applications.Exceptions;
using Fixit.Shared.Common;
using Microsoft.EntityFrameworkCore;

namespace Fixit.API.Middleware;

public class GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task InvokeAsync(HttpContext context)
    {
        context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
        context.Response.Headers.TryAdd("X-Frame-Options", "DENY");
        context.Response.Headers.TryAdd("Referrer-Policy", "strict-origin-when-cross-origin");

        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, message, errors) = exception switch
        {
            AppValidationException valEx => (HttpStatusCode.BadRequest, valEx.Message, valEx.Errors),
            UnauthorizedAppException unauthEx => (HttpStatusCode.Unauthorized, unauthEx.Message, null),
            ForbiddenAccessException forbidEx => (HttpStatusCode.Forbidden, forbidEx.Message, null),
            NotFoundException notFoundEx => (HttpStatusCode.NotFound, notFoundEx.Message, null),
            ConflictException conflictEx => (HttpStatusCode.Conflict, conflictEx.Message, null),
            BadHttpRequestException badReqEx when badReqEx.StatusCode == StatusCodes.Status413PayloadTooLarge => (
                HttpStatusCode.RequestEntityTooLarge,
                "Upload request exceeds the maximum allowed request size.",
                null),
            BadHttpRequestException badReqEx => (
                (HttpStatusCode)badReqEx.StatusCode,
                badReqEx.Message,
                null),
            DbUpdateConcurrencyException => (
                HttpStatusCode.Conflict,
                "The record was modified by another user. Please refresh and try again.",
                null),
            _ => (
                HttpStatusCode.InternalServerError,
                "An unexpected server error occurred while processing your request.",
                null)
        };

        if (statusCode == HttpStatusCode.InternalServerError)
        {
            logger.LogError(exception, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);
        }
        else
        {
            logger.LogWarning("Handled domain exception ({StatusCode}) on {Method} {Path}: {Message}",
                (int)statusCode, context.Request.Method, context.Request.Path, exception.Message);
        }

        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)statusCode;

        var payload = ApiResponse<object>.Fail(message, errors);
        await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOptions));
    }
}

