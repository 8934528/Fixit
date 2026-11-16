# Fixit Data Protection and Privacy Policy

**Version:** 1.0  
**Date:** November 2026  
**Law:** Protection of Personal Information Act, 4 of 2013 (POPIA — South Africa)

> **Note:** This policy explains how Fixit protects personal data. Each municipality must have its Information Officer and legal team review and approve this policy before launch.

---

## 1. Privacy and POPIA Rules

Fixit helps residents report community issues and helps municipalities fix them. We only use personal data to deliver public services, fix infrastructure, and send status updates.

Fixit follows the eight POPIA rules:

1. **Accountability:** The municipality is responsible for keeping user data safe.
2. **Lawful Processing:** We only collect data needed for municipal repair work.
3. **Clear Purpose:** Data is used only to log, verify, assign, fix, and audit community reports.
4. **No Extra Use:** Personal data is never sold or used for marketing.
5. **Accurate Data:** Users can view and update their profile details at any time.
6. **Openness:** Users are told what data is collected when they sign up and submit reports.
7. **Security:** Passwords are hashed, API calls use JWT tokens, and photos are stored safely.
8. **User Participation:** Users can view their data, edit their profile, withdraw new reports, or ask to close their account.

---

## 2. Data We Collect

Fixit collects only the data needed to run the service:

- **Contact Details:** Full name, email address, phone number (optional), and residential area.
- **Login Data:** Password hashes, account status, user roles, and refresh tokens.
- **Report Info:** Title, description, category, dates, and comments.
- **Location Data:** GPS coordinates and street address for the reported issue.
- **Photos:** Issue photos from residents and repair photos from workers.
- **System Logs:** Status history, team assignments, and security audit logs.

---

## 3. Why We Collect This Data

| Data Type | Why We Need It |
| :--- | :--- |
| Name & Contact Info | To know who sent the report, stop spam, and send status updates. |
| GPS Location | To help repair teams find the exact spot of the problem. |
| Photos | To check how serious the problem is and prove the repair is done. |
| Audit Logs | To track changes, stop abuse, and investigate security issues. |

---

## 4. How Data Is Stored

- **Database:** All records are stored in a secure PostgreSQL database using safe EF Core queries.
- **Passwords:** Passwords are never saved as plain text. They are hashed with unique salts.
- **Secrets:** Database passwords and JWT keys are kept in `.env` files and never committed to Git.

---

## 5. GPS and Location Rules

- The mobile app only reads GPS coordinates when a resident creates a report and allows location access.
- The app never tracks a user in the background.
- If a resident says no to GPS, they can type the street address instead.
- Map views only show the report category, status, reference number, and pin location. They never show the resident's name or contact details.

---

## 6. Photo and File Rules

- Uploaded files are checked to make sure they are real `JPEG`, `PNG`, or `WEBP` images.
- Each photo can be up to 5 MB, with up to 5 photos per upload.
- Files are renamed with random GUIDs so names cannot clash or expose folders.
- Photos are stored outside public web folders. Only logged-in users with permission can view them.
- Residents should avoid taking photos of people's faces, car number plates, or private homes.

---

## 7. Keeping and Deleting Data

- **Active Accounts:** Kept while the user account is active or a report is still open.
- **Closed Reports:** Kept for municipal repair history and stats. Personal links can be removed later.
- **Withdrawn Reports:** Residents can withdraw reports that are still in `Submitted` or `UnderReview` status.
- **Expired Tokens:** Old refresh tokens are cleaned up regularly.
- **Closing an Account:** A resident can ask the Information Officer to deactivate and anonymise their profile. Past repair records stay for municipal history without the user's name.

---

## 8. User Rights Under POPIA

Every user has the right to:

1. **Know:** Be told what data is collected and why.
2. **Access:** See their profile details and submitted reports.
3. **Correct:** Update wrong or old profile details.
4. **Withdraw:** Withdraw new reports before a repair crew is sent out.
5. **Delete:** Ask to deactivate or remove personal data that is no longer needed.
6. **Complain:** Contact the South African Information Regulator if they feel their privacy was not respected.

---

## 9. Who Can See What

- **Residents:** Can only see and manage their own reports.
- **Maintenance Workers:** Can only view and update tasks assigned to them or their team.
- **Staff and Admins:** Can view all reports to manage municipal work. Only Administrators can manage user accounts.
- **Safe Connections:** HTTPS, CORS rules, rate limits, and short JWT tokens protect data in transit.

---

## 10. Third-Party Services

If a municipality uses cloud hosting or map providers like OpenStreetMap:

- Providers must follow POPIA security rules under written agreements.
- Map requests only send map coordinates and zoom level, never user names or emails.

---

## 11. Data Breaches

If personal data is accessed by an unauthorised person:

1. Follow the steps in [policies/access_incident.md](access_incident.md) right away.
2. Notify the **Information Regulator of South Africa** and affected **users** as soon as possible so they can protect their accounts.
