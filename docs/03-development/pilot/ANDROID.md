# ParqNest driver app on Android

## Run over USB

Open the repository in Antigravity. With an authorised Android device and Expo Go installed, run `npm.cmd run mobile:go` in the project terminal. Reuse a running Metro session when available. The USB launch script forwards port 8081 and routes the demo API through Metro. Keep that terminal running.

Select **Browse as a guest** to explore without a code. For the local demo, choose **Get started → Mohan → Enter sign-in code**. Run `npm.cmd run code -- mohan` in a second terminal and enter the six digits within five minutes. Use `priya` for the second driver. Codes are single-use and issued locally. The email option uses a separate Supabase account.

## Driver flow checks

1. Start as a guest. Search for Bridge Square, choose a time and save the space. Check that Back returns to the search without duplicate results.
2. Review the time and sign in. Confirm the selected duration and saved space survive. Choosing a new site from Home starts with an empty duration.
3. On a test driver with no conflicting booking, choose three hours at Lake View. Check the ₹135 parking cost and ₹4 service fee against checkout. All payments are simulated.
4. After a demo reservation, open the pass. Entry starts 15 minutes before arrival. Only gate staff can use the four-digit PIN. Check a conflicting stay is stopped before payment and an adjacent stay is accepted for review.
5. Use a separate staff session to admit the driver. Verify the pass automatically changes to a parked stay. Confirm departure to view the receipt. For cancellation, use a separate unentered test reservation.
6. Open **Profile → Personal details → Sign out**, confirm and check that Back cannot reopen the pass.

## Verification scope

The December 2026 Android walkthrough used Expo Go on a Redmi Note 9 Pro Max. The welcome, demo sign-in, Home, details, duration and checkout screens were checked on the handset. A separate React component walkthrough used a disposable local database for booking, staff entry, cancellation, receipts and sign-out. Run `npm.cmd run check` for the automated flow, API and database tests and `npm.cmd run build:mobile` for the Android export.

The design reference is the [driver prototype](../../02-application-design/ui-ux/driver-prototype/) and its editable Figma source. The pilot issues demo codes from the terminal and requires separate staff admission. Test live account verification, payment processing and production capacity separately before a public release.
