# ParqNest deployment and transaction boundaries

The launch proposal is one versioned API and a separately scaled worker. Keep a primary database and point-in-time recovery in the pilot region subject to residency review. A network zone is not a permission grant.

```mermaid
flowchart TB
  subgraph Public
    App[Expo React Native · Driver / host / gate]
    Staff[Next.js · Staff console]
    Pay[Payment provider]
  end
  subgraph Ingress
    Edge[TLS gateway · rate limits]
    Hook[Raw webhook verification]
  end
  subgraph Private
    API[Express TypeScript API · scoped commands]
    Worker[Outbox dispatcher and reconcilers]
    DB[(PostgreSQL + PostGIS)]
    Store[(Private quarantine and evidence)]
    Cache[(Optional Redis)]
  end
  App --> Edge
  Staff --> Edge
  Pay --> Hook
  Hook -->|Unique event and work item| DB
  Edge --> API
  API -->|Transactions| DB
  API -->|Short lived capability| Store
  API -->|Coarse reads| Cache
  API -->|Create or query order| Pay
  API --> Maps[Maps and routing]
  Worker <-->|Leased events and results| DB
  Worker -->|Reconcile or refund| Pay
  Worker -->|Scan| Store
  Worker --> Messaging[OTP · push · email]
  DB --> Recovery[(Encrypted backups and logs)]
  API --> Logs[Redacted telemetry]
  Worker --> Logs
```

## One contested bay

```mermaid
sequenceDiagram
  participant D as Driver
  participant A as API
  participant DB as PostgreSQL
  participant P as Provider
  participant W as Worker
  D->>A: Hold B12, 10 AM to noon
  A->>DB: Lock, expire stale holds and validate
  alt Competing closure or reservation
    DB-->>A: Conflict
    A-->>D: 409 and nearby alternatives
  else Bay available
    DB-->>A: Booking, allocation and quote
    A-->>D: Hold expires at server timestamp
    D->>A: Accept quote and create order
    A->>P: Submit provider reference
    P-->>A: Order token
    A-->>D: Open hosted payment
    P->>A: Signed provider event
    A->>DB: Verify, deduplicate and enqueue
    W->>DB: Lock booking and check for capture
    alt Verified capture and unexpired hold
      W->>DB: Commit booking, journal and issue-pass event
    else Verified late capture
      W->>DB: Release stale hold and queue compensation
      W->>P: Refund with stable reference
    end
    D->>A: Read current result
    A-->>D: Pending, confirmed or refund tracking
  end
```

## Storage and access checklist

Use separate migration, application, worker and reporting identities. Restrict schema creation and table ownership to migrations. Grant only required operations per role, revoke direct audit edits and forbid runtime TRUNCATE. For reports expose aggregate views without private fields. The review schema creates no production credentials or deployment grants. Verify the effective grant matrix before go-live.

Use a dedicated, protected database search path. Review extension privileges, schema ownership and application authorization with the hosting provider. Test the refund guard at READ COMMITTED with multiple independent writers. Lock the parent payment before issuing refund changes, use the same lock order in workers and retry serialization failures with a bounded budget.

## Verification status

The schema installed into a fresh PGlite 0.6.3 instance with PostGIS and btree_gist. The rollback script tested conflicting and adjacent intervals, invalid end bounds, a second hold, over-refund, exact refund cap, same-person payout approval, journal balance, immutable postings and duplicate open occupancy. The database catalog produced 33 tables, 45 foreign key constraints and 215 columns.

The embedded checks cover one connection. They do not certify concurrent provider callbacks, real provider integrations, service authorization, production restoration, load targets or launch readiness. Test late capture against a released and reassigned hold in integration staging. Require one compensation record, zero passes for the old driver and the new booking left intact.
