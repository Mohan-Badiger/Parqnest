"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  client,
  duration,
  friendlyError,
  money,
  type Search,
  type Session,
  type Space,
  type Trip,
  windowLabel,
} from "../../../packages/shared/src/pilot";

function Boxes({
  length,
  value,
  onChange,
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
}) {
  const ids = Array.from({ length }, (_, i) => "position-" + (i + 1));
  return (
    <label className="codes">
      <input
        aria-label={length === 6 ? "Sign-in code" : "Entry PIN"}
        inputMode="numeric"
        autoComplete={length === 6 ? "one-time-code" : "off"}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
      />
      {ids.map((k, i) => (
        <span key={k} className={value.length === i ? "cursor" : ""}>
          {value[i] || ""}
        </span>
      ))}
    </label>
  );
}

function Receipt({ total, fee }: { total: number; fee: number }) {
  return (
    <div className="receipt">
      <div>
        Parking <strong>{money(total - fee)}</strong>
      </div>
      <div>
        Service fee <strong>{money(fee)}</strong>
      </div>
      <div>
        Total <strong>{money(total)}</strong>
      </div>
    </div>
  );
}
const stateLabel = {
  confirmed: "Confirmed",
  cancelled: "Refunded",
  parked: "Parked",
  completed: "Completed",
  no_show: "Expired",
};
const blank = "";
function reveal(selector: string) {
  requestAnimationFrame(() => document.querySelector(selector)?.scrollIntoView({ block: "start" }));
}

