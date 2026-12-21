# ParqNest development

Open [ParqNest.code-workspace](ParqNest.code-workspace) in Antigravity IDE. Its root is the Git checkout. Source Control and npm tasks use the same folder.

## First run

Use Node 26 and npm 11. From a new clone run `npm ci`, then `npm run check`. On Windows use `npm.cmd` if script execution policies block npm.ps1. Keep the existing lockfile. Use a normal developer session for npm workspace links.

## Run a local booking

Run **ParqNest • Start driver, gate and API** from **Tasks → Run Task** in Antigravity or run `npm.cmd run dev` from the project root. The launcher checks ports 4000 and 3000 and starts only the missing services. If both are already running, it prints the links and returns to the prompt. Leave any terminal that started a service open. Ctrl+C stops only the services started by that task. The web app reloads on edits. After API edits, stop the original API task and run `npm.cmd run dev` again.

1. Open the [driver app](http://127.0.0.1:3000/) and [staff gate](http://127.0.0.1:3000/gate) in separate tabs. Use **Fill demo code** in both. The six-digit code is `824106`. Anyone with access can select either role.
2. As a driver, select **Now** and a duration between 30 minutes and 24 hours. Search for a space, review the fee breakdown and simulate payment. For example, one hour at Bridge Square costs ₹40 plus ₹4.
3. Open **My trips** to see the assigned bay and four-digit entry PIN. It appears from 15 minutes before arrival until the scheduled end. At the gate, match the vehicle and bay, enter the driver's PIN and choose **Verify & admit**. Three failed attempts lock that booking. There is no operator unlock flow yet.
4. Back in the driver app, refresh the trip and choose **End parking** after leaving. To test a simulated refund, cancel a different reservation before entry. Sign out under **Profile → Personal details**.

### Expo Go on a phone

Connect the phone and computer to the same trusted private Wi-Fi. Run **ParqNest • Expo Go on Wi-Fi** in Antigravity or `npm.cmd run mobile:go`. The task starts Metro on port 8081 and reuses the local API or starts it if needed. Open the printed `exp://` address in Expo Go or scan the terminal QR code. The demo API is available through Metro to devices on this network. Keep this terminal running while testing and press Ctrl+C when done. To choose a specific Wi-Fi interface, set `PARQNEST_LAN_IP` to its private IPv4 address before starting. Use the new address if the network changes.

### Android emulator or USB

With the API running, start an Android emulator, run `npm.cmd run mobile` in a second terminal and press **a** in Expo. The emulator reaches the API via `10.0.2.2:4000`. For a USB-connected development device with Expo Go and USB debugging enabled, run these commands in PowerShell before opening the local project in Expo Go.

```powershell
adb reverse tcp:4000 tcp:4000
adb reverse tcp:8081 tcp:8081
$env:EXPO_PUBLIC_API_URL = "http://127.0.0.1:4000"
npm.cmd run mobile
```

### Commands

| Task | Command | Expected result |
| --- | --- | --- |
| Mobile | `npm run mobile` | Expo Metro for the Android driver app |
| Admin | `npm run admin` | Next.js driver and gate screens on 127.0.0.1 port 3000 |
| API | `npm run api` | Express on 127.0.0.1 port 4000 with /health and /v1/pilot routes |
| Worker | `npm run worker` | Read-only outbox count with DATABASE_URL or idle message without a connection |
| Quality | `npm run check` | Biome, TypeScript, automated tests and disposable PostgreSQL/PostGIS checks |
| Build | `npm run build:mobile` and `npm run build:admin` | Android JS bundle and admin production build |

The [design prototype](docs/02-application-design/ui-ux/driver-prototype/ParqNest.html) includes additional planned screens. The running pilot covers local reservations, entry, exit and cancellation. Keep the demo on localhost. It uses fixed test identities, simulated payments, three sample sites and four bays. It has no live SMS, refunds, maps, physical gate control, no-show processing or production access management.

## Local data

The pilot boots an embedded PostgreSQL database with PostGIS from the project schema. It keeps bookings in `local-data/pilot/pg` and a paired development key in `local-data/pilot/pass.key`. Both are Git-ignored. Run one API process at a time. Sessions expire after eight hours or on API restart. The Docker service and worker are separate from the pilot.

The checks use disposable memory and temporary databases. They do not touch an existing server. For a persistent development instance start Docker Desktop and set POSTGRES_PASSWORD in your shell to a local-only random value. Run `npm run db:up`. Connect over localhost port 55432 to parqnest_dev as parqnest. The schema loads once when the Docker volume is first initialized. Set DATABASE_URL in the worker shell using that connection. Run `npm run db:down` to stop containers and preserve the volume. Use managed credentials and separate runtime roles before deployment.

## Repository workflow

Branch from main, run the checks, inspect staged files and open a pull request. Keep local credentials, original planning materials and exported ZIP snapshots out of Git. Never put a key in EXPO_PUBLIC_ or NEXT_PUBLIC_ configuration. The pilot package ID com.parqnest.mobile is provisional. Confirm it before app-store registration.
