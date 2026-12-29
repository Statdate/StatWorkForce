# Agency onboarding

One employee record supplies the web and Expo views. Existing applications and activation links remain in place. An invitation gives portal access only. It does not grant permission to work.

## Rollout

Apply the additive Prisma migration before starting the new API. Deploy the website and API before distributing the updated Expo app. Validate the release with synthetic records in staging. Existing staff have no automatic onboarding approvals. Review existing files before confirming new placements. Previously accepted assignments and time entry remain available.

## Run a review

1. On the website open Staff, then Applications and invitations. On mobile open Workers, then Pending applications. Check identity and role before inviting. A decline can be restored on the website. The employee activates through the emailed link.
2. Open the worker's Onboarding panel. Verify the résumé, work history and references in the checklist. Record the interview. Set due dates on open steps. Dates are Pacific calendar days.
3. Publish the Conditional offer PDF in Employee documents. Request acknowledgment for that specific file. The employee reviews it in Documents and confirms an externally accepted offer or asks for changes. This is not an electronic signature service. Replacing or archiving the offer invalidates the prior approval.
4. Have the employee confirm the secure paperwork handoff. Verify employment documents, pay setup and wage notice separately. Keep identity, tax, health and screening details out of this log. Use the existing secure systems for the original records.
5. Review background, exclusion, clinic, training and credential evidence in the existing checklist. Record vendor results there. No orders are automatically submitted. Check the nurse's general and specialty assessments and record observed specialty validation independently.
6. Select the assignment and apply the facility checklist on the staff record. Confirm the actual unit requirements and dates, including PALS when applicable. Check agency readiness, written facility approval, orientation, coverage and hours. Release only this order. The volunteer confirmation or offer acceptance is still a separate action.
7. When a record changes, reopen the affected review. A stale client must refresh. Open panels refresh on focus and every 30 seconds while active. Recheck each accepted assignment before reporting. Changing a review does not cancel an existing booking or prevent recording time worked.

## Verification

Run from the repository root after Prisma generation with Node 24 and the lockfile dependencies.

    node --import tsx tests/onboarding-run.mjs

The test applies migrations to a fresh in-memory PGlite instance. It uses Prisma, synthetic identities, in-process request headers and simulated email delivery. It never uses a production connection. It exercises the mobile API wrapper and cookie and bearer sessions. Run the normal browser and native build checks separately.
