using System.Text;
using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

public class MultipartCreateReportForm
{
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public Guid CategoryId { get; set; }
    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public string AddressDescription { get; set; } = string.Empty;
    public string? AreaOrWard { get; set; }
    public ReportPriority? Priority { get; set; }
    public string? ClientSubmissionKey { get; set; }
    public IFormFileCollection? Photos { get; set; }
}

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
        CancellationToken ct = default)
    {
        var filter = new ReportQueryFilter(
            search, status, categoryId, priority, assignedTeamId, assignedWorkerId,
            areaOrWard, fromDateUtc, toDateUtc, null, null, null, null,
            sortBy, sortDescending, pageNumber, pageSize);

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
            MaxLng: maxLng);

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
        CancellationToken ct = default)
    {
        var filter = new ReportQueryFilter(
            Search: search,
            Status: status,
            CategoryId: categoryId,
            Priority: priority,
            AssignedTeamId: assignedTeamId);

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
    [RequestSizeLimit(30 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<ReportDetailDto>>> CreateMultipart(
        [FromForm] MultipartCreateReportForm form,
        CancellationToken ct)
    {
        var request = new CreateReportRequest(
            form.Title,
            form.Description,
            form.CategoryId,
            form.Latitude,
            form.Longitude,
            form.AddressDescription,
            form.AreaOrWard,
            form.Priority,
            form.ClientSubmissionKey);

        var files = form.Photos.ToFileDescriptors();
        var primaryRole = this.GetCurrentUserRoles().FirstOrDefault() ?? RoleNames.Resident;

        var created = await reportService.CreateReportAsync(
            request,
            files,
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
    [Authorize(Policy = "StaffOrAdmin")]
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

    [HttpPost("{id:guid}/acknowledge")]
    [Authorize(Policy = "WorkerOrStaffOrAdmin")]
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
    [Authorize(Policy = "WorkerOrStaffOrAdmin")]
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
    [RequestSizeLimit(30 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ReportPhotoDto>>>> UploadPhotos(
        Guid id,
        [FromForm] PhotoType photoType = PhotoType.Submission,
        [FromForm] string? caption = null,
        [FromForm] IFormFileCollection? files = null,
        CancellationToken ct = default)
    {
        var descriptors = (files ?? Request.Form.Files).ToFileDescriptors();
        var uploaded = await reportService.UploadPhotosAsync(
            id,
            photoType,
            caption,
            descriptors,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            this.GetCurrentUserRoles(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<IReadOnlyList<ReportPhotoDto>>.Ok(uploaded, "Photographs uploaded."));
    }

    [HttpGet("{id:guid}/photos/{photoId:guid}/file")]
    public async Task<IActionResult> DownloadPhoto(Guid id, Guid photoId, CancellationToken ct)
    {
        var (stream, contentType, fileName) = await reportService.GetPhotoFileAsync(
            id,
            photoId,
            this.GetCurrentUserId(),
            this.GetCurrentUserRoles(),
            ct);

        return File(stream, contentType, fileName);
    }
}

