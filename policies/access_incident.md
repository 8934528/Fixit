# Fixit Access Control and Security Incident Response Policy

**Document Version:** 1.0  
**Effective Date:** November 2026  
**Applicable Framework:** POPIA Section 19–22 & Municipal Information Security Standards

> **Important Notice:** This policy defines the access control architecture and incident response procedures supported by the Fixit system. Deploying municipalities must integrate these procedures with their institutional IT governance and appoint qualified personnel to execute them.

---

## 1. User Access Control

Access to Fixit is governed by the principle of least privilege. Every API endpoint enforces server-side authentication and authorization before executing business logic or returning data.

- Client-side UI controls (hidden menus, route guards) are treated purely as usability conveniences and never as security boundaries.
- Resource-level ownership checks verify that the authenticated user is authorised to view or mutate the specific report, photo, or notification requested.

---

## 2. Authentication Requirements

- **Password Complexity:** Accounts require strong passwords (minimum 8 characters, combining uppercase, lowercase, digits, and special characters) hashed using industry-standard salted algorithms.
- **Token Architecture:** Authentication issues short-lived JSON Web Tokens (JWT) alongside rotating, revocable refresh tokens stored in the database.
- **Brute-Force Protection:** Authentication endpoints are protected by rate limiting and account lockout thresholds following repeated failed login attempts.
- **Session Termination:** Logging out revokes the active refresh token immediately. Deactivating an account blocks both token issuance and refresh.

---

## 3. Role-Based Permissions Matrix

Fixit enforces four distinct system roles:

| Capability | Resident | Maintenance Worker | Municipal Staff | Administrator |
| :--- | :---: | :---: | :---: | :---: |
| Submit & view own reports | Yes | No | No | Yes |
| Withdraw own unactioned report | Yes | No | No | Yes |
| View assigned team tasks | No | Yes | Yes | Yes |
| Update assigned task progress & upload completion photos | No | Yes | Yes | Yes |
| View department/all reports & verify/reject | No | No | Yes | Yes |
| Assign reports to teams & workers | No | No | Yes | Yes |
| Manage categories, teams & system settings | No | No | No | Yes |
| Manage user accounts, roles & view audit logs | No | No | No | Yes |

Users are strictly prevented from self-assigning privileged roles during registration or profile updates.

---

## 4. Privileged Account Management

- **Administrator Provisioning:** Initial administrator accounts are seeded securely and must have their credentials rotated immediately upon production deployment.
- **Staff Creation:** Only existing Administrators can provision Municipal Staff, Maintenance Worker, or additional Administrator accounts.
- **Separation of Duties:** Maintenance workers cannot approve their own account privileges or modify system audit logs.

---

## 5. Access Reviews

- Administrators must conduct periodic reviews (recommended monthly) of active Municipal Staff, Maintenance Worker, and Administrator accounts via the User Management dashboard.
- Accounts belonging to personnel who have changed roles or left municipal service must be deactivated immediately, which automatically revokes their refresh tokens.

---

## 6. Suspicious Activities & Monitoring

The backend records structured security events without logging plaintext passwords, JWTs, or sensitive credentials. Indicators of suspicious activity include:

- Repeated failed login attempts against single or multiple accounts (`401 Unauthorized` spikes).
- Repeated authorization failures (`403 Forbidden`) indicating horizontal or vertical privilege probing.
- Unusual volume of report submissions or file upload rejections from a single user or IP address.
- Unauthorised attempts to invoke administrative or role-assignment endpoints.

---

## 7. Security Incidents & Personal Information Breaches

A security incident includes any unauthorised access, disclosure, modification, or destruction of system data, Including:

- Compromise of an Administrator or Municipal Staff account.
- Exposure of database credentials or JWT signing keys.
- Unauthorised access to resident personal information or private uploaded photographs.
- Exploitation of an application or infrastructure vulnerability.

---

## 8. Incident Reporting, Investigation, Containment & Recovery

### 8.1 Reporting

1. Staff or users who detect suspicious behaviour or a potential breach must report it immediately to the designated Municipal System Administrator and Information Officer.
2. All known details (timestamps, affected accounts, reference numbers, observed symptoms) must be recorded.

### 8.2 Containment

1. **Account Compromise:** Deactivate the affected user account(s) via the User Management console or database and revoke all active refresh tokens.
2. **Key Compromise:** Rotate `JWT_KEY` and `DB_PASSWORD` in the environment configuration and restart the API service to invalidate all existing sessions.
3. **Service Isolation:** If active exploitation is underway, restrict network access or temporarily stop the exposed container while preserving database volumes and logs.

### 8.3 Investigation

1. Review the immutable `AuditLogs` table and structured application logs to determine the timeline, actor identity, affected resources, and root cause.
2. Preserve log snapshots before performing remediation changes.

### 8.4 Recovery

1. Patch or remediate the underlying vulnerability or misconfiguration.
2. Restore affected data from verified backups if integrity was impacted.
3. Force password resets for impacted users and verify normal operation before restoring full access.

---

## 9. Notification Requirements

Under Section 22 of POPIA, if an incident compromises the confidentiality or integrity of personal information:

1. Notify the **Information Regulator** and affected **residents/staff** as soon as reasonably possible.
2. Notifications must describe the nature of the breach, the categories of personal information involved, steps taken to mitigate harm, and actions users should take (such as resetting passwords).

---

## 10. Audit Logging

Fixit maintains an internal `AuditLogs` trail recording:

- User logins, logouts, password resets, and failed security checks.
- Report creation, verification, assignment, status transitions, and rejections.
- User creation, status activation/deactivation, and role changes.
- Maintenance team modifications and category changes.

Each entry records the responsible `UserId`, `Action`, `EntityName`, `EntityId`, `TimestampUtc`, `IpAddress`, and sanitised change summary. Audit logs are read-only via the Administrator interface and cannot be edited or deleted by users.
