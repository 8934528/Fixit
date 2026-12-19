# Setup Guide

Follow these steps to run Fixit on your local machine.

## 1. Required Software

- **.NET 10 SDK** (with the `.NET MAUI` workload if you plan to run the mobile app)
- **Node.js 20+** and `npm`
- **PostgreSQL 16+**
- **Docker Desktop** (optional, for running with Docker Compose)

## 2. Configure Environment Variables

1. Copy `.env.example` to `.env` in the repository root.
2. Fill in your local database and JWT settings:

```env
DB_HOST=localhost
DB_PORT=5432
DB_DATABASE=fixit_db
DB_USERNAME=postgres
DB_PASSWORD=CHANGE_ME_STRONG_PASSWORD

JWT_KEY=CHANGE_ME_AT_LEAST_32_CHARACTERS_LONG_SECRET
JWT_ISSUER=Fixit.API
JWT_AUDIENCE=Fixit.Clients
```

Never commit `.env` to Git. Never use placeholder or weak values in production. The API validates all required keys on startup and stops if any are missing.

## 3. Configure PostgreSQL and Migrations

1. Make sure your PostgreSQL server is running and accepts connections on the host and port in `.env`.
2. When `Fixit.API` starts, it automatically runs pending EF Core migrations (`Database.MigrateAsync()`).
3. To apply migrations manually from the repository root:

```powershell
dotnet ef database update --project backend/Fixit.Infrastructure --startup-project backend/Fixit.API
```

## 4. Seed Data and Initial Administrator

On first startup, `DatabaseSeeder` and `MunicipalityDataSeeder` automatically create:

- The 4 system roles (`Administrator`, `MunicipalStaff`, `MaintenanceWorker`, `Resident`).
- The 10 default report categories.
- All 249 official South African District and Local municipalities from `backend/Fixit.Infrastructure/Persistence/SeedData/sa_municipalities.json`.
- A `ReferenceDataImports` record tracking the municipality dataset source and version.
- The initial System Administrator account (`admin@fixit.gov.za`).

Check `DatabaseSeeder.cs` for the local development bootstrap password, and change the Administrator password immediately via **Settings** after your first login.

## 5. Start the Backend API

```powershell
cd backend/Fixit.API
dotnet run
```

- API base URL: `http://localhost:5080/api`
- Swagger UI: `http://localhost:5080/swagger`
- Health check: `http://localhost:5080/api/health`

## 6. Start the Web Portal

```powershell
cd frontend/fixit-web
npm install
npm run dev
```

- Web portal URL: `http://localhost:5173`
- To point to a different API URL, set `VITE_API_BASE_URL` before starting Vite.

## 7. Run the Mobile App

1. Open `Fixit.slnx` in Visual Studio.
2. Set `Fixit.Mobile` as the startup project.
3. Select Windows or Android and run the app, or build from the terminal:

```powershell
dotnet build mobile/Fixit.Mobile/Fixit.Mobile.csproj -f net10.0-windows10.0.19041.0
```

## 8. Run with Docker (Optional)

To start PostgreSQL, the Backend API, and the Web Portal together:

```powershell
docker compose up --build -d
```

- PostgreSQL: `localhost:5432`
- Backend API & Swagger: `http://localhost:5080/swagger`
- Web Portal: `http://localhost:5173`

## 9. First-Time Operational Flow

1. Sign in as the **Administrator** on the Web Portal.
2. Review **Municipalities** and create **Municipal Staff** accounts assigned to their municipalities.
3. Sign in as **Municipal Staff** to create **Maintenance Workers** and **Maintenance Teams** for that municipality.
4. Residents register at `/register`, select their municipality, and submit reports.
