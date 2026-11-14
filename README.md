# Fixit — Community Issue Reporting and Management System

## Technology Stack Badges

![.NET 10](https://img.shields.io/badge/.NET-10.0-512bd4?style=for-the-badge&logo=dotnet)
![C#](https://img.shields.io/badge/C%23-239120?style=for-the-badge&logo=c-sharp&logoColor=white)
![React 18](https://img.shields.io/badge/React-18.3+-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7+-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-Enabled-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![.NET MAUI](https://img.shields.io/badge/.NET_MAUI-10.0-512BD4?style=for-the-badge&logo=dotnet)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791?style=for-the-badge&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![GitHub](https://img.shields.io/badge/GitHub-Enabled-181717?style=for-the-badge&logo=github)

---

## 1. Project Name

**Fixit** — Community Issue Reporting and Management System

---

## 2. Project Description

Fixit is an integrated civic platform that enables community residents to report public infrastructure defects and environmental hazards via a mobile application while empowering municipal administrators, supervisors, and maintenance teams to verify, assign, track, and resolve those issues through a web operations portal.

---

## 3. Problem Statement

Communities frequently experience infrastructure and environmental defects—such as potholes, broken streetlights, burst water pipes, blocked stormwater drains, illegal dumping, and public safety hazards. Residents often lack a transparent channel to report these issues or monitor whether repairs are underway, while municipal maintenance departments struggle to triage incoming reports, coordinate field teams, and maintain an auditable service delivery record.

---

## 4. Proposed Solution

Fixit provides a single source of truth connecting residents and municipal operations:

1. **Resident Mobile Application (.NET MAUI Blazor Hybrid):** Allows residents to capture photographs, lock GPS coordinates, submit reports, save offline drafts when connectivity is poor, and track step-by-step resolution progress.
2. **Municipal Web Portal (React + TypeScript + Vite):** Provides role-based dashboards, real-time analytics, interactive OpenStreetMap/Leaflet mapping, maintenance team dispatch, category/SLA management, notification delivery monitoring, and security audit logging.
3. **Centralised REST API (ASP.NET Core 10 + PostgreSQL):** Enforces authentication, role and resource authorization, state-machine workflow transitions, binary image verification, and POPIA-aligned audit trails.

---

## 5. Main System Features

- **End-to-End Report Lifecycle:** Controlled state machine (`Submitted` -> `UnderReview` -> `Verified` -> `Assigned` -> `InProgress` -> `AwaitingInformation` -> `Resolved`, plus `Rejected`, `Duplicate`, `Reopened`, and `Withdrawn`).
- **Operational Analytics Dashboard:** Live backend metrics for total, new, pending, awaiting assignment, in-progress, resolved, rejected, and overdue reports, alongside category, status, time-series, ward, and team performance charts.
- **Interactive Geo-Spatial Map:** OpenStreetMap and Leaflet integration with status/priority marker styling, area filtering, and privacy-preserving popups.
- **Maintenance Team & Dispatch Management:** Multi-worker maintenance squads, supervisor assignment, technician acknowledgement, field obstacle reporting, and completion photo uploads.
- **Offline Draft Resilience:** Mobile residents can save report drafts locally and submit once connectivity is restored.
- **Notification & Audit Center:** Delivery status tracking, failed notification retries, user notification preferences, and immutable administrative audit logs.

---

## 6. User Roles

| Role | Key Permissions |
| :--- | :--- |
| **Administrator** | Full system oversight: dashboard analytics, report management, user/role administration, maintenance teams, categories/priorities, notification retry queue, and security audit logs. |
| **Municipal Staff / Supervisor** | Review and verify incoming reports, assign/reassign tasks to maintenance teams and workers, reject invalid/duplicate reports with mandatory reasons, and monitor progress. |
| **Maintenance Worker** | View assigned tasks and GPS locations, acknowledge assignments, transition tasks (`InProgress`, `AwaitingInformation`, `Resolved`), record field obstacles, and upload completion photos. |
| **Resident** | Register and manage personal profile, submit geo-tagged reports with photos, view only their own reports, append requested information, withdraw unactioned reports, and receive status notifications. |

---

## 7. Technology Stack

- **Web Frontend:** React, Vite, TypeScript, React Router, Bootstrap 5, Bootstrap Icons, Leaflet / OpenStreetMap, Custom CSS3.
- **Mobile Application:** .NET 10 MAUI Blazor Hybrid, C#, Razor Components, MAUI `Geolocation`, `MediaPicker`, `SecureStorage`, and `Preferences`.
- **Backend API:** ASP.NET Core 10 Web API, Entity Framework Core 10, PostgreSQL 16+, JWT Bearer Authentication, Rate Limiting, OpenAPI / Swagger UI.
- **Infrastructure:** Docker, Docker Compose, environment-driven secrets (`.env`), and volume-backed media storage.

---

## 8. Project Architecture

Fixit uses a modular Clean Architecture in the backend so domain logic remains independent of database and presentation concerns:

- `Fixit.Domain`: Core entities, enums, and report state-transition business rules (`ReportWorkflowRules`).
- `Fixit.Shared`: Common API response wrappers (`ApiResponse<T>`, `PagedResult<T>`), role constants, and upload limits.
- `Fixit.Applications`: DTOs, custom domain exceptions, and service interfaces.
- `Fixit.Infrastructure`: EF Core `FixitDbContext`, PostgreSQL migrations, `DatabaseSeeder`, PBKDF2 password hasher, JWT generator, binary-verified file storage, and service implementations.
- `Fixit.API`: REST controllers, environment variable loader/validator, global exception middleware, CORS, rate limiting, and OpenAPI configuration.

See [docs/system_architecture.md](file:///c:/Users/Mihlali/Downloads/Fixit/docs/system_architecture.md) for the full architectural diagram.

---

## 9. Project Folder Structure

```text
Fixit/
├── backend/
│   ├── Fixit.API/
│   ├── Fixit.Applications/
│   ├── Fixit.Infrastructure/
│   ├── Fixit.Domain/
│   └── Fixit.Shared/
├── frontend/
│   └── fixit-web/
├── mobile/
│   └── Fixit.Mobile/
├── policies/
│   ├── data_protection.md
│   └── access_incident.md
├── docs/
│   └── system_architecture.md
├── docker-compose.yml
├── .env
├── .env.example
├── .gitignore
├── Fixit.slnx
└── README.md
```

---

## 10. Prerequisites

- **.NET SDK:** .NET 10.0 SDK (`10.0.100` or newer) with `.NET MAUI` workload for mobile builds.
- **Node.js:** v20+ or v24+ with npm.
- **Database:** PostgreSQL 16+ (local instance or via Docker Compose).
- **Docker:** Docker Desktop (optional, for containerised deployment).

---

## 11. Environment Configuration

Copy `.env.example` to `.env` in the repository root and configure your values:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_DATABASE=fixit_db
DB_USERNAME=postgres
DB_PASSWORD=YOUR_STRONG_POSTGRES_PASSWORD

# JWT Authentication
JWT_KEY=YOUR_32_BYTE_MINIMUM_CRYPTOGRAPHIC_SECRET_KEY
JWT_ISSUER=Fixit.API
JWT_AUDIENCE=Fixit.Clients
```

The backend validates these variables on startup and fails fast with a clear configuration message if any secret is missing or left as a placeholder.

---

## 12. Database Setup

1. Ensure PostgreSQL is running on the host and port specified in `.env` (or start it via `docker compose up -d postgres`).
2. When `Fixit.API` starts, it automatically applies pending EF Core migrations (`20261114180000_InitialCreate`) and seeds initial roles, the 10 mandatory report categories, maintenance teams, and sample accounts.
3. To apply migrations manually via CLI:

   ```powershell
   dotnet ef database update --project backend/Fixit.Infrastructure --startup-project backend/Fixit.API
   ```

---

## 13. Backend Setup

```powershell
cd backend/Fixit.API
dotnet restore
dotnet run --urls "http://localhost:5080"
```

---

## 14. Web Frontend Setup

```powershell
cd frontend/fixit-web
npm install
npm run dev
```

The Vite development server starts at `http://localhost:5173` and connects to `http://localhost:5080/api` (configurable via `VITE_API_BASE_URL`).

---

## 15. Mobile Application Setup

1. Open `Fixit.slnx` in Visual Studio 2026 (or run via .NET CLI).
2. Select `Fixit.Mobile` as the startup project and choose your target (`net10.0-windows10.0.19041.0` or `net10.0-android`).
3. Build and run:

   ```powershell
   dotnet build mobile/Fixit.Mobile/Fixit.Mobile.csproj -f net10.0-windows10.0.19041.0
   ```

---

## 16. Docker Setup

Run the entire stack (PostgreSQL 16, ASP.NET Core API, and Nginx-hosted React Web Dashboard) with a single command:

```powershell
docker compose up --build -d
```

- **PostgreSQL:** `localhost:5432`
- **Backend API & Swagger:** `http://localhost:5080/swagger`
- **Web Application:** `http://localhost:5173`

---

## 17. API Documentation

When `Fixit.API` is running, interactive OpenAPI / Swagger documentation is available at:

- **Swagger UI:** `http://localhost:5080/swagger`
- **OpenAPI JSON Spec:** `http://localhost:5080/openapi/v1.json`

---

## 18. Authentication Overview

- **Password Security:** PBKDF2-SHA512 (100,000 iterations) with per-user cryptographic salts.
- **Tokens:** Short-lived HMAC-SHA256 JWT access tokens (30 minutes) paired with rotating, revocable refresh tokens (`RefreshTokens` table).
- **Demo Seeded Accounts:**
  - **Administrator:** `admin@fixit.gov.za` / `Admin@Fixit2026!`
  - **Municipal Staff:** `staff@fixit.gov.za` / `Staff@Fixit2026!`
  - **Maintenance Worker:** `worker@fixit.gov.za` / `Worker@Fixit2026!`
  - **Resident:** `resident@fixit.co.za` / `Resident@Fixit2026!`

---

## 19. Security Information

- **Zero Client Trust:** All role checks, resource ownership validations, priority overrides, and workflow state transitions are enforced server-side.
- **Secure Image Uploads:** Validates binary magic bytes (`JPEG`, `PNG`, `WEBP`), enforces a 5 MB file size limit, randomises filenames with GUIDs, stores files outside web root, and requires JWT authorization to retrieve report photos.
- **API Hardening:** Fixed-window rate limiting on `/api/auth/*` and global endpoints, account lockout after 5 failed login attempts, explicit CORS origins, and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`).

---

## 20. Policy Documentation References

- **Data Protection & POPIA Policy:** [policies/data_protection.md](file:///c:/Users/Mihlali/Downloads/Fixit/policies/data_protection.md)
- **Access Control & Incident Response Policy:** [policies/access_incident.md](file:///c:/Users/Mihlali/Downloads/Fixit/policies/access_incident.md)
- **System Architecture Guide:** [docs/system_architecture.md](file:///c:/Users/Mihlali/Downloads/Fixit/docs/system_architecture.md)

---

## 21. Development Instructions

1. Keep secrets exclusively in `.env` (never commit `.env` to Git; update `.env.example` with placeholders when adding new variables).
2. Respect the 3-colour UI design palette (`#252B2B` Charcoal, `#E88B32` Orange, `#F7F7F4` Off-white), `7px` card border-radius, and Bootstrap Icons (`bi-*`) across both web and mobile interfaces.
3. Verify backend and frontend builds before committing:

   ```powershell
   dotnet build backend/Fixit.API/Fixit.API.csproj
   cd frontend/fixit-web && npm run build
   ```
