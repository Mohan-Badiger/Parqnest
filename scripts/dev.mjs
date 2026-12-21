import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";

const host = "127.0.0.1";
const services = [
  {
    name: "API",
    folder: "api",
    port: 4000,
    path: "/health",
    args: ["--import", "tsx", "src/server.ts"],
  },
  {
    name: "web app",
    folder: "admin",
    port: 3000,
    path: "/",
    args: ["../../node_modules/next/dist/bin/next", "dev", "--hostname", host],
  },
];

async function isParqNest({ port, path, folder }) {
  try {
    const response = await fetch(`http://${host}:${port}${path}`, {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    });
    if (!response.ok) return false;
    if (folder === "api") {
      const status = await response.json();
      return status.service === "parqnest-api" && status.status === "ok";
    }
    return /<title>ParqNest\b/i.test(await response.text());
  } catch {
    return false;
  }
}

export async function needsStart(service) {
  const { port, name } = service;
  const available = await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", (err) => {
      if (err.code === "EADDRINUSE") resolve(false);
      else reject(new Error(`Cannot open port ${port} (${err.code}).`));
    });
    probe.listen(port, host, () => probe.close(() => resolve(true)));
  });
  if (available) return true;
  if (await isParqNest(service)) return false;
  throw new Error(
    `Port ${port} is busy. Could not verify the ParqNest ${name}. If it is starting, wait a few seconds and retry. Otherwise check which app is using this port.`,
  );
}

async function main() {
  // Check both ports before opening the database or spawning either service.
  const missing = await Promise.all(services.map(needsStart));
  const children = [];
  let stopping = false;
  function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
  }
  for (const [index, service] of services.entries()) {
    if (!missing[index]) {
      console.log(`ParqNest ${service.name} is already running on port ${service.port}.`);
      continue;
    }
    const child = spawn(process.execPath, service.args, {
      cwd: fileURLToPath(new URL(`../apps/${service.folder}/`, import.meta.url)),
      stdio: "inherit",
      env: { ...process.env, PORT: String(service.port), NEXT_TELEMETRY_DISABLED: "1" },
    });
    children.push(child);
    child.once("exit", (code) => stop(code ?? 1));
    child.once("error", (err) => {
      console.error(err.message);
      stop(1);
    });
  }
  if (children.length) {
    process.once("SIGINT", () => stop());
    process.once("SIGTERM", () => stop());
  }
  console.log("Driver  http://127.0.0.1:3000/\nStaff   http://127.0.0.1:3000/gate");
}
if (import.meta.main)
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
