using Fixit.Mobile.Models;

namespace Fixit.Mobile.Validators;

public static class ReportFormValidator
{
    private static readonly string[] AllowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];
    private const long MaxPhotoBytes = 5 * 1024 * 1024;
    private const int MaxPhotosCount = 5;

    public static List<string> ValidateSubmission(
        string title,
        Guid categoryId,
        string description,
        decimal? latitude,
        decimal? longitude,
        string addressDescription,
        IReadOnlyList<SelectedPhotoFile> photos)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(title) || title.Trim().Length < 5)
        {
            errors.Add("Report title is required and must be at least 5 characters.");
        }

        if (categoryId == Guid.Empty)
        {
            errors.Add("Please select a report category.");
        }

        if (string.IsNullOrWhiteSpace(description) || description.Trim().Length < 10)
        {
            errors.Add("Problem description is required and must be at least 10 characters.");
        }

        if (!latitude.HasValue || !longitude.HasValue)
        {
            errors.Add("Please click Use My GPS or tap the map to select the issue location.");
        }
        else if (latitude.Value is < -90m or > 90m || longitude.Value is < -180m or > 180m)
        {
            errors.Add("GPS coordinates are out of valid geographical bounds.");
        }

        if (string.IsNullOrWhiteSpace(addressDescription))
        {
            errors.Add("Location or street address description is required.");
        }

        if (photos.Count > MaxPhotosCount)
        {
            errors.Add($"A maximum of {MaxPhotosCount} photographs may be attached.");
        }

        foreach (var photo in photos)
        {
            var ext = Path.GetExtension(photo.FileName).ToLowerInvariant();
            if (!AllowedExtensions.Contains(ext))
            {
                errors.Add($"File '{photo.FileName}' has an unsupported format. Allowed: JPG, PNG, WEBP.");
            }

            if (photo.SizeBytes > MaxPhotoBytes)
            {
                errors.Add($"File '{photo.FileName}' exceeds the 5 MB file size limit.");
            }
        }

        return errors;
    }
}

