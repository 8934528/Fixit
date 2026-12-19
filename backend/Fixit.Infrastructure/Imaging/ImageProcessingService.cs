using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Shared.Common;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Formats.Png;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.Processing;

namespace Fixit.Infrastructure.Imaging;

public class ImageProcessingService : IImageProcessingService
{
    private const int MaxImageDimension = 1920;
    private const int ThumbnailMaxDimension = 400;
    private const int MaxInputDimension = 10000;
    private const long MaxInputPixels = 40_000_000;
    private const int JpegQuality = 82;
    private const int WebpQuality = 82;
    private const int ThumbnailWebpQuality = 75;

    public async Task<ProcessedImageResult> ProcessImageAsync(
        UploadedFileDescriptor file,
        CancellationToken ct = default)
    {
        if (file is null || file.ContentStream is null)
        {
            throw new AppValidationException("Uploaded image file cannot be empty.");
        }

        if (file.Length > AppConstants.MaxPhotoFileSizeBytes)
        {
            throw new AppValidationException("Each image file must not exceed 5 MB.");
        }

        var rawBytes = await ReadBoundedBytesAsync(file.ContentStream, AppConstants.MaxPhotoFileSizeBytes, ct);
        if (rawBytes.Length == 0)
        {
            throw new AppValidationException("Uploaded image file cannot be empty.");
        }

        var magicMime = DetectImageMimeType(rawBytes);
        if (magicMime is null)
        {
            throw new AppValidationException(
                "File content validation failed. Only valid JPEG, PNG, or WEBP images are accepted.");
        }

        ImageInfo imageInfo;
        try
        {
            await using var identifyStream = new MemoryStream(rawBytes, writable: false);
            imageInfo = await Image.IdentifyAsync(identifyStream, ct)
                ?? throw new AppValidationException("Unable to decode image content. Only valid JPEG, PNG, or WEBP images are accepted.");
        }
        catch (AppValidationException)
        {
            throw;
        }
        catch (Exception)
        {
            throw new AppValidationException("Image file is corrupted or in an unsupported format. Permitted formats: JPEG, PNG, WEBP.");
        }

        var format = imageInfo.Metadata.DecodedImageFormat;
        var validatedMime = ResolveAllowedMimeType(format);
        if (validatedMime is null || !string.Equals(validatedMime, magicMime, StringComparison.OrdinalIgnoreCase))
        {
            throw new AppValidationException(
                "Unsupported image format detected. Permitted formats: JPEG, PNG, WEBP.");
        }

        if (imageInfo.Width <= 0 || imageInfo.Height <= 0 ||
            imageInfo.Width > MaxInputDimension || imageInfo.Height > MaxInputDimension ||
            (long)imageInfo.Width * imageInfo.Height > MaxInputPixels)
        {
            throw new AppValidationException(
                $"Image dimensions ({imageInfo.Width}x{imageInfo.Height}) exceed allowed safety limits.");
        }

        using var decodeStream = new MemoryStream(rawBytes, writable: false);
        using Image image = await LoadImageSafelyAsync(decodeStream, ct);

        // Apply EXIF orientation before stripping metadata
        image.Mutate(ctx => ctx.AutoOrient());

        // Strip unnecessary/identifying metadata (EXIF, GPS, IPTC, XMP, text chunks)
        StripMetadata(image);

        // Resize large photographs while preserving aspect ratio (never upscale)
        if (image.Width > MaxImageDimension || image.Height > MaxImageDimension)
        {
            image.Mutate(ctx => ctx.Resize(new ResizeOptions
            {
                Mode = ResizeMode.Max,
                Size = new Size(MaxImageDimension, MaxImageDimension),
                Sampler = KnownResamplers.Lanczos3
            }));
        }

        // Re-encode full optimised photograph
        var encodedBytes = await EncodeImageAsync(image, validatedMime, ct);

        // Generate compact thumbnail for fast gallery previews
        if (image.Width > ThumbnailMaxDimension || image.Height > ThumbnailMaxDimension)
        {
            image.Mutate(ctx => ctx.Resize(new ResizeOptions
            {
                Mode = ResizeMode.Max,
                Size = new Size(ThumbnailMaxDimension, ThumbnailMaxDimension),
                Sampler = KnownResamplers.Lanczos3
            }));
        }

        var thumbnailBytes = await EncodeThumbnailAsync(image, ct);
        var sanitizedFileName = SanitizeFileName(file.OriginalFileName, validatedMime);

        return new ProcessedImageResult(
            encodedBytes,
            validatedMime,
            encodedBytes.LongLength,
            thumbnailBytes,
            "image/webp",
            sanitizedFileName);
    }

