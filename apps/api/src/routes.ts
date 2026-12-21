import { randomUUID } from "node:crypto";
import express, { type ErrorRequestHandler } from "express";
import { z } from "zod";
import { access } from "./access.js";
import { Problem, type Store } from "./store.js";

const time = z.object({
  start: z.iso.datetime(),
  minutes: z.number().int().min(30).max(1440).multipleOf(30),
});
const booking = time
  .extend({ site: z.uuid(), id: z.uuid(), expected: z.number().int().positive() })
  .strict();
const session = z
  .object({
    role: z.enum(["driver", "staff"]),
    index: z.number().int().min(0).max(1),
    code: z.string().regex(/^[0-9]{6}$/),
  })
  .strict();
const entry = z.object({ pin: z.string().regex(/^[0-9]{4}$/) }).strict();
export function pilotRoutes(store: Store, codes = access(), now = Date.now) {
  const router = express.Router();
  const sessions = new Map<
    string,
    { role: string; index: number; until: number; mobile: boolean }
  >();
  let attempts = 0,
    reset = 0;
  router.use((req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    const origin = req.get("origin");
    if (origin && !["http://localhost:3000", "http://127.0.0.1:3000"].includes(origin))
      throw new Problem(403, "Untrusted origin.");
    if (req.method === "POST" && !req.is("application/json")) throw new Problem(415, "Send JSON.");
    next();
  });
  router.use(express.json({ limit: "4kb", inflate: false }));
  const mobile = (req: express.Request) => req.get("x-parqnest-channel") === "expo";
  router.post("/session", (req, res) => {
    if (reset <= now()) {
      reset = now() + 60000;
      attempts = 0;
    }
    if (++attempts > 30) throw new Problem(429, "Too many sign-in requests. Wait one minute.");
    const { role, index, code } = session.parse(req.body);
    if (role === "staff" && (index !== 0 || mobile(req)))
      throw new Problem(403, "Use the local staff console.");
    const account = role === "staff" ? "staff" : index === 0 ? "mohan" : "priya";
    if (!codes.consume(account, code))
      throw new Problem(401, "Invalid or expired code. Request a new code from the operator.");
    for (const [key, value] of sessions)
      if (
        value.until <= now() ||
        (value.role === role && value.index === index && value.mobile === mobile(req))
      )
        sessions.delete(key);
    const token = randomUUID();
    sessions.set(token, {
      role,
      index,
      mobile: mobile(req),
      until: now() + (role === "staff" ? 15 : 60) * 60000,
    });
    res.json({ token, role, index });
  });
  router.use((req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer ([\w-]+)$/)?.[1] ?? "";
    const user = sessions.get(token);
    if (!user || user.until <= now() || user.mobile !== mobile(req))
      throw new Problem(401, "Session expired. Sign in again.");
    res.locals.user = user;
    res.locals.token = token;
    next();
  });
  router.delete("/session", (_req, res) => {
    sessions.delete(res.locals.token);
    res.status(204).end();
  });
  router.post("/search", async (req, res) => {
    if (res.locals.user.role !== "driver") throw new Problem(403, "Driver access required.");
    res.json(await store.search(time.strict().parse(req.body)));
  });
  router.get("/trips", async (_req, res) => {
    const { index, role } = res.locals.user;
    res.json(await store.trips(index, role === "staff"));
  });
  router.post("/trips", async (req, res) => {
    if (res.locals.user.role !== "driver") throw new Problem(403, "Driver access required.");
    res.status(201).json(await store.reserve(res.locals.user.index, booking.parse(req.body)));
  });
  router.post("/trips/:id/:action", async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const action = z.enum(["enter", "exit", "cancel"]).parse(req.params.action);
    if ((action === "enter") !== (res.locals.user.role === "staff"))
      throw new Problem(403, "Wrong workspace for this action.");
    res.json(
      await store.transition(
        res.locals.user.index,
        id,
        action,
        action === "enter" ? entry.parse(req.body).pin : undefined,
      ),
    );
  });
  const fail: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof Problem) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err.status === 413 || err.status === 415) {
      res.status(err.status).json({ error: "Invalid request size or encoding." });
      return;
    }
    if (err instanceof z.ZodError || err.status === 400) {
      res.status(400).json({ error: "Check the code or input values." });
      return;
    }
    if (err.code === "23P01" || err.code === "23505") {
      res.status(409).json({ error: "This bay or request is already in use." });
      return;
    }
    console.error("Pilot API error", err.code || err.name);
    res.status(500).json({ error: "Could not save changes. Refresh before retrying." });
  };
  router.use((_req, res) => {
    res.status(404).json({ error: "Unknown pilot route." });
  });
  router.use(fail);
  return router;
}
