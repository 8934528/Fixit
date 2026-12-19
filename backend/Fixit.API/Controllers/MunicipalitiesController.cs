using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Enums;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/municipalities")]
public class MunicipalitiesController(IMunicipalityService municipalityService) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MunicipalityDto>>>> GetAll(
        [FromQuery] SouthAfricanProvince? province = null,
        [FromQuery] MunicipalityType? type = null,
        [FromQuery] Guid? districtMunicipalityId = null,
        [FromQuery] string? search = null,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var isAdmin = User.Identity?.IsAuthenticated == true &&
                      this.GetCurrentUserRoles().Contains(RoleNames.Administrator);

        var filter = new MunicipalityQueryFilter(province, type, districtMunicipalityId, search, includeInactive);
        var list = await municipalityService.GetMunicipalitiesAsync(filter, isAdmin, ct);
        return Ok(ApiResponse<IReadOnlyList<MunicipalityDto>>.Ok(list));
    }

    [HttpGet("{id:guid}")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<MunicipalityDto>>> GetById(Guid id, CancellationToken ct)
    {
        var municipality = await municipalityService.GetMunicipalityByIdAsync(id, ct);
        return Ok(ApiResponse<MunicipalityDto>.Ok(municipality));
    }

    [HttpGet("{id:guid}/summary")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalitySummaryDto>>> GetSummary(Guid id, CancellationToken ct)
    {
        var summary = await municipalityService.GetMunicipalitySummaryAsync(id, ct);
        return Ok(ApiResponse<MunicipalitySummaryDto>.Ok(summary));
    }

    [HttpPost]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalityDto>>> Create(
        [FromBody] UpsertMunicipalityRequest request,
        CancellationToken ct)
    {
        var created = await municipalityService.CreateMunicipalityAsync(
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<MunicipalityDto>.Ok(created, "Municipality created."));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalityDto>>> Update(
        Guid id,
        [FromBody] UpsertMunicipalityRequest request,
        CancellationToken ct)
    {
        var updated = await municipalityService.UpdateMunicipalityAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MunicipalityDto>.Ok(updated, "Municipality updated."));
    }

    [HttpPatch("{id:guid}/deactivate")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalityDto>>> Deactivate(
        Guid id,
        [FromQuery] bool archive = false,
        CancellationToken ct = default)
    {
        var updated = await municipalityService.DeactivateMunicipalityAsync(
            id,
            archive,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MunicipalityDto>.Ok(updated, archive ? "Municipality archived." : "Municipality deactivated."));
    }

    [HttpPatch("{id:guid}/activate")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalityDto>>> Activate(Guid id, CancellationToken ct)
    {
        var updated = await municipalityService.ActivateMunicipalityAsync(
            id,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MunicipalityDto>.Ok(updated, "Municipality activated."));
    }

    [HttpGet("{id:guid}/wards")]
    [AllowAnonymous]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<WardDto>>>> GetWards(
        Guid id,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var isAdmin = User.Identity?.IsAuthenticated == true &&
                      this.GetCurrentUserRoles().Contains(RoleNames.Administrator);

        var wards = await municipalityService.GetWardsAsync(id, isAdmin && includeInactive, ct);
        return Ok(ApiResponse<IReadOnlyList<WardDto>>.Ok(wards));
    }

    [HttpPost("{id:guid}/wards")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<WardDto>>> CreateWard(
        Guid id,
        [FromBody] UpsertWardRequest request,
        CancellationToken ct)
    {
        var created = await municipalityService.CreateWardAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<WardDto>.Ok(created, "Ward created."));
    }

    [HttpPut("{id:guid}/wards/{wardId:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<WardDto>>> UpdateWard(
        Guid id,
        Guid wardId,
        [FromBody] UpsertWardRequest request,
        CancellationToken ct)
    {
        var updated = await municipalityService.UpdateWardAsync(
            id,
            wardId,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<WardDto>.Ok(updated, "Ward updated."));
    }

    [HttpGet("suggestions")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MunicipalitySuggestionDto>>>> GetSuggestions(
        [FromQuery] MunicipalitySuggestionStatus? status = null,
        [FromQuery] SouthAfricanProvince? province = null,
        CancellationToken ct = default)
    {
        var suggestions = await municipalityService.GetSuggestionsAsync(status, province, ct);
        return Ok(ApiResponse<IReadOnlyList<MunicipalitySuggestionDto>>.Ok(suggestions));
    }

    [HttpPost("suggestions")]
    [Authorize]
    public async Task<ActionResult<ApiResponse<MunicipalitySuggestionDto>>> CreateSuggestion(
        [FromBody] CreateMunicipalitySuggestionRequest request,
        CancellationToken ct)
    {
        var created = await municipalityService.CreateSuggestionAsync(
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<MunicipalitySuggestionDto>.Ok(created, "Municipality suggestion submitted for review."));
    }

    [HttpPost("suggestions/{suggestionId:guid}/review")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MunicipalitySuggestionDto>>> ReviewSuggestion(
        Guid suggestionId,
        [FromBody] ReviewMunicipalitySuggestionRequest request,
        CancellationToken ct)
    {
        var reviewed = await municipalityService.ReviewSuggestionAsync(
            suggestionId,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MunicipalitySuggestionDto>.Ok(reviewed, "Municipality suggestion reviewed."));
    }

    [HttpGet("seed-metadata")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ReferenceDataImportDto>>>> GetSeedMetadata(CancellationToken ct)
    {
        var metadata = await municipalityService.GetSeedMetadataAsync(ct);
        return Ok(ApiResponse<IReadOnlyList<ReferenceDataImportDto>>.Ok(metadata));
    }
}
