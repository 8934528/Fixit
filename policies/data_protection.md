# Fixit Data Protection and Privacy Policy

**Version:** 2.0  
**Law:** Protection of Personal Information Act, 4 of 2013 (POPIA — South Africa)

This policy explains how Fixit collects, stores, and protects personal data. Each municipality must have its Information Officer review this policy before public launch.

## 1. POPIA Principles

Fixit only processes personal information needed to log, verify, assign, repair, and audit municipal infrastructure issues. Personal data is never sold or used for marketing.

- **Accountability & Lawfulness:** Each municipality is responsible for data inside its jurisdiction.
- **Data Minimisation:** Only details needed for municipal service delivery are collected.
- **Accuracy & Participation:** Users can view and update their profile details and municipality at any time.
- **Security Safeguards:** Passwords are hashed, API traffic uses JWT Bearer tokens, and access is isolated per municipality and team.

## 2. Data Collected

- **Account Details:** Full name, email address, optional phone number, municipality, optional ward, and town/suburb.
- **Authentication Data:** PBKDF2-SHA512 password hashes, account status, roles, and hashed refresh tokens.
- **Report Details:** Category, title, description, street address, GPS coordinates, comments, and status history.
- **Photographs:** Issue photos uploaded by residents and progress/resolution photos uploaded by workers or staff.
- **Audit Logs:** Read-only action history without personal IP addresses.

## 3. Storage and Photograph Rules

- **PostgreSQL Storage:** All structured records and photograph binaries are stored in PostgreSQL via EF Core.
- **No Public Upload Folders:** Photographs are not saved to public web folders or local upload directories.
- **Image Sanitisation:** Only validated `JPEG`, `PNG`, and `WEBP` images up to 5 MB (max 5 per upload, 10 per report) are accepted. EXIF, IPTC, and XMP metadata are stripped before saving `BYTEA` image and thumbnail data in `ReportPhotoContents`.
- **Authenticated Access:** Photographs are served only through `/api/reports/{id}/photos/{photoId}/file` after the backend verifies report access permissions.
- Residents should avoid capturing faces, licence plates, or private property interiors.

## 4. GPS and Location Data

- GPS coordinates are captured only when a resident submits a report and grants permission.
- Fixit never tracks users in the background.
- Map markers show issue category, status, reference number, and coordinates—never resident contact details.

## 5. Municipality Changes and Data Retention

- If a resident changes municipality in their profile, their historical reports stay linked to the original municipality to preserve accurate municipal service records.
- Residents can withdraw reports while in `Submitted`, `UnderReview`, or `AwaitingInformation` status.
- Closed reports are retained for municipal audit and infrastructure history. Accounts can be deactivated on request.

## 6. User Rights and Breaches

Under POPIA, users may request access to their data, correct inaccurate details, withdraw eligible reports, request account deactivation, or lodge a complaint with the **Information Regulator of South Africa**.

If a data breach occurs, follow [Access Control and Security Incident Policy](access_incident.md) immediately.
