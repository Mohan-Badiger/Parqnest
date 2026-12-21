import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { postgis } from "@electric-sql/pglite-postgis";
import { parkingQuote } from "../../../packages/shared/src/index.js";

export const drivers = [
  { name: "Mohan", car: "Silver Swift", plate: "4821" },
  { name: "Priya", car: "White City", plate: "1253" },
];
const locations = [
  { name: "Bridge Square", rate: 4000, walk: 250, covered: true, bays: ["B12", "B13"] },
  { name: "Lake View", rate: 4500, walk: 420, covered: false, bays: ["L01"] },
  { name: "Market Lane", rate: 5500, walk: 600, covered: true, bays: ["M04"] },
];
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type Time = { start: string; minutes: number };
export type RequestSlot = Time & { site: string; id: string; expected: number };
type Row = {
  id: string;
  driver: string;
  name: string;
  bay: string;
  site: string;
  status: string;
  start: Date;
  end: Date;
  total: number;
  fee: number;
  digest: Uint8Array;
  failures: number;
  can_enter: boolean;
  consumed: boolean;
};
const activeWindow = "tstzrange($1::timestamptz,$1::timestamptz+make_interval(mins=>$2::int),'[)')";
const eligible = `from pn.bay b join pn.site s on b.site_id=s.id join pn.tariff t on t.site_id=s.id and t.revision=1
where s.state='live' and b.enabled
and not exists(select 1 from pn.allocation a where a.bay_id=b.id and a.state in ('held','committed') and a.span && ${activeWindow})
and not exists(select 1 from pn.stay st where st.bay_id=b.id and st.left_at is null)`;
const selectTrip = `select b.id,b.driver,b.state as status,b.site_id as site,s.title as name,y.label as bay,
lower(b.original_period) as start,upper(b.original_period) as end,q.total::int as total,q.fee::int as fee,
g.digest,g.failures, g.valid_span @> clock_timestamp() and g.revoked_at is null as can_enter,g.consumed_at is not null as consumed
from pn.booking b join pn.site s on b.site_id=s.id join pn.bay y on y.id=b.bay_id
join pn.quote q on q.booking_id=b.id join pn.gate_pass g on g.booking_id=b.id`;

async function seed(tx: Transaction) {
  await tx.query("select pg_advisory_xact_lock(18201)");
  const existing = await tx.query("select 1 from pn.account limit 1");
  if (existing.rows.length) return;
  for (const label of ["owner", "driver0", "driver1"]) {
    const user = (
      await tx.query<{ id: string }>(
        "insert into pn.account(phone_lookup,contact_cipher,state) values($1,$2,'active') returning id",
        [Buffer.from(label), Buffer.from("demo")],
      )
    ).rows[0];
    if (!user) throw Error("Seed failed");
    if (label !== "owner") {
      await tx.query(
        "insert into pn.vehicle(driver,plate_cipher,category,is_default) values($1,$2,'car',true)",
        [user.id, Buffer.from("demo")],
      );
      continue;
    }
    for (const place of locations) {
      const site = (
        await tx.query<{ id: string }>(
          "insert into pn.site(host,title,area,public_point,entrance_cipher,state,amenities) values($1,$2,'Marathahalli',ST_SetSRID(ST_MakePoint(77.70,12.96),4326)::geography,$3,'live',$4) returning id",
          [user.id, place.name, Buffer.from("demo"), place.covered ? ["covered"] : []],
        )
      ).rows[0];
      if (!site) throw Error("Missing site");
      await tx.query(
        "insert into pn.tariff(site_id,revision,per_hour,terms) values($1,1,$2,'{}')",
        [site.id, place.rate],
      );
      for (const bay of place.bays)
        await tx.query(
          "insert into pn.bay(site_id,label,categories,limits_mm) values($1,$2,'{car}','{}')",
          [site.id, bay],
        );
    }
  }
}

