# Stat Workforce agency backend status

Updated: December 11, 2026

## Portal update

The separate owner sign-in and assisted recovery flow are documented in
[Portal access](../README.md#portal-access). Hospital managers and admins
and individual staff use distinct role checks with their existing badges.
Only the designated agency owner can open the Hospital CRM, Action Center
and website inquiries. The earlier deployment notes below describe the
original foundation before the portal changes.

## Implemented in the original foundation

- The admin landing page now reads counts and recent inquiries from PostgreSQL rather than showing the fictional coverage-board roster.
- `/admin/inquiries` requires the existing `ADMIN` account type plus an email match to `AGENCY_ADMIN_EMAIL`; it lists public website inquiries with type filters and pagination.
- `/contact/inbox` redirects to the authenticated admin inquiry page. The previous shared-key cookie gate and hardcoded key digest were removed.
- The old staffing-board records and workforce scheduling tables were not deleted or migrated. The workforce product remains separate from agency records.
- An additive hospital CRM is now in the review branch: real facility/contact records, vendor and insurance requirements, payment terms, internal notes, status tracking, follow-up dates, and recoverable archiving. It contains no sample hospitals.
- An Action Center is now in the review branch for due/overdue hospital follow-ups and public nurse/hospital inquiry review.

## Not ready for production agency operations

The current identity system is the legacy workforce system: badge-number login and `ADMIN` / `MANAGER` / `WORKER` roles. It does not yet provide the requested isolated email-based administrator, hospital, and employee accounts. There is no agency tenant model, account invitation/reset workflow, mandatory admin MFA, or hospital/employee authorization boundary.

The hospital CRM is administrator-only and does not provide hospital user accounts. This change does not implement separate email-based agency accounts, hospital or employee portals, mandatory administrator MFA, password-reset workflows, employee profiles or personnel files, occupational-health separation, staffing requests, assignments, contracts, timesheets, payroll, billing, email notifications, or audit logs. Do not collect new sensitive employee documents through this application. The existing workforce credential feature remains separate and has not been validated as agency document storage.

Render is configured with `AGENCY_ADMIN_EMAIL=anthony@statworkforce.com`. If the existing admin account has a different or missing email, access fails closed and the account record must be corrected through a controlled process. This environment-variable check does not provide MFA or replace the planned independent agency identity system.

## Validation and deployment

- No schema or database migration was added.
- `git diff --check` passed.
- Lint and TypeScript passed using the bundled Node runtime. The production build could not complete locally because native Next.js, Lightning CSS, and Sharp binaries are unusable in this signed runtime, and the build also needs Google Fonts network access.
- GitHub Actions completed the Linux verification workflow, including install, Prisma generation, lint, type checking, disposable PostgreSQL migration/seed, and production build.
- The change was merged to `main` and Render deployed commit `d350505` successfully on December 11, 2026. The live `/admin` page shows the new overview. A hospital-admin session was denied at `/admin/inquiries`, confirming the route fails closed for that account.
- The deployment is a limited foundation only. The full agency security and authorization requirements are not met.

## Required next engineering work

1. Add a separate agency identity and tenant model with invitation, activation, reset, MFA, and revocation workflows.
2. Implement server-side authorization and isolation tests for admin, hospital, and employee accounts.
3. Add agency hospital CRM, employee recruitment/onboarding, credential metadata, competency, requests, assignments, and communication workflows.
4. Select and validate private durable document storage, access controls, malware handling, retention, backups, and audit logging before accepting sensitive files.
5. Implement timesheets, payroll preparation, billing, and notification integrations without executing financial actions automatically.
6. Run migrations against a disposable database, complete lint/type/build and security checks, back up production, then deploy and verify every portal.
