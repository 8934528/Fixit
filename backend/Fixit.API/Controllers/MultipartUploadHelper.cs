using System.Text;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace Fixit.API.Controllers;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class DisableFormValueModelBindingAttribute : Attribute, IResourceFilter
{
    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var factories = context.ValueProviderFactories;
        factories.RemoveType<FormValueProviderFactory>();
        factories.RemoveType<FormFileValueProviderFactory>();
        factories.RemoveType<JQueryFormValueProviderFactory>();
    }

    public void OnResourceExecuted(ResourceExecutedContext context)
    {
    }
}

public sealed class BoundedMultipartUploadResult : IDisposable
{
    public Dictionary<string, string> Fields { get; } = new(StringComparer.OrdinalIgnoreCase);
    public List<UploadedFileDescriptor> Files { get; } = [];

    public string? GetField(string key) =>
        Fields.TryGetValue(key, out var val) ? val : null;

    public void Dispose()
    {
        foreach (var file in Files)
        {
            file.ContentStream.Dispose();
        }
    }
}

public static class MultipartUploadHelper
{
    private const int BoundaryLengthLimit = 128;
    private const int MaxFormFieldCount = 50;
    private const int MaxFormFieldValueBytes = 16 * 1024;

    public static async Task<BoundedMultipartUploadResult> ReadBoundedMultipartAsync(
        HttpRequest request,
        int maxFiles,
        long maxFileSizeBytes,
        CancellationToken ct = default)
    {
        if (!MediaTypeHeaderValue.TryParse(request.ContentType, out var mediaType) ||
            !mediaType.MediaType.Equals("multipart/form-data", StringComparison.OrdinalIgnoreCase))
        {
            throw new AppValidationException("Request Content-Type must be multipart/form-data.");
        }

        var boundary = HeaderUtilities.RemoveQuotes(mediaType.Boundary).Value;
        if (string.IsNullOrWhiteSpace(boundary) || boundary.Length > BoundaryLengthLimit)
        {
            throw new AppValidationException("Invalid or missing multipart boundary.");
        }

        var reader = new MultipartReader(boundary, request.Body);
        var result = new BoundedMultipartUploadResult();

        try
        {
            MultipartSection? section;
            while ((section = await reader.ReadNextSectionAsync(ct)) is not null)
            {
                if (!ContentDispositionHeaderValue.TryParse(section.ContentDisposition, out var contentDisposition))
                {
                    continue;
                }

                var fieldName = HeaderUtilities.RemoveQuotes(contentDisposition.Name).Value ?? string.Empty;
                var fileName = HeaderUtilities.RemoveQuotes(contentDisposition.FileNameStar).Value
                               ?? HeaderUtilities.RemoveQuotes(contentDisposition.FileName).Value;

                if (!string.IsNullOrEmpty(fileName))
                {
                    if (result.Files.Count >= maxFiles)
                    {
                        throw new AppValidationException($"A maximum of {maxFiles} photographs may be uploaded at once.");
                    }

                    var memStream = new MemoryStream();
                    try
                    {
                        var buffer = new byte[81920];
                        long totalRead = 0;
                        int bytesRead;
                        while ((bytesRead = await section.Body.ReadAsync(buffer.AsMemory(0, buffer.Length), ct)) > 0)
                        {
                            totalRead += bytesRead;
                            if (totalRead > maxFileSizeBytes)
                            {
                                throw new AppValidationException("Each image file must not exceed 5 MB.");
                            }

                            memStream.Write(buffer, 0, bytesRead);
                        }

                        memStream.Position = 0;
                        result.Files.Add(new UploadedFileDescriptor(
                            fileName,
                            section.ContentType ?? "application/octet-stream",
                            memStream.Length,
                            memStream));
                    }
                    catch
                    {
                        memStream.Dispose();
                        throw;
                    }
                }
                else if (!string.IsNullOrWhiteSpace(fieldName))
                {
                    if (result.Fields.Count >= MaxFormFieldCount)
                    {
                        throw new AppValidationException("Too many form fields in multipart request.");
                    }

                    var value = await ReadBoundedStringAsync(section.Body, MaxFormFieldValueBytes, ct);
                    result.Fields[fieldName] = value;
                }
            }

            return result;
        }
        catch
        {
            result.Dispose();
            throw;
        }
    }

    private static async Task<string> ReadBoundedStringAsync(Stream body, int maxBytes, CancellationToken ct)
    {
        using var ms = new MemoryStream();
        var buffer = new byte[4096];
        var total = 0;
        int read;
        while ((read = await body.ReadAsync(buffer.AsMemory(0, buffer.Length), ct)) > 0)
        {
            total += read;
            if (total > maxBytes)
            {
                throw new AppValidationException("Form field value exceeds maximum allowed size.");
            }

            ms.Write(buffer, 0, read);
        }

        return Encoding.UTF8.GetString(ms.ToArray());
    }
}
