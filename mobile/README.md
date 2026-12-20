# Stat Workforce employee app

Native Expo / React Native for iOS and Android. Employees use the same activated
staff email and password as statworkforce.com, with bearer sessions in SecureStore.
No separate employee database. This replaces the earlier hospital scheduling
mobile navigation; legacy hospital web/API routes remain intact.

## Features
- Registry and travel openings deliberately published by the owner; private
  hospital requests are never listed unless individually offered to that nurse.
- Interest and volunteer requests, private offer acceptance/decline; final
  placement still requires agency confirmation. Acceptance uses the existing
  admin/hospital email outbox.
- Profile contact details and independent push preferences; verified role and
  specialties stay owner-managed. A profile must have matching role/specialty.
- Credentials use the agency's existing verified-file-type, 10 MB and ownership
  checks; skill assessments reuse the existing immutable questionnaire and
  versioned self-attestation/review.
- Alert inbox and push outbox; notifications contain only generic text.

## Owner workflow
From the admin sidebar choose **Publish openings**. Select an approved/live
facility and intentionally publish a separate registry or travel listing. This
does not change a hospital's private request or automatically fill it. A listing
can be closed when no nurse is matched. Avoid duplicating a hospital request
when a private offer is the intended workflow.

## Local development and verification
Use the root README to migrate and run a disposable backend. Then:
`npm ci`, `npx tsc --noEmit`, and `EXPO_PUBLIC_API_URL=http://localhost:3000 npm run web`.
The native default API origin is https://statworkforce.com. A physical device
needs a reachable HTTPS API. Never place a secret in EXPO_PUBLIC variables.

CI tests the app typecheck, web export, and API against an isolated Postgres DB. Competencies use the website's server-assigned specialty catalog, immutable revision, category order, rating scale, and supplemental experience/certification fields; a checklist added to the website needs no duplicate mobile catalog.
Synthetic push tests inject a fake transport; they do not contact Expo.
Do not use real employee data in a preview or test environment.

## Release gates (not completed automatically)
1. Review/merge the backend PR and apply the new Prisma migration on staging.
   Test login, own-record authorization, uploads, skills and targeted offers.
2. Verify the existing EAS project is owned by the LLC and confirm the final
   bundle/package identifier (proposed `com.statworkforce.employee`).
   Connect Apple Developer and Google Play Console organization accounts.
3. Set up APNs and FCM v1 through EAS, verify Android google-services
   configuration, and use a real iOS and Android test device. Configure
   `EXPO_ACCESS_TOKEN` if using Expo push security and set
   `EXPO_PUSH_ENABLED=true` **only after staging push tests pass**.
   The worker outbox leases, retries, and deduplicates queue entries; a
   successful ticket is not proof of device delivery. Add push receipt
   reconciliation/monitoring before relying on push for urgent coverage.
   One device token per account; signed-out offline devices may temporarily
   receive generic alerts until token rotation. No confidential details in push.
4. Confirm employee-data privacy and retention/deletion policy, malware scanning
   and access audit requirements, signing/entitlements, icon, screenshot and
   listing artwork, store privacy/data safety disclosures, account support,
   and review instructions with a non-production reviewer account.
5. Use `eas build --platform all --profile preview` to test internally.
   After owner acceptance, `eas build --platform all --profile production`,
   then `eas submit --platform ios` / `eas submit --platform android`.
   For an explicitly requested iOS TestFlight release, use the existing production
   signing/submit profile and run `eas workflow:run .eas/workflows/submit-testflight.yml`
   (manual only), or `eas build --platform ios --profile production --auto-submit`.
   Verify the cloud build and Apple upload separately; do not release publicly.

Docs: https://docs.expo.dev/build/introduction/ and
https://docs.expo.dev/push-notifications/overview/.
