using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Fixit.Mobile.DTOs;
using Fixit.Mobile.Models;

namespace Fixit.Mobile.Services;

public class MobileToastService
{
    public event Action<string, string, bool>? OnToast;

    public void ShowSuccess(string title, string message) => OnToast?.Invoke(title, message, false);
    public void ShowError(string title, string message) => OnToast?.Invoke(title, message, true);
}

public class OfflineDraftService
{
    private const string DraftsPrefKey = "fixit_offline_report_drafts";

    public List<OfflineReportDraft> GetDrafts()
    {
        var raw = Preferences.Default.Get(DraftsPrefKey, string.Empty);
        if (string.IsNullOrWhiteSpace(raw))
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<List<OfflineReportDraft>>(raw) ?? [];
        }
        catch
        {
            return [];
        }
    }

    public void SaveDraft(OfflineReportDraft draft)
    {
        var drafts = GetDrafts();
        drafts.RemoveAll(d => d.DraftId == draft.DraftId);
        drafts.Insert(0, draft);
        Preferences.Default.Set(DraftsPrefKey, JsonSerializer.Serialize(drafts));
    }

    public void DeleteDraft(string draftId)
    {
        var drafts = GetDrafts();
        drafts.RemoveAll(d => d.DraftId == draftId);
        Preferences.Default.Set(DraftsPrefKey, JsonSerializer.Serialize(drafts));
    }
}

public class DeviceCapabilitiesService
{
    public async Task<(bool Success, decimal Latitude, decimal Longitude, string Message)> CaptureCurrentLocationAsync()
    {
        try
        {
            var status = await Permissions.CheckStatusAsync<Permissions.LocationWhenInUse>();
            if (status != PermissionStatus.Granted)
            {
                status = await Permissions.RequestAsync<Permissions.LocationWhenInUse>();
            }

            if (status != PermissionStatus.Granted)
            {
                return (false, -26.195246m, 28.034088m, "GPS permission was denied. You can retry or enter location details manually.");
            }

            var request = new GeolocationRequest(GeolocationAccuracy.Medium, TimeSpan.FromSeconds(10));
            var location = await Geolocation.Default.GetLocationAsync(request)
                           ?? await Geolocation.Default.GetLastKnownLocationAsync();

            if (location is null)
            {
                return (false, -26.195246m, 28.034088m, "Unable to acquire GPS fix. Please verify device location services or enter coordinates manually.");
            }

            return (
                true,
                Math.Round((decimal)location.Latitude, 6),
                Math.Round((decimal)location.Longitude, 6),
                "GPS coordinates captured from device sensor."
            );
        }
        catch (Exception ex)
        {
            return (false, -26.195246m, 28.034088m, $"Location sensor unavailable ({ex.Message}). Please provide manual coordinates.");
        }
    }

    public async Task<SelectedPhotoFile?> CaptureCameraPhotoAsync()
    {
        if (!MediaPicker.Default.IsCaptureSupported)
        {
            return null;
        }

        var result = await MediaPicker.Default.CapturePhotoAsync();
        return await ReadFileResultAsync(result);
    }

    public async Task<SelectedPhotoFile?> PickGalleryPhotoAsync()
    {
        var results = await MediaPicker.Default.PickPhotosAsync();
        return await ReadFileResultAsync(results?.FirstOrDefault());
    }

    private const long MaxPhotoBytes = 5 * 1024 * 1024;

    private static async Task<SelectedPhotoFile?> ReadFileResultAsync(FileResult? fileResult)
    {
        if (fileResult is null)
        {
            return null;
        }

        await using var stream = await fileResult.OpenReadAsync();
        using var ms = new MemoryStream();
        var buffer = new byte[65536];
        long totalRead = 0;
        int bytesRead;
        while ((bytesRead = await stream.ReadAsync(buffer.AsMemory(0, buffer.Length))) > 0)
        {
            totalRead += bytesRead;
            if (totalRead > MaxPhotoBytes)
            {
                throw new InvalidOperationException($"Selected photograph '{fileResult.FileName}' exceeds the 5 MB limit.");
            }
            ms.Write(buffer, 0, bytesRead);
        }

        var ext = Path.GetExtension(fileResult.FileName).ToLowerInvariant();
        var contentType = ext switch
        {
            ".png" => "image/png",
            ".webp" => "image/webp",
            _ => "image/jpeg"
        };

        return new SelectedPhotoFile
        {
            FileName = fileResult.FileName,
            ContentType = contentType,
            Bytes = ms.ToArray()
        };
    }
}

