using System.Globalization;
using System.Text.Json;
using Fixit.Applications.DTOs;
using Fixit.Applications.Exceptions;
using Fixit.Applications.Interfaces;
using Fixit.Domain.Rules;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;

namespace Fixit.Infrastructure.Services;

public sealed class NominatimGeocodingService(
    HttpClient httpClient,
    IMemoryCache memoryCache,
    ILogger<NominatimGeocodingService> logger) : IGeocodingService
{
    private const string ProviderName = "OpenStreetMap Nominatim";
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(15);

    public async Task<ReverseGeocodeResultDto> ReverseGeocodeAsync(
        decimal latitude,
        decimal longitude,
        CancellationToken ct = default)
    {
        if (!ReportWorkflowRules.AreValidCoordinates(latitude, longitude))
        {
            throw new AppValidationException("Coordinates are outside valid geographical bounds.");
        }

        var roundedLat = Math.Round(latitude, 6);
        var roundedLng = Math.Round(longitude, 6);
        var cacheKey = $"revgeo:{Math.Round(roundedLat, 5):F5},{Math.Round(roundedLng, 5):F5}";

        if (memoryCache.TryGetValue(cacheKey, out ReverseGeocodeResultDto? cached) && cached is not null)
        {
            return cached with { Latitude = roundedLat, Longitude = roundedLng };
        }

        var latStr = roundedLat.ToString("0.######", CultureInfo.InvariantCulture);
        var lngStr = roundedLng.ToString("0.######", CultureInfo.InvariantCulture);
        try
        {
            var result = await TryNominatimAsync(roundedLat, roundedLng, latStr, lngStr, ct)
                         ?? await TryPhotonAsync(roundedLat, roundedLng, latStr, lngStr, ct)
                         ?? Unresolved(roundedLat, roundedLng);

            if (result.Resolved)
            {
                memoryCache.Set(cacheKey, result, CacheDuration);
            }

            return result;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Reverse geocoding failed for ({Lat}, {Lng}).", latStr, lngStr);
            return Unresolved(roundedLat, roundedLng);
        }
    }

    private async Task<ReverseGeocodeResultDto?> TryNominatimAsync(
        decimal roundedLat,
        decimal roundedLng,
        string latStr,
        string lngStr,
        CancellationToken ct)
    {
        var requestUri = $"reverse?format=jsonv2&lat={latStr}&lon={lngStr}&addressdetails=1&zoom=18&accept-language=en";
        try
        {
            using var response = await httpClient.GetAsync(requestUri, ct);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning(
                    "Nominatim returned HTTP {StatusCode} for ({Lat}, {Lng}).",
                    (int)response.StatusCode,
                    latStr,
                    lngStr);
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            var root = doc.RootElement;

            if (root.TryGetProperty("error", out _))
            {
                return null;
            }

            var displayName = TryGetString(root, "display_name");
            var placeName = TryGetString(root, "name");

            string? houseNumber = null;
            string? road = null;
            string? suburb = null;
            string? cityOrTown = null;
            string? province = null;
            string? postalCode = null;
            string? country = null;
            string? landmark = null;

            if (root.TryGetProperty("address", out var addr) && addr.ValueKind == JsonValueKind.Object)
            {
                houseNumber = TryGetFirst(addr, "house_number");
                road = TryGetFirst(addr, "road", "pedestrian", "footway", "path", "residential", "street", "highway");
                suburb = TryGetFirst(addr, "suburb", "neighbourhood", "quarter", "city_district", "hamlet", "residential");
                cityOrTown = TryGetFirst(addr, "city", "town", "village", "municipality", "county");
                province = TryGetFirst(addr, "state", "province", "region");
                postalCode = TryGetFirst(addr, "postcode");
                country = TryGetFirst(addr, "country");
                landmark = TryGetFirst(
                    addr,
                    "amenity",
                    "building",
                    "shop",
                    "leisure",
                    "tourism",
                    "historic",
                    "public_building",
                    "office",
                    "man_made");
            }

            if (string.IsNullOrWhiteSpace(landmark) &&
                !string.IsNullOrWhiteSpace(placeName) &&
                !string.Equals(placeName, road, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(placeName, suburb, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(placeName, cityOrTown, StringComparison.OrdinalIgnoreCase))
            {
                landmark = placeName;
            }

            var streetAddress = BuildStreetAddress(houseNumber, road);
            var formattedAddress = BuildFormattedAddress(streetAddress, landmark, suburb, cityOrTown, province, displayName);
            if (string.IsNullOrWhiteSpace(formattedAddress))
            {
                return null;
            }

            return new ReverseGeocodeResultDto(
                Latitude: roundedLat,
                Longitude: roundedLng,
                FormattedAddress: formattedAddress,
                StreetAddress: streetAddress,
                Suburb: suburb,
                CityOrTown: cityOrTown,
                Province: province,
                PostalCode: postalCode,
                Country: country,
                Landmark: landmark,
                Provider: ProviderName,
                Resolved: true);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Nominatim reverse geocoding error for ({Lat}, {Lng}).", latStr, lngStr);
            return null;
        }
    }

    private async Task<ReverseGeocodeResultDto?> TryPhotonAsync(
        decimal roundedLat,
        decimal roundedLng,
        string latStr,
        string lngStr,
        CancellationToken ct)
    {
        try
        {
            using var response = await httpClient.GetAsync($"https://photon.komoot.io/reverse?lat={latStr}&lon={lngStr}&lang=en", ct);
            if (!response.IsSuccessStatusCode)
            {
                return null;
            }

            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            using var doc = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            if (!doc.RootElement.TryGetProperty("features", out var features) ||
                features.ValueKind != JsonValueKind.Array ||
                features.GetArrayLength() == 0)
            {
                return null;
            }

            var first = features[0];
            if (!first.TryGetProperty("properties", out var props) || props.ValueKind != JsonValueKind.Object)
            {
                return null;
            }

            var houseNumber = TryGetString(props, "housenumber");
            var road = TryGetString(props, "street");
            var name = TryGetString(props, "name");
            var suburb = TryGetFirst(props, "district", "locality");
            var cityOrTown = TryGetFirst(props, "city", "county");
            var province = TryGetString(props, "state");
            var postalCode = TryGetString(props, "postcode");
            var country = TryGetString(props, "country");

            var landmark = !string.IsNullOrWhiteSpace(name) &&
                           !string.Equals(name, road, StringComparison.OrdinalIgnoreCase) &&
                           !string.Equals(name, suburb, StringComparison.OrdinalIgnoreCase) &&
                           !string.Equals(name, cityOrTown, StringComparison.OrdinalIgnoreCase)
                ? name
                : null;

            var streetAddress = BuildStreetAddress(houseNumber, road);
            var formattedAddress = BuildFormattedAddress(streetAddress, landmark, suburb, cityOrTown, province, name);
            if (string.IsNullOrWhiteSpace(formattedAddress))
            {
                return null;
            }

            return new ReverseGeocodeResultDto(
                Latitude: roundedLat,
                Longitude: roundedLng,
                FormattedAddress: formattedAddress,
                StreetAddress: streetAddress,
                Suburb: suburb,
                CityOrTown: cityOrTown,
                Province: province,
                PostalCode: postalCode,
                Country: country,
                Landmark: landmark,
                Provider: "OpenStreetMap Photon",
                Resolved: true);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Photon reverse geocoding error for ({Lat}, {Lng}).", latStr, lngStr);
            return null;
        }
    }

    private static ReverseGeocodeResultDto Unresolved(decimal lat, decimal lng) =>
        new(
            Latitude: lat,
            Longitude: lng,
            FormattedAddress: null,
            StreetAddress: null,
            Suburb: null,
            CityOrTown: null,
            Province: null,
            PostalCode: null,
            Country: null,
            Landmark: null,
            Provider: ProviderName,
            Resolved: false);

    private static string? BuildStreetAddress(string? houseNumber, string? road)
    {
        if (!string.IsNullOrWhiteSpace(houseNumber) && !string.IsNullOrWhiteSpace(road))
        {
            return $"{houseNumber.Trim()} {road.Trim()}";
        }

        if (!string.IsNullOrWhiteSpace(road))
        {
            return road.Trim();
        }

        return null;
    }

    private static string? BuildFormattedAddress(
        string? streetAddress,
        string? landmark,
        string? suburb,
        string? cityOrTown,
        string? province,
        string? displayName)
    {
        var parts = new List<string>();

        static void AddUnique(List<string> target, string? value)
        {
            var trimmed = value?.Trim();
            if (string.IsNullOrWhiteSpace(trimmed)) return;
            if (!target.Any(p => string.Equals(p, trimmed, StringComparison.OrdinalIgnoreCase)))
            {
                target.Add(trimmed);
            }
        }

        if (!string.IsNullOrWhiteSpace(streetAddress))
        {
            AddUnique(parts, streetAddress);
            if (!string.IsNullOrWhiteSpace(landmark))
            {
                AddUnique(parts, landmark);
            }
        }
        else if (!string.IsNullOrWhiteSpace(landmark))
        {
            AddUnique(parts, landmark);
        }

        AddUnique(parts, suburb);
        AddUnique(parts, cityOrTown);

        if (parts.Count == 0)
        {
            AddUnique(parts, province);
        }

        if (parts.Count > 0)
        {
            var combined = string.Join(", ", parts);
            return combined.Length > 300 ? combined[..300] : combined;
        }

        if (!string.IsNullOrWhiteSpace(displayName))
        {
            var fallback = displayName.Trim();
            return fallback.Length > 300 ? fallback[..300] : fallback;
        }

        return null;
    }

    private static string? TryGetFirst(JsonElement element, params string[] keys)
    {
        foreach (var key in keys)
        {
            var val = TryGetString(element, key);
            if (!string.IsNullOrWhiteSpace(val))
            {
                return val;
            }
        }

        return null;
    }

    private static string? TryGetString(JsonElement element, string propertyName)
    {
        if (element.TryGetProperty(propertyName, out var prop) && prop.ValueKind == JsonValueKind.String)
        {
            var str = prop.GetString()?.Trim();
            return string.IsNullOrWhiteSpace(str) ? null : str;
        }

        return null;
    }
}
