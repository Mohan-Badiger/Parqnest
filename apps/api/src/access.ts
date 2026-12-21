import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const pilotDirectory = fileURLToPath(new URL("../../../local-data/pilot/", import.meta.url));
export type Account = "mohan" | "priya" | "staff";

// Local operator handoff for synthetic accounts only. Code issuance has no HTTP route.
export function access(directory = pilotDirectory, now = Date.now) {
  const target = (name: Account) => join(directory, name + ".otp");
  function issue(name: Account) {
    const code = String(randomInt(1000000)).padStart(6, "0");
    const salt = randomBytes(16);
    const digest = scryptSync(code, salt, 32);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const temp = target(name) + "." + salt.toString("hex");
    writeFileSync(
      temp,
      JSON.stringify({
        expires: now() + 300000,
        salt: salt.toString("hex"),
        digest: digest.toString("hex"),
        left: 5,
      }),
      { mode: 0o600, flag: "wx" },
    );
    renameSync(temp, target(name));
    return code;
  }
  // Atomically claim the challenge before checking it. A concurrent login cannot reuse it.
  function consume(name: Account, code: string) {
    const file = target(name);
    const claimed = file + "." + randomBytes(16).toString("hex");
    try {
      renameSync(file, claimed);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw e;
    }
    try {
      const ticket = JSON.parse(readFileSync(claimed, "utf8"));
      if (!(ticket.expires > now() && ticket.left > 0)) return false;
      const actual = scryptSync(code, Buffer.from(ticket.salt, "hex"), 32);
      const expected = Buffer.from(ticket.digest, "hex");
      if (expected.length === actual.length && timingSafeEqual(expected, actual)) return true;
      ticket.left--;
      if (ticket.left > 0) {
        try {
          writeFileSync(file, JSON.stringify(ticket), { flag: "wx", mode: 0o600 });
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        }
      }
      return false;
    } finally {
      unlinkSync(claimed);
    }
  }
  return { issue, consume };
}