public class MobileApiClient(HttpClient httpClient)
{
    private const string AccessTokenKey = "fixit_mobile_access_token";
    private const string RefreshTokenKey = "fixit_mobile_refresh_token";
    private const string UserProfileKey = "fixit_mobile_user_profile";

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly SemaphoreSlim _refreshLock = new(1, 1);
    private List<CategoryDto>? _cachedCategories;
    private DateTime _categoriesCacheExpiresUtc = DateTime.MinValue;

    public UserProfileDto? CurrentUser { get; private set; }
    public event Action? OnAuthStateChanged;

    public async Task InitializeAsync()
    {
        try
        {
            var token = await SecureStorage.Default.GetAsync(AccessTokenKey);
            var rawUser = Preferences.Default.Get(UserProfileKey, string.Empty);

            if (!string.IsNullOrWhiteSpace(token) && !string.IsNullOrWhiteSpace(rawUser))
            {
                CurrentUser = JsonSerializer.Deserialize<UserProfileDto>(rawUser, JsonOpts);
            }
        }
        catch
        {
            CurrentUser = null;
        }
    }

    public bool IsAuthenticated => CurrentUser is not null;

    public bool IsMaintenanceWorker =>
        CurrentUser?.Roles.Contains("MaintenanceWorker", StringComparer.OrdinalIgnoreCase) == true &&
        CurrentUser?.Roles.Contains("Administrator", StringComparer.OrdinalIgnoreCase) != true &&
        CurrentUser?.Roles.Contains("MunicipalStaff", StringComparer.OrdinalIgnoreCase) != true;

    public async Task<UserProfileDto> LoginAsync(string email, string password)
    {
        var response = await httpClient.PostAsJsonAsync("auth/login", new { email, password });
        var result = await UnwrapResponseAsync<AuthResponseDto>(response);
        await PersistSessionAsync(result);
        return result.User;
    }

    public async Task<UserProfileDto> RegisterAsync(
        string fullName,
        string email,
        string password,
        string? phoneNumber,
        string? residentialArea)
    {
        var response = await httpClient.PostAsJsonAsync("auth/register", new
        {
            fullName,
            email,
            password,
            phoneNumber,
            residentialArea
        });

        var result = await UnwrapResponseAsync<AuthResponseDto>(response);
        await PersistSessionAsync(result);
        return result.User;
    }

    public async Task LogoutAsync()
    {
        try
        {
            var refresh = await SecureStorage.Default.GetAsync(RefreshTokenKey);
            await SendAuthorizedAsync(
                HttpMethod.Post,
                "auth/logout",
                JsonContent.Create(new { refreshToken = refresh }));
        }
        catch
        {
            // Ignore network error during logout
        }
        finally
        {
            SecureStorage.Default.Remove(AccessTokenKey);
            SecureStorage.Default.Remove(RefreshTokenKey);
            Preferences.Default.Remove(UserProfileKey);
            CurrentUser = null;
            OnAuthStateChanged?.Invoke();
        }
    }

    public async Task<string?> RequestPasswordResetAsync(string email)
    {
        var response = await httpClient.PostAsJsonAsync("auth/forgot-password", new { email });
        var doc = await response.Content.ReadFromJsonAsync<JsonElement>();
        if (doc.TryGetProperty("data", out var data) &&
            data.TryGetProperty("verificationCode", out var code))
        {
            return code.GetString();
        }
        return null;
    }

    public async Task ResetPasswordAsync(string email, string resetToken, string newPassword)
    {
        var response = await httpClient.PostAsJsonAsync("auth/reset-password", new
        {
            email,
            resetToken,
            newPassword
        });
        await UnwrapResponseAsync<object?>(response);
    }

    public async Task<List<CategoryDto>> GetCategoriesAsync(bool forceRefresh = false)
    {
        if (!forceRefresh && _cachedCategories is { Count: > 0 } && DateTime.UtcNow < _categoriesCacheExpiresUtc)
        {
            return _cachedCategories;
        }

        try
        {
            var response = await SendAuthorizedAsync(HttpMethod.Get, "categories");
            var categories = await UnwrapResponseAsync<List<CategoryDto>>(response);
            _cachedCategories = categories;
            _categoriesCacheExpiresUtc = DateTime.UtcNow.AddMinutes(5);
            return categories;
        }
        catch when (_cachedCategories is { Count: > 0 })
        {
            return _cachedCategories;
        }
    }

    public async Task<PagedResult<ReportSummaryDto>> GetMyReportsAsync(
        string? search = null,
        string? status = null,
        int pageNumber = 1,
        int pageSize = 5)
    {
        var qs = new List<string>
        {
            $"pageNumber={pageNumber}",
            $"pageSize={pageSize}"
        };

        if (!string.IsNullOrWhiteSpace(search))
        {
            qs.Add($"search={Uri.EscapeDataString(search)}");
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            qs.Add($"status={Uri.EscapeDataString(status)}");
        }

        var response = await SendAuthorizedAsync(HttpMethod.Get, $"reports?{string.Join("&", qs)}");
        return await UnwrapResponseAsync<PagedResult<ReportSummaryDto>>(response);
    }

