/// <reference types="node" />
import assert from "node:assert/strict";
import test from "node:test";
import {
  afterLogin,
  defaults,
  mergeGuest,
  navigate,
  overlappingTrip,
  parsePreferences,
} from "../flow";

test("Editing duration does not create a back loop or leave a stale space", () => {
  const results = navigate(["Home", "find", "duration"], "results");
  assert.deepEqual(results, ["Home", "find", "results"]);
  assert.deepEqual(navigate([...results, "duration"], "results"), results);
  assert.deepEqual(navigate([...results, "details", "duration"], "results"), results);
  assert.deepEqual(navigate(results, "find"), ["Home", "find"]);
  assert.deepEqual(navigate(["Saved", "details", "duration"], "results"), ["Saved", "results"]);
});
test("Sign-in resumes a guest reservation without exposing the login form on Back", () => {
  assert.deepEqual(afterLogin(["Home", "details", "duration", "login", "verify"]), [
    "Home",
    "details",
    "duration",
  ]);
  assert.deepEqual(afterLogin(["welcome", "login", "cloud"]), ["Home"]);
  assert.deepEqual(navigate(["Home", "pass"], "Trips"), ["Trips"]);
});
test("Guest saves and the most recent searches survive sign-in without replacing driver settings", () => {
  const existing = {
    ...defaults,
    nickname: "Mohan",
    updates: false,
    saved: ["Lake View"],
    recent: ["D", "C", "B", "A"],
  };
  const guest = { ...defaults, saved: ["Bridge Square", "Lake View"], recent: ["F", "E", "D"] };
  const merged = mergeGuest(existing, guest);
  assert.deepEqual(merged.saved, ["Lake View", "Bridge Square"]);
  assert.deepEqual(merged.recent, ["F", "E", "D", "C", "B"]);
  assert.equal(merged.nickname, "Mohan");
  assert.equal(merged.updates, false);
  assert.deepEqual(existing.saved, ["Lake View"]);
  assert.deepEqual(parsePreferences('{"saved":null,"recent":[42],"nickname":7}'), defaults);
});

test("Booking review rejects overlaps but allows adjacent stays and released bays", () => {
  const trip = { start: "2026-12-22T18:00:00Z", end: "2026-12-22T19:00:00Z", status: "confirmed" };
  assert.equal(overlappingTrip([trip], "2026-12-22T17:30:00Z", 60), trip);
  assert.equal(overlappingTrip([trip], trip.start, 30), trip);
  assert.equal(overlappingTrip([trip], "2026-12-22T17:30:00Z", 30), undefined);
  assert.equal(overlappingTrip([trip], trip.end, 30), undefined);
  for (const status of ["cancelled", "completed", "no_show"])
    assert.equal(overlappingTrip([{ ...trip, status }], trip.start, 30), undefined);
  assert.ok(overlappingTrip([{ ...trip, status: "parked" }], trip.start, 30));
});
