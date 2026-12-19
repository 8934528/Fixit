# Fixit API, Authentication & Security Guide

> Back to [Main README](../README.md)

This guide explains how to explore the Fixit REST API, sign in with the default System Administrator account, provision Staff and Maintenance Worker accounts, self-register Resident accounts, and understand the platform's authentication and security controls.

---

## Table of Contents

1. [API Documentation](#1-api-documentation)
2. [Authentication & Account Provisioning](#2-authentication--account-provisioning)
3. [Security Information](#3-security-information)

---

## 1. API Documentation

Start `Fixit.API` and open these links in your browser:

- **Swagger UI:** `http://localhost:5080/swagger`
- **OpenAPI JSON:** `http://localhost:5080/openapi/v1.json`

---

## 2. Authentication & Account Provisioning

- **Passwords:** Hashed with PBKDF2-SHA512 and a unique cryptographic salt per user. Passwords must be at least 8 characters and contain uppercase, lowercase, and numeric characters.
- **Tokens:** Uses 30-minute JWT access tokens and rotating refresh tokens stored in the database.

### Default System Administrator Account

On initial startup, the database seeder provisions the system roles, standard report categories, and only the default System Administrator account:

| Role | Email | Default Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@fixit.gov.za` | `Admin@Fixit2026!` |

> **Important:** Change the default Administrator password via **Profile & Settings** immediately when deploying to production.

### Account Types & Onboarding Workflows

1. **Municipal Staff & Maintenance Workers (`POST /api/users`):**
   - Provisioned exclusively by an **Administrator** in the **Staff & Worker Accounts** section (`/users`) of the Web Portal.
   - Administrators can create accounts with the `MunicipalStaff` or `MaintenanceWorker` role, assign departments, edit details, and activate or deactivate accounts at any time.
2. **Residents (`POST /api/auth/register`):**
   - Residents self-register directly via the **Resident Self-Registration** page (`/register`) on either the **Web Portal** or the **Mobile Application** without requiring Administrator intervention.
   - Upon registration, a `Resident` role is assigned automatically and the resident is signed in to submit and track community reports.

---

## 3. Security Information

- **Server Checks:** The server verifies user roles, report ownership, and status transition rules on every request.
- **Safe Photo Uploads & PostgreSQL Storage:** Only validated `JPEG`, `PNG`, and `WEBP` images up to 5 MB per original photograph (max 5 per upload, 10 per report) are accepted via bounded zero-disk streaming multipart uploads. Images are verified by binary magic bytes and decoded via `ImageProcessingService`, EXIF/IPTC/XMP metadata is stripped, images are resized/compressed and re-encoded with thumbnails, and binary bytes are stored directly in PostgreSQL `BYTEA` (`ReportPhotoContents`, separated from `ReportPhotos` metadata). Photographs are served only through the authenticated `GET /api/reports/{reportId}/photos/{photoId}/file` endpoint (with optional `?thumbnail=true`) enforcing report-level access permissions.
- **API Protection:** Includes rate limiting, account lockouts after 5 failed logins, strict CORS rules, and security headers.
- **Privacy-Preserving Audit Logs:** Administrative and operational actions are recorded in a simplified, read-only audit trail accessible strictly to Administrators, without logging personal IP addresses.

---

## Related Policies

- **Data Protection Policy:** [policies/data_protection.md](../policies/data_protection.md)
- **Access & Incident Policy:** [policies/access_incident.md](../policies/access_incident.md)