    public async Task<ReportDetailDto> GetReportDetailAsync(Guid reportId)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, $"reports/{reportId}");
        return await UnwrapResponseAsync<ReportDetailDto>(response);
    }

    public async Task<ReportDetailDto> SubmitReportAsync(
        string title,
        Guid categoryId,
        string description,
        decimal latitude,
        decimal longitude,
        string addressDescription,
        string? areaOrWard,
        string clientSubmissionKey,
        IReadOnlyList<SelectedPhotoFile> photos)
    {
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(title), "Title");
        form.Add(new StringContent(description), "Description");
        form.Add(new StringContent(categoryId.ToString()), "CategoryId");
        form.Add(new StringContent(latitude.ToString(System.Globalization.CultureInfo.InvariantCulture)), "Latitude");
        form.Add(new StringContent(longitude.ToString(System.Globalization.CultureInfo.InvariantCulture)), "Longitude");
        form.Add(new StringContent(addressDescription), "AddressDescription");
        if (!string.IsNullOrWhiteSpace(areaOrWard))
        {
            form.Add(new StringContent(areaOrWard), "AreaOrWard");
        }
        form.Add(new StringContent(clientSubmissionKey), "ClientSubmissionKey");

        foreach (var photo in photos)
        {
            var byteContent = new ByteArrayContent(photo.Bytes);
            byteContent.Headers.ContentType = new MediaTypeHeaderValue(photo.ContentType);
            form.Add(byteContent, "Photos", photo.FileName);
        }

        var response = await SendAuthorizedAsync(HttpMethod.Post, "reports/multipart", form);
        return await UnwrapResponseAsync<ReportDetailDto>(response);
    }

    public async Task<ReportDetailDto> AppendAdditionalInfoAsync(
        Guid reportId,
        string additionalInformation,
        string? updatedAddress)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Post,
            $"reports/{reportId}/resident-info",
            JsonContent.Create(new
            {
                additionalInformation,
                updatedAddressDescription = updatedAddress
            }));

        return await UnwrapResponseAsync<ReportDetailDto>(response);
    }

    public async Task WithdrawReportAsync(Guid reportId, string? reason)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Post,
            $"reports/{reportId}/withdraw",
            JsonContent.Create(new { reason }));

        await UnwrapResponseAsync<object?>(response);
    }

    public async Task<ReportDetailDto> AcknowledgeAssignmentAsync(Guid reportId)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Post, $"reports/{reportId}/acknowledge");
        return await UnwrapResponseAsync<ReportDetailDto>(response);
    }

    public async Task<ReportDetailDto> UpdateStatusAsync(
        Guid reportId,
        string status,
        string notes,
        string? resolutionNotes = null,
        bool isPublic = true)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Patch,
            $"reports/{reportId}/status",
            JsonContent.Create(new
            {
                status,
                notes,
                resolutionNotes,
                isPublic
            }));

        return await UnwrapResponseAsync<ReportDetailDto>(response);
    }

    public async Task<List<ReportPhotoDto>> UploadPhotosAsync(
        Guid reportId,
        string photoType,
        string? caption,
        IReadOnlyList<SelectedPhotoFile> photos)
    {
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(photoType), "photoType");
        if (!string.IsNullOrWhiteSpace(caption))
        {
            form.Add(new StringContent(caption), "caption");
        }

        foreach (var photo in photos)
        {
            var byteContent = new ByteArrayContent(photo.Bytes);
            byteContent.Headers.ContentType = new MediaTypeHeaderValue(photo.ContentType);
            form.Add(byteContent, "files", photo.FileName);
        }

        var response = await SendAuthorizedAsync(HttpMethod.Post, $"reports/{reportId}/photos", form);
        return await UnwrapResponseAsync<List<ReportPhotoDto>>(response);
    }

    public async Task<string?> GetPhotoDataUrlAsync(string downloadUrl)
    {
        try
        {
            var cleanPath = downloadUrl.StartsWith("/api/", StringComparison.OrdinalIgnoreCase)
                ? downloadUrl["/api/".Length..]
                : downloadUrl.TrimStart('/');

            var response = await SendAuthorizedAsync(HttpMethod.Get, cleanPath);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            var bytes = await response.Content.ReadAsByteArrayAsync();
            var contentType = response.Content.Headers.ContentType?.MediaType ?? "image/jpeg";
            return $"data:{contentType};base64,{Convert.ToBase64String(bytes)}";
        }
        catch
        {
            return null;
        }
    }

    public async Task<List<NotificationDto>> GetNotificationsAsync(bool unreadOnly = false)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, $"notifications?unreadOnly={unreadOnly}");
        return await UnwrapResponseAsync<List<NotificationDto>>(response);
    }

    public async Task MarkNotificationReadAsync(Guid id)
    {
        var response = await SendAuthorizedAsync(HttpMethod.Patch, $"notifications/{id}/read");
        await UnwrapResponseAsync<object?>(response);
    }

    public async Task MarkAllNotificationsReadAsync()
    {
        var response = await SendAuthorizedAsync(HttpMethod.Patch, "notifications/read-all");
        await UnwrapResponseAsync<object?>(response);
    }

    public async Task<UserProfileDto> UpdateProfileAsync(string fullName, string? phoneNumber, string? residentialArea)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Put,
            "users/me",
            JsonContent.Create(new { fullName, phoneNumber, residentialArea }));

        var updated = await UnwrapResponseAsync<UserProfileDto>(response);
        CurrentUser = updated;
        Preferences.Default.Set(UserProfileKey, JsonSerializer.Serialize(updated));
        OnAuthStateChanged?.Invoke();
        return updated;
    }

    public async Task ChangePasswordAsync(string currentPassword, string newPassword)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Post,
            "auth/change-password",
            JsonContent.Create(new { currentPassword, newPassword }));

        await UnwrapResponseAsync<object?>(response);
    }

    public async Task<NotificationPreferenceDto> GetPreferencesAsync()
    {
        var response = await SendAuthorizedAsync(HttpMethod.Get, "notifications/preferences");
        return await UnwrapResponseAsync<NotificationPreferenceDto>(response);
    }

    public async Task<NotificationPreferenceDto> UpdatePreferencesAsync(NotificationPreferenceDto prefs)
    {
        var response = await SendAuthorizedAsync(
            HttpMethod.Put,
            "notifications/preferences",
            JsonContent.Create(prefs));

        return await UnwrapResponseAsync<NotificationPreferenceDto>(response);
    }

    private async Task<HttpResponseMessage> SendAuthorizedAsync(
        HttpMethod method,
        string relativeUrl,
        HttpContent? content = null,
        bool allowRefreshRetry = true)
    {
        var req = new HttpRequestMessage(method, relativeUrl);
        if (content is not null)
        {
            req.Content = content;
        }

        var token = await SecureStorage.Default.GetAsync(AccessTokenKey);
        if (!string.IsNullOrWhiteSpace(token))
        {
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        HttpResponseMessage response;
        try
        {
            response = await httpClient.SendAsync(req);
        }
        catch (TaskCanceledException)
        {
            throw new InvalidOperationException("Request timed out. Your connection may be slow or the server is unavailable.");
        }
        catch (HttpRequestException)
        {
            throw new InvalidOperationException("Unable to reach the Fixit server. Check your internet connection and try again.");
        }

        if (response.StatusCode == System.Net.HttpStatusCode.Unauthorized && allowRefreshRetry)
        {
            if (await TryRefreshTokenAsync())
            {
                return await SendAuthorizedAsync(method, relativeUrl, content, false);
            }

            await LogoutAsync();
        }

        return response;
    }

    private async Task<bool> TryRefreshTokenAsync()
    {
        await _refreshLock.WaitAsync();
        try
        {
            var refresh = await SecureStorage.Default.GetAsync(RefreshTokenKey);
            if (string.IsNullOrWhiteSpace(refresh))
            {
                return false;
            }

            var response = await httpClient.PostAsJsonAsync("auth/refresh", new { refreshToken = refresh });
            if (!response.IsSuccessStatusCode)
            {
                return false;
            }

            var auth = await UnwrapResponseAsync<AuthResponseDto>(response);
            await PersistSessionAsync(auth);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            _refreshLock.Release();
        }
    }

    private async Task PersistSessionAsync(AuthResponseDto auth)
    {
        await SecureStorage.Default.SetAsync(AccessTokenKey, auth.AccessToken);
        await SecureStorage.Default.SetAsync(RefreshTokenKey, auth.RefreshToken);
        Preferences.Default.Set(UserProfileKey, JsonSerializer.Serialize(auth.User));
        CurrentUser = auth.User;
        OnAuthStateChanged?.Invoke();
    }

    private static async Task<T> UnwrapResponseAsync<T>(HttpResponseMessage response)
    {
        var payload = await response.Content.ReadFromJsonAsync<ApiResponse<T>>(JsonOpts);
        if (!response.IsSuccessStatusCode || payload is null || !payload.Success)
        {
            var errMsg = payload?.Errors is { Count: > 0 }
                ? string.Join(" ", payload.Errors)
                : payload?.Message ?? $"Server returned HTTP {(int)response.StatusCode}.";
            throw new InvalidOperationException(errMsg);
        }

        return payload.Data!;
    }
}

