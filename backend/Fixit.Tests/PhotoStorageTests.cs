using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Fixit.Infrastructure.Imaging;
using Fixit.Infrastructure.Persistence;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Metadata.Profiles.Exif;
using SixLabors.ImageSharp.PixelFormats;
using Xunit;

namespace Fixit.Tests;

public class PhotoStorageTests : IClassFixture<WebApplicationFactory<Program>>
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly WebApplicationFactory<Program> _factory;

    public PhotoStorageTests(WebApplicationFactory<Program> factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidJpegBytes(int width = 800, int height = 600, bool withExif = false)
    {
        using var img = new Image<Rgba32>(width, height, Color.DarkOrange);
        if (withExif)
        {
            var exif = new ExifProfile();
            exif.SetValue(ExifTag.Make, "TestCamera");
            exif.SetValue(ExifTag.Software, "FixitTestSuite");
            img.Metadata.ExifProfile = exif;
        }
        using var ms = new MemoryStream();
        img.SaveAsJpeg(ms);
        return ms.ToArray();
    }

    private static byte[] CreateValidPngBytes(int width = 640, int height = 480)
    {
        using var img = new Image<Rgba32>(width, height, Color.SteelBlue);
        using var ms = new MemoryStream();
        img.SaveAsPng(ms);
        return ms.ToArray();
    }

    private static byte[] CreateValidWebpBytes(int width = 500, int height = 400)
    {
        using var img = new Image<Rgba32>(width, height, Color.ForestGreen);
        using var ms = new MemoryStream();
        img.SaveAsWebp(ms);
        return ms.ToArray();
    }

    private static byte[] CreateBmpBytes()
    {
        using var img = new Image<Rgba32>(64, 64, Color.Red);
        using var ms = new MemoryStream();
        img.SaveAsBmp(ms);
        return ms.ToArray();
    }

    [Fact]
    public async Task ImageProcessingService_AcceptsJpegPngWebp_StripsMetadata_ResizesAndCreatesThumbnail()
    {
        var processor = new ImageProcessingService();

        // Large JPEG with EXIF metadata (2400x1600 -> should resize to <= 1920, strip EXIF, generate thumbnail)
        var largeJpeg = CreateValidJpegBytes(2400, 1600, withExif: true);
        using var jpegStream = new MemoryStream(largeJpeg);
        var jpegResult = await processor.ProcessImageAsync(
            new UploadedFileDescriptor("pothole.jpg", "image/jpeg", largeJpeg.Length, jpegStream));

        Assert.Equal("image/jpeg", jpegResult.ContentType);
        Assert.Equal("pothole.jpg", jpegResult.SanitizedFileName);
        Assert.True(jpegResult.ImageData.Length > 0);
        Assert.Equal(jpegResult.ImageData.Length, jpegResult.FileSizeBytes);
        Assert.Equal("image/webp", jpegResult.ThumbnailContentType);
        Assert.True(jpegResult.ThumbnailData.Length > 0);

        using (var decoded = Image.Load(jpegResult.ImageData))
        {
            Assert.True(decoded.Width <= 1920 && decoded.Height <= 1920);
            Assert.Null(decoded.Metadata.ExifProfile);
        }

        using (var thumb = Image.Load(jpegResult.ThumbnailData))
        {
            Assert.True(thumb.Width <= 400 && thumb.Height <= 400);
        }

        // PNG uploaded with wrong extension & wrong MIME header should still be validated by real content
        var pngBytes = CreateValidPngBytes();
        using var pngStream = new MemoryStream(pngBytes);
        var pngResult = await processor.ProcessImageAsync(
            new UploadedFileDescriptor("disguised.txt", "text/plain", pngBytes.Length, pngStream));
        Assert.Equal("image/png", pngResult.ContentType);
        Assert.EndsWith(".png", pngResult.SanitizedFileName);

        // WEBP
        var webpBytes = CreateValidWebpBytes();
        using var webpStream = new MemoryStream(webpBytes);
        var webpResult = await processor.ProcessImageAsync(
            new UploadedFileDescriptor("leak.webp", "image/webp", webpBytes.Length, webpStream));
        Assert.Equal("image/webp", webpResult.ContentType);
        Assert.EndsWith(".webp", webpResult.SanitizedFileName);
    }

    [Fact]
    public async Task ImageProcessingService_RejectsInvalidEmptyAndOversizedImages()
    {
        var processor = new ImageProcessingService();

        // Empty
        using (var empty = new MemoryStream())
        {
            await Assert.ThrowsAsync<AppValidationException>(() =>
                processor.ProcessImageAsync(new UploadedFileDescriptor("empty.jpg", "image/jpeg", 0, empty)));
        }

        // Plain text disguised as .jpg with image/jpeg header
        var fakeText = Encoding.UTF8.GetBytes("not an image at all");
        using (var fakeStream = new MemoryStream(fakeText))
        {
            await Assert.ThrowsAsync<AppValidationException>(() =>
                processor.ProcessImageAsync(new UploadedFileDescriptor("fake.jpg", "image/jpeg", fakeText.Length, fakeStream)));
        }

        // Unsupported BMP format disguised as .png
        var bmpBytes = CreateBmpBytes();
        using (var bmpStream = new MemoryStream(bmpBytes))
        {
            await Assert.ThrowsAsync<AppValidationException>(() =>
                processor.ProcessImageAsync(new UploadedFileDescriptor("unsupported.png", "image/png", bmpBytes.Length, bmpStream)));
        }

        // Corrupted JPEG header with garbage body
        var corruptJpeg = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x01, 0x02, 0x03, 0x04 };
        using (var corruptStream = new MemoryStream(corruptJpeg))
        {
            await Assert.ThrowsAsync<AppValidationException>(() =>
                processor.ProcessImageAsync(new UploadedFileDescriptor("corrupt.jpg", "image/jpeg", corruptJpeg.Length, corruptStream)));
        }

        // Oversized (> 5 MB)
        var oversized = new byte[AppConstants.MaxPhotoFileSizeBytes + 1024];
        oversized[0] = 0xFF;
        oversized[1] = 0xD8;
        oversized[2] = 0xFF;
        using (var bigStream = new MemoryStream(oversized))
        {
            await Assert.ThrowsAsync<AppValidationException>(() =>
                processor.ProcessImageAsync(new UploadedFileDescriptor("huge.jpg", "image/jpeg", oversized.Length, bigStream)));
        }
    }

    [Fact]
    public async Task EndToEnd_ResidentSubmit_StaffView_WorkerProgressAndResolution_AndSecurityChecks()
    {
        using var client = _factory.CreateClient();
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var createdUserIds = new List<Guid>();
        Guid? createdReportId = null;
        Guid? createdTeamId = null;

        try
        {
            // 1. Admin login to provision staff, worker, and team
            var adminToken = await LoginAsync(client, "admin@fixit.gov.za", "Admin@Fixit2026!");

            var staffEmail = $"staff.{suffix}@fixit.test";
            var workerEmail = $"worker.{suffix}@fixit.test";
            var residentEmail = $"resident.{suffix}@fixit.test";
            var otherResidentEmail = $"other.{suffix}@fixit.test";

            var staffId = await CreateStaffUserAsync(client, adminToken, "Test Staff", staffEmail, "TestPass123!", RoleNames.MunicipalStaff);
            createdUserIds.Add(staffId);

            var workerId = await CreateStaffUserAsync(client, adminToken, "Test Worker", workerEmail, "TestPass123!", RoleNames.MaintenanceWorker);
            createdUserIds.Add(workerId);

            createdTeamId = await CreateTeamAndAddWorkerAsync(client, adminToken, $"Team-{suffix}", $"TM{suffix[..4].ToUpperInvariant()}", workerId);

            var (residentId, residentToken) = await RegisterResidentAsync(client, "Test Resident", residentEmail, "TestPass123!");
            createdUserIds.Add(residentId);

            var (otherResidentId, otherResidentToken) = await RegisterResidentAsync(client, "Other Resident", otherResidentEmail, "TestPass123!");
            createdUserIds.Add(otherResidentId);

            var staffToken = await LoginAsync(client, staffEmail, "TestPass123!");
            var workerToken = await LoginAsync(client, workerEmail, "TestPass123!");

            var categoryId = await GetFirstCategoryIdAsync(client, residentToken);

            // 2. Resident submits report with JPEG + PNG photographs via bounded streaming multipart endpoint
            var jpegBytes = CreateValidJpegBytes(1024, 768, withExif: true);
            var pngBytes = CreateValidPngBytes(800, 600);

            using var submitForm = new MultipartFormDataContent();
            submitForm.Add(new StringContent($"Pothole Photo Test {suffix}"), "Title");
            submitForm.Add(new StringContent("Deep pothole photographed and stored in PostgreSQL BYTEA."), "Description");
            submitForm.Add(new StringContent(categoryId.ToString()), "CategoryId");
            submitForm.Add(new StringContent("-26.195246"), "Latitude");
            submitForm.Add(new StringContent("28.034088"), "Longitude");
            submitForm.Add(new StringContent("100 Commissioner St, Johannesburg"), "AddressDescription");
            submitForm.Add(new StringContent("Ward 12"), "AreaOrWard");
            submitForm.Add(new StringContent($"key-{suffix}"), "ClientSubmissionKey");

            var jpegContent = new ByteArrayContent(jpegBytes);
            jpegContent.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
            submitForm.Add(jpegContent, "Photos", "pothole.jpg");

            var pngContent = new ByteArrayContent(pngBytes);
            pngContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            submitForm.Add(pngContent, "Photos", "closeup.png");

            using var submitReq = new HttpRequestMessage(HttpMethod.Post, "/api/reports/multipart") { Content = submitForm };
            submitReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", residentToken);
            var submitRes = await client.SendAsync(submitReq);
            Assert.Equal(HttpStatusCode.Created, submitRes.StatusCode);

            var submitBody = await submitRes.Content.ReadAsStringAsync();
            // Ensure no Base64 image data is leaked in JSON report response
            Assert.DoesNotContain("data:image/", submitBody, StringComparison.OrdinalIgnoreCase);

            var createdPayload = JsonSerializer.Deserialize<ApiResponse<ReportDetailDto>>(submitBody, JsonOpts)!;
            Assert.True(createdPayload.Success);
            Assert.NotNull(createdPayload.Data);
            createdReportId = createdPayload.Data!.Id;
            Assert.Equal(2, createdPayload.Data.Photos.Count);
            Assert.All(createdPayload.Data.Photos, p =>
            {
                Assert.Contains($"/api/reports/{createdReportId}/photos/{p.Id}/file", p.DownloadUrl);
                Assert.Contains("?thumbnail=true", p.ThumbnailUrl);
            });

            // Verify binary bytes are actually stored in PostgreSQL ReportPhotoContents (and NOT on disk)
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();
                var contents = await db.ReportPhotoContents
                    .AsNoTracking()
                    .Where(c => createdPayload.Data.Photos.Select(p => p.Id).Contains(c.PhotoId))
                    .ToListAsync();
                Assert.Equal(2, contents.Count);
                Assert.All(contents, c =>
                {
                    Assert.True(c.ImageData.Length > 0);
                    Assert.NotNull(c.ThumbnailData);
                    Assert.True(c.ThumbnailData!.Length > 0);
                });
            }

            // Verify GET /api/reports list returns PhotoCount without loading binary bytes
            using (var listReq = new HttpRequestMessage(HttpMethod.Get, $"/api/reports?search={suffix}"))
            {
                listReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", staffToken);
                var listRes = await client.SendAsync(listReq);
                Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
                var listRaw = await listRes.Content.ReadAsStringAsync();
                Assert.DoesNotContain("imageData", listRaw, StringComparison.OrdinalIgnoreCase);
                var listPayload = JsonSerializer.Deserialize<ApiResponse<PagedResult<ReportSummaryDto>>>(listRaw, JsonOpts)!;
                var summary = listPayload.Data!.Items.Single(r => r.Id == createdReportId);
                Assert.Equal(2, summary.PhotoCount);
            }

            // 3. Staff views photograph (full + thumbnail)
            var firstPhoto = createdPayload.Data.Photos[0];
            using (var viewReq = new HttpRequestMessage(HttpMethod.Get, firstPhoto.DownloadUrl))
            {
                viewReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", staffToken);
                var viewRes = await client.SendAsync(viewReq);
                Assert.Equal(HttpStatusCode.OK, viewRes.StatusCode);
                Assert.Equal(firstPhoto.ContentType, viewRes.Content.Headers.ContentType?.MediaType);
                var downloaded = await viewRes.Content.ReadAsByteArrayAsync();
                Assert.True(downloaded.Length > 0);
                using var img = Image.Load(downloaded);
                Assert.True(img.Width > 0);
            }

            using (var thumbReq = new HttpRequestMessage(HttpMethod.Get, firstPhoto.ThumbnailUrl))
            {
                thumbReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", staffToken);
                var thumbRes = await client.SendAsync(thumbReq);
                Assert.Equal(HttpStatusCode.OK, thumbRes.StatusCode);
                Assert.Equal("image/webp", thumbRes.Content.Headers.ContentType?.MediaType);
                var thumbBytes = await thumbRes.Content.ReadAsByteArrayAsync();
                using var thumbImg = Image.Load(thumbBytes);
                Assert.True(thumbImg.Width <= 400 && thumbImg.Height <= 400);
            }

            // 4. Security: Unauthenticated -> 401; Another resident -> 403; Non-existent photo -> 404
            var unauthRes = await client.GetAsync(firstPhoto.DownloadUrl);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthRes.StatusCode);

            using (var forbidReq = new HttpRequestMessage(HttpMethod.Get, firstPhoto.DownloadUrl))
            {
                forbidReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", otherResidentToken);
                var forbidRes = await client.SendAsync(forbidReq);
                Assert.Equal(HttpStatusCode.Forbidden, forbidRes.StatusCode);
            }

            using (var notFoundReq = new HttpRequestMessage(HttpMethod.Get, $"/api/reports/{createdReportId}/photos/{Guid.NewGuid()}/file"))
            {
                notFoundReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", staffToken);
                var notFoundRes = await client.SendAsync(notFoundReq);
                Assert.Equal(HttpStatusCode.NotFound, notFoundRes.StatusCode);
            }

            // 5. Assign report to worker's team, then worker uploads Progress and Resolution photographs
            using (var assignReq = new HttpRequestMessage(HttpMethod.Post, $"/api/reports/{createdReportId}/assign")
            {
                Content = JsonContent.Create(new { teamId = createdTeamId, workerId, instructions = "Repair pothole" })
            })
            {
                assignReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", staffToken);
                var assignRes = await client.SendAsync(assignReq);
                Assert.Equal(HttpStatusCode.OK, assignRes.StatusCode);
            }

            // Worker Progress photo (WEBP)
            var progressPhoto = await UploadSinglePhotoAsync(client, workerToken, createdReportId.Value, "Progress", "Work in progress", CreateValidWebpBytes(), "progress.webp", "image/webp");
            Assert.Equal(PhotoType.Progress, progressPhoto.PhotoType);
            Assert.Equal("image/webp", progressPhoto.ContentType);

            // Worker Resolution photo (JPEG)
            var resolutionPhoto = await UploadSinglePhotoAsync(client, workerToken, createdReportId.Value, "Resolution", "Repair completed", CreateValidJpegBytes(), "resolved.jpg", "image/jpeg");
            Assert.Equal(PhotoType.Resolution, resolutionPhoto.PhotoType);
            Assert.Equal("image/jpeg", resolutionPhoto.ContentType);

            // Resident can view worker's resolution photo
            using (var resViewReq = new HttpRequestMessage(HttpMethod.Get, resolutionPhoto.DownloadUrl))
            {
                resViewReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", residentToken);
                var resViewRes = await client.SendAsync(resViewReq);
                Assert.Equal(HttpStatusCode.OK, resViewRes.StatusCode);
            }

            // 6. Invalid & oversized photo rejection via HTTP multipart endpoint
            using (var invalidForm = new MultipartFormDataContent())
            {
                invalidForm.Add(new StringContent("Progress"), "photoType");
                var badContent = new ByteArrayContent(Encoding.UTF8.GetBytes("malicious script"));
                badContent.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
                invalidForm.Add(badContent, "files", "bad.jpg");

                using var badReq = new HttpRequestMessage(HttpMethod.Post, $"/api/reports/{createdReportId}/photos") { Content = invalidForm };
                badReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", workerToken);
                var badRes = await client.SendAsync(badReq);
                Assert.Equal(HttpStatusCode.BadRequest, badRes.StatusCode);
            }

            using (var bigForm = new MultipartFormDataContent())
            {
                bigForm.Add(new StringContent("Progress"), "photoType");
                var bigBytes = new byte[AppConstants.MaxPhotoFileSizeBytes + 2048];
                bigBytes[0] = 0xFF; bigBytes[1] = 0xD8; bigBytes[2] = 0xFF;
                var bigContent = new ByteArrayContent(bigBytes);
                bigContent.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
                bigForm.Add(bigContent, "files", "oversized.jpg");

                using var bigReq = new HttpRequestMessage(HttpMethod.Post, $"/api/reports/{createdReportId}/photos") { Content = bigForm };
                bigReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", workerToken);
                var bigRes = await client.SendAsync(bigReq);
                Assert.Equal(HttpStatusCode.BadRequest, bigRes.StatusCode);
            }
        }
        finally
        {
            await CleanupTestDataAsync(createdReportId, createdTeamId, createdUserIds);
        }
    }

    [Fact]
    public async Task DatabaseTransactionFailure_RollsBackReportAndPhotosAtomically()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();
        var category = await db.ReportCategories.AsNoTracking().FirstAsync();
        var admin = await db.Users.AsNoTracking().FirstAsync(u => u.Email == "admin@fixit.gov.za");

        var reportId = Guid.NewGuid();
        var photoId = Guid.NewGuid();
        var invalidUserId = Guid.NewGuid(); // Violates FK_ReportPhotos_Users_UploadedByUserId

        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            var report = new CommunityReport
            {
                Id = reportId,
                ReferenceNumber = $"FXT-TX-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                Title = "Transaction Rollback Test",
                Description = "Must not be committed if photo insert fails.",
                CategoryId = category.Id,
                ResidentId = admin.Id,
                Latitude = -26.19m,
                Longitude = 28.03m,
                AddressDescription = "Rollback Street"
            };

            db.CommunityReports.Add(report);
            db.ReportPhotos.Add(new ReportPhoto
            {
                Id = photoId,
                Report = report,
                UploadedByUserId = invalidUserId, // Triggers FK constraint failure
                PhotoType = PhotoType.Submission,
                OriginalFileName = "rollback.jpg",
                ContentType = "image/jpeg",
                FileSizeBytes = 100,
                Content = new ReportPhotoContent
                {
                    PhotoId = photoId,
                    ImageData = CreateValidJpegBytes(100, 100)
                }
            });

            await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
            await tx.RollbackAsync();
        }

        // Verify zero partial records remain in PostgreSQL
        using var verifyScope = _factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<FixitDbContext>();
        Assert.False(await verifyDb.CommunityReports.AnyAsync(r => r.Id == reportId));
        Assert.False(await verifyDb.ReportPhotos.AnyAsync(p => p.Id == photoId));
        Assert.False(await verifyDb.ReportPhotoContents.AnyAsync(c => c.PhotoId == photoId));
    }

    [Fact]
    public async Task ExistingPhotographMigration_ReadsFileFromDisk_InsertsBytea_AndRetrievesViaApi()
    {
        using var client = _factory.CreateClient();
        var tempFile = Path.Combine(Path.GetTempPath(), $"fixit-legacy-test-{Guid.NewGuid():N}.jpg");
        Guid? reportId = null;

        try
        {
            await File.WriteAllBytesAsync(tempFile, CreateValidJpegBytes(640, 480, withExif: true));

            Guid photoId;
            using (var scope = _factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();
                var processor = scope.ServiceProvider.GetRequiredService<IImageProcessingService>();
                var category = await db.ReportCategories.AsNoTracking().FirstAsync();
                var admin = await db.Users.AsNoTracking().FirstAsync(u => u.Email == "admin@fixit.gov.za");

                // Simulate a pre-existing ReportPhoto metadata row without ReportPhotoContent
                var report = new CommunityReport
                {
                    ReferenceNumber = $"FXT-MIG-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                    Title = "Legacy Photo Migration Test",
                    Description = "Verifies migrating a legacy filesystem photo into PostgreSQL BYTEA.",
                    CategoryId = category.Id,
                    ResidentId = admin.Id,
                    Latitude = -26.20m,
                    Longitude = 28.04m,
                    AddressDescription = "Migration Ave"
                };
                var photo = new ReportPhoto
                {
                    Report = report,
                    UploadedByUserId = admin.Id,
                    PhotoType = PhotoType.Submission,
                    OriginalFileName = "legacy-pothole.jpg",
                    ContentType = "image/jpeg",
                    FileSizeBytes = new FileInfo(tempFile).Length,
                    Caption = "Legacy photo"
                };

                db.CommunityReports.Add(report);
                db.ReportPhotos.Add(photo);
                await db.SaveChangesAsync();

                reportId = report.Id;
                photoId = photo.Id;

                // Migrate bytes from disk into ReportPhotoContents
                await using var fs = File.OpenRead(tempFile);
                var processed = await processor.ProcessImageAsync(
                    new UploadedFileDescriptor(photo.OriginalFileName, photo.ContentType, fs.Length, fs));

                db.ReportPhotoContents.Add(new ReportPhotoContent
                {
                    PhotoId = photo.Id,
                    ImageData = processed.ImageData,
                    ThumbnailData = processed.ThumbnailData,
                    ThumbnailContentType = processed.ThumbnailContentType
                });
                photo.FileSizeBytes = processed.FileSizeBytes;
                photo.ContentType = processed.ContentType;
                await db.SaveChangesAsync();
            }

            // Verify migrated photograph is served via API even after the temp file is deleted
            File.Delete(tempFile);
            var adminToken = await LoginAsync(client, "admin@fixit.gov.za", "Admin@Fixit2026!");
            using var req = new HttpRequestMessage(HttpMethod.Get, $"/api/reports/{reportId}/photos/{photoId}/file");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
            var res = await client.SendAsync(req);

            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            Assert.Equal("image/jpeg", res.Content.Headers.ContentType?.MediaType);
            var bytes = await res.Content.ReadAsByteArrayAsync();
            using var img = Image.Load(bytes);
            Assert.Equal(640, img.Width);
            Assert.Equal(480, img.Height);
        }
        finally
        {
            if (File.Exists(tempFile)) File.Delete(tempFile);
            await CleanupTestDataAsync(reportId, null, []);
        }
    }

    private static async Task<string> LoginAsync(HttpClient client, string email, string password)
    {
        var res = await client.PostAsJsonAsync("/api/auth/login", new { email, password });
        res.EnsureSuccessStatusCode();
        var payload = await res.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts);
        return payload!.Data!.AccessToken;
    }

    private static async Task<(Guid UserId, string Token)> RegisterResidentAsync(HttpClient client, string fullName, string email, string password)
    {
        var res = await client.PostAsJsonAsync("/api/auth/register", new { fullName, email, password, residentialArea = "Ward 12" });
        res.EnsureSuccessStatusCode();
        var payload = await res.Content.ReadFromJsonAsync<ApiResponse<AuthResponseDto>>(JsonOpts);
        return (payload!.Data!.User.Id, payload.Data.AccessToken);
    }

    private static async Task<Guid> CreateStaffUserAsync(HttpClient client, string adminToken, string fullName, string email, string password, string role)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, "/api/users")
        {
            Content = JsonContent.Create(new { fullName, email, password, department = "Operations", role })
        };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var res = await client.SendAsync(req);
        res.EnsureSuccessStatusCode();
        var payload = await res.Content.ReadFromJsonAsync<ApiResponse<UserProfileDto>>(JsonOpts);
        return payload!.Data!.Id;
    }

    private static async Task<Guid> CreateTeamAndAddWorkerAsync(HttpClient client, string adminToken, string name, string code, Guid workerId)
    {
        using var createReq = new HttpRequestMessage(HttpMethod.Post, "/api/teams")
        {
            Content = JsonContent.Create(new { name, code, department = "Roads", description = "Test Team", isActive = true })
        };
        createReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var createRes = await client.SendAsync(createReq);
        createRes.EnsureSuccessStatusCode();
        var team = (await createRes.Content.ReadFromJsonAsync<ApiResponse<MaintenanceTeamDto>>(JsonOpts))!.Data!;

        using var addReq = new HttpRequestMessage(HttpMethod.Post, $"/api/teams/{team.Id}/members")
        {
            Content = JsonContent.Create(new { workerId, roleInTeam = "Technician" })
        };
        addReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", adminToken);
        var addRes = await client.SendAsync(addReq);
        addRes.EnsureSuccessStatusCode();
        return team.Id;
    }

    private static async Task<Guid> GetFirstCategoryIdAsync(HttpClient client, string token)
    {
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/categories?includeInactive=false");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await client.SendAsync(req);
        res.EnsureSuccessStatusCode();
        var payload = await res.Content.ReadFromJsonAsync<ApiResponse<List<CategoryDto>>>(JsonOpts);
        return payload!.Data![0].Id;
    }

    private static async Task<ReportPhotoDto> UploadSinglePhotoAsync(
        HttpClient client,
        string token,
        Guid reportId,
        string photoType,
        string caption,
        byte[] bytes,
        string fileName,
        string contentType)
    {
        using var form = new MultipartFormDataContent();
        form.Add(new StringContent(photoType), "photoType");
        form.Add(new StringContent(caption), "caption");
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(content, "files", fileName);

        using var req = new HttpRequestMessage(HttpMethod.Post, $"/api/reports/{reportId}/photos") { Content = form };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        var res = await client.SendAsync(req);
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);

        var payload = await res.Content.ReadFromJsonAsync<ApiResponse<List<ReportPhotoDto>>>(JsonOpts);
        return Assert.Single(payload!.Data!);
    }

    private async Task CleanupTestDataAsync(Guid? reportId, Guid? teamId, List<Guid> userIds)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<FixitDbContext>();

        if (reportId.HasValue)
        {
            await db.AuditLogs.Where(a => a.EntityId == reportId.Value.ToString()).ExecuteDeleteAsync();
            await db.Notifications.Where(n => n.ReportId == reportId.Value).ExecuteDeleteAsync();
            await db.CommunityReports.Where(r => r.Id == reportId.Value).ExecuteDeleteAsync();
        }

        if (teamId.HasValue)
        {
            await db.AuditLogs.Where(a => a.EntityId == teamId.Value.ToString()).ExecuteDeleteAsync();
            await db.MaintenanceTeams.Where(t => t.Id == teamId.Value).ExecuteDeleteAsync();
        }

        if (userIds.Count > 0)
        {
            var userIdStrings = userIds.Select(id => id.ToString()).ToList();
            await db.AuditLogs.Where(a => (a.UserId.HasValue && userIds.Contains(a.UserId.Value)) || (a.EntityId != null && userIdStrings.Contains(a.EntityId))).ExecuteDeleteAsync();
            await db.Users.Where(u => userIds.Contains(u.Id)).ExecuteDeleteAsync();
        }
    }
}
