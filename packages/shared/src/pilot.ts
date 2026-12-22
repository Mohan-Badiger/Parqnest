import { cloudApi } from "./cloud";
export type Role = "driver" | "staff";
export type Session = { cloud?: boolean; index: number; role: Role; token: string };
export type Space = {
  id: string;
  name: string;
  rate: number;
  free: number;
  walk: number;
  covered: boolean;
  quote: { minutes: number; parking: number; serviceFee: number; total: number };
};
export type Search = { id: string; start: string; minutes: number; spaces: Space[] };
export type Trip = {
  created?: string;
  id: string;
  name: string;
  site: string;
  bay: string;
  car: string;
  plate: string;
  start: string;
  end: string;
  total: number;
  fee: number;
  status: "confirmed" | "cancelled" | "parked" | "completed" | "no_show";
  pin?: string;
  ready: boolean;
  blocked: boolean;
};
export const money = (p: number) =>
  "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: p % 100 === 0 ? 0 : 2 });
export const duration = (minutes: number) =>
  [
    minutes >= 60 ? Math.floor(minutes / 60) + " hr" : "",
    minutes % 60 ? (minutes % 60) + " min" : "",
  ]
    .filter(Boolean)
    .join(" ");
export function time(start: string, day = false) {
  const d = new Date(Date.parse(start) + 330 * 60000);
  const h = d.getUTCHours();
  return (
    (day
      ? d.getUTCDate() +
        " " +
        ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
          d.getUTCMonth()
        ] +
        " · "
      : "") +
    (h % 12 || 12) +
    ":" +
    String(d.getUTCMinutes()).padStart(2, "0") +
    (h >= 12 ? " PM" : " AM")
  );
}
export function windowLabel(start: string, end: string) {
  return (
    time(start, true) +
    " – " +
    time(end, time(start, true).split(" · ")[0] !== time(end, true).split(" · ")[0])
  );
}
export function friendlyError(error: unknown) {
  return error instanceof Error ? error.message : "Please reconnect and try again.";
}
export function client(base: string, session?: Session) {
  async function request<T>(
    path: string,
    body?: unknown,
    method = body ? "POST" : "GET",
  ): Promise<T> {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 12000);
    try {
      const r = await fetch(base + "/v1/pilot" + path, {
        signal: ctrl.signal,
        redirect: "error",
        method,
        headers: {
          "Content-Type": "application/json",
          ...(base ? { "X-ParqNest-Channel": "expo" } : {}),
          ...(session ? { Authorization: "Bearer " + session.token } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (r.status === 204) return undefined as T;
      const response = await r.json().catch(() => null);
      if (!r.ok || !response)
        throw Error(
          response?.error ?? "The local service is unavailable. Check your trips before retrying.",
        );
      return response as T;
    } catch (err) {
      if (err instanceof TypeError || ctrl.signal.aborted)
        throw Error("Cannot reach the API. Check your trips before retrying.");
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  }
  const local = {
    login: (role: Role, index: number, code: string) =>
      request<Session>("/session", { role, index, code }),
    logout: () => request<void>("/session", undefined, "DELETE"),
    search: (minutes: number, delay: number) =>
      request<Search>("/search", {
        minutes,
        start: new Date(Date.now() + delay * 60000).toISOString(),
      }),
    reserve: (s: Search, space: Space, _plate?: string) =>
      request<Trip>("/trips", {
        site: space.id,
        id: s.id,
        start: s.start,
        minutes: s.minutes,
        expected: space.quote.total,
      }),
    trips: () => request<Trip[]>("/trips"),
    act: (id: string, action: "enter" | "cancel" | "exit", pin?: string) =>
      request<{ status: string }>("/trips/" + id + "/" + action, pin ? { pin } : {}),
  };
  return session?.cloud ? { ...cloudApi(session), login: local.login } : local;
}
