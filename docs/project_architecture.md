# Fixit Project Architecture

> Back to [Main README](../README.md) | See also [Full System Architecture Diagram & Workflow](system_architecture.md)

---

## Clean Architecture Overview

The backend uses **Clean Architecture**. Each project in the solution has a clear, single responsibility:

| Project | Responsibility |
| :--- | :--- |
| **`Fixit.Domain`** | Core database models, enums, and status transition rules. Has zero external project dependencies. |
| **`Fixit.Shared`** | Common API response models, pagination wrappers, role names, and file upload limits. |
| **`Fixit.Applications`** | Data transfer objects (DTOs), custom application exceptions, and service interfaces. |
| **`Fixit.Infrastructure`** | Database context, EF Core migrations, initial system seeder (roles, categories, default Administrator), password hashing, JWT tokens, image processing & PostgreSQL `BYTEA` photo storage, and service implementations. |
| **`Fixit.API`** | API controllers, `.env` loader, global error middleware, CORS, rate limiting, and Swagger setup. |

---

## Frontend & Mobile Clients

- **`frontend/fixit-web` (Municipal & Resident Web Portal):** Built with React, TypeScript, Vite, and Bootstrap 5. Provides Resident self-registration (`/register`) and report submission/tracking, alongside role-based operational views for Administrators (including Staff & Worker account provisioning), Municipal Staff, and Maintenance Workers.
- **`mobile/Fixit.Mobile` (Resident Mobile App):** Built with .NET 10 MAUI Blazor Hybrid. Enables residents to self-register, sign in, capture photos, lock GPS coordinates, save offline drafts, and track repair progress.

---

## Related Documentation

- **Full Architecture Diagram & Status Workflow:** [docs/system_architecture.md](system_architecture.md)
- **Installation & Setup Guide:** [docs/setup_guide.md](setup_guide.md)
- **API, Authentication & Security Guide:** [docs/api_and_security.md](api_and_security.md)
