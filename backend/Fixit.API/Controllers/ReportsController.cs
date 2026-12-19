using System.Globalization;
using System.Text;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

public class WithdrawReportDto
{
    public string? Reason { get; set; }
}

[ApiController]
[Route("api/reports")]
[Authorize]
public class ReportsController(IReportService reportService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<ReportSummaryDto>>>> GetReports(
        [FromQuery] string? search,
        [FromQuery] ReportStatus? status,
        [FromQuery] Guid? categoryId,
        [FromQuery] ReportPriority? priority,
        [FromQuery] Guid? assignedTeamId,
        [FromQuery] Guid? assignedWorkerId,
        [FromQuery] string? areaOrWard,
        [FromQuery] DateTime? fromDateUtc,
        [FromQuery] DateTime? toDateUtc,
        [FromQuery] string sortBy = "SubmittedAtUtc",
        [FromQuery] bool sortDescending = true,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] Guid? municipalityId = null,
        [FromQuery] bool? requiresCentralReview = null,
        CancellationToken ct = default)
    {
        var filter = new ReportQueryFilter(
            search, status, categoryId, priority, assignedTeamId, assignedWorkerId,
            areaOrWard, fromDateUtc, toDateUtc, null, null, null, null,
            sortBy, sortDescending, pageNumber, pageSize, municipalityId, requiresCentralReview);

        var result = await reportService.GetReportsAsync(
            filter,
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<PagedResult<ReportSummaryDto>>.Ok(result));
    }

    [HttpGet("statistics")]
    [Authorize(Policy = "WorkerOrStaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<DashboardStatisticsDto>>> GetStatistics(CancellationToken ct)
    {
        var stats = await reportService.GetDashboardStatisticsAsync(
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<DashboardStatisticsDto>.Ok(stats));
    }

    [HttpGet("map")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MapReportMarkerDto>>>> GetMapMarkers(
        [FromQuery] ReportStatus? status,
        [FromQuery] Guid? categoryId,
        [FromQuery] ReportPriority? priority,
        [FromQuery] string? areaOrWard,
        [FromQuery] decimal? minLat,
        [FromQuery] decimal? maxLat,
        [FromQuery] decimal? minLng,
        [FromQuery] decimal? maxLng,
        [FromQuery] Guid? municipalityId = null,
        [FromQuery] bool? requiresCentralReview = null,
        CancellationToken ct = default)
    {
        var filter = new ReportQueryFilter(
            Status: status,
            CategoryId: categoryId,
            Priority: priority,
            AreaOrWard: areaOrWard,
            MinLat: minLat,
            MaxLat: maxLat,
            MinLng: minLng,
            MaxLng: maxLng,
            MunicipalityId: municipalityId,
            RequiresCentralReview: requiresCentralReview);

        var markers = await reportService.GetMapMarkersAsync(
            filter,
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<IReadOnlyList<MapReportMarkerDto>>.Ok(markers));
    }

    [HttpGet("export")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<IActionResult> ExportCsv(
        [FromQuery] string? search,
        [FromQuery] ReportStatus? status,
        [FromQuery] Guid? categoryId,
        [FromQuery] ReportPriority? priority,
        [FromQuery] Guid? assignedTeamId,
        [FromQuery] Guid? municipalityId = null,
        [FromQuery] bool? requiresCentralReview = null,
        CancellationToken ct = default)
    {
        var filter = new ReportQueryFilter(
            Search: search,
            Status: status,
            CategoryId: categoryId,
            Priority: priority,
            AssignedTeamId: assignedTeamId,
            MunicipalityId: municipalityId,
            RequiresCentralReview: requiresCentralReview);

        var csv = await reportService.ExportReportsCsvAsync(
            filter,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        var bytes = Encoding.UTF8.GetBytes(csv);
        return File(bytes, "text/csv", $"fixit-reports-{DateTime.UtcNow:yyyyMMddHHmm}.csv");
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> GetById(Guid id, CancellationToken ct)
    {
        var report = await reportService.GetReportByIdAsync(
            id,
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(report));
    }

    [HttpPost]
    [Consumes("application/json")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> CreateJson(
        [FromBody] CreateReportRequest request,
        CancellationToken ct)
    {
        var primaryRole = this.GetCurrentUserRoles().FirstOrDefault() ?? RoleNames.Resident;
        var created = await reportService.CreateReportAsync(
            request,
            [],
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            primaryRole,
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<ReportDetailDto>.Ok(created, "Community report submitted successfully."));
    }

    [HttpPost("multipart")]
    [Consumes("multipart/form-data")]
    [DisableFormValueModelBinding]
    [RequestSizeLimit(28 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> CreateMultipart(CancellationToken ct)
    {
        using var upload = await MultipartUploadHelper.ReadBoundedMultipartAsync(
            Request,
            AppConstants.MaxPhotosPerUpload,
            AppConstants.MaxPhotoFileSizeBytes,
            ct);

        var title = upload.GetField("Title")?.Trim() ?? string.Empty;
        var description = upload.GetField("Description")?.Trim() ?? string.Empty;
        var addressDescription = upload.GetField("AddressDescription")?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(title) || title.Length > 160)
        {
            throw new AppValidationException("Title is required and must be 160 characters or fewer.");
        }

        if (string.IsNullOrWhiteSpace(description) || description.Length > 3000)
        {
            throw new AppValidationException("Description is required and must be 3000 characters or fewer.");
        }

        if (string.IsNullOrWhiteSpace(addressDescription) || addressDescription.Length > 300)
        {
            throw new AppValidationException("AddressDescription is required and must be 300 characters or fewer.");
        }

        if (!Guid.TryParse(upload.GetField("CategoryId"), out var categoryId))
        {
            throw new AppValidationException("A valid CategoryId is required.");
        }

        if (!decimal.TryParse(upload.GetField("Latitude"), NumberStyles.Float, CultureInfo.InvariantCulture, out var latitude) ||
            !decimal.TryParse(upload.GetField("Longitude"), NumberStyles.Float, CultureInfo.InvariantCulture, out var longitude))
        {
            throw new AppValidationException("Valid Latitude and Longitude coordinates are required.");
        }

        ReportPriority? priority = null;
        var priorityRaw = upload.GetField("Priority");
        if (!string.IsNullOrWhiteSpace(priorityRaw))
        {
            if (!Enum.TryParse<ReportPriority>(priorityRaw, ignoreCase: true, out var parsedPriority))
            {
                throw new AppValidationException($"Invalid priority value '{priorityRaw}'.");
            }
            priority = parsedPriority;
        }

        Guid? wardId = null;
        var wardRaw = upload.GetField("WardId");
        if (!string.IsNullOrWhiteSpace(wardRaw) && Guid.TryParse(wardRaw, out var parsedWardId))
        {
            wardId = parsedWardId;
        }

        var request = new CreateReportRequest(
            title,
            description,
            categoryId,
            latitude,
            longitude,
            addressDescription,
            upload.GetField("AreaOrWard"),
            priority,
            upload.GetField("ClientSubmissionKey"),
            wardId,
            upload.GetField("TownOrSuburb"));

        var primaryRole = this.GetCurrentUserRoles().FirstOrDefault() ?? RoleNames.Resident;

        var created = await reportService.CreateReportAsync(
            request,
            upload.Files,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            primaryRole,
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<ReportDetailDto>.Ok(created, "Community report submitted with photographs."));
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> Update(
        Guid id,
        [FromBody] UpdateReportRequest request,
        CancellationToken ct)
    {
        var updated = await reportService.UpdateReportAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, "Report updated successfully."));
    }

    [HttpPost("{id:guid}/resident-info")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> AppendResidentInfo(
        Guid id,
        [FromBody] AppendResidentInfoRequest request,
        CancellationToken ct)
    {
        var updated = await reportService.AppendResidentInfoAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, "Additional information added to report."));
    }

    [HttpPost("{id:guid}/withdraw")]
    public async Task<ActionResult<ApiResponse<object?>>> Withdraw(
        Guid id,
        [FromBody] WithdrawReportDto? dto,
        CancellationToken ct)
    {
        await reportService.WithdrawReportAsync(
            id,
            dto?.Reason,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<object?>.Ok(null, "Report has been withdrawn."));
    }

    [HttpPost("{id:guid}/assign")]
    [Authorize(Policy = "MunicipalStaffOnly")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> Assign(
        Guid id,
        [FromBody] AssignReportRequest request,
        CancellationToken ct)
    {
        var updated = await reportService.AssignReportAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, "Report assigned to maintenance team."));
    }

    [HttpPatch("{id:guid}/municipality")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> AssignMunicipality(
        Guid id,
        [FromBody] AssignReportMunicipalityRequest request,
        CancellationToken ct)
    {
        var updated = await reportService.AssignReportMunicipalityAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, "Report assigned to verified municipality."));
    }

    [HttpPost("{id:guid}/acknowledge")]
    [Authorize(Policy = "WorkerOrStaff")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> Acknowledge(Guid id, CancellationToken ct)
    {
        var updated = await reportService.AcknowledgeAssignmentAsync(
            id,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, "Assignment acknowledged."));
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Policy = "WorkerOrStaff")]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> UpdateStatus(
        Guid id,
        [FromBody] UpdateReportStatusRequest request,
        CancellationToken ct)
    {
        var updated = await reportService.UpdateStatusAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return Ok(ApiResponse<ReportDetailDto>.Ok(updated, $"Report status updated to {request.Status}."));
    }

    [HttpPost("{id:guid}/comments")]
    public async Task<ActionResult<ApiResponse<ReportCommentDto>>> AddComment(
        Guid id,
        [FromBody] AddReportCommentRequest request,
        CancellationToken ct)
    {
        var comment = await reportService.AddCommentAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<ReportCommentDto>.Ok(comment, "Comment added."));
    }

    [HttpPost("{id:guid}/photos")]
    [Consumes("multipart/form-data")]
    [DisableFormValueModelBinding]
    [RequestSizeLimit(28 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ReportPhotoDto>>>> UploadPhotos(
        Guid id,
        CancellationToken ct = default)
    {
        using var upload = await MultipartUploadHelper.ReadBoundedMultipartAsync(
            Request,
            AppConstants.MaxPhotosPerUpload,
            AppConstants.MaxPhotoFileSizeBytes,
            ct);

        var photoType = PhotoType.Submission;
        var photoTypeRaw = upload.GetField("photoType");
        if (!string.IsNullOrWhiteSpace(photoTypeRaw))
        {
            if (!Enum.TryParse<PhotoType>(photoTypeRaw, ignoreCase: true, out var parsedType))
            {
                throw new AppValidationException($"Invalid photoType value '{photoTypeRaw}'.");
            }
            photoType = parsedType;
        }

        var caption = upload.GetField("caption");

        var uploaded = await reportService.UploadPhotosAsync(
            id,
            photoType,
            caption,
            upload.Files,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<IReadOnlyList<ReportPhotoDto>>.Ok(uploaded, "Photographs uploaded."));
    }

    [HttpGet("{id:guid}/photos/{photoId:guid}/file")]
    public async Task<IActionResult> DownloadPhoto(
        Guid id,
        Guid photoId,
        [FromQuery] bool thumbnail = false,
        CancellationToken ct = default)
    {
        var (bytes, contentType, fileName) = await reportService.GetPhotoFileAsync(
            id,
            photoId,
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            thumbnail,
            ct);

        Response.Headers.CacheControl = "private, max-age=3600";
        return File(bytes, contentType, fileName);
    }
}

