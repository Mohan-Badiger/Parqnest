# ParqNest development

Open [ParqNest.code-workspace](ParqNest.code-workspace) in Antigravity IDE. Its root is the Git checkout. Source Control and npm tasks use the same folder.

## First run

Use Node 26 and npm 11. From a new clone run `npm ci`, then `npm run check`. On Windows use `npm.cmd` if script execution policies block npm.ps1. Keep the existing lockfile. Use a normal developer session for npm workspace links.

| Task | Command | Expected result |
| --- | --- | --- |
| Mobile | `npm run mobile` | Local Expo Metro server for the Android emulator. For a physical phone on a trusted LAN use `npx expo start --lan` from apps/mobile. |
| Admin | `npm run admin` | Local Next.js shell on 127.0.0.1 port 3000 |
| API | `npm run api` | Express on 127.0.0.1 port 4000 with GET /health and GET /v1/demo/quote?minutes=90 |
| Worker | `npm run worker` | Read-only outbox count with DATABASE_URL or idle message without a connection |
| Quality | `npm run check` | Biome, TypeScript, automated tests and disposable PostgreSQL/PostGIS checks |
| Build | `npm run build:mobile` and `npm run build:admin` | Android JS bundle and admin production build |

The mobile rate calculator, admin shell, public example quote API and read-only worker are starting points. The separate [interactive prototype](docs/02-application-design/ui-ux/driver-prototype/ParqNest.html) demonstrates more screens. It uses in-memory data. No service verifies an identity, charges money, reserves a bay or admits a vehicle yet.

## Local data

The checks run in an empty in-memory database. They do not touch an existing server. For a persistent development instance start Docker Desktop and set POSTGRES_PASSWORD in your shell to a local-only random value. Run `npm run db:up`. Connect over localhost port 55432 to parqnest_dev as parqnest. The schema loads once when the Docker volume is first initialized. Set DATABASE_URL in the worker shell using that connection. Run `npm run db:down` to stop containers and preserve the volume. Use managed credentials and separate runtime roles before deployment.

## Repository workflow

Branch from main, run the checks, inspect staged files and open a pull request. Keep local credentials, original planning materials and exported ZIP snapshots out of Git. Never put a key in EXPO_PUBLIC_ or NEXT_PUBLIC_ configuration. The pilot package ID com.parqnest.mobile is provisional. Confirm it before app-store registration.