export async function database(path?: string) {
  let key = randomBytes(32);
  if (path) {
    await mkdir(path, { recursive: true, mode: 0o700 });
    const file = join(path, "pass.key");
    try {
      key = Buffer.from(await readFile(file));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
      const existing = await stat(join(path, "pg")).catch((e) => {
        if (e.code !== "ENOENT") throw e;
        return undefined;
      });
      if (existing)
        throw Error(
          "Existing pilot database has no pass.key. Restore its matching key before starting.",
        );
      await writeFile(file, key, { flag: "wx", mode: 0o600 });
    }
    if (key.length !== 32) throw Error("Invalid pilot key. Restore the original 32-byte key.");
  }
  const db = new PGlite(path ? join(path, "pg") : "memory://", {
    extensions: { btree_gist, postgis },
  });
  try {
    if (!(await db.query("select 1 from pg_namespace where nspname='pn'")).rows.length) {
      await db.exec(
        await readFile(
          fileURLToPath(
            new URL("../../../docs/02-application-design/database/schema.sql", import.meta.url),
          ),
          "utf8",
        ),
      );
    }
    await db.transaction(seed);
    const people = (
      await db.query<{ id: string; vehicle: string }>(
        "select a.id,v.id as vehicle from pn.account a join pn.vehicle v on v.driver=a.id where v.is_default order by a.phone_lookup",
      )
    ).rows;
    if (people.length !== drivers.length) throw Error("Use a separate local demo database.");
    function pin(id: string) {
      return String(createHmac("sha256", key).update(id).digest().readUInt32BE(0) % 10000).padStart(
        4,
        "0",
      );
    }
    function matches(row: Row, code: string) {
      const expected = createHmac("sha256", key)
        .update(row.id + code)
        .digest();
      return row.digest.length === expected.length && timingSafeEqual(row.digest, expected);
    }
    const witness = (await db.query<Row>(selectTrip + " order by b.created_at desc limit 1"))
      .rows[0];
    if (witness && !matches(witness, pin(witness.id)))
      throw Error("Pilot key and stored passes do not match. Restore the matching backup.");
    async function expire(tx: Transaction) {
      await tx.query(`with missed as (
        update pn.booking set state='no_show',version=version+1 where state='confirmed' and upper(original_period)<=now() returning id
      ), revoked as (
        update pn.gate_pass set revoked_at=now() where booking_id in(select id from missed)
      ) update pn.allocation set state='expired' where state='committed' and booking_id in(select id from missed)`);
    }
    function expose(row: Row, staff: boolean) {
      const who = drivers[people.findIndex((p) => p.id === row.driver)];
      return {
        id: row.id,
        name: row.name,
        site: row.site,
        bay: row.bay,
        status: row.status,
        start: row.start,
        end: row.end,
        total: staff ? undefined : row.total,
        fee: staff ? undefined : row.fee,
        car: who?.car,
        plate: who?.plate,
        blocked: row.failures >= 3,
        ready: row.can_enter && row.status === "confirmed" && row.failures < 3,
        pin:
          !staff &&
          row.status === "confirmed" &&
          row.failures < 3 &&
          !row.consumed &&
          row.can_enter &&
          matches(row, pin(row.id))
            ? pin(row.id)
            : undefined,
      };
    }
    function checkSlot(slot: Time) {
      const diff = Date.parse(slot.start) - Date.now();
      if (!Number.isFinite(diff) || diff < -120000 || diff > 7 * 86400000)
        throw new Problem(422, "Select a new arrival time within the next seven days.");
    }
    return {
      close: () => db.close(),
      async search(slot: Time) {
        checkSlot(slot);
        const rows = (
          await db.query<{ id: string; name: string; rate: number; free: number }>(
            `select s.id,s.title as name,t.per_hour::int as rate,count(*)::int as free ${eligible} group by s.id,t.per_hour`,
            [slot.start, slot.minutes],
          )
        ).rows;
        const spaces = locations.flatMap((p) => {
          const row = rows.find((x) => x.name === p.name);
          if (!row) return [];
          return [
            {
              ...row,
              walk: p.walk,
              covered: p.covered,
              quote: parkingQuote(slot.minutes, row.rate),
            },
          ];
        });
        return { ...slot, id: randomUUID(), spaces };
      },
      async trips(index: number, staff: boolean) {
        await db.transaction(expire);
        const result = await db.query<Row>(
          selectTrip +
            (staff ? " where b.state in ('confirmed','parked')" : " where b.driver=$1") +
            " order by b.created_at desc",
          staff ? [] : [people[index]?.id],
        );
        return result.rows.map((r) => expose(r, staff));
      },
      async reserve(index: number, input: RequestSlot) {
        const person = people[index];
        if (!person) throw new Problem(403, "Driver required");
        return db.transaction(async (tx) => {
          await tx.query("select id from pn.account where id=$1 for update", [person.id]);
          await expire(tx);
          const existing = (await tx.query<Row>(selectTrip + " where b.id=$1", [input.id])).rows[0];
          if (existing) {
            if (
              existing.driver !== person.id ||
              existing.site !== input.site ||
              existing.start.getTime() !== Date.parse(input.start) ||
              existing.end.getTime() - existing.start.getTime() !== input.minutes * 60000 ||
              existing.total !== input.expected
            )
              throw new Problem(409, "Booking reference already used.");
            return expose(existing, false);
          }
          checkSlot(input);
          if (input.id !== input.id.toLowerCase())
            throw new Problem(400, "Use the original booking reference.");
          const params = [input.start, input.minutes];
          if (
            (
              await tx.query(
                `select 1 from pn.booking where driver=$3 and state in ('confirmed','parked') and original_period && ${activeWindow}`,
                [...params, person.id],
              )
            ).rows.length
          )
            throw new Problem(409, "Your vehicle already has a trip at this time.");
          const bay = (
            await tx.query<{ id: string; tariff: string; rate: number }>(
              `select b.id,t.id as tariff,t.per_hour::int as rate ${eligible} and s.id=$3 order by b.label limit 1 for update of b`,
              [...params, input.site],
            )
          ).rows[0];
          if (!bay) throw new Problem(409, "No bays left for this time. Refresh your search.");
          const quote = parkingQuote(input.minutes, bay.rate);
          if (quote.total !== input.expected)
            throw new Problem(409, "The rate changed. Review your quote again.");
          await tx.query(
            `insert into pn.booking(id,driver,vehicle_id,site_id,bay_id,original_period,state) values($3,$4,$5,$6,$7,${activeWindow},'confirmed')`,
            [...params, input.id, person.id, person.vehicle, input.site, bay.id],
          );
          const alloc = randomUUID(),
            qid = randomUUID();
          await tx.query(
            `insert into pn.allocation(id,booking_id,bay_id,span,kind,state) values($3,$4,$5,${activeWindow},'base','committed')`,
            [...params, alloc, input.id, bay.id],
          );
          await tx.query(
            "insert into pn.quote(id,booking_id,allocation_id,site_id,tariff_id,parking,fee,tax,terms,expires_at,accepted_at) values($1,$2,$3,$4,$5,$6,$7,0,'{\"demo\":true}',now()+interval '5 minutes',now())",
            [qid, input.id, alloc, input.site, bay.tariff, quote.parking, quote.serviceFee],
          );
          await tx.query(
            "insert into pn.payment(quote_id,provider_order,amount,currency,state,captured_at) values($1,$2,$3,'INR','captured',now())",
            [qid, "demo-" + input.id, quote.total],
          );
          await tx.query(
            "insert into pn.gate_pass(booking_id,digest,valid_span) select id,$1,tstzrange(lower(original_period)-interval '15 minutes',upper(original_period),'[)') from pn.booking where id=$2",
            [
              createHmac("sha256", key)
                .update(input.id + pin(input.id))
                .digest(),
              input.id,
            ],
          );
          const row = (await tx.query<Row>(selectTrip + " where b.id=$1", [input.id])).rows[0];
          if (!row) throw Error("Missing reservation");
          return expose(row, false);
        });
      },
      async transition(
        index: number,
        id: string,
        action: "enter" | "cancel" | "exit",
        code?: string,
      ) {
        const result = await db.transaction(async (tx) => {
          const booking = (
            await tx.query<Row>(selectTrip + " where b.id=$1 for update of b,g", [id])
          ).rows[0];
          if (!booking || (action !== "enter" && booking.driver !== people[index]?.id))
            throw new Problem(404, "Trip not found.");
          if (action === "enter") {
            if (booking.status !== "confirmed" || !booking.can_enter || booking.consumed)
              throw new Problem(409, "Pass unavailable or outside the entry window.");
            if (booking.failures >= 3) throw new Problem(423, "Entry locked. Contact support.");
            if (!code || !matches(booking, code)) {
              await tx.query("update pn.gate_pass set failures=failures+1 where booking_id=$1", [
                id,
              ]);
              return new Problem(
                booking.failures === 2 ? 423 : 422,
                booking.failures === 2
                  ? "Entry locked. Contact support."
                  : "Incorrect PIN. Try again.",
              );
            }
            const conflict = await tx.query(
              `select 1 from pn.booking other join pn.booking incoming on incoming.id=$1
              where other.id<>incoming.id
              and (other.bay_id=incoming.bay_id or other.vehicle_id=incoming.vehicle_id)
              and (other.state='parked' or (other.state='confirmed' and other.original_period @> now()))
              limit 1`,
              [id],
            );
            if (conflict.rows.length)
              throw new Problem(
                409,
                "The bay or vehicle still has a current reservation. Wait for checkout.",
              );
            await tx.query(
              "insert into pn.stay(booking_id,bay_id,entered_at) select id,bay_id,now() from pn.booking where id=$1",
              [id],
            );
            await tx.query("update pn.gate_pass set consumed_at=now() where booking_id=$1", [id]);
          } else {
            if (booking.status !== (action === "cancel" ? "confirmed" : "parked"))
              throw new Problem(409, "This trip has already changed. Refresh your trips.");
            if (action === "cancel") {
              if (booking.end.getTime() <= Date.now())
                throw new Problem(409, "This trip has expired. Refresh your trips.");
              await tx.query("update pn.gate_pass set revoked_at=now() where booking_id=$1", [id]);
              await tx.query(
                "insert into pn.refund(payment_id,amount,request_key,state,reason) select p.id,p.amount,$2,'succeeded','Demo cancellation' from pn.payment p join pn.quote q on p.quote_id=q.id where q.booking_id=$1",
                [id, "cancel-" + id],
              );
            } else
              await tx.query(
                "update pn.stay set left_at=now() where booking_id=$1 and left_at is null",
                [id],
              );
            await tx.query("update pn.allocation set state='released' where booking_id=$1", [id]);
          }
          const status = { enter: "parked", exit: "completed", cancel: "cancelled" }[action];
          await tx.query("update pn.booking set state=$1,version=version+1 where id=$2", [
            status,
            id,
          ]);
          return { status };
        });
        // Persist failed attempts before returning an error to the client.
        if (result instanceof Problem) throw result;
        return result;
      },
    };
  } catch (error) {
    await db.close();
    throw error;
  }
}
export type Store = Awaited<ReturnType<typeof database>>;
