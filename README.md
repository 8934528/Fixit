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

Platform for reporting and resolving municipal infrastructure issues. Residents self-register on the web or mobile application to report damaged public infrastructure and track repairs. Administrators provision Municipal Staff and Maintenance Worker accounts via the web portal to verify, assign, track, and resolve community reports.

---

## Problem Statement

Communities often face issues like potholes, broken streetlights, water leaks, blocked drains, and illegal dumping. Residents rarely have an easy way to report these problems or check repair progress. At the same time, municipal teams struggle to track incoming reports and manage field repairs.

---

## Proposed Solution

Fixit connects residents and municipal teams in one unified system:

- **Resident Mobile App (.NET MAUI Blazor Hybrid):** Residents self-register, sign in, capture photos and GPS coordinates, save offline drafts, submit reports, and track repair progress.
- **Municipal & Resident Web Portal (React + TypeScript + Vite):** Residents can self-register and submit/track reports on the web, while Administrators, Municipal Staff, and Maintenance Workers manage dashboards, maps, Staff & Worker accounts, maintenance teams, categories, and audit logs.
- **Backend REST API (ASP.NET Core 10 + PostgreSQL):** Handles authentication, self-registration, role-based access control, report workflow transitions, photo verification, and security audit logging.

---

## Main System Features

- **Resident Self-Registration (Web & Mobile):** Residents create their own accounts at `/register` on both the web portal and mobile app without Administrator intervention, then immediately log in to submit and track reports.
- **Staff & Worker Account Provisioning:** Administrators create and manage Municipal Staff and Maintenance Worker accounts in a dedicated **Staff & Worker Accounts** administration section.
- **Full Report Workflow:** Reports move through clear steps (`Submitted`, `UnderReview`, `Verified`, `Assigned`, `InProgress`, `AwaitingInformation`, `Resolved`, `Rejected`, `Duplicate`, `Reopened`, and `Withdrawn`).
- **Live Dashboard:** Shows counts and charts for new, active, resolved, rejected, and overdue reports.
- **Interactive Map:** Displays report pins on an OpenStreetMap view with filters by status, priority, and area.
- **Team Dispatch:** Staff assign reports to teams and workers. Workers acknowledge tasks, update progress, report obstacles, and upload completion photos.
- **Offline Drafts:** Residents can save reports on their phone when offline and send them later.
- **Notifications and Audit Logs:** Sends status alerts to users and records every system action in an administrator-only audit log.

---

## Account Types & Provisioning Workflow

| Role | How Account Is Created | Main Permissions |
| :--- | :--- | :--- |
| **Administrator** | Seeded by default on initial database startup (`admin@fixit.gov.za`). Additional admins can be created in the Admin Portal. | Manages the entire system: creates and manages Staff & Worker accounts, configures teams and categories, views analytics, and audits system logs. |
| **Municipal Staff** | Created by an Administrator in the **Staff & Worker Accounts** section of the Admin Portal. | Reviews and verifies reports, assigns work to maintenance teams and workers, and rejects invalid or duplicate reports with a mandatory reason. |
| **Maintenance Worker** | Created by an Administrator in the **Staff & Worker Accounts** section of the Admin Portal and assigned to Maintenance Teams. | Views assigned tasks and map locations, acknowledges assignments, updates field status, notes obstacles, and uploads progress/resolution photos. |
| **Resident** | Self-registered via `/register` on the Web Portal or Mobile Application without Admin intervention. | Submits community reports with photos and GPS coordinates, views and tracks own reports, appends additional info, withdraws new reports, and receives notifications. |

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
| **View the full system architecture diagram, account workflows, and report status workflow** | [docs/system_architecture.md](docs/system_architecture.md) |
| **Install prerequisites, configure `.env`, and set up PostgreSQL, Backend, Web, Mobile, or Docker** | [docs/setup_guide.md](docs/setup_guide.md) |
| **Open Swagger API docs, view Default Admin credentials, account provisioning, and Security rules** | [docs/api_and_security.md](docs/api_and_security.md) |
| **Read the POPIA Data Protection & Privacy Policy** | [policies/data_protection.md](policies/data_protection.md) |
| **Read the Access Control & Security Incident Policy** | [policies/access_incident.md](policies/access_incident.md) |

---

## Development Instructions

- Keep all secrets in `.env`. Never commit `.env` to Git.
- Follow the 3-colour theme (`#252B2B` Charcoal, `#E88B32` Orange, `#F7F7F4` Off-white), `7px` card corners, and Bootstrap Icons (`bi-*`).
- Test builds before committing code:

```powershell
dotnet build backend/Fixit.API/Fixit.API.csproj
cd frontend/fixit-web && npm run build
```
