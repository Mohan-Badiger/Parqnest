import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import express from "express";
import { pilotRoutes } from "../src/routes.js";
import { database } from "../src/store.js";

test("reservations, sessions, staff admission and recovery", async (t) => {
  const path = await mkdtemp(join(tmpdir(), "pn-pilot-test-"));
  let db = await database(path);
  const app = express();
  app.use("/v1/pilot", pilotRoutes(db));
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    await db.close();
    await rm(path, { recursive: true, force: true });
  });
  await once(server, "listening");
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No server");
  const base = "http://127.0.0.1:" + addr.port + "/v1/pilot";
  async function call(path: string, token = "", body?: unknown, expected = 200) {
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    });
    const data = await res.json();
    assert.equal(res.status, expected, JSON.stringify(data));
    return data;
  }
  await call("/trips", "", undefined, 401);
  await call("/session", "", { role: "staff", index: 0, code: "000000" }, 400);
  const d = await call("/session", "", { role: "driver", index: 0, code: "824106" });
  const other = await call("/session", "", { role: "driver", index: 1, code: "824106" });
  const staff = await call("/session", "", { role: "staff", index: 0, code: "824106" });
  const slot = { start: new Date().toISOString(), minutes: 90 };
  const { spaces, id } = await call("/search", d.token, slot);
  await call("/search", d.token, { ...slot, minutes: 0 }, 400);
  await call("/search", d.token, { ...slot, minutes: 1441 }, 400);
  const input = { ...slot, id, site: spaces[1].id, expected: 7150 };
  await call("/trips", d.token, { ...input, expected: 1 }, 409);
  const trip = await call("/trips", d.token, input, 201);
  assert.equal(trip.total, 7150);
  assert.match(trip.pin, /^[0-9]{4}$/);
  assert.equal((await call("/trips", d.token, input, 201)).id, trip.id);
  assert.deepEqual(await call("/trips", other.token), []);
  assert.equal((await call("/trips", staff.token))[0].pin, undefined);
  await call(
    "/trips",
    d.token,
    { ...input, id: crypto.randomUUID(), site: spaces[0].id, expected: 6400 },
    409,
  );
  await call("/trips/" + id + "/enter", staff.token, { pin: "000000" }, 400);
  await call("/trips/" + id + "/enter", d.token, { pin: trip.pin }, 403);
  await call("/trips/" + id + "/cancel", other.token, {}, 404);
  await call("/trips/" + id + "/enter", staff.token, { pin: trip.pin });
  await call("/trips/" + id + "/enter", staff.token, { pin: trip.pin }, 409);
  await call("/trips/" + id + "/exit", d.token, {});
  assert.equal((await call("/trips", d.token))[0].status, "completed");
  const race = await Promise.allSettled(
    [0, 1].map((index) => db.reserve(index, { ...input, id: crypto.randomUUID() })),
  );
  assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
  const winner = race.findIndex((r) => r.status === "fulfilled");
  const live = (await db.trips(winner, false))[0];
  if (!live) throw Error("Missing trip");
  const wrong = live.pin === "1234" ? "0000" : "1234";
  for (let i = 0; i < 3; i++) await assert.rejects(db.transition(0, live.id, "enter", wrong));
  await db.close();
  db = await database(path);
  assert.equal((await db.trips(winner, false))[0]?.blocked, true);
  await assert.rejects(db.transition(0, live.id, "enter", live.pin), /locked/);
  await db.transition(winner, live.id, "cancel");
  assert.equal((await db.trips(winner, false))[0]?.status, "cancelled");
  assert.equal((await db.search(slot)).spaces.length, 3);
  const future = await db.reserve(winner, {
    ...input,
    id: crypto.randomUUID(),
    start: new Date(Date.now() + 3600000).toISOString(),
  });
  assert.equal(future.pin, undefined);
  await assert.rejects(db.transition(0, future.id, "enter", "1234"), /outside/);
});
