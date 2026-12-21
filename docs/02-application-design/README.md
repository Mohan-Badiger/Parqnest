# ParqNest application design

**PN-SDLC-DES-002 · Draft 0.1 · 18 December 2026 · Internal review**

Start with the [17-page design guide](ParqNest_Application_Design.pdf) and [editable Figma file](https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC). This phase proposes a design against planning baseline PN-SDLC-SRS-001 v1.0. All policy, pricing, provider, security and operational choices remain subject to review.

| Area | Review material |
|---|---|
| Architecture | [Deployment, trust boundaries and race conditions](architecture.md) and guide pages 3–6 |
| Database | [PostgreSQL schema](database/schema.sql), [foreign key diagram](database/relationships.md), [column inventory](database/columns.csv), [rollback checks](database/checks.sql) |
| Services | Guide pages 8–9 for payment accounting, API behavior, retries and error contracts |
| UI and UX | [41-frame Figma index](ui-ux/README.md), [DM Sans type scale](ui-ux/typography.md), [navigation export](ui-ux/interactions.json), [seven Figma previews](ui-ux/previews/) |
| Security | Guide pages 14–16 for the access matrix, threat tests, privacy, incident response and recovery |
| Coverage | [Functional requirement crosswalk](requirements.csv) with SRS test references grouped by design area |
| Verification | [Local database results and remaining gates](architecture.md#verification-status) |

## Driver update

[Gate verification, account and parking risks](Product-risks.md) · [Latest prototype](ui-ux/driver-prototype/ParqNest.html)

## Reproduce the checks

Use an empty disposable PostgreSQL database with PostGIS and btree_gist available. Apply database/schema.sql using a migration role. Then run database/checks.sql with stop-on-error enabled. The fixture transaction rolls back. These are reference scripts for design validation. They require deployment roles, integration tests and reviewed migrations before use in a service.

## Edit the design

Change source/guide.txt and run `python source/build.py` on Windows with Segoe UI and ReportLab. The generator reads the local preview PNGs and interactions.json to build the PDF and UI index. Refresh those exports if the Figma file changes. Edit the typography page separately. The hosted Figma document is the editable visual source. The ZIP includes previews and links only.

The SRS decision register remains authoritative. D-001 through D-021 are open. No live customer records, payment credentials, provider setup or deployed application are included.
