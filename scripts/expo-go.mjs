import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";
import { connectAndroid } from "./android-usb.mjs";
import { needsStart } from "./dev.mjs";

const candidates = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
  (list ?? [])
    .filter(
      (n) =>
        !n.internal &&
        n.family === "IPv4" &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
    )
    .map((n) => ({ name, ip: n.address })),
);
const wifi = process.argv.includes("--wifi");
const host = !wifi
  ? "127.0.0.1"
  : (process.env.PARQNEST_LAN_IP ??
    (
      candidates.find((n) => /wi-?fi|wlan/i.test(n.name)) ??
      candidates.find((n) => !/virtual|wsl|vethernet/i.test(n.name))
    )?.ip);
if (wifi && (!host || !candidates.some((n) => n.ip === host))) {
  console.error("Connect this computer to your private Wi-Fi first.");
  process.exit(1);
}
const port = 8081;
const url = `http://${host}:${port}`;
const run = (folder, args, env) =>
  spawn(process.execPath, args, {
    cwd: fileURLToPath(new URL(`../apps/${folder}/`, import.meta.url)),
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
async function start() {
  const startApi = await needsStart({ name: "API", folder: "api", port: 4000, path: "/health" });
  const api = startApi ? run("api", ["--import", "tsx", "src/server.ts"], { PORT: "4000" }) : null;
  const metro = run(
    "mobile",
    [
      "../../node_modules/expo/bin/cli",
      "start",
      "--go",
      wifi ? "--lan" : "--localhost",
      "--port",
      String(port),
    ],
    {
      PARQNEST_EXPO_GO: "1",
      REACT_NATIVE_PACKAGER_HOSTNAME: wifi ? host : "",
      EXPO_OFFLINE: "1",
      EXPO_PUBLIC_API_URL: url,
      EXPO_NO_TELEMETRY: "1",
    },
  );
  if (wifi)
    console.warn(
      "Private Wi-Fi test only. Metro and demo data use unencrypted HTTP. Stop after use.",
    );
  const disconnect = wifi ? undefined : connectAndroid(port);
  console.log(`Expo Go   exp://${host}:${port}`);
  let stopping = false;
  function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    disconnect?.();
    process.exitCode = code;
    for (const child of [metro, api]) if (child && child.exitCode === null) child.kill("SIGTERM");
  }
  for (const child of [metro, api])
    if (child) {
      child.once("error", (err) => {
        console.error(err.message);
        stop(1);
      });
      child.once("exit", (code) => stop(code ?? 1));
    }
  process.once("SIGINT", () => stop());
  process.once("SIGTERM", () => stop());
}
start().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
