using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Rules;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/location")]
[Authorize]
public class LocationController(IGeocodingService geocodingService) : ControllerBase
{
    [HttpGet("reverse-geocode")]
    public async Task<ActionResult<ApiResponse<ReverseGeocodeResultDto>>> ReverseGeocode(
        [FromQuery] decimal lat,
        [FromQuery] decimal lng,
        CancellationToken ct = default)
    {
        if (!ReportWorkflowRules.AreValidCoordinates(lat, lng))
        {
            throw new AppValidationException("Valid latitude (-90 to 90) and longitude (-180 to 180) are required.");
        }

        var result = await geocodingService.ReverseGeocodeAsync(lat, lng, ct);
        return Ok(ApiResponse<ReverseGeocodeResultDto>.Ok(result));
    }
}
