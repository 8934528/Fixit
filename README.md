# Fixit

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

Platform for reporting and fixing community issues. Residents use a mobile app to report broken public infrastructure. Municipal staff and workers use a web portal to review, assign, track, and fix these issues.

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
- **Notifications and Audit Logs:** Sends status alerts to users and records every system action in an administrator-only audit log.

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

## Documentation & How-To Guides

Use the links below to find detailed guides on how the system is structured, how to set up and run each application, and how authentication and security work:

| What You Want to Find or Do | Guide Link |
| :--- | :--- |
| **Understand the Clean Architecture layers (`Domain`, `Shared`, `Applications`, `Infrastructure`, `API`)** | [docs/project_architecture.md](docs/project_architecture.md) |
| **View the full system architecture diagram and report status workflow** | [docs/system_architecture.md](docs/system_architecture.md) |
| **Install prerequisites, configure `.env`, and set up PostgreSQL, Backend, Web, Mobile, or Docker** | [docs/setup_guide.md](docs/setup_guide.md) |
| **Open Swagger API docs, find Demo Account credentials, or review Authentication & Security rules** | [docs/api_and_security.md](docs/api_and_security.md) |
| **Read the POPIA Data Protection & Privacy Policy** | [policies/data_protection.md](policies/data_protection.md) |
| **Read the Access Control & Security Incident Policy** | [policies/access_incident.md](policies/access_incident.md) |

---

## Development Instructions

- Keep all secrets in `.env`. Never commit `.env` to Git.
- Follow the 3-colour theme (`#252B2B` Charcoal, `#E88B32` Orange, `#F7F7F4` Off-white), `7px` card corners, and Bootstrap Icons (`bi-*`).
- Test both builds before committing code:

```powershell
dotnet build backend/Fixit.API/Fixit.API.csproj
cd frontend/fixit-web && npm run build
```