export function Pilot({ staff }: { staff: boolean }) {
  const key = staff ? "pn-gate" : "pn-driver";
  const [session, setSession] = useState<Session>();
  const [index, setIndex] = useState(0);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [query, setQuery] = useState("");
  const [covered, setCovered] = useState(false);
  const [minutes, setMinutes] = useState(0);
  const [delay, setDelay] = useState(0);
  const [search, setSearch] = useState<Search>();
  const [choice, setChoice] = useState<Space>();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [view, setView] = useState<"find" | "trips" | "account">("find");
  const [selected, setSelected] = useState("");
  const [confirm, setConfirm] = useState<"cancel" | "exit">();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const locking = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    if (error) reveal(".error");
  }, [error]);
  const api = client(blank, session);
  const active = trips.find((t) => t.id === selected);
  const list = trips.filter(
    (t) =>
      !staff ||
      [t.name, t.bay, t.id, t.plate].join(" ").toLowerCase().includes(query.toLowerCase()),
  );
  const matches = search?.spaces.filter(
    (s) =>
      (!covered || s.covered) &&
      (s.name + " Marathahalli").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const clear = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* Private browsing can disable storage. */
    }
    setSession(undefined);
    setTrips([]);
    setSelected("");
    setChoice(undefined);
    setSearch(undefined);
    setCode("");
    setPin("");
    setQuery("");
    setCovered(false);
    setMinutes(0);
    setDelay(0);
    setView("find");
    setConfirm(undefined);
    setNotice("");
    setError("");
  }, [key]);
  useEffect(() => {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* No persisted session needed. */
    }
  }, [key]);
  useEffect(() => {
    if (!session) return;
    let stale = false,
      sequence = 0;
    const poll = async () => {
      if (document.hidden || locking.current) return;
      const version = ++sequence;
      const before = generation.current;
      try {
        const rows = await client(blank, session).trips();
        if (!stale && sequence === version && before === generation.current && !locking.current) {
          setTrips(rows);
          setError((old) => (old.startsWith("Cannot reach the API") ? "" : old));
        }
      } catch (err) {
        if (!stale && sequence === version && before === generation.current) {
          if (friendlyError(err).includes("Session expired")) clear();
          setTrips([]);
          setPin("");
          setError(friendlyError(err));
        }
      }
    };
    void poll();
    const tick = setInterval(poll, 5000);
    window.addEventListener("focus", poll);
    return () => {
      stale = true;
      clearInterval(tick);
      window.removeEventListener("focus", poll);
    };
  }, [session, clear]);
  async function run(action: () => Promise<void>) {
    if (locking.current) return;
    generation.current++;
    locking.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (err) {
      if (friendlyError(err).includes("Session expired")) clear();
      setError(friendlyError(err));
    } finally {
      locking.current = false;
      setBusy(false);
    }
  }
  function navigate(v: typeof view) {
    setView(v);
    window.scrollTo(0, 0);
    setError("");
    setNotice("");
    setSelected("");
    setPin("");
    setConfirm(undefined);
  }
  function refresh() {
    return run(async () => {
      setTrips(await api.trips());
    });
  }
  function login() {
    return run(async () => {
      const user = await api.login(staff ? "staff" : "driver", index, code);

      setSession(user);
      setCode("");
      setTrips(await client(blank, user).trips());
    });
  }
  function chooseTime(m: number, d: number) {
    setMinutes(m);
    setDelay(d);
    setChoice(undefined);
    setSearch(undefined);
    setError("");
    setNotice("");
  }
  function find() {
    return run(async () => {
      setChoice(undefined);
      setSearch(undefined);
      const result = await api.search(minutes, delay);
      setSearch(result);
      reveal(".resultHead");
    });
  }
  function book() {
    if (!choice || !search) return;
    return run(async () => {
      const booked = await api.reserve(search, choice);
      setTrips((old) => [booked, ...old.filter((t) => t.id !== booked.id)]);
      navigate("trips");
      setSelected(booked.id);
      reveal(".ticket");
      chooseTime(0, 0);
      setNotice("Reservation confirmed. Demo payment recorded.");
      setQuery("");
      setCovered(false);
    });
  }
  function update(action: "enter" | "exit" | "cancel") {
    if (!active) return;
    return run(async () => {
      try {
        await api.act(active.id, action, pin);
        setNotice(
          action === "enter"
            ? "Vehicle admitted to bay " + active.bay + "."
            : action === "exit"
              ? "Trip completed. Your receipt is ready."
              : "Reservation cancelled. Demo payment refunded.",
        );
        setConfirm(undefined);
      } finally {
        setPin("");
        setTrips(await api.trips());
      }
    });
  }
  const logout = () =>
    run(async () => {
      try {
        await api.logout();
      } finally {
        clear();
      }
    });
  const message = error ? (
    <div className="error" role="alert">
      {error}
    </div>
  ) : notice ? (
    <div className="notice" role="status">
      {notice}
    </div>
  ) : null;
  const navBar = (
    <header>
      <div className="bar">
        <Image alt="ParqNest" src="/logo.png" width={154} height={42} unoptimized priority />
        {session && !staff ? (
          <nav>
            {(["find", "trips", "account"] as const).map((v, i) => (
              <button
                type="button"
                className={view === v ? "tab active" : "tab"}
                key={v}
                onClick={() => navigate(v)}
              >
                {["Find parking", "My trips", "Profile"][i]}
              </button>
            ))}
          </nav>
        ) : (
          <span className="district">{staff ? "Gate operations" : "Marathahalli, Bengaluru"}</span>
        )}
        <div className="tools">
          <span className="badge">Local pilot</span>
          {staff && session ? (
            <button className="quiet" type="button" onClick={logout}>
              Sign out
            </button>
          ) : (
            <a className="quiet" href={staff ? "/" : "/gate"} target="_blank" rel="noreferrer">
              {staff ? "Driver" : "Staff gate"} ↗
            </a>
          )}
        </div>
      </div>
    </header>
  );
  if (!session)
    return (
      <>
        {navBar}
        <main className="login">
          <div className="intro">
            <div className="eyebrow">{staff ? "STAFF WORKSPACE" : "BENGALURU  /  DRIVER"}</div>
            <h1>{staff ? "Welcome to the gate." : "Parking made simple."}</h1>
            <p>
              {staff
                ? "Check arrivals, match vehicles and admit drivers with a single-use PIN."
                : "Choose a nearby space, reserve your time and show your pass at the gate."}
            </p>
            <Image
              src="/parking.svg"
              alt="Car arriving in a reserved bay"
              width={390}
              height={308}
              unoptimized
              priority
            />
          </div>
          <form
            className="auth"
            onSubmit={(e) => {
              e.preventDefault();
              void login();
            }}
          >
            <div className="eyebrow">{staff ? "SITE ACCESS" : "DRIVER SIGN-IN"}</div>
            <h2>Enter your code</h2>
            {!staff && (
              <div className="choices">
                {["Mohan", "Priya"].map((name, i) => (
                  <button
                    type="button"
                    aria-pressed={i === index}
                    key={name}
                    onClick={() => {
                      setIndex(i);
                      setCode("");
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            <p>Enter the one-time code from the project terminal. It expires in five minutes.</p>
            <Boxes length={6} value={code} onChange={setCode} />
            <code className="fill">
              npm.cmd run code -- {staff ? "staff" : index ? "priya" : "mohan"}
            </code>
            {message}
            <button className="primary" type="submit" disabled={busy || code.length !== 6}>
              {staff ? "Open gate console" : "Continue"} <span>→</span>
            </button>
            <small>Local test accounts only. No SMS or charges.</small>
          </form>
        </main>
      </>
    );
  return (
    <>
      {navBar}
      <main>
        {view === "account" && !staff ? (
          <div className="account">
            <div className="eyebrow">DRIVER PROFILE</div>
            <h1>{session.index ? "Priya" : "Mohan"}</h1>
            <section>
              <details>
                <summary>Personal details</summary>
                <p>Demo driver · Marathahalli</p>
                <div className="vehicle">
                  {session.index ? "White City · •• 1253" : "Silver Swift · •• 4821"}
                </div>
                <button type="button" className="quiet" onClick={logout}>
                  Sign out
                </button>
              </details>
            </section>
          </div>
        ) : staff || view === "trips" ? (
          <>
            <div className="titlebar">
              <div>
                <div className="eyebrow">{staff ? "GATE OPERATIONS" : "DRIVER"}</div>
                <h1>{staff ? "Arrivals" : "My trips"}</h1>
              </div>
              <button type="button" className="outline" onClick={refresh}>
                Refresh
              </button>
            </div>
            {message}
            <div className="columns">
              <div className="stack">
                {staff && (
                  <input
                    className="search"
                    placeholder="Search by site, vehicle or bay"
                    aria-label="Search arrivals"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                )}
                {!list.length && (
                  <section>
                    <h2>{staff ? "No matching arrivals" : "No reservations yet"}</h2>
                    <p>
                      {staff
                        ? "Confirmed and parked vehicles appear here."
                        : "Book your first space to get a parking pass."}
                    </p>
                    {!staff && (
                      <button type="button" className="primary" onClick={() => navigate("find")}>
                        Find parking
                      </button>
                    )}
                  </section>
                )}
                {list.map((t) => (
                  <button
                    type="button"
                    className="place"
                    aria-pressed={selected === t.id}
                    key={t.id}
                    onClick={() => {
                      setSelected(t.id);
                      reveal(".ticket");
                      setConfirm(undefined);
                      setError("");
                      setNotice("");
                      setPin("");
                    }}
                  >
                    <span className="bay">{t.bay}</span>
                    <span className="grow">
                      <strong>{t.name}</strong>
                      <small>{windowLabel(t.start, t.end)}</small>
                      {staff && (
                        <small>
                          {t.car} · •• {t.plate}
                        </small>
                      )}
                    </span>
                    <span className="status">{stateLabel[t.status]}</span>
                  </button>
                ))}
              </div>
              <aside>
                {!active ? (
                  <section className="empty">
                    <h2>{staff ? "Verify a vehicle" : "Trip details"}</h2>
                    <p>
                      {staff
                        ? "Select an arrival to check its entry PIN."
                        : "Choose a trip for its pass, status and payment details."}
                    </p>
                  </section>
                ) : (
                  <section className="ticket">
                    <div className="eyebrow">
                      {active.id.slice(0, 8).toUpperCase()} · BAY {active.bay}
                    </div>
                    <h2>{active.name}</h2>
                    <p>{windowLabel(active.start, active.end)} IST</p>
                    <div className="vehicle">
                      {active.car} &nbsp; •• {active.plate}
                    </div>
                    {active.status === "confirmed" &&
                      (active.blocked ? (
                        <p role="alert">PIN locked after three misses. Staff review required.</p>
                      ) : !active.ready ? (
                        <p>
                          Entry opens 15 minutes before arrival and closes at the scheduled end.
                        </p>
                      ) : staff ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void update("enter");
                          }}
                        >
                          <p>Match the vehicle first. Ask the driver for their four-digit PIN.</p>
                          <Boxes length={4} value={pin} onChange={setPin} />
                          <button
                            type="submit"
                            className="primary"
                            disabled={busy || pin.length !== 4}
                          >
                            Verify & admit
                          </button>
                        </form>
                      ) : (
                        <div className="pass">
                          <div className="eyebrow">SHOW STAFF YOUR ENTRY PIN</div>
                          <div className="codes">
                            {active.pin?.split("").map((n, i) => (
                              <span key={i.toString()}>{n}</span>
                            ))}
                          </div>
                          <small>One use · East gate</small>
                        </div>
                      ))}
                    {active.status === "parked" && <p>Checked in · PIN consumed</p>}
                    {!staff && (
                      <>
                        <Receipt total={active.total} fee={active.fee} />
                        {confirm ? (
                          <div className="confirmation">
                            <p>
                              {confirm === "exit"
                                ? "Have you left the bay?"
                                : "Release this bay and refund the demo payment?"}
                            </p>
                            <button
                              disabled={busy}
                              type="button"
                              className="primary"
                              onClick={() => update(confirm)}
                            >
                              Confirm {confirm === "exit" ? "exit" : "cancellation"}
                            </button>
                            <button
                              className="quiet"
                              type="button"
                              onClick={() => setConfirm(undefined)}
                            >
                              Go back
                            </button>
                          </div>
                        ) : active.status === "parked" ? (
                          <button
                            type="button"
                            className="primary"
                            onClick={() => setConfirm("exit")}
                          >
                            End parking
                          </button>
                        ) : active.status === "confirmed" ? (
                          <button
                            className="quiet danger"
                            type="button"
                            onClick={() => setConfirm("cancel")}
                          >
                            Cancel booking
                          </button>
                        ) : (
                          <p>
                            {active.status === "no_show"
                              ? "Entry window closed"
                              : active.status === "cancelled"
                                ? "Demo refund complete"
                                : "Payment receipt · Demo UPI"}
                          </p>
                        )}
                      </>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </>
        ) : (
          <>
            <div className="titlebar">
              <div>
                <div className="eyebrow">MARATHAHALLI · BENGALURU</div>
                <h1>Where are you going?</h1>
              </div>
              <div className="driver">
                {session.index ? "Priya · White City" : "Mohan · Silver Swift"}
              </div>
            </div>
            {message}
            <div className="columns">
              <div className="stack">
                <section className="finder">
                  <label className="field">
                    Destination
                    <input
                      className="search"
                      placeholder="Search Marathahalli or a parking site"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setChoice(undefined);
                      }}
                    />
                  </label>
                  <label className="field">
                    Arrival
                    <select
                      value={delay}
                      onChange={(e) => chooseTime(minutes, Number(e.target.value))}
                    >
                      {[0, 15, 30, 60, 120, 180, 360, 720, 1440].map((d) => (
                        <option key={d} value={d}>
                          {d ? "In " + duration(d) : "Now"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="field">
                    Duration
                    <div className="choices">
                      {[30, 60, 120, 180].map((m) => (
                        <button
                          type="button"
                          aria-pressed={minutes === m}
                          key={m}
                          onClick={() => chooseTime(m, delay)}
                        >
                          {duration(m)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="field">
                    All durations
                    <select
                      aria-label="Duration"
                      value={minutes}
                      onChange={(e) => chooseTime(Number(e.target.value), delay)}
                    >
                      <option value="0">Choose how long</option>
                      {Array.from({ length: 48 }, (_, i) => (i + 1) * 30).map((m) => (
                        <option key={m} value={m}>
                          {duration(m)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={covered}
                      onChange={(e) => {
                        setCovered(e.target.checked);
                        setChoice(undefined);
                      }}
                    />
                    Covered only
                  </label>
                  <button
                    type="button"
                    disabled={!minutes || busy}
                    className="primary"
                    onClick={find}
                  >
                    {busy ? "Checking…" : search ? "Refresh spaces" : "Find parking"} <span>→</span>
                  </button>
                </section>
                {search && (
                  <>
                    <div className="resultHead">
                      <h2>Available parking</h2>
                      <small>
                        {duration(search.minutes)} · {matches?.length} sites
                      </small>
                    </div>
                    {!matches?.length && (
                      <section>No matches. Try another time or clear the filters.</section>
                    )}
                    {matches?.map((space) => (
                      <button
                        type="button"
                        key={space.id}
                        className="place"
                        aria-pressed={choice?.id === space.id}
                        onClick={() => {
                          setChoice(space);
                          reveal("aside");
                          setError("");
                        }}
                      >
                        <span className="bay">P</span>
                        <span className="grow">
                          <strong>{space.name}</strong>
                          <small>
                            {space.walk} m walk · {space.covered ? "Covered" : "Open air"} ·{" "}
                            {space.free} free
                          </small>
                        </span>
                        <span className="rate">
                          {money(space.rate)}
                          <small>/hr</small>
                        </span>
                      </button>
                    ))}
                  </>
                )}
              </div>
              <aside>
                {choice && search ? (
                  <section>
                    <div className="eyebrow">REVIEW & PAY</div>
                    <h2>{choice.name}</h2>
                    <p>
                      {windowLabel(
                        search.start,
                        new Date(Date.parse(search.start) + search.minutes * 60000).toISOString(),
                      )}{" "}
                      IST
                    </p>
                    <div className="vehicle">
                      {session.index ? "White City · •• 1253" : "Silver Swift · •• 4821"}
                    </div>
                    <Receipt total={choice.quote.total} fee={choice.quote.serviceFee} />
                    <button className="primary" type="button" disabled={busy} onClick={book}>
                      Simulate {money(choice.quote.total)} payment
                    </button>
                    <small>Demo only. No real charge. The bay is reserved when you confirm.</small>
                  </section>
                ) : (
                  <section className="promo">
                    <Image
                      alt="Reserved parking bay"
                      src="/parking.svg"
                      width={390}
                      height={308}
                      unoptimized
                    />
                    <h2>{search ? "Choose a space" : "Park on your schedule"}</h2>
                    <p>
                      {search
                        ? "Select a result to check the full price and reserve your bay."
                        : "Select an arrival and a stay from 30 minutes to 24 hours. All times are in IST."}
                    </p>
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </>
  );
}
