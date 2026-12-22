import type { Role, Search, Session, Space, Trip } from "./pilot";

// Public app identifiers only. Never use a service-role key in this module.
export const supabaseUrl = "https://mopmtyngpfdcwuvhpxyc.supabase.co";
const publishable = "sb_publishable_NqVI11coEBMshk6v5kkuvg_nQlll_bn";
const messages: Record<string, string> = {
  unauthorized: "Session expired. Sign in again.",
  forbidden: "Your account needs staff access for this location.",
  missing: "Trip not found.",
  limited: "Too many requests. Wait one minute.",
  invalid: "Check your booking details.",
  locked: "Entry locked. Contact staff.",
  pin: "Incorrect PIN. Try again.",
  window: "Outside the gate entry window.",
  conflict: "The bay or trip changed. Refresh your trips and search again.",
  price: "The price changed. Search again.",
  time: "Your arrival time is out of date. Search again.",
  full: "No spaces left. Refresh your search.",
};
async function post<T>(path: string, payload: unknown, token?: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(supabaseUrl + path, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        apikey: publishable,
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(payload),
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.error) {
      if (res.status === 429) throw Error(messages.limited);
      if (path.startsWith("/auth/"))
        throw Error("Check your email and password, and confirm your email before signing in.");
      if (res.status === 401) throw Error(messages.unauthorized);
      throw Error(
        messages[data?.error] ?? "Service unavailable. Refresh your trips before retrying.",
      );
    }
    return data as T;
  } catch (e) {
    if (ctrl.signal.aborted || e instanceof TypeError)
      throw Error("Cannot reach the API. Check your trips before retrying.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export async function cloudLogin(
  role: Role,
  email: string,
  password: string,
  create = false,
): Promise<Session | undefined> {
  if (!email.trim() || !password || (create && password.length < 12))
    throw Error("Enter an email and a password. New passwords need 12 or more characters.");
  if (create && role === "staff") throw Error(messages.forbidden);
  const auth = await post<{ access_token?: string }>(
    create ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
    { email: email.trim(), password },
  );
  if (!auth.access_token) {
    if (create) return undefined;
    throw Error("Confirm your email before signing in.");
  }
  const user: Session = { token: auth.access_token, cloud: true, index: 0, role };
  if (role === "staff") {
    try {
      await post("/functions/v1/parking-v1", { op: "staff", p: {} }, user.token);
    } catch (err) {
      await post("/auth/v1/logout?scope=local", {}, user.token).catch(() => {});
      throw err;
    }
  }
  return user;
}
export function cloudApi(session: Session) {
  function call<T>(op: string, p: object = {}) {
    return post<T>("/functions/v1/parking-v1", { op, p }, session.token);
  }
  return {
    logout: () => post<void>("/auth/v1/logout?scope=local", {}, session.token),
    search: (minutes: number, delay: number) =>
      call<Search>("search", {
        minutes,
        start: new Date(Date.now() + delay * 60000).toISOString(),
      }),
    reserve: (search: Search, site: Space, plate?: string) => {
      if (!plate || !/^\d{4}$/.test(plate))
        throw Error("Enter the last four digits of your vehicle number.");
      return call<Trip>("reserve", {
        plate,
        id: search.id,
        site: site.id,
        start: search.start,
        minutes: search.minutes,
        expected: site.quote.total,
      });
    },
    trips: (before?: string, cursor?: string) =>
      call<Trip[]>(session.role === "staff" ? "gate" : "trips", { before, cursor }),
    act: (id: string, action: "enter" | "cancel" | "exit", pin?: string) =>
      call<{ status: string }>(action, { id, pin }),
  };
}
