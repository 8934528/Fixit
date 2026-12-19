using System.Reflection;
using System.Text.Json;
using System.Text.Json.Serialization;
using Fixit.Domain.Entities;
using Fixit.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Fixit.Infrastructure.Persistence;

public static class MunicipalityDataSeeder
{
    private const string ResourceName = "Fixit.Infrastructure.Persistence.SeedData.sa_municipalities.json";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private sealed record MunicipalitySeedDataset(
        string DatasetName,
        string Source,
        string Version,
        List<MunicipalitySeedItem> Municipalities);

    private sealed record MunicipalitySeedItem(
        string Code,
        string Name,
        SouthAfricanProvince Province,
        MunicipalityType Type,
        string? DistrictCode);

    public static async Task SeedAsync(
        FixitDbContext db,
        ILogger logger,
        CancellationToken ct = default)
    {
        var assembly = typeof(MunicipalityDataSeeder).Assembly;
        await using var stream = assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded municipality seed resource '{ResourceName}' could not be found.");

        var dataset = await JsonSerializer.DeserializeAsync<MunicipalitySeedDataset>(stream, JsonOptions, ct)
            ?? throw new InvalidOperationException("Failed to deserialize South African municipality seed dataset.");

        var alreadyImported = await db.ReferenceDataImports
            .AsNoTracking()
            .AnyAsync(i => i.DatasetName == dataset.DatasetName && i.Version == dataset.Version, ct);

        var existingCount = await db.Municipalities.AsNoTracking().CountAsync(ct);
        if (alreadyImported && existingCount >= dataset.Municipalities.Count)
        {
            return;
        }

        var existingByCode = await db.Municipalities
            .ToDictionaryAsync(m => m.OfficialCode, StringComparer.OrdinalIgnoreCase, ct);

        var now = DateTime.UtcNow;
        var addedCount = 0;

        // District municipalities (no parent district)
        foreach (var item in dataset.Municipalities.Where(m => m.Type == MunicipalityType.District))
        {
            var code = item.Code.Trim().ToUpperInvariant();
            if (existingByCode.ContainsKey(code))
            {
                continue;
            }

            var entity = new Municipality
            {
                OfficialCode = code,
                Name = item.Name.Trim(),
                Province = item.Province,
                Type = item.Type,
                DistrictMunicipalityId = null,
                IsActive = true,
                IsArchived = false,
                DataSource = dataset.Source,
                DataVersion = dataset.Version,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            db.Municipalities.Add(entity);
            existingByCode[code] = entity;
            addedCount++;
        }

        if (addedCount > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        // Local municipalities linked to their parent District municipality
        var addedLocals = 0;
        foreach (var item in dataset.Municipalities.Where(m => m.Type == MunicipalityType.Local))
        {
            var code = item.Code.Trim().ToUpperInvariant();
            if (existingByCode.ContainsKey(code))
            {
                continue;
            }

            Guid? districtId = null;
            if (!string.IsNullOrWhiteSpace(item.DistrictCode) &&
                existingByCode.TryGetValue(item.DistrictCode.Trim().ToUpperInvariant(), out var district))
            {
                districtId = district.Id;
            }

            var entity = new Municipality
            {
                OfficialCode = code,
                Name = item.Name.Trim(),
                Province = item.Province,
                Type = MunicipalityType.Local,
                DistrictMunicipalityId = districtId,
                IsActive = true,
                IsArchived = false,
                DataSource = dataset.Source,
                DataVersion = dataset.Version,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            db.Municipalities.Add(entity);
            existingByCode[code] = entity;
            addedLocals++;
        }

        if (addedLocals > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        if (!alreadyImported)
        {
            db.ReferenceDataImports.Add(new ReferenceDataImport
            {
                DatasetName = dataset.DatasetName,
                Source = dataset.Source,
                Version = dataset.Version,
                RecordCount = dataset.Municipalities.Count,
                ImportedAtUtc = now
            });
            await db.SaveChangesAsync(ct);
        }

        logger.LogInformation(
            "South African municipality seed verified ({Dataset} {Version}): {Added} new record(s) inserted; total {Total}.",
            dataset.DatasetName,
            dataset.Version,
            addedCount + addedLocals,
            existingByCode.Count);
    }
}
