# Project Architecture

Fixit uses a Clean Architecture backend (ASP.NET Core 10 + PostgreSQL), a React web portal, and a .NET MAUI Blazor Hybrid mobile app.

## Backend (`backend/`)

- **`Fixit.Domain`:** Core entities, enums, and report workflow rules (`ReportWorkflowRules`).
- **`Fixit.Shared`:** Shared API responses, pagination wrappers, role constants, and upload limits.
- **`Fixit.Applications`:** DTOs, custom exceptions, and service interfaces.
- **`Fixit.Infrastructure`:** `FixitDbContext`, EF Core migrations, seeders (`DatabaseSeeder`, `MunicipalityDataSeeder`, `sa_municipalities.json`), `AccessControlService`, `MunicipalityService`, `AuthService`, `UserService`, `TeamService`, `ReportService`, `OfficialDocumentService`, `OfficialPdfGenerator` (QuestPDF), `NominatimGeocodingService`, and `ImageProcessingService`.
- **`Fixit.API`:** REST controllers, JWT auth, authorization policies, rate limiting, CORS, and Swagger UI.

## Clients

- **Web Portal (`frontend/fixit-web/`):** Role-specific layouts for Administrator, Municipal Staff, Maintenance Worker, and Resident. Uses `MunicipalitySelector` for Province → District Municipality → Local Municipality → Ward/Suburb selection.
- **Mobile App (`mobile/Fixit.Mobile/`):** .NET MAUI Blazor Hybrid app for Residents (registration, reporting, GPS, camera, offline drafts) and Maintenance Workers (assigned tasks and My Team).

## South African Municipality Structure

```text
South Africa → Province (9) → District Municipality (44) → Local Municipality (205) → Ward / Town / Suburb
```

- **249 official municipalities** from the **Municipal Demarcation Board (MDB)** are seeded into PostgreSQL from `sa_municipalities.json` (44 District and 205 Local).
- Local municipalities link to their parent District via `DistrictMunicipalityId`. District municipalities have `DistrictMunicipalityId = null`.
- Maintenance Workers and Maintenance Teams belong to a Local Municipality.
- Residents who cannot find their municipality can select **Other / Municipality not listed** to submit a pending `MunicipalitySuggestion`. Until approved by an Administrator, their reports are flagged `RequiresCentralReview = true`.

## Core Database Entities

- **Municipalities:** `Municipality`, `Ward`, `MunicipalitySuggestion`, `ReferenceDataImport`.
- **Users & Teams:** `User`, `Role`, `UserRole`, `MaintenanceTeam`, `MaintenanceTeamMember`, `RefreshToken`.
- **Reports & Photos:** `ReportCategory`, `CommunityReport`, `ReportAssignment`, `ReportStatusHistory`, `ReportComment`, `ReportPhoto`, `ReportPhotoContent`.
- **Operations:** `Notification`, `NotificationPreference`, `AuditLog`, `OfficialDocumentRecord`, `OfficialDocumentSequence`.

## Report Workflow & PostgreSQL Image Storage

1. Resident submits a report. The server assigns `MunicipalityId` from their verified profile.
2. Municipal Staff in that municipality receive a notification, verify the report, and assign an active team in their municipality.
3. Active team members receive a notification, acknowledge the task, update status (`InProgress` → `Resolved`), and upload progress/resolution photos.
4. Photos are validated (`JPEG`, `PNG`, `WEBP`, max 5 MB, max 5 per upload), stripped of EXIF metadata, resized with a `WEBP` thumbnail, and stored in PostgreSQL `BYTEA` (`ReportPhotoContents`) — never in public upload folders.
