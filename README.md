# Fixit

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

Fixit is a South African municipal issue reporting platform. Residents report local infrastructure issues with photos and GPS location. Municipal staff review reports and assign maintenance teams. Maintenance workers complete the repairs and upload proof photos.

## User Roles

- **Administrator:** Manages municipalities, suggestions, categories, and Municipal Staff. Views workers, teams, reports, and audit logs (read-only for workers and teams).
- **Municipal Staff:** Belongs to one municipality. Manages reports, Maintenance Workers, and Maintenance Teams in that municipality only.
- **Maintenance Worker:** Belongs to one municipality and one active team. Sees only their team and assigned tasks.
- **Resident:** Registers under a South African municipality, submits reports, and tracks progress.

## Quick Start

1. Copy `.env.example` to `.env` and fill in your PostgreSQL and JWT settings.
2. Start PostgreSQL and run the backend:

```powershell
cd backend/Fixit.API
dotnet run
```

3. Start the web portal:

```powershell
cd frontend/fixit-web
npm install
npm run dev
```

## Documentation

- [Project Architecture](docs/project_architecture.md)
- [Setup Guide](docs/setup_guide.md)
- [API and Security](docs/api_and_security.md)
- [Data Protection Policy](policies/data_protection.md)
- [Access and Incident Policy](policies/access_incident.md)
