# Fixit System Architecture

## 1. Architectural Overview

Fixit follows a **Clean Architecture** (Onion/Layered) design pattern for its backend, paired with a modular **React 18+ TypeScript** single-page application for municipal administration and a **.NET 10 MAUI Blazor Hybrid** application for resident reporting.

```text
+-------------------------------------------------------------------------+
|                              CLIENTS                                    |
|                                                                         |
|  +---------------------------------+  +------------------------------+  |
|  |   React Web Dashboard (Vite)    |  |  .NET MAUI Blazor Hybrid App |  |
|  | (Admin / Staff / Worker Portal) |  |     (Resident Mobile App)    |  |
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
| Value Invariants | Transitions    |  | File Storage | Password Hasher   |
+-----------------------------------+  +----------------------------------+
```

---

## 2. Project Dependency Direction

- `Fixit.Domain`: Zero external project dependencies. Contains core entities, domain enums, and state transition invariants.
- `Fixit.Shared`: Zero domain/infrastructure dependencies. Contains common API response wrappers, pagination models, and shared constants.
- `Fixit.Applications`: Depends on `Fixit.Domain` and `Fixit.Shared`. Defines service contracts (`IAuthService`, `IReportService`, `IUserService`, `ITeamService`, `ICategoryService`, `INotificationService`, `IAuditService`, `IFileStorageService`) and implements business workflows.
- `Fixit.Infrastructure`: Depends on `Fixit.Applications`, `Fixit.Domain`, and `Fixit.Shared`. Implements EF Core `FixitDbContext`, PostgreSQL migrations, database seeding, local/volume controlled file storage, and JWT/cryptographic services.
- `Fixit.API`: Depends on `Fixit.Applications`, `Fixit.Infrastructure`, and `Fixit.Shared`. Configures dependency injection, environment variable validation, middleware, rate limiting, CORS, OpenAPI, and REST controllers.

---

## 3. Report Lifecycle & State Machine

Reports progress through controlled state transitions enforced on the backend:

- `Submitted` -> `UnderReview`, `Verified`, `Rejected`, `Duplicate`, `Withdrawn` (by owner)
- `UnderReview` -> `Verified`, `AwaitingInformation`, `Rejected`, `Duplicate`, `Withdrawn` (by owner)
- `AwaitingInformation` -> `UnderReview`, `Verified`, `Rejected`
- `Verified` -> `Assigned`, `Rejected`, `Duplicate`
- `Assigned` -> `InProgress`, `Assigned` (reassignment), `Verified`
- `InProgress` -> `Resolved`, `AwaitingInformation`, `Assigned`
- `Resolved` -> `Reopened`
- `Rejected` / `Duplicate` -> `Reopened` (Admin/Staff override)
- `Reopened` -> `UnderReview`, `Verified`, `Assigned`

Every status change creates an immutable `ReportStatusHistory` record, triggers a `Notification` to the submitting resident, and writes an `AuditLog` entry.

---

## 4. Security Architecture

1. **Environment-Driven Secrets:** `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_KEY`, `JWT_ISSUER`, and `JWT_AUDIENCE` are loaded from `.env` / environment variables and validated at startup.
2. **Authentication:** PBKDF2-SHA512 salted password hashing, short-lived JWT access tokens (30 minutes), and database-backed rotating refresh tokens.
3. **Authorization:** Role-based policies (`AdminOnly`, `StaffOrAdmin`, `WorkerOrStaffOrAdmin`, `AuthenticatedUser`) combined with resource-level checks ensuring residents can only view/modify their own reports and workers can only update tasks assigned to them or their team.
4. **File Upload Verification:** Binary magic-byte inspection (`JPEG`, `PNG`, `WEBP`), 5 MB size cap, sanitized GUID naming, storage outside `wwwroot`, and authenticated retrieval via `/api/reports/{reportId}/photos/{photoId}/file`.

