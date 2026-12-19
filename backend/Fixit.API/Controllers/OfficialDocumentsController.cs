using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/official-documents")]
[Authorize(Policy = "StaffOrAdmin")]
public class OfficialDocumentsController(IOfficialDocumentService documentService) : ControllerBase
{
    [HttpGet("categories")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<OfficialDocumentCategoryInfoDto>>>> GetCategories(
        CancellationToken ct = default)
    {
        var categories = await documentService.GetAvailableCategoriesAsync(this.GetCurrentUserId(), ct);
        return Ok(ApiResponse<IReadOnlyList<OfficialDocumentCategoryInfoDto>>.Ok(categories));
    }

    [HttpPost("generate")]
    public async Task<IActionResult> Generate(
        [FromBody] GenerateOfficialDocumentRequest request,
        CancellationToken ct = default)
    {
        var result = await documentService.GenerateDocumentAsync(
            request,
            this.GetCurrentUserId(),
            HttpContext.Connection.RemoteIpAddress?.ToString(),
            ct);

        Response.Headers["X-Document-Number"] = result.DocumentNumber;
        Response.Headers.CacheControl = "no-store";
        return File(result.PdfBytes, "application/pdf", result.FileName);
    }

    [HttpGet("history")]
    public async Task<ActionResult<ApiResponse<PagedResult<OfficialDocumentRecordDto>>>> GetHistory(
        [FromQuery] OfficialDocumentCategory? category = null,
        [FromQuery] Guid? municipalityId = null,
        [FromQuery] int pageNumber = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var history = await documentService.GetHistoryAsync(
            this.GetCurrentUserId(),
            category,
            municipalityId,
            pageNumber,
            pageSize,
            ct);

        return Ok(ApiResponse<PagedResult<OfficialDocumentRecordDto>>.Ok(history));
    }
}
