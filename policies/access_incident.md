# Fixit Access Control and Security Incident Policy

**Version:** 1.0  
**Date:** November 2026  
**Standard:** POPIA Sections 19–22 & Municipal Security Standards

> **Note:** This policy explains how Fixit controls user access and handles security incidents. Each municipality must link these steps with its own IT security team.

---

## 1. User Access Control

Fixit gives each user only the access they need to do their job. The server checks every API request before running any action or returning data.

- Hiding buttons in the app is only for ease of use. Real security happens on the server.
- The server checks that a user owns a report, photo, or alert before showing or changing it.

---

## 2. Login Security

- **Strong Passwords:** Passwords must be at least 8 characters long. They must include uppercase letters, lowercase letters, numbers, and symbols.
- **Tokens:** Logins use short 30-minute JWT access tokens and refresh tokens stored in the database.
- **Lockout Protection:** Rate limits and account lockouts stop repeated password guessing.
- **Ending Sessions:** Logging out cancels the refresh token right away. Deactivating an account blocks all logins.

---

## 3. Role Permissions

Fixit has four user roles:

| Action | Resident | Maintenance Worker | Municipal Staff | Administrator |
| :--- | :---: | :---: | :---: | :---: |
| Submit and view own reports | Yes | No | No | Yes |
| Withdraw own new report | Yes | No | No | Yes |
| View assigned team tasks | No | Yes | Yes | Yes |
| Update task progress and upload repair photos | No | Yes | Yes | Yes |
| View all reports and verify or reject them | No | No | Yes | Yes |
| Assign reports to teams and workers | No | No | Yes | Yes |
| Manage categories, teams, and settings | No | No | No | Yes |
| Manage users, roles, and view audit logs | No | No | No | Yes |

Users cannot give themselves higher roles when signing up or editing their profile.

---

## 4. Admin and Staff Accounts

- **First Admin Account:** The starter admin password must be changed right away when going live.
- **Creating Staff:** Only an Administrator can create staff, worker, or new admin accounts.
- **Separate Duties:** Workers cannot approve their own roles or edit audit logs.

---

## 5. Access Reviews

- Administrators should review active staff, worker, and admin accounts every month.
- If a staff member leaves or changes jobs, their account must be deactivated right away.

---

## 6. Watching for Suspicious Activity

The server logs security events without saving plain passwords or tokens. Warning signs include:

- Many failed logins on one or more accounts (`401 Unauthorized`).
- Repeated blocked requests (`403 Forbidden`) from a user trying to access restricted pages.
- Unusual spikes in report submissions or rejected file uploads from one IP address.
- Attempts by non-admin users to call admin endpoints.

---

## 7. What Is a Security Incident?

A security incident is any unsafe access, leak, change, or loss of system data. Examples include:

- Someone steals an Admin or Staff login.
- Database passwords or JWT keys are leaked.
- Someone accesses resident data or private photos without permission.
- An attacker uses a bug to break into the server.

---

## 8. How to Handle an Incident

### 8.1 Report It

1. Report any suspicious activity right away to the System Administrator and Information Officer.
2. Write down the time, affected accounts, report numbers, and what happened.

### 8.2 Stop the Damage

1. **Stolen Account:** Deactivate the user account and cancel all refresh tokens.
2. **Leaked Keys:** Change `JWT_KEY` and `DB_PASSWORD` in `.env`. Restart the API to log everyone out.
3. **Active Attack:** Block network access or stop the container while keeping database files and logs safe.

### 8.3 Investigate

1. Check the `AuditLogs` table and server logs to see who did what and when.
2. Save a copy of the logs before making fixes.

### 8.4 Recover

1. Fix the bug or bad setting that caused the issue.
2. Restore clean data from backups if anything was damaged.
3. Reset passwords for affected users and test the system before reopening access.

---

## 9. Notifying Users and Regulators

Under Section 22 of POPIA, if personal data is leaked:

1. Notify the **Information Regulator** and affected **users** as soon as possible.
2. Explain what happened, what data was affected, what fixes were made, and how users can protect themselves (such as changing passwords).

---

## 10. Audit Logs

Fixit saves a read-only `AuditLogs` record for:

- Logins, logouts, password resets, and failed security checks.
- Report creation, verification, assignment, status changes, and rejections.
- User creation, activation, deactivation, and role updates.
- Team and category changes.

Each log stores the user ID, user email, role, action, item name, time, and summary. IP addresses are not audited, and users cannot edit or delete audit logs.
