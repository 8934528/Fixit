# Fixit System Architecture

## 1. Overview

Fixit uses Clean Architecture for the backend. It connects to a React web portal (used by Administrators, Municipal Staff, Maintenance Workers, and Residents) and a .NET MAUI Blazor Hybrid mobile app for Residents.

```text
+-------------------------------------------------------------------------+
|                              CLIENTS                                    |
|                                                                         |
|  +---------------------------------+  +------------------------------+  |
|  |   React Web Portal (Vite)       |  |  .NET MAUI Blazor Hybrid App |  |
|  | (Admin/Staff/Worker & Resident) |  |     (Resident Mobile App)    |  |
|  +----------------+----------------+  +--------------+---------------+  |
+-------------------|----------------------------------|------------------+
                    | HTTPS / REST JSON (JWT Bearer)   |
                    v                                  v
+-------------------------------------------------------------------------+
|                         Fixit.API (Presentation)                        |
|  Controllers | JWT Auth | RBAC Policies | Rate Limiting | Exception MW  |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                    Fixit.Applications (Application)                     |
|   Use-Case Services | DTOs | Validators | Interfaces | Status Rules     |
+-----------------+------------------------------------+------------------+
                  |                                    |
                  v                                    v
+-----------------------------------+  +----------------------------------+
|       Fixit.Domain (Domain)       |  | Fixit.Infrastructure (Infra)     |
| Entities | Enums | Domain Rules   |  | EF Core DbContext | PostgreSQL   |
| Value Invariants | Transitions    |  | Image Processing | Password Hasher |
+-----------------------------------+  +----------------------------------+
```

---

## 2. Backend Layers

- `Fixit.Domain`: Has no outside project links. Holds database entities, enums, and workflow rules.
- `Fixit.Shared`: Holds common API response wrappers, paging models, and shared constants.
- `Fixit.Applications`: Uses `Domain` and `Shared`. Defines DTOs, custom errors, and service interfaces.
- `Fixit.Infrastructure`: Uses `Applications`, `Domain`, and `Shared`. Handles PostgreSQL (including `BYTEA` binary photograph storage), EF Core migrations, initial system seeding (roles, report categories, and the default Administrator account), image validation/processing, and security services.
- `Fixit.API`: Entry point for the server. Sets up controllers, `.env` checks, middleware, rate limits, CORS, and Swagger.

---

## 3. Account Provisioning & Role Workflows

1. **System Seeding:** On startup, `DatabaseSeeder` ensures the four system roles (`Administrator`, `MunicipalStaff`, `MaintenanceWorker`, `Resident`), the 10 standard municipal report categories, and the default System Administrator account (`admin@fixit.gov.za`) exist.
2. **Staff & Worker Management:** Administrators sign in to the Web Portal and use the **Staff & Worker Accounts** section (`/users`) to create and manage `MunicipalStaff` and `MaintenanceWorker` accounts.
3. **Resident Self-Registration:** Residents self-register via `/register` on either the Web Portal or the Mobile App (`POST /api/auth/register`). They are automatically assigned the `Resident` role and can immediately sign in and submit community reports.

---

## 4. Report Status Workflow

The server controls how a report moves from one status to the next:

- `Submitted` -> `UnderReview`, `Verified`, `Rejected`, `Duplicate`, `Withdrawn` (by resident)
- `UnderReview` -> `Verified`, `AwaitingInformation`, `Rejected`, `Duplicate`, `Withdrawn` (by resident)
- `AwaitingInformation` -> `UnderReview`, `Verified`, `Rejected`
- `Verified` -> `Assigned`, `Rejected`, `Duplicate`
- `Assigned` -> `InProgress`, `Assigned` (reassigned), `Verified`
- `InProgress` -> `Resolved`, `AwaitingInformation`, `Assigned`
- `Resolved` -> `Reopened`
- `Rejected` / `Duplicate` -> `Reopened` (Admin or Staff)
- `Reopened` -> `UnderReview`, `Verified`, `Assigned`

Every status change saves a history record, sends a notification to the resident, and writes an audit log.

---

## 5. Security Design

1. **Environment Secrets:** Database settings and JWT keys come from `.env`. The server checks them before starting.
2. **Authentication:** Uses PBKDF2-SHA512 password hashing, 30-minute JWT access tokens, and database refresh tokens.
3. **Authorization:** Uses role policies (`AdminOnly`, `StaffOrAdmin`, `WorkerOrStaffOrAdmin`). Residents can only see their own reports. Workers can only update jobs assigned to them or their team.
4. **Photo Uploads:** Uses bounded zero-disk streaming multipart parsing, validates image magic bytes and decodes content for `JPEG`, `PNG`, and `WEBP` up to 5 MB, strips EXIF/IPTC/XMP metadata, resizes/re-encodes with thumbnails, stores binary data in PostgreSQL `BYTEA` (`ReportPhotoContents`), and serves photographs strictly through authorised API routes (`GET /api/reports/{reportId}/photos/{photoId}/file`).
