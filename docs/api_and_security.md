# Fixit API, Authentication & Security Guide

> Back to [Main README](../README.md)

This guide explains how to explore the Fixit REST API, sign in using seeded demo accounts, and understand the platform's authentication and security controls.

---

## Table of Contents

1. [API Documentation](#1-api-documentation)
2. [Authentication Overview & Demo Accounts](#2-authentication-overview--demo-accounts)
3. [Security Information](#3-security-information)

---

## 1. API Documentation

Start `Fixit.API` and open these links in your browser:

- **Swagger UI:** `http://localhost:5080/swagger`
- **OpenAPI JSON:** `http://localhost:5080/openapi/v1.json`

---

## 2. Authentication Overview & Demo Accounts

- **Passwords:** Hashed with PBKDF2-SHA512 and a unique cryptographic salt per user.
- **Tokens:** Uses 30-minute JWT access tokens and refresh tokens stored in the database.

### Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@fixit.gov.za` | `Admin@Fixit2026!` |
| **Municipal Staff** | `staff@fixit.gov.za` | `Staff@Fixit2026!` |
| **Maintenance Worker** | `worker@fixit.gov.za` | `Worker@Fixit2026!` |
| **Resident** | `resident@fixit.co.za` | `Resident@Fixit2026!` |

---

## 3. Security Information

- **Server Checks:** The server checks user roles, report ownership, and status rules on every request.
- **Safe Photo Uploads:** Only `JPEG`, `PNG`, and `WEBP` images up to 5 MB are allowed. Files are renamed with GUIDs and stored outside the public web folder.
- **API Protection:** Includes rate limiting, account lockouts after 5 failed logins, strict CORS rules, and security headers.
- **Privacy-Preserving Audit Logs:** Administrative and operational actions are recorded in a simplified, read-only audit trail accessible strictly to Administrators, without logging personal IP addresses.

---

## Related Policies

- **Data Protection Policy:** [policies/data_protection.md](../policies/data_protection.md)
- **Access & Incident Policy:** [policies/access_incident.md](../policies/access_incident.md)
