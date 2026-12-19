# API and Security

Swagger UI is available at `http://localhost:5080/swagger` when `Fixit.API` is running.

## Default System Administrator Account

On initial startup, the database seeder provisions the system roles, standard report categories, all 249 South African District and Local municipalities, and only the default System Administrator account:

| Role | Email | Default Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@fixit.gov.za` | `Admin@Fixit2026!` |

> **Important:** Change the default Administrator password via **Settings** immediately when deploying to production.

## Role Permissions

All permissions are enforced on the backend by `AccessControlService` and ASP.NET Core policies.

- **Administrator:** Manages municipalities, wards, municipality suggestions, categories, and `MunicipalStaff` accounts. Views all reports, audit logs, workers, and teams (read-only for workers and teams — cannot create teams or workers).
- **Municipal Staff:** Belongs to one municipality. Manages reports, Maintenance Workers, and Maintenance Teams in that municipality only. Cannot create or view other Municipal Staff accounts.
- **Maintenance Worker:** Belongs to one Local Municipality and one active team. Sees only their team, teammates, and assigned tasks. Unassigned workers see no teams or reports.
- **Resident:** Registers under a Local Municipality (Province → District → Local), submits reports, and sees only their own reports. Moving to another municipality preserves historical reports under the original municipality.

## Main API Endpoints

- **Auth (`/api/auth`):** `POST register`, `POST login`, `POST refresh`, `POST logout`, `POST forgot-password`, `POST reset-password`, `POST change-password`.
- **Municipalities (`/api/municipalities`):** `GET /` (filter by `province`, `type`, `districtMunicipalityId`, `search`), `GET /{id}`, `GET /{id}/summary` (Admin), `POST /` (Admin), `PUT /{id}` (Admin), `PATCH /{id}/deactivate` (Admin), `PATCH /{id}/activate` (Admin), `GET/POST/PUT /{id}/wards`, `GET/POST /suggestions`, `POST /suggestions/{id}/review` (Admin), `GET /seed-metadata` (Admin).
- **Users (`/api/users`):** `GET/PUT /me`, `GET /` (role-scoped), `POST /` (Admin creates Staff; Staff creates Workers in own municipality), `PUT /{id}`, `PATCH /{id}/status`.
- **Teams (`/api/teams`):** `GET /`, `GET /{id}`, `POST /` (Staff), `PUT /{id}` (Staff), `POST /{id}/members` (Staff), `DELETE /{id}/members/{workerId}` (Staff).
- **Reports (`/api/reports`):** `GET /`, `GET /{id}`, `POST /`, `POST /multipart`, `PUT /{id}`, `POST /{id}/resident-info`, `POST /{id}/withdraw`, `POST /{id}/assign` (Staff), `PATCH /{id}/municipality` (Admin), `POST /{id}/acknowledge` (Worker), `PATCH /{id}/status` (Worker/Staff), `POST /{id}/comments`, `POST /{id}/photos`, `GET /{id}/photos/{photoId}/file`, `GET /map`, `GET /statistics`, `GET /export`.
- **Official Documents (`/api/official-documents`):** `GET /categories` (Admin: 5/5 categories; Municipal Staff: 3/5 categories), `POST /generate` (generates downloadable QuestPDF document with unique sequential document number `FIXIT-ADM-YYYY-NNNNNN` or `FIXIT-MST-YYYY-NNNNNN`), `GET /history` (role- and municipality-scoped document generation audit history).
- **Location (`/api/location`):** `GET /reverse-geocode` (authenticated reverse geocoding via OpenStreetMap Nominatim with Photon fallback).
- **Categories, Notifications & Audit:** `/api/categories`, `/api/notifications`, `/api/audit-logs` (Admin), `/api/health`.

## Security Summary

- **Auth:** PBKDF2-SHA512 password hashing, 30-minute JWT tokens, rotating refresh tokens, and 15-minute lockout after 5 failed logins.
- **Server-Side Isolation:** `AccessControlService` loads each user's role, `MunicipalityId`, and active team from PostgreSQL on every request. Client-supplied `MunicipalityId` is never trusted.
- **Photos:** Stored in PostgreSQL `BYTEA` (`ReportPhotoContents`) and served only through authenticated endpoints after checking report access.
- **Audit Logs:** Admin-only read-only audit trail without storing personal IP addresses.

See [Data Protection Policy](../policies/data_protection.md) and [Access and Incident Policy](../policies/access_incident.md).
