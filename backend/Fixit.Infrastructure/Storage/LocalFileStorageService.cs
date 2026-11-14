using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Shared.Common;

namespace Fixit.Infrastructure.Storage;

public class StorageSettings
{
    public string RootPath { get; init; } = string.Empty;
}

public class LocalFileStorageService(StorageSettings settings) : IFileStorageService
{
    public async Task<(string StoredFileName, string RelativePath, string ValidatedContentType)> SaveVerifiedImageAsync(
        UploadedFileDescriptor file,
        string subDirectory,
        CancellationToken ct = default)
    {
        if (file.Length <= 0)
        {
            throw new AppValidationException("Uploaded image file cannot be empty.");
        }

        if (file.Length > AppConstants.MaxPhotoFileSizeBytes)
        {
            throw new AppValidationException("Each image file must not exceed 5 MB.");
        }

        var extension = Path.GetExtension(file.OriginalFileName).ToLowerInvariant();
        if (!AppConstants.AllowedImageExtensions.Contains(extension))
        {
            throw new AppValidationException($"File extension '{extension}' is not allowed. Permitted formats: JPEG, PNG, WEBP.");
        }

        // Inspect binary magic bytes to verify genuine image content
        var header = new byte[12];
        if (file.ContentStream.CanSeek)
        {
            file.ContentStream.Position = 0;
        }

        var bytesRead = await file.ContentStream.ReadAsync(header.AsMemory(0, header.Length), ct);
        if (file.ContentStream.CanSeek)
        {
            file.ContentStream.Position = 0;
        }

        var detectedMime = DetectImageMimeType(header, bytesRead);
        if (detectedMime is null)
        {
            throw new AppValidationException("File content validation failed. Only valid JPEG, PNG, or WEBP images are accepted.");
        }

        var safeSubDir = string.Join("_", subDirectory.Split(Path.GetInvalidFileNameChars(), StringSplitOptions.RemoveEmptyEntries));
        var targetDirectory = Path.GetFullPath(Path.Combine(settings.RootPath, safeSubDir));
        var normalizedRoot = Path.GetFullPath(settings.RootPath);

        if (!targetDirectory.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase))
        {
            throw new AppValidationException("Invalid storage directory path.");
        }

        Directory.CreateDirectory(targetDirectory);

        var normalizedExt = detectedMime switch
        {
            "image/jpeg" => ".jpg",
            "image/png" => ".png",
            "image/webp" => ".webp",
            _ => ".jpg"
        };

        var storedFileName = $"{Guid.NewGuid():N}{normalizedExt}";
        var fullFilePath = Path.GetFullPath(Path.Combine(targetDirectory, storedFileName));

        if (!fullFilePath.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase))
        {
            throw new AppValidationException("Path traversal detected.");
        }

        await using var outStream = new FileStream(fullFilePath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await file.ContentStream.CopyToAsync(outStream, ct);

        var relativePath = Path.Combine(safeSubDir, storedFileName).Replace('\\', '/');
        return (storedFileName, relativePath, detectedMime);
    }

    public Task<(Stream Stream, string ContentType, string FileName)> OpenReadAsync(
        string relativePath,
        string contentType,
        string downloadName,
        CancellationToken ct = default)
    {
        var normalizedRoot = Path.GetFullPath(settings.RootPath);
        var sanitizedRelative = relativePath.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var fullFilePath = Path.GetFullPath(Path.Combine(normalizedRoot, sanitizedRelative));

        if (!fullFilePath.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase))
        {
            throw new ForbiddenAccessException("Invalid file access path.");
        }

        if (!File.Exists(fullFilePath))
        {
            throw new NotFoundException("Requested photograph file could not be found in storage.");
        }

        Stream stream = new FileStream(fullFilePath, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, useAsync: true);
        return Task.FromResult((stream, contentType, downloadName));
    }

    private static string? DetectImageMimeType(byte[] header, int length)
    {
        if (length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
        {
            return "image/jpeg";
        }

        if (length >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
        {
            return "image/png";
        }

        if (length >= 12 &&
            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
        {
            return "image/webp";
        }

        return null;
    }
}

