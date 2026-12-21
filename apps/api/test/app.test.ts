import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { app } from "../src/app.js";

test("health and read-only quote contract", async (t) => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing listener");
  const url = "http://127.0.0.1:" + address.port;
  assert.equal((await fetch(url + "/health")).status, 200);
  assert.equal((await fetch(url + "/v1/demo/quote?minutes=20")).status, 422);
  assert.equal((await fetch(url + "/v1/demo/quote?minutes=30&rate=0")).status, 422);
  const response = await fetch(url + "/v1/demo/quote?minutes=180");
  assert.equal((await response.json()).total, 12400);
});
