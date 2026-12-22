import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const adb = async (...args) =>
  (await run("adb", ["-d", ...args], { timeout: 8000, windowsHide: true })).stdout.trim();

// Only the one authorized physical USB device is eligible. Do not disturb emulators.
export function connectAndroid(port) {
  let last = "",
    running = false,
    opened = false,
    stopped = false;
  const say = (message) => {
    if (last !== message) {
      last = message;
      console.log(message);
    }
  };
  async function check() {
    if (running || stopped) return;
    running = true;
    try {
      if ((await adb("get-state")) !== "device") {
        opened = false;
        return;
      }
      if (opened) return;
      const status = await fetch("http://127.0.0.1:" + port + "/status", {
        signal: AbortSignal.timeout(2000),
      });
      if ((await status.text()).trim() !== "packager-status:running" || stopped) return;
      if (!(await adb("shell", "pm", "path", "host.exp.exponent")).includes("package:")) {
        say("Install Expo Go on this phone, then unlock it.");
        return;
      }
      const spec = "tcp:" + port;
      const mapped = (await adb("reverse", "--list"))
        .split("\n")
        .some((line) => line.trim().endsWith(spec + " " + spec));
      if (!mapped) await adb("reverse", "--no-rebind", spec, spec);
      if (stopped) return;
      const result = await adb(
        "shell",
        "am",
        "start",
        "-W",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        "exp://127.0.0.1:" + port,
        "-p",
        "host.exp.exponent",
      );
      if (!/Status: ok/i.test(result)) throw Error("Launch failed");
      opened = true;
      say("Android opened Expo Go over USB.");
    } catch (err) {
      opened = false;
      const message = String(err.stderr ?? err.message);
      if (err.code === "ENOENT") say("Install Android platform-tools and add adb to PATH.");
      else if (/unauthorized/i.test(message))
        say("Unlock your phone and approve USB debugging on this laptop.");
      else if (/more than one/i.test(message)) say("Connect one Android phone at a time.");
      else if (/no devices|device .*not found|no device|no USB/i.test(message))
        say("Waiting for a USB debugging device. Use a data cable and unlock your phone.");
      else if (!message.includes("fetch failed"))
        say("Waiting for Android. Check adb devices and Expo Go.");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(check, 5000);
  void check();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
