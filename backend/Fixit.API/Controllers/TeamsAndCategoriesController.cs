using Fixit.Applications.DTOs;
using Fixit.Applications.Interfaces;
using Fixit.Shared.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Fixit.API.Controllers;

[ApiController]
[Route("api/categories")]
[Authorize]
public class CategoriesController(ICategoryService categoryService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<CategoryDto>>>> GetAll(
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var isAdmin = this.GetCurrentUserRoles().Contains(RoleNames.Administrator);
        var categories = await categoryService.GetCategoriesAsync(isAdmin && includeInactive, ct);
        return Ok(ApiResponse<IReadOnlyList<CategoryDto>>.Ok(categories));
    }

    [HttpPost]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<CategoryDto>>> Create([FromBody] UpsertCategoryRequest request, CancellationToken ct)
    {
        var created = await categoryService.CreateCategoryAsync(
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<CategoryDto>.Ok(created, "Category created."));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<CategoryDto>>> Update(
        Guid id,
        [FromBody] UpsertCategoryRequest request,
        CancellationToken ct)
    {
        var updated = await categoryService.UpdateCategoryAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<CategoryDto>.Ok(updated, "Category updated."));
    }
}

[ApiController]
[Route("api/teams")]
[Authorize(Policy = "WorkerOrStaffOrAdmin")]
public class TeamsController(ITeamService teamService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<MaintenanceTeamDto>>>> GetAll(
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var roles = this.GetCurrentUserRoles();
        var isAdminOrStaff = roles.Contains(RoleNames.Administrator) || roles.Contains(RoleNames.MunicipalStaff);
        var list = await teamService.GetTeamsAsync(isAdminOrStaff && includeInactive, ct);

        if (!isAdminOrStaff && roles.Contains(RoleNames.MaintenanceWorker))
        {
            var workerId = this.GetCurrentUserId();
            list = list.Where(t => t.Members.Any(m => m.WorkerId == workerId)).ToList();
        }

        return Ok(ApiResponse<IReadOnlyList<MaintenanceTeamDto>>.Ok(list));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ApiResponse<MaintenanceTeamDto>>> GetById(Guid id, CancellationToken ct)
    {
        var team = await teamService.GetTeamByIdAsync(id, ct);
        return Ok(ApiResponse<MaintenanceTeamDto>.Ok(team));
    }

    [HttpPost]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MaintenanceTeamDto>>> Create([FromBody] UpsertMaintenanceTeamRequest request, CancellationToken ct)
    {
        var created = await teamService.CreateTeamAsync(
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return StatusCode(StatusCodes.Status201Created, ApiResponse<MaintenanceTeamDto>.Ok(created, "Maintenance team created."));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "AdminOnly")]
    public async Task<ActionResult<ApiResponse<MaintenanceTeamDto>>> Update(
        Guid id,
        [FromBody] UpsertMaintenanceTeamRequest request,
        CancellationToken ct)
    {
        var updated = await teamService.UpdateTeamAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MaintenanceTeamDto>.Ok(updated, "Maintenance team updated."));
    }

    [HttpPost("{id:guid}/members")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<MaintenanceTeamDto>>> AddMember(
        Guid id,
        [FromBody] AddTeamMemberRequest request,
        CancellationToken ct)
    {
        var updated = await teamService.AddMemberAsync(
            id,
            request,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MaintenanceTeamDto>.Ok(updated, "Worker added to maintenance team."));
    }

    [HttpDelete("{id:guid}/members/{workerId:guid}")]
    [Authorize(Policy = "StaffOrAdmin")]
    public async Task<ActionResult<ApiResponse<MaintenanceTeamDto>>> RemoveMember(
        Guid id,
        Guid workerId,
        CancellationToken ct)
    {
        var updated = await teamService.RemoveMemberAsync(
            id,
            workerId,
            this.GetCurrentUserId(),
            this.GetCurrentUserEmail(),
            ct);

        return Ok(ApiResponse<MaintenanceTeamDto>.Ok(updated, "Worker removed from maintenance team."));
    }
}

