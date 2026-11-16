# Fixit Setup & Installation Guide

> Back to [Main README](../README.md)

This guide covers all prerequisites, environment configuration, and step-by-step instructions to run the Fixit database, backend API, web portal, mobile app, and Docker containers.

---

## Table of Contents

- [Fixit Setup \& Installation Guide](#fixit-setup--installation-guide)
  - [Table of Contents](#table-of-contents)
  - [1. Prerequisites](#1-prerequisites)
  - [2. Environment Configuration](#2-environment-configuration)
  - [3. Database Setup](#3-database-setup)
  - [4. Backend Setup](#4-backend-setup)
  - [5. Web Frontend Setup](#5-web-frontend-setup)
  - [6. Mobile Application Setup](#6-mobile-application-setup)
  - [7. Docker Setup](#7-docker-setup)
  - [Next Steps](#next-steps)

---

## 1. Prerequisites

- **.NET SDK:** .NET 10.0 SDK (with the `.NET MAUI` workload for the mobile app).
- **Node.js:** Version 20 or newer with `npm`.
- **Database:** PostgreSQL 16 or newer.
- **Docker:** Docker Desktop (optional).

---

## 2. Environment Configuration

Copy `.env.example` to `.env` in the root folder and fill in your settings:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_DATABASE=fixit_db
DB_USERNAME=postgres
DB_PASSWORD=YOUR_STRONG_POSTGRES_PASSWORD

# JWT Authentication
JWT_KEY=32_BYTE_MINIMUM_CRYPTOGRAPHIC_SECRET_KEY
JWT_ISSUER=Fixit.API
JWT_AUDIENCE=Fixit.Clients
```

The API checks these values on startup. It stops with a clear message if any secret is missing.

---

## 3. Database Setup

- Make sure PostgreSQL is running on the host and port in your `.env` file.
- Start `Fixit.API`. It creates the database, runs migrations, and adds starter roles, categories, teams, and demo users automatically.
- You can also run migrations manually:

```powershell
dotnet ef database update --project backend/Fixit.Infrastructure --startup-project backend/Fixit.API
```

---

## 4. Backend Setup

```powershell
cd backend/Fixit.API
dotnet run
```

The API starts at `http://localhost:5080`.

---

## 5. Web Frontend Setup

```powershell
cd frontend/fixit-web
npm install
npm run dev
```

The web app opens at `http://localhost:5173`. It connects to the API at `http://localhost:5080/api`.

---

## 6. Mobile Application Setup

1. Open `Fixit.slnx` in Visual Studio 2026.
2. Set `Fixit.Mobile` as the startup project.
3. Choose Windows or Android and run the app, or build from the terminal:

```powershell
dotnet build mobile/Fixit.Mobile/Fixit.Mobile.csproj -f net10.0-windows10.0.19041.0
```

---

## 7. Docker Setup

You can run PostgreSQL, the API, and the web portal together using Docker:

```powershell
docker compose up --build -d
```

- **PostgreSQL:** `localhost:5432`
- **Backend API & Swagger:** `http://localhost:5080/swagger`
- **Web App:** `http://localhost:5173`

---

## Next Steps

- **API Endpoints, Demo Accounts & Security:** [docs/api_and_security.md](api_and_security.md)
- **Project Architecture:** [docs/project_architecture.md](project_architecture.md)
