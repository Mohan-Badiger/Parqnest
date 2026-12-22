export const tabs = ["Home", "Trips", "Saved", "Profile"] as const;

export const routes = {
  welcome: "",
  login: "Sign in",
  verify: "Verification",
  cloud: "Account",
  location: "Parking area",
  find: "Find parking",
  results: "Find parking",
  details: "Space details",
  duration: "Parking time",
  arrival: "Arrival",
  checkout: "Checkout",
  pass: "My parking pass",
  cancel: "Cancellation",
  exit: "Checkout",
  edit: "My profile",
  vehicles: "My profile",
  help: "Profile",
  terms: "Privacy & security",
  inbox: "Home",
  payments: "My profile",
  gate: "Arrival",
  prefs: "My profile",
  signout: "My profile",
};
type Tab = (typeof tabs)[number];
export type Page = Tab | keyof typeof routes;

export const isTab = (p: Page): p is Tab => tabs.some((t) => t === p);
export function navigate(stack: Page[], next: Page): Page[] {
  if (isTab(next)) return [next];
  // Searching from the time picker replaces the picker and any stale results.
  if (next === "results" && stack[stack.length - 1] === "duration") {
    const start = Math.max(0, stack.lastIndexOf("find"));
    return [...stack.slice(0, start + 1), next];
  }
  if (next === "find" && stack.includes("find")) return stack.slice(0, stack.indexOf("find") + 1);
  return [...stack, next];
}
export function afterLogin(stack: Page[]): Page[] {
  // Auth screens must never be reachable via Back after a successful sign-in.
  return stack.includes("duration") ? ["Home", "details", "duration"] : ["Home"];
}
export const defaults = {
  saved: [] as string[],
  recent: [] as string[],
  nickname: "",
  updates: true,
};
export function mergeGuest(account: typeof defaults, guest: typeof defaults) {
  return {
    ...account,
    saved: [...new Set([...account.saved, ...guest.saved])],
    recent: [...new Set([...guest.recent, ...account.recent])].slice(0, 5),
  };
}
export function parsePreferences(text: string) {
  const raw = JSON.parse(text);
  const strings = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.length <= 48) : [];
  return {
    nickname: typeof raw?.nickname === "string" ? raw.nickname.slice(0, 24) : "",
    updates: raw?.updates !== false,
    saved: strings(raw?.saved),
    recent: strings(raw?.recent).slice(0, 5),
  };
}

// Match the database's half-open parking periods. Adjacent stays are valid.
type Stay = { start: string; end: string; status: string };
export function overlappingTrip<T extends Stay>(trips: T[], arrival: string, minutes: number) {
  const start = Date.parse(arrival);
  const end = start + minutes * 60000;
  return trips.find(
    (t) =>
      (t.status === "confirmed" || t.status === "parked") &&
      Date.parse(t.start) < end &&
      Date.parse(t.end) > start,
  );
}
