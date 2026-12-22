// Verify the user's JWT at the gateway, then forward it to the single transactional RPC.
// No service-role credential or per-request Postgres connection in the handler.
const allowed = new Set([
  "http://127.0.0.1:3000",
  "http://localhost:3000",
  ...(Deno.env.get("PARQNEST_WEB_ORIGINS") ?? "").split(",").filter(Boolean),
]);
const methods = new Set([
  "staff",
  "search",
  "reserve",
  "trips",
  "gate",
  "cancel",
  "exit",
  "enter",
]);
const status: Record<string, number> = {
  unauthorized: 401,
  forbidden: 403,
  missing: 404,
  limited: 429,
  invalid: 400,
  locked: 423,
  pin: 422,
  time: 422,
  window: 409,
  conflict: 409,
  price: 409,
  full: 409,
};
const base = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_ANON_KEY");
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  });
  const reply = (value: unknown, code = 200) =>
    Response.json(value, { status: code, headers });
  if (origin && !allowed.has(origin)) return reply({ error: "forbidden" }, 403);
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return reply({ error: "invalid" }, 405);
  const bearer = req.headers.get("Authorization");
  if (!bearer?.startsWith("Bearer ")) {
    return reply({ error: "unauthorized" }, 401);
  }
  if (!base || !key) return reply({ error: "unavailable" }, 503);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    !req.body
  ) return reply({ error: "invalid" }, 415);
  let body;
  try {
    const reader = req.body.getReader(), data = new Uint8Array(4096);
    let used = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (used + chunk.value.length > data.length) {
        await reader.cancel();
        return reply({ error: "invalid" }, 413);
      }
      data.set(chunk.value, used);
      used += chunk.value.length;
    }
    body = JSON.parse(new TextDecoder().decode(data.subarray(0, used)));
    if (
      !methods.has(body?.op) || typeof body?.p !== "object" || !body.p ||
      Array.isArray(body.p)
    ) return reply({ error: "invalid" }, 400);
  } catch {
    return reply({ error: "invalid" }, 400);
  }
  try {
    const r = await fetch(base + "/rest/v1/rpc/parqnest_api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: bearer,
      },
      body: JSON.stringify({ op: body.op, p: body.p }),
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (r.status === 401 || r.status === 403) {
      return reply({ error: "unauthorized" }, 401);
    }
    if (!r.ok) return reply({ error: "unavailable" }, 503);
    const value = await r.json();
    return reply(value, value?.error ? status[value.error] ?? 400 : 200);
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
});
