# Fixit Data Protection and Privacy Policy

**Document Version:** 1.0  
**Effective Date:** November 2026  
**Applicable Framework:** Protection of Personal Information Act, 4 of 2013 (POPIA — Republic of South Africa)

> **Important Notice:** This document establishes the technical and operational data protection baseline for the Fixit platform. While the system is engineered to support obligations under the Protection of Personal Information Act (POPIA), final legal and regulatory compliance requires review and ratification by the deploying municipality's Information Officer and legal counsel.

---

## 1. Privacy Policy & Personal Information Protection

Fixit is a community issue reporting and municipal maintenance management platform. The platform processes personal information belonging to residents, municipal staff, and maintenance workers strictly for public service delivery, infrastructure maintenance, and resident communication.

In alignment with the eight conditions for lawful processing under Chapter 3 of POPIA:

1. **Accountability:** The deploying municipality acts as the Responsible Party, and designated administrators oversee platform compliance.
2. **Processing Limitation:** Personal information is collected directly from data subjects and processed only with consent or where necessary to carry out public-interest municipal functions.
3. **Purpose Specification:** Data is collected exclusively for logging, verifying, assigning, resolving, and auditing community infrastructure reports.
4. **Further Processing Limitation:** Personal information is never sold, rented, or repurposed for unrelated commercial marketing.
5. **Information Quality:** Users can view and update their personal profile details to ensure records remain accurate and complete.
6. **Openness:** Residents are informed of what data is captured (profile data, GPS coordinates, photographs) at registration and report submission.
7. **Security Safeguards:** Technical controls including password hashing, JWT authentication, role-based access control, and private media storage protect personal information against unauthorised access.
8. **Data Subject Participation:** Residents can view their data, update personal details, withdraw unactioned reports, and request account deactivation or deletion.

---

## 2. Personal Information Collection

Fixit collects only the minimum personal information required to operate the service:

- **Identity & Contact Details:** Full name, email address, phone number (optional), and residential ward/area description.
- **Authentication Data:** Bcrypt/PBKDF2 password hashes, account status, role assignments, and session refresh tokens.
- **Report Content:** Issue title, description, category, submission timestamps, and comments.
- **Location Data:** GPS latitude and longitude coordinates and human-readable street or landmark descriptions relating to reported public issues.
- **Media Files:** Photographs of infrastructure issues submitted by residents and completion photographs uploaded by maintenance workers.
- **Operational & Audit Metadata:** Status transition logs, maintenance team assignments, and security audit trail entries.

---

## 3. Purpose of Data Collection

Each category of personal information serves a specific operational purpose:

| Data Category | Operational Purpose |
| :--- | :--- |
| Name & Contact Info | Identifying the submitting resident, preventing spam, and sending status notifications. |
| GPS Coordinates | Dispatching maintenance teams to the exact location of the infrastructure fault. |
| Uploaded Photographs | Verifying the validity and severity of reports and confirming completed repairs. |
| Audit & Activity Logs | Ensuring accountability, preventing unauthorised status changes, and investigating security incidents. |

---

## 4. Data Processing and Storage

- **Database Storage:** Structured records are stored in a secured PostgreSQL relational database accessed exclusively via parameterised Entity Framework Core queries.
- **Password Storage:** Passwords are never stored in plain text; cryptographic hashing with per-user salts is enforced.
- **Configuration Secrets:** Database credentials and JWT signing keys are injected via environment variables and excluded from source control.

---

## 5. GPS and Location Information

- GPS coordinates are captured only when a resident actively creates a community report and grants device location permissions.
- The mobile application does not perform continuous background tracking of residents.
- If a resident declines GPS permission, they may manually provide an address or landmark description.
- Public or summary map views expose only report category, status, reference number, and coordinates—never the submitting resident's personal identity or contact details.

---

## 6. Photographs and Uploaded Files

- Uploaded photographs are validated by binary file signature (magic bytes), restricted to approved image formats (`JPEG`, `PNG`, `WEBP`), and capped at 5 MB per file (maximum 5 files per action).
- Server-side filenames are randomised using cryptographically unique identifiers (`GUID`) to prevent path traversal and filename collisions.
- Files are stored outside publicly executable web directories and served through controlled, authenticated endpoints.
- Residents are advised not to include identifiable faces, vehicle licence plates, or private property interiors when photographing public infrastructure defects.

---

## 7. Data Retention and Deletion

- **Active Accounts & Open Reports:** Retained for the duration of the user's active registration and while reports remain under processing.
- **Resolved & Closed Reports:** Retained in accordance with municipal records management schedules for infrastructure audit and statistical analysis, after which personal identifiers may be anonymised.
- **Withdrawn Reports:** Residents may withdraw reports that have not yet entered irreversible maintenance execution (`Submitted` or `UnderReview`).
- **Refresh Tokens & Expired Sessions:** Expired or revoked tokens are purged periodically.
- **Account Deletion / Deactivation:** Upon verified request to the municipality's Information Officer, a resident's personal profile can be deactivated and anonymised so historical municipal maintenance records remain intact without linking to the individual.

---

## 8. User Rights under POPIA (Section 5)

Data subjects using Fixit have the right to:

1. **Be Notified:** Know that personal information is being collected and the purpose thereof.
2. **Access:** Request confirmation of what personal information is held and view their submitted reports and profile data.
3. **Correction:** Update inaccurate, incomplete, or outdated personal profile information.
4. **Objection & Withdrawal:** Withdraw consent or withdraw pending reports prior to maintenance dispatch.
5. **Erasure / Deactivation:** Request deletion or de-identification of personal information that is no longer legally required.
6. **Lodge a Complaint:** Submit a complaint to the South African Information Regulator if they believe their privacy rights have been infringed.

---

## 9. Data Access Restrictions & Security

- **Resident Isolation:** Residents can view and manage only their own submitted reports. Backend resource ownership checks strictly prevent horizontal privilege escalation.
- **Worker Scoping:** Maintenance workers can update only reports assigned to them or their maintenance team.
- **Administrative Oversight:** Only authorised Municipal Staff and Administrators may access cross-resident report queues, and user management is restricted to Administrators.
- **Transport & API Security:** HTTPS enforcement, strict CORS origins, rate limiting, and short-lived JWT access tokens protect data in transit.

---

## 10. Third-Party Service Providers (Operators)

Where the deploying municipality uses external cloud hosting, object storage, or map tile providers (such as OpenStreetMap tile servers):

- Operators must be bound by written agreements requiring POPIA-equivalent security safeguards (Section 21 of POPIA).
- Map tile requests transmit only viewport coordinates and zoom levels, never resident identity data.

---

## 11. Data Breach Considerations (Section 22 of POPIA)

Where there are reasonable grounds to believe that the personal information of a data subject has been accessed or acquired by any unauthorised person:

1. The incident must be handled immediately in accordance with `policies/access_incident.md`.
2. The Responsible Party must notify the **Information Regulator of South Africa** and affected **data subjects** as soon as reasonably possible after discovery, providing sufficient information to allow users to take protective measures.
