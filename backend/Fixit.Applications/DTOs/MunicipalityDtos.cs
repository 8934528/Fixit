using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record MunicipalityDto(
    Guid Id,
    string OfficialCode,
    string Name,
    SouthAfricanProvince Province,
    MunicipalityType Type,
    Guid? DistrictMunicipalityId,
    string? DistrictMunicipalityName,
    string? DistrictMunicipalityCode,
    bool IsActive,
    bool IsArchived,
    string? DataSource,
    string? DataVersion,
    int WardCount,
    int LocalMunicipalityCount,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc
);

public record UpsertMunicipalityRequest(
    [Required, MaxLength(20)] string OfficialCode,
    [Required, MaxLength(150)] string Name,
    [Required] SouthAfricanProvince Province,
    [Required] MunicipalityType Type,
    Guid? DistrictMunicipalityId = null,
    bool IsActive = true
);

public record MunicipalityQueryFilter(
    SouthAfricanProvince? Province = null,
    MunicipalityType? Type = null,
    Guid? DistrictMunicipalityId = null,
    string? Search = null,
    bool IncludeInactive = false
);

public record WardDto(
    Guid Id,
    Guid MunicipalityId,
    string MunicipalityName,
    int WardNumber,
    string? OfficialCode,
    string Name,
    bool IsActive,
    DateTime CreatedAtUtc
);

public record UpsertWardRequest(
    [Range(1, 500)] int WardNumber,
    [MaxLength(30)] string? OfficialCode,
    [Required, MaxLength(120)] string Name,
    bool IsActive = true
);

public record CreateMunicipalitySuggestionRequest(
    [Required, MaxLength(150)] string SuggestedName,
    [Required] SouthAfricanProvince Province,
    MunicipalityType? MunicipalityType = null
);

public record ReviewMunicipalitySuggestionRequest(
    [Required] MunicipalitySuggestionStatus Decision,
    Guid? TargetMunicipalityId = null,
    [MaxLength(20)] string? NewMunicipalityCode = null,
    [MaxLength(150)] string? NewMunicipalityName = null,
    MunicipalityType? NewMunicipalityType = null,
    Guid? NewDistrictMunicipalityId = null,
    [MaxLength(1000)] string? ReviewNotes = null,
    bool LinkPendingReports = true
);

public record MunicipalitySuggestionDto(
    Guid Id,
    string SuggestedName,
    SouthAfricanProvince Province,
    MunicipalityType? MunicipalityType,
    Guid SubmittedByUserId,
    string SubmittedByName,
    string SubmittedByEmail,
    MunicipalitySuggestionStatus Status,
    string? ReviewNotes,
    Guid? ReviewedByAdminId,
    string? ReviewedByAdminName,
    DateTime? ReviewedAtUtc,
    Guid? ApprovedMunicipalityId,
    string? ApprovedMunicipalityName,
    DateTime CreatedAtUtc
);

public record ReferenceDataImportDto(
    Guid Id,
    string DatasetName,
    string Source,
    string Version,
    int RecordCount,
    DateTime ImportedAtUtc
);

public record AssignReportMunicipalityRequest(
    [Required] Guid MunicipalityId,
    Guid? WardId = null,
    [MaxLength(1000)] string? Notes = null
);

public record MunicipalitySummaryDto(
    MunicipalityDto Municipality,
    int TotalReports,
    int OpenReports,
    int InProgressReports,
    int ResolvedReports,
    int ResidentCount,
    IReadOnlyList<UserProfileDto> MunicipalStaff,
    IReadOnlyList<UserProfileDto> MaintenanceWorkers,
    IReadOnlyList<MaintenanceTeamDto> MaintenanceTeams
);
