# Fixit System Architecture

## 1. Overview

Fixit uses Clean Architecture for the backend. It connects to a React web portal for staff and a .NET MAUI app for residents.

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

## 2. Backend Layers

- `Fixit.Domain`: Has no outside project links. Holds database entities, enums, and workflow rules.
- `Fixit.Shared`: Holds common API response wrappers, paging models, and shared constants.
- `Fixit.Applications`: Uses `Domain` and `Shared`. Defines DTOs, custom errors, and service interfaces.
- `Fixit.Infrastructure`: Uses `Applications`, `Domain`, and `Shared`. Handles PostgreSQL, EF Core migrations, seed data, file storage, and security services.
- `Fixit.API`: Entry point for the server. Sets up controllers, `.env` checks, middleware, rate limits, CORS, and Swagger.

---

## 3. Report Status Workflow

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

## 4. Security Design

1. **Environment Secrets:** Database settings and JWT keys come from `.env`. The server checks them before starting.
2. **Authentication:** Uses PBKDF2-SHA512 password hashing, 30-minute JWT access tokens, and database refresh tokens.
3. **Authorization:** Uses role policies (`AdminOnly`, `StaffOrAdmin`, `WorkerOrStaffOrAdmin`). Residents can only see their own reports. Workers can only update jobs assigned to them or their team.
4. **Photo Uploads:** Checks file headers for `JPEG`, `PNG`, and `WEBP`. Limits files to 5 MB, renames them with GUIDs, and serves them through protected API routes.
