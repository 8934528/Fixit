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

## Project Name

**Fixit** — Community Issue Reporting and Management System

---

## Project Description

Fixit is a platform for reporting and fixing community issues. Residents use a mobile app to report broken public infrastructure. Municipal staff and workers use a web portal to review, assign, track, and fix these issues.

---

## Problem Statement

Communities often face issues like potholes, broken streetlights, water leaks, blocked drains, and illegal dumping. Residents rarely have an easy way to report these problems or check repair progress. At the same time, municipal teams struggle to track incoming reports and manage field repairs.

---

## Proposed Solution

Fixit connects residents and municipal teams in one system:

- **Resident Mobile App (.NET MAUI Blazor Hybrid):** Residents take photos, capture GPS locations, submit reports, save offline drafts, and track repairs.
- **Municipal Web Portal (React + TypeScript + Vite):** Staff view dashboards, check maps, assign work teams, manage categories, and review audit logs.
- **Backend REST API (ASP.NET Core 10 + PostgreSQL):** The server handles logins, user roles, report status rules, photo checks, and data security.

---

## Main System Features

- **Full Report Workflow:** Reports move through clear steps (`Submitted`, `UnderReview`, `Verified`, `Assigned`, `InProgress`, `AwaitingInformation`, `Resolved`, `Rejected`, `Duplicate`, `Reopened`, and `Withdrawn`).
- **Live Dashboard:** Shows counts and charts for new, active, resolved, rejected, and overdue reports.
- **Interactive Map:** Displays report pins on an OpenStreetMap view with filters by status, priority, and area.
- **Team Dispatch:** Staff assign reports to teams and workers. Workers update progress, report obstacles, and upload completion photos.
- **Offline Drafts:** Residents can save reports on their phone when offline and send them later.
- **Notifications and Audit Logs:** Sends status alerts to users and records every system action in an audit log.

---

## User Roles

| Role | Main Permissions |
| :--- | :--- |
| **Administrator** | Manages the whole system. Views analytics, reports, users, roles, teams, categories, notifications, and audit logs. |
| **Municipal Staff / Supervisor** | Reviews and verifies reports. Assigns work to teams and workers. Rejects invalid or duplicate reports with a reason. |
| **Maintenance Worker** | Views assigned tasks and locations. Accepts jobs, updates status, notes field issues, and uploads repair photos. |
| **Resident** | Creates an account, submits reports with photos and GPS, views own reports, adds extra info, and gets status updates. |

---

## Technology Stack

- **Web Frontend:** React, Vite, TypeScript, React Router, Bootstrap 5, Bootstrap Icons, Leaflet / OpenStreetMap, CSS3.
- **Mobile App:** .NET 10 MAUI Blazor Hybrid, C#, Razor Components, MAUI Geolocation, MediaPicker, SecureStorage, Preferences.
- **Backend API:** ASP.NET Core 10 Web API, Entity Framework Core 10, PostgreSQL 16+, JWT Authentication, Rate Limiting, Swagger UI.
- **Infrastructure:** Docker, Docker Compose, `.env` configuration, and local file storage.

---

## Project Architecture

The backend uses Clean Architecture. Each project has a clear job:

- `Fixit.Domain`: Core database models, enums, and status rules.
- `Fixit.Shared`: Common API response models, role names, and file upload limits.
- `Fixit.Applications`: Data transfer objects (DTOs), custom errors, and service interfaces.
- `Fixit.Infrastructure`: Database context, migrations, seed data, password hashing, JWT tokens, file storage, and services.
- `Fixit.API`: API controllers, `.env` loader, error middleware, CORS, rate limiting, and Swagger setup.

See [docs/system_architecture.md](docs/system_architecture.md) for the full diagram.

---

## Prerequisites

- **.NET SDK:** .NET 10.0 SDK (with the `.NET MAUI` workload for the mobile app).
- **Node.js:** Version 20 or newer with npm.
- **Database:** PostgreSQL 16 or newer.
- **Docker:** Docker Desktop (optional).

---

## Environment Configuration

Copy `.env.example` to `.env` in the root folder. Fill in your settings:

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

The API checks these values on startup. It stops with a clear message if any secret is missing.

---

## Database Setup

- Make sure PostgreSQL is running on the host and port in your `.env` file.
- Start `Fixit.API`. It creates the database, runs migrations, and adds starter roles, categories, teams, and demo users.
- You can also run migrations manually:

```powershell
dotnet ef database update --project backend/Fixit.Infrastructure --startup-project backend/Fixit.API
```

---

## Backend Setup

```powershell
cd backend/Fixit.API
dotnet run
```

The API starts at `http://localhost:5080`.

---

## Web Frontend Setup

```powershell
cd frontend/fixit-web
npm install
npm run dev
```

The web app opens at `http://localhost:5173`. It connects to the API at `http://localhost:5080/api`.

---

## Mobile Application Setup

- Open `Fixit.slnx` in Visual Studio 2026.
- Set `Fixit.Mobile` as the startup project.
- Choose Windows or Android and run the app, or build from the terminal:

```powershell
dotnet build mobile/Fixit.Mobile/Fixit.Mobile.csproj -f net10.0-windows10.0.19041.0
```

---

## Docker Setup

You can run PostgreSQL, the API, and the web portal together using Docker:

```powershell
docker compose up --build -d
```

- **PostgreSQL:** `localhost:5432`
- **Backend API & Swagger:** `http://localhost:5080/swagger`
- **Web App:** `http://localhost:5173`

---

## API Documentation

Start `Fixit.API` and open these links in your browser:

- **Swagger UI:** `http://localhost:5080/swagger`
- **OpenAPI JSON:** `http://localhost:5080/openapi/v1.json`

---

## Authentication Overview

- **Passwords:** Hashed with PBKDF2-SHA512 and a unique salt per user.
- **Tokens:** Uses 30-minute JWT access tokens and refresh tokens stored in the database.
- **Demo Accounts:**
  - **Administrator:** `admin@fixit.gov.za` / `Admin@Fixit2026!`
  - **Municipal Staff:** `staff@fixit.gov.za` / `Staff@Fixit2026!`
  - **Maintenance Worker:** `worker@fixit.gov.za` / `Worker@Fixit2026!`
  - **Resident:** `resident@fixit.co.za` / `Resident@Fixit2026!`

---

## Security Information

- **Server Checks:** The server checks user roles, report ownership, and status rules on every request.
- **Safe Photo Uploads:** Only `JPEG`, `PNG`, and `WEBP` images up to 5 MB are allowed. Files are renamed with GUIDs and stored outside the public web folder.
- **API Protection:** Includes rate limiting, account lockouts after 5 failed logins, strict CORS rules, and security headers.

---

## Policy Documentation References

- **Data Protection Policy:** [policies/data_protection.md](policies/data_protection.md)
- **Access & Incident Policy:** [policies/access_incident.md](policies/access_incident.md)
- **System Architecture Guide:** [docs/system_architecture.md](docs/system_architecture.md)

---

## Development Instructions

- Keep all secrets in `.env`. Never commit `.env` to Git.
- Follow the 3-colour theme (`#252B2B` Charcoal, `#E88B32` Orange, `#F7F7F4` Off-white), `7px` card corners, and Bootstrap Icons (`bi-*`).
- Test both builds before committing code:

```powershell
dotnet build backend/Fixit.API/Fixit.API.csproj
cd frontend/fixit-web && npm run build
```
