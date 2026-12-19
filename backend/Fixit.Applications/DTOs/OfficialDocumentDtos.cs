using System.ComponentModel.DataAnnotations;
using Fixit.Domain.Enums;

namespace Fixit.Applications.DTOs;

public record OfficialDocumentCategoryInfoDto(
    OfficialDocumentCategory Category,
    string Key,
    string Title,
    string Description,
    bool SupportsMunicipalityFilter
);

public record GenerateOfficialDocumentRequest(
    [Required] OfficialDocumentCategory Category,
    Guid? MunicipalityId = null
);

public record OfficialDocumentRecordDto(
    Guid Id,
    string DocumentNumber,
    OfficialDocumentCategory Category,
    string CategoryLabel,
    string DocumentTitle,
    Guid GeneratedByUserId,
    string GeneratedByFullName,
    string GeneratedByRole,
    Guid? MunicipalityId,
    string? MunicipalityName,
    DocumentGenerationStatus Status,
    int RecordCount,
    string? FailureReason,
    DateTime GeneratedAtUtc
);

public record GeneratedPdfDocumentResult(
    byte[] PdfBytes,
    string FileName,
    string DocumentNumber,
    OfficialDocumentRecordDto Record
);

public record OfficialPdfColumn(
    string Header,
    float RelativeWidth = 1f,
    bool AlignRight = false
);

public record OfficialPdfPayload(
    string DocumentNumber,
    string DocumentTitle,
    string CategoryLabel,
    string? MunicipalityName,
    string GeneratedByFullName,
    string GeneratedByRole,
    DateTime GeneratedAtUtc,
    IReadOnlyList<KeyValuePair<string, string>> SummaryMetrics,
    IReadOnlyList<OfficialPdfColumn> Columns,
    IReadOnlyList<IReadOnlyList<string>> Rows,
    string EmptyMessage
);
