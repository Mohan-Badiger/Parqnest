# ParqNest development

Open [ParqNest.code-workspace](ParqNest.code-workspace) in Antigravity IDE. Its root is the Git checkout. Source Control and npm tasks use the same folder.

## First run

Use Node 26 and npm 11. From a new clone run `npm ci`, then `npm run check`. On Windows use `npm.cmd` if script execution policies block npm.ps1. Keep the existing lockfile. Use a normal developer session for npm workspace links.

## Run a local booking

Run **ParqNest • Start driver, gate and API** from **Tasks → Run Task** in Antigravity or run `npm.cmd run dev` from the project root. The launcher checks ports 4000 and 3000 and starts only the missing services. If both are already running, it prints the links and returns to the prompt. Leave any terminal that started a service open. Ctrl+C stops only the services started by that task. The web app reloads on edits. After API edits, stop the original API task and run `npm.cmd run dev` again.

1. Open the [driver app](http://127.0.0.1:3000/) and [staff gate](http://127.0.0.1:3000/gate) in separate tabs. Run `npm.cmd run code -- mohan` in another terminal and type the resulting six digits in the driver screen. Use `priya` for the second driver or `staff` for the gate. Each code is valid for one use and five minutes. Five misses invalidate it. Issuing a replacement invalidates the previous code.
2. As a driver, select **Now** and a duration between 30 minutes and 24 hours. Search for a space, review the fee breakdown and simulate payment. For example, one hour at Bridge Square costs ₹40 plus ₹4.
3. Open **My trips** to see the assigned bay and four-digit entry PIN. It appears from 15 minutes before arrival until the scheduled end. At the gate, match the vehicle and bay, enter the driver's PIN and choose **Verify & admit**. Three failed attempts lock that booking. There is no operator unlock flow yet.
4. Back in the driver app, refresh the trip and choose **End parking** after leaving. To test a simulated refund, cancel a different reservation before entry. Sign out under **Profile → Personal details**.

### Expo Go on Android

For USB, connect an authorized Android development phone with Expo Go and run the following in PowerShell. Open `exp://127.0.0.1:8081` in Expo Go. The task starts the API if necessary and forwards only the mobile demo endpoints through Metro. Stop it with Ctrl+C.

```powershell
adb reverse tcp:8081 tcp:8081
npm.cmd run mobile:go
```

For an emulator, start the API, run `npm.cmd run mobile` and press **a**. The Android emulator uses `10.0.2.2:4000`.

The optional `npm.cmd run mobile:wifi` task exposes Metro and the driver demo over **unencrypted HTTP**. Limit it to an isolated trusted network and synthetic accounts. Scan the QR code in the terminal. Stop the task after testing. Set `PARQNEST_LAN_IP` to a private address if automatic interface selection is incorrect. Keep the staff console on the computer.

### Commands

| Task | Command | Expected result |
| --- | --- | --- |
| Mobile | `npm run mobile` | Expo Metro for the Android driver app |
| Admin | `npm run admin` | Next.js driver and gate screens on 127.0.0.1 port 3000 |
| API | `npm run api` | Express on 127.0.0.1 port 4000 with /health and /v1/pilot routes |
| Worker | `npm run worker` | Read-only outbox count with DATABASE_URL or idle message without a connection |
| Quality | `npm run check` | Biome, TypeScript, automated tests and disposable PostgreSQL/PostGIS checks |
| Build | `npm run build:mobile` and `npm run build:admin` | Android JS bundle and admin production build |

The [design prototype](docs/02-application-design/ui-ux/driver-prototype/ParqNest.html) includes additional planned screens. The running pilot covers local reservations, entry, exit and cancellation. Keep the demo on localhost. It uses fixed test identities, simulated payments, three sample sites and four bays. It has no live SMS, refunds, maps, physical gate control, or production access management.

## Local data

The pilot boots an embedded PostgreSQL database with PostGIS from the project schema. It keeps bookings in `local-data/pilot/pg` and a paired development key in `local-data/pilot/pass.key`. Both are Git-ignored. Run one API process at a time. The browser and app keep sessions in memory. A page reload requires a fresh code. Sessions expire after 15 minutes for staff or 60 minutes for drivers, on API restart, or when replaced on the same channel. See [pilot security and release checks](docs/03-development/pilot/SECURITY.md). The Docker service and worker are separate from the pilot.

The checks use disposable memory and temporary databases. They do not touch an existing server. For a persistent development instance start Docker Desktop and set POSTGRES_PASSWORD in your shell to a local-only random value. Run `npm run db:up`. Connect over localhost port 55432 to parqnest_dev as parqnest. The schema loads once when the Docker volume is first initialized. Set DATABASE_URL in the worker shell using that connection. Run `npm run db:down` to stop containers and preserve the volume. Use managed credentials and separate runtime roles before deployment.

## Repository workflow

Branch from main, run the checks, inspect staged files and open a pull request. Keep local credentials, original planning materials and exported ZIP snapshots out of Git. Never put a key in EXPO_PUBLIC_ or NEXT_PUBLIC_ configuration. The pilot package ID com.parqnest.mobile is provisional. Confirm it before app-store registration.
