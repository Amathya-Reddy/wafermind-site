# Semtoura account storage

Wafermind remains on GitHub Pages. Firebase Spark (no billing account) provides verified email sign-in and stores one small Firestore document per account. The landing page and atlas can be browsed publicly, but playing the expedition requires a verified Semtoura email account. No analytics, phone SMS, paid Firebase functions, or secret server credentials are required.

## Provision the owner’s project before release

1. Use a Google account the site owner controls long term, and create a Firebase Spark project for Wafermind. Leave Analytics and billing off.
2. Register a Firebase Web app (not Hosting). Put the SDK's **public Web configuration**, not any credentials from Service Accounts, into `assets/semtoura-firebase-config.js`. Keep its default Firebase `authDomain` for Firebase-hosted email actions.
3. In Authentication, enable Email/Password without the separate passwordless email-link provider and authorize `wafermind.site` (also authorize `www.wafermind.site` only if served rather than redirected).
4. Create a Firestore Standard default database in the chosen supported region, in production mode. Publish `firestore.rules` in the Rules tab or using the signed-in owner's Firebase CLI with `firebase deploy --only firestore:rules --project PROJECT_ID`. Do not use test-mode rules on the live project.
5. Check that Firestore access is denied before sign-in and that the deployed rules load and pass ownership checks. After deploying to Pages verify registration, email verification, sign-in and reset, the signed-out and unverified access gates, sync across two separate browser contexts with one authorized test account, sign-out, and account separation. Use synthetic progress for live testing; remove test records you own after verification.

## Progress format and recovery

- The expedition does not read, write or import progress while a visitor is signed out or has not verified their email. Previously saved account progress uses the same identifiers and keys. Old browser-only progress is left untouched, but is no longer offered in the expedition.
- Account progress is scoped to Firebase Auth UID. Only that account after email verification can read/add its flags; list access and overwrite/deletion through the learner app are denied. Concurrent devices can add flags without replacing other devices' work. There is no credential or email field in the progress collection.
- The free tier is subject to service availability and quotas. The expedition distinguishes cloud acknowledgement from device-only/offline progress. Keep local browser data until progress says “Synced”. Project administrators can handle account/data removal in the provider dashboard.
- The badge is a completion souvenir, not a certification. The client verifies quiz answers and derives unlocks from a contiguous run of completed locations. Firestore prevents cross-account access and progress regression; it does not prove someone passed a quiz.

## Checks

`node --test tests/semtoura-sync.test.mjs` tests legacy-storage compatibility, access gating, tab merging, independent devices with a mock cloud, account isolation, queued offline progress, sync acknowledgement/error/retry, and full route gating.