    private static async Task<byte[]> ReadBoundedBytesAsync(Stream stream, long maxBytes, CancellationToken ct)
    {
        if (stream.CanSeek)
        {
            stream.Position = 0;
            if (stream.Length > maxBytes)
            {
                throw new AppValidationException("Each image file must not exceed 5 MB.");
            }
        }

        var initialCapacity = stream.CanSeek && stream.Length > 0
            ? (int)Math.Min(stream.Length, maxBytes)
            : 65536;

        using var buffer = new MemoryStream(initialCapacity);
        var chunk = new byte[81920];
        long totalRead = 0;

        while (true)
        {
            var bytesRead = await stream.ReadAsync(chunk.AsMemory(0, chunk.Length), ct);
            if (bytesRead == 0)
            {
                break;
            }

            totalRead += bytesRead;
            if (totalRead > maxBytes)
            {
                throw new AppValidationException("Each image file must not exceed 5 MB.");
            }

            buffer.Write(chunk, 0, bytesRead);
        }

        return buffer.ToArray();
    }

    private static async Task<Image> LoadImageSafelyAsync(Stream stream, CancellationToken ct)
    {
        try
        {
            return await Image.LoadAsync(stream, ct);
        }
        catch (Exception)
        {
            throw new AppValidationException("Image file could not be decoded. Only valid JPEG, PNG, or WEBP images are accepted.");
        }
    }

    private static void StripMetadata(Image image)
    {
        image.Metadata.ExifProfile = null;
        image.Metadata.IptcProfile = null;
        image.Metadata.XmpProfile = null;
        image.Metadata.CicpProfile = null;

        var pngMetadata = image.Metadata.GetPngMetadata();
        pngMetadata.TextData.Clear();
    }

    private static async Task<byte[]> EncodeImageAsync(Image image, string mimeType, CancellationToken ct)
    {
        using var output = new MemoryStream();
        switch (mimeType)
        {
            case "image/jpeg":
                await image.SaveAsJpegAsync(output, new JpegEncoder
                {
                    Quality = JpegQuality,
                    SkipMetadata = true
                }, ct);
                break;
            case "image/png":
                await image.SaveAsPngAsync(output, new PngEncoder
                {
                    CompressionLevel = PngCompressionLevel.BestCompression,
                    SkipMetadata = true
                }, ct);
                break;
            case "image/webp":
                await image.SaveAsWebpAsync(output, new WebpEncoder
                {
                    Quality = WebpQuality,
                    FileFormat = WebpFileFormatType.Lossy,
                    SkipMetadata = true
                }, ct);
                break;
            default:
                throw new AppValidationException("Unsupported image format.");
        }

        return output.ToArray();
    }

    private static async Task<byte[]> EncodeThumbnailAsync(Image image, CancellationToken ct)
    {
        using var output = new MemoryStream();
        await image.SaveAsWebpAsync(output, new WebpEncoder
        {
            Quality = ThumbnailWebpQuality,
            FileFormat = WebpFileFormatType.Lossy,
            SkipMetadata = true
        }, ct);
        return output.ToArray();
    }

    private static string? ResolveAllowedMimeType(IImageFormat? format)
    {
        if (format is null)
        {
            return null;
        }

        if (format == JpegFormat.Instance)
        {
            return "image/jpeg";
        }

        if (format == PngFormat.Instance)
        {
            return "image/png";
        }

        if (format == WebpFormat.Instance)
        {
            return "image/webp";
        }

        return null;
    }

    private static string? DetectImageMimeType(byte[] header)
    {
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
        {
            return "image/jpeg";
        }

        if (header.Length >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
        {
            return "image/png";
        }

        if (header.Length >= 12 &&
            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
        {
            return "image/webp";
        }

        return null;
    }

    private static string SanitizeFileName(string? originalFileName, string validatedMime)
    {
        var ext = validatedMime switch
        {
            "image/jpeg" => ".jpg",
            "image/png" => ".png",
            "image/webp" => ".webp",
            _ => ".jpg"
        };

        var baseName = Path.GetFileNameWithoutExtension(originalFileName ?? string.Empty).Trim();
        var invalidChars = Path.GetInvalidFileNameChars();
        var cleaned = new string(baseName.Where(c => !invalidChars.Contains(c) && !char.IsControl(c)).ToArray()).Trim();

        if (string.IsNullOrWhiteSpace(cleaned))
        {
            cleaned = "photo";
        }

        if (cleaned.Length > 100)
        {
            cleaned = cleaned[..100];
        }

        return $"{cleaned}{ext}";
    }
}
