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
| **`Fixit.Infrastructure`** | Database context, EF Core migrations, seed data, password hashing, JWT tokens, file storage, and service implementations. |
| **`Fixit.API`** | API controllers, `.env` loader, global error middleware, CORS, rate limiting, and Swagger setup. |

---

## Frontend & Mobile Clients

- **`frontend/fixit-web` (Municipal Web Portal):** Built with React, TypeScript, Vite, and Bootstrap 5. Provides role-based views for Administrators, Municipal Staff, Maintenance Workers, and Residents.
- **`mobile/Fixit.Mobile` (Resident Mobile App):** Built with .NET 10 MAUI Blazor Hybrid. Enables residents to capture photos, lock GPS coordinates, save offline drafts, and track repair progress.

---

## Related Documentation

- **Full Architecture Diagram & Status Workflow:** [docs/system_architecture.md](system_architecture.md)
- **Installation & Setup Guide:** [docs/setup_guide.md](setup_guide.md)
- **API, Authentication & Security Guide:** [docs/api_and_security.md](api_and_security.md)
