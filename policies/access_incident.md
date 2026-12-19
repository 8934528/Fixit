# Fixit Access Control and Security Incident Policy

**Version:** 2.0  
**Standard:** POPIA Sections 19–22 & South African Municipal Security Standards

This policy explains how Fixit controls user access and handles security incidents. Each municipality should align these steps with its own IT security team before production launch.

## 1. Backend Access Control

Fixit follows least-privilege access. Every API request is checked on the server before returning data or running an action.

- Hiding buttons in the web or mobile UI is only for usability. Real enforcement happens in ASP.NET Core policies, `AccessControlService`, and database queries.
- The server resolves each user's role, `MunicipalityId`, and active team from PostgreSQL on every request.
- Client-supplied `MunicipalityId` values are never trusted for access checks.

## 2. Authentication and Sessions

- Passwords must be at least 8 characters and include uppercase letters, lowercase letters, and a digit.
- Passwords are hashed with PBKDF2-SHA512 and a unique random salt.
- Sessions use 30-minute JWT access tokens and rotating refresh tokens stored hashed in PostgreSQL.
- Five failed login attempts trigger a 15-minute account lockout.
- Logging out or deactivating an account immediately revokes active refresh tokens.

## 3. Role Boundaries

- **Administrator:** Manages municipalities, wards, municipality suggestions, categories, and `MunicipalStaff` accounts. Has read-only visibility over Maintenance Workers and Maintenance Teams. Cannot create or operate teams or workers.
- **Municipal Staff:** Scoped to one municipality. Manages that municipality's reports, Maintenance Workers, and Maintenance Teams. Cannot view or create other Municipal Staff accounts and cannot access other municipalities.
- **Maintenance Worker:** Scoped to one municipality and one active team. Can only view their own team, their team members, and tasks assigned to their team. Unassigned workers see no teams or reports.
- **Resident:** Registers under a verified municipality (or submits a suggestion for review) and can only view and manage their own reports.

## 4. Account Lifecycle

- Change the bootstrap Administrator password immediately after deployment.
- Administrators review Municipal Staff accounts regularly and deactivate accounts when staff leave.
- Municipal Staff review and deactivate Maintenance Worker accounts in their municipality when workers leave.

## 5. Monitoring and Audit Logs

Fixit writes read-only `AuditLogs` (accessible only to Administrators) for logins, password changes, user creation/updates, municipality changes, suggestion reviews, team changes, and report actions.

- Plain passwords, tokens, and personal IP addresses are never stored in `AuditLogs`.
- Warning signs include repeated `401 Unauthorized` login failures, repeated `403 Forbidden` cross-municipality access attempts, or abnormal upload rejections.

## 6. Security Incident Response

1. **Report:** Notify the System Administrator and Municipal Information Officer immediately with timestamps, affected accounts, and report references.
2. **Contain:** Deactivate compromised accounts (revoking refresh tokens). If secrets are exposed, rotate `JWT_KEY` and `DB_PASSWORD` in `.env` and restart `Fixit.API`.
3. **Investigate:** Review `AuditLogs` and server logs, preserving copies before making changes.
4. **Recover:** Fix the root cause, restore verified backups if needed, and reset affected passwords.
5. **Notify (POPIA Section 22):** If personal information was compromised, notify the **Information Regulator of South Africa** and affected users as soon as reasonably possible.
