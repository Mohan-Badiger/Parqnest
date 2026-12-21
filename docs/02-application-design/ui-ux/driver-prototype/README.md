# ParqNest driver screens

[Start the interactive preview](ParqNest.html) · 49 screens · DM Sans

Use 824106 for demo SMS verification. Use 8421 for simulated staff check-in. Both are fixtures. Choose a duration before paying. The example uses half-hour increments from 30 minutes through 24 hours, with a ₹4 service fee. Sign out from Profile → Personal details. The HTML file opens offline and stores example edits in memory until reload. Enter sample information only. The optional host link opens the existing Figma dashboard. No authentication, SMS, support request, payment or deletion takes place.

## Editable Figma import

This bundle is separate from the original [Figma file](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC). To import, extract the ZIP first. In the Figma desktop app, open the ParqNest pilot page. In Plugins → Development, select Import plugin from manifest and choose figma/manifest.json. Run ParqNest • Driver screens once on that page. Select Driver 01 • Welcome and present.

The importer adds new editable frames below existing content. It leaves the previous screens intact. It reuses the original signature and links the host dashboard when present on the original page. Elsewhere, the header uses a text wordmark. The imported frames are static sample states with navigation. Dynamic controls, typing, data changes and status updates are simulated in the HTML only. The importer has not been run inside Figma.

## Screen index

| Screen | Destinations |
|---|---|
| [Welcome](screens/start.png) | Sign in, Destination |
| [Sign in](screens/signin.png) | Welcome, Account recovery, Verification, Terms |
| [Verification](screens/verify.png) | Sign in, Verification, Home, New account |
| [New account](screens/setup.png) | Verification, New account, Location |
| [Location](screens/location.png) | New account, Home, Destination |
| [Account recovery](screens/recover.png) | Sign in, Recovery requested |
| [Recovery requested](screens/recoverycase.png) | Sign in |
| [Terms](screens/terms.png) | Sign in |
| [Home](screens/home.png) | Notifications, Destination, Entry pass, Results, Space details, Home, Upcoming trips, Saved parking, Profile |
| [Profile](screens/profile.png) | Edit profile, My vehicles, Payment history, Notification settings, Privacy and security, Support, Switch workspace, Home, Upcoming trips, Saved parking, Profile |
| [Switch workspace](screens/host.png) | Profile, Switch workspace, Home |
| [Edit profile](screens/edit.png) | Profile, Email verification, Account recovery, Sign out |
| [Email verification](screens/email.png) | Edit profile |
| [My vehicles](screens/vehicles.png) | Profile, Vehicle details, Add vehicle |
| [Add vehicle](screens/addcar.png) | My vehicles |
| [Vehicle details](screens/car.png) | My vehicles, Remove vehicle |
| [Remove vehicle](screens/remove.png) | Vehicle details, My vehicles |
| [Saved parking](screens/saved.png) | Space details, Clear history, Results, Destination, Home, Upcoming trips, Saved parking, Profile |
| [Clear history](screens/clear.png) | Saved parking |
| [Upcoming trips](screens/trips.png) | Upcoming trips, Past trips, Cancelled trips, Entry pass, Destination, Home, Saved parking, Profile |
| [Past trips](screens/past.png) | Upcoming trips, Past trips, Cancelled trips, Receipt, Review, Home, Saved parking, Profile |
| [Cancelled trips](screens/cancelled.png) | Upcoming trips, Past trips, Cancelled trips, Refund status, Home, Saved parking, Profile |
| [Notifications](screens/inbox.png) | Home, Upcoming trips, Payment history, Notification settings |
| [Notification settings](screens/prefs.png) | Profile, Notification settings |
| [Privacy and security](screens/privacy.png) | Profile, Privacy and security, Clear history, Devices, Notification settings, Request deletion |
| [Devices](screens/sessions.png) | Privacy and security, Devices |
| [Request deletion](screens/deletion.png) | Privacy and security, Deletion review |
| [Deletion review](screens/deletioncase.png) | Privacy and security |
| [Sign out](screens/signout.png) | Edit profile, Welcome |
| [Payment history](screens/payments.png) | Profile, Receipt, Refund status |
| [Refund status](screens/refund.png) | Payment history, Upcoming trips, Support |
| [Support](screens/help.png) | Profile, Report issue |
| [Report issue](screens/issue.png) | Support, Case details |
| [Case details](screens/case.png) | Support, Home |
| [Destination](screens/search.png) | Home, Results, Parking duration, My vehicles |
| [Results](screens/results.png) | Destination, Parking duration, Results, Space details, Home |
| [Space details](screens/details.png) | Results, Parking duration, Space details, Saved parking |
| [Parking duration](screens/duration.png) | Space details, Checkout |
| [Checkout](screens/checkout.png) | Space details, Parking duration, My vehicles, Payment pending |
| [Payment pending](screens/pending.png) | Upcoming trips, Entry pass, Support |
| [Entry pass](screens/pass.png) | Upcoming trips, Directions, Support, Staff check-in, Cancellation |
| [Staff check-in](screens/gate.png) | Entry pass, Active stay, Support |
| [Directions](screens/directions.png) | Entry pass |
| [Cancellation](screens/cancel.png) | Entry pass, Refund status |
| [Active stay](screens/active.png) | Upcoming trips, Extension unavailable, Support, Receipt |
| [Extension unavailable](screens/extend.png) | Active stay |
| [Receipt](screens/receipt.png) | Payment history, Home, Upcoming trips |
| [Review](screens/review.png) | Past trips, Review, Review sent |
| [Review sent](screens/thanks.png) | Past trips |