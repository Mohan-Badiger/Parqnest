import { strict as assert } from "node:assert";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const db = new PGlite({ extensions: { btree_gist, pgcrypto } });
const scalar = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
const rpc = (op, p = {}) =>
  scalar("select public.parqnest_api($1,$2::jsonb)", [op, JSON.stringify(p)]);
const as = async (i) => scalar("select set_config('test.account',$1,false)", [String(i)]);
try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
create schema extensions;create schema auth;
create table auth.users(id uuid primary key,is_anonymous boolean default false, banned_until timestamptz,deleted_at timestamptz,email_confirmed_at timestamptz default now());
create table auth.sessions(id uuid primary key,user_id uuid, not_after timestamptz);
create function auth.uid() returns uuid language sql stable as $$select md5(current_setting('test.account'))::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',md5('sess'||current_setting('test.account'))::uuid)$$;
insert into auth.users(id) select md5(i::text)::uuid from generate_series(1,10000)i;
insert into auth.sessions select md5('sess'||i)::uuid,md5(i::text)::uuid,null from generate_series(1,10000)i;`);
  const root = new URL("../supabase/migrations/", import.meta.url);
  for (const f of (await readdir(root)).filter((n) => n.endsWith(".sql")).sort()) {
    await db.transaction(async (tx) => tx.exec(await readFile(new URL(f, root), "utf8")));
  }
  await db.exec(`insert into parqnest.staff select md5('3')::uuid,id from parqnest.sites where name='Bridge Square';
insert into parqnest.bookings(id,driver,site,bay,plate,period,total,status)
select gen_random_uuid(),id,y.site,y.bay,'1099',tstzrange(now()-interval '2 days',now()-interval '1 day'),'4400','completed'
from auth.users cross join (select site,bay from parqnest.bays limit 1)y;
analyze parqnest.bookings; analyze auth.sessions; analyze auth.users;`);
  assert.equal(
    await scalar(
      "select has_function_privilege('anon','public.parqnest_api(text,jsonb)','execute')",
    ),
    false,
  );
  assert.equal(
    await scalar("select has_table_privilege('authenticated','parqnest.bookings','select')"),
    false,
  );
  await db.exec("set role authenticated");
  await as(0);
  assert.equal((await rpc("trips")).error, "unauthorized");
  await as(1);
  assert.equal((await rpc("gate")).error, "forbidden");
  const slot = { minutes: 60, start: new Date().toISOString() };
  const q = await rpc("search", slot);
  assert.equal(q.spaces?.length, 3, JSON.stringify(q));
  const site = q.spaces[0].id;
  const input = { ...slot, id: q.id, site, plate: "1234", expected: 4400 };
  assert.equal((await rpc("reserve", { ...input, expected: 1 })).error, "price");
  const trip = await rpc("reserve", input);
  assert.match(trip.pin ?? "", /^\d{4}$/, JSON.stringify(trip));
  assert.equal((await rpc("reserve", input)).id, q.id);
  assert.equal((await rpc("reserve", { ...input, id: crypto.randomUUID() })).error, "conflict");
  await as(2);
  assert.equal((await rpc("cancel", { id: q.id })).error, "missing");
  assert.equal((await rpc("trips")).length, 1);
  await as(3);
  const gate = await rpc("gate");
  assert.equal(gate.length, 1, JSON.stringify(gate));
  assert.equal(gate[0].pin, undefined);
  assert.equal((await rpc("enter", { id: q.id, pin: trip.pin })).status, "parked");
  assert.equal((await rpc("enter", { id: q.id, pin: trip.pin })).error, "window");
  await as(1);
  assert.equal((await rpc("exit", { id: q.id })).status, "completed");
  const again = await rpc("reserve", { ...input, id: crypto.randomUUID() });
  await as(3);
  for (let n = 0; n < 3; n++)
    assert.equal(
      (await rpc("enter", { id: again.id, pin: again.pin === "0000" ? "0001" : "0000" })).error,
      n === 2 ? "locked" : "pin",
    );
  assert.equal((await rpc("enter", { id: again.id, pin: again.pin })).error, "locked");
  await as(1);
  assert.equal((await rpc("cancel", { id: again.id })).status, "cancelled");
  for (let i = 1; i <= 25; i++) {
    await as(10 + i);
    const r = await rpc("reserve", { ...input, id: crypto.randomUUID() });
    if (i <= 24) assert.equal(r.status, "confirmed");
    else assert.equal(r.error, "full");
  }
  const times = [];
  for (let i = 0; i < 150; i++) {
    await as(200 + i);
    const t = performance.now();
    const r = await rpc(i % 2 ? "search" : "trips", i % 2 ? slot : {});
    assert.ok(!r.error);
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  console.log(
    "PASS isolated PGlite · 10,000 identities and historical bookings · 24/24 bays filled · access, repricing, replay, cancellation and PIN limits",
  );
  console.log(
    "150 sequential mixed local reads p50 / p95 ms",
    times[75].toFixed(2),
    times[142].toFixed(2),
  );
} catch (err) {
  console.error(err.message, err.where, err.position, err.detail);
  process.exitCode = 1;
} finally {
  await db.close();
}
