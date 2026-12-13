# Semtoura account storage

Wafermind remains on GitHub Pages. Firebase Spark (no billing account) provides Google and verified email sign-in and stores one progress document per account and one document per Founder message. The landing page and atlas can be browsed publicly, but playing the expedition requires a verified sign-in. No analytics, phone SMS, paid Firebase functions, or secret server credentials are required.

## Provision the owner’s project before release

1. Use a Google account the site owner controls long term, and create a Firebase Spark project for Wafermind. Leave Analytics and billing off.
2. Register a Firebase Web app (not Hosting). Put the SDK's **public Web configuration**, not any credentials from Service Accounts, into `assets/semtoura-firebase-config.js`. Keep its default Firebase `authDomain` for Firebase-hosted email actions.
3. In Authentication, enable Google and Email/Password. Configure the public name Wafermind and the approved Google support address. Keep one account per email and authorize `wafermind.site` (also authorize `www.wafermind.site` only if served rather than redirected).
4. Create a Firestore Standard default database in the chosen supported region, in production mode. Publish `firestore.rules` in the Rules tab or using the signed-in owner's Firebase CLI with `firebase deploy --only firestore:rules --project PROJECT_ID`. Do not use test-mode rules on the live project.
5. Check that progress access and inbox reads are denied before sign-in and that the deployed rules load and pass ownership checks. After deploying to Pages verify registration, email verification, sign-in and reset, the signed-out and unverified access gates, sync across two separate browser contexts with one authorized test account, sign-out, and account separation. Use synthetic progress for live testing; remove test records you own after verification.

## Sign-in

The first button starts the Firebase Google popup directly from a click. It needs no prior Wafermind registration, password, or satellite name. Only the default Google sign-in scopes are used. The email option supports password login, registration, verification and password recovery. Both entry points use the same Firebase session, verified identity checks, UID-specific progress and inbox rules. Google profile names are ignored when determining the default satellite name.

Before release, confirm Google is enabled in Firebase Authentication and that the live site opens the Google chooser. Check cancellation, return to a selected Atlas branch, a second login with the same test account, satellite renaming, sign-out, and access to the private inbox. New users should never have to use the email registration form to sign in with Google.

## Progress format and recovery

- The expedition does not read, write or import progress while a visitor is signed out or has not verified their email. Previously saved account progress uses the same identifiers and keys. Old browser-only progress is left untouched, but is no longer offered in the expedition.
- Account progress is scoped to Firebase Auth UID. Only that account after email verification can read/add its flags; list access and overwrite/deletion through the learner app are denied. Concurrent devices can add flags without replacing other devices' work. There is no credential or email field in the progress collection.
- The free tier is subject to service availability and quotas. The expedition distinguishes cloud acknowledgement from device-only/offline progress. Keep local browser data until progress says “Synced”. Project administrators can handle account/data removal in the provider dashboard.
- The badge is a completion souvenir, not a certification. The client verifies quiz answers and lets learners complete locations in any order. Firestore prevents cross-account access and progress regression; it does not prove someone passed a quiz.

## Founder messages and primary administrator

Publish the Firestore rules before deploying the contact form. GitHub Pages only deploys the website. Visitors can submit a name and a message from `founder.html#contact` without signing in. The public form accepts up to 80 characters for the name and 4,000 for the message. The database checks the schema and timestamps. Monitor Firestore usage for spam since anonymous writes count toward the project's quota.

A verified Firebase account matching the SHA-256 digest of its lowercase email in `primaryAdmin()` can open `account.html#inbox`. The digest keeps the address out of the page source but provides no secret. Firebase checks the signed identity on every read and update. No role document needs to be created. This website role does not grant project ownership or access to another learner's progress.

The inbox starts in Unread. Mark as read moves a message to Read and records the server time. The website does not edit or delete submissions. The administrator can also open and replay checkpoints, receive credit by passing one directly and download a preview of the badge before completing the tour.

## Checks

`node --test tests/semtoura-sync.test.mjs` tests legacy-storage compatibility, access gating, tab merging, independent devices with a mock cloud, account isolation, queued offline progress, sync acknowledgement/error/retry, and full route gating.

With the local Firestore emulator on 127.0.0.1 port 8081 and `firebase` and `@firebase/rules-unit-testing` installed, run `node --test --test-concurrency=1 tests/semtoura-firestore.test.mjs tests/wafermind-inbox.test.mjs`. These tests use the demo-wafermind emulator project. The inbox suite uses a placeholder address by default. Set WM_TEST_PRIMARY locally to test the checked-in administrator digest.
