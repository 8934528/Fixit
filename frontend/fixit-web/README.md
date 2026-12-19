# Fixit Web Portal

This is the web portal for Fixit. It is built with React, TypeScript, Vite, Bootstrap 5, and Bootstrap Icons.

## Role Interfaces

The web portal gives each role its own layout and navigation:

- **Administrator:** System overview, municipality management, municipality suggestions, Municipal Staff management, resident directory, read-only views of workers and teams, reports, audit logs, and settings.
- **Municipal Staff:** Municipality-scoped overview, report queue, Maintenance Worker management, Maintenance Team management and team detail pages, report map, notifications, and profile.
- **Maintenance Worker:** Assigned team tasks, My Team view, completed tasks, notifications, and profile.
- **Resident:** Home dashboard, municipality-aware issue reporting with GPS and photos, My Reports tracking, notifications, and profile with municipality updates.

## Setup and Commands

1. Install dependencies:

```powershell
npm install
```

2. Run in development mode:

```powershell
npm run dev
```

3. Build for production:

```powershell
npm run build
```

## API Connection

The web app connects to `http://localhost:5080/api` by default. Set `VITE_API_BASE_URL` in your environment to point to a different backend URL.
