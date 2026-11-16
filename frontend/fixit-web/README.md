# Fixit Web Portal

This folder contains the web portal for Fixit, built with React, TypeScript, Vite, and Bootstrap 5.

## Features

- **Resident Self-Registration & Reporting:** Residents can register their own accounts at `/register`, sign in, submit geo-tagged community reports with photos, and track resolution progress.
- **Staff & Worker Account Administration:** Administrators have a dedicated **Staff & Worker Accounts** section (`/users`) to create and manage Municipal Staff and Maintenance Worker accounts.
- **Role-Based Dashboards:** Live operational counters and analytical charts for Administrators, Municipal Staff, and Maintenance Workers.
- **Interactive OpenStreetMap View:** Leaflet map displaying geo-tagged report markers with status, category, priority, and ward filters.
- **Dispatch & Lifecycle Management:** Report verification, maintenance team assignment, worker acknowledgement, status transitions, and photo uploads.
- **Governance:** Maintenance team management, category/SLA configuration, notification center, and read-only administrator audit logs.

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
