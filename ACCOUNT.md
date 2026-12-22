# Wafermind accounts

The public site is served by GitHub Pages. Account uses Firebase Authentication for Google and email sign-in, and Firestore for the Founder inbox. Signing in leaves the visitor on Account.

## Provision the owner’s project before release

1. Use a Google account the site owner controls long term, and create a Firebase Spark project for Wafermind. Leave Analytics and billing off.
2. Register a Firebase Web app (not Hosting). Put the SDK's **public Web configuration**, not any credentials from Service Accounts, into `src/features/semtoura-firebase-config.js`. Keep its default Firebase `authDomain` for Firebase-hosted email actions.
3. In Authentication, enable Google and Email/Password. Configure the public name Wafermind and the approved Google support address. Keep one account per email and authorize `wafermind.site` (also authorize `www.wafermind.site` only if served rather than redirected).
4. Create a Firestore Standard default database in the chosen supported region, in production mode. Publish `firestore.rules` in the Rules tab or using the signed-in owner's Firebase CLI with `firebase deploy --only firestore:rules --project PROJECT_ID`. Do not use test-mode rules on the live project.
5. Check that progress access and inbox reads are denied before sign-in and that the deployed rules load and pass ownership checks. After deploying to Pages verify registration, email verification, sign-in and reset, access for signed-out and unverified visitors, sign-out and account separation.

## Sign-in

The first button starts the Firebase Google popup directly from a click. It needs no prior Wafermind registration or password. Only the default Google sign-in scopes are used. The email option supports password login, registration, verification and password recovery. Both entry points use the same Firebase session, verified identity checks and inbox rules.

Check popup cancellation, a second login with the same test account, sign-out and access to the private inbox. The account module does not read or write historic progress documents. The existing access controls on those documents remain in place.

## Founder messages and primary administrator

Publish the Firestore rules before deploying the contact form. GitHub Pages only deploys the website. Visitors can submit a name and a message from `/founder/#contact` without signing in. The public form accepts up to 80 characters for the name and 4,000 for the message. The database checks the schema and timestamps. Monitor Firestore usage for spam since anonymous writes count toward the project's quota.

A verified Firebase account matching the SHA-256 digest of its lowercase email in `primaryAdmin()` can open `/account/#inbox`. The digest keeps the address out of the page source but provides no secret. Firebase checks the signed identity on every read and update. No role document needs to be created. This website role does not grant project ownership or access to another learner's progress.

The inbox starts in Unread. Mark as read moves a message to Read and records the server time. The website does not edit or delete submissions.

## Checks

`node --test tests/account.test.mjs` covers Google sign-in, popup cancellation, email verification, account changes and access to the inbox.

With the local Firestore emulator on 127.0.0.1 port 8081 and `firebase` and `@firebase/rules-unit-testing` installed, run `node --test --test-concurrency=1 tests/semtoura-firestore.test.mjs tests/wafermind-inbox.test.mjs`. These tests use the demo-wafermind emulator project. The inbox suite uses a placeholder address by default. Set WM_TEST_PRIMARY locally to test the checked-in administrator digest.
