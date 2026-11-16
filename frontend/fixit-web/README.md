# Fixit Web Portal

This folder contains the municipal web portal for Fixit. It is built with React, TypeScript, Vite, and Bootstrap 5.

## Features

- Role-based dashboards for Administrators, Municipal Staff, and Maintenance Workers.
- Live charts and report counters.
- Interactive OpenStreetMap view using Leaflet.
- Report review, verification, team assignment, and status updates.
- User, role, maintenance team, and category management.
- Notification center and read-only audit logs.

## Quick Start

1. Install packages:

   ```powershell
   npm install
   ```

2. Start the development server:

   ```powershell
   npm run dev
   ```

3. Build for production:

   ```powershell
   npm run build
   ```

## Configuration

The web app connects to `http://localhost:5080/api` by default. You can change this URL by setting `VITE_API_BASE_URL` in your environment.
