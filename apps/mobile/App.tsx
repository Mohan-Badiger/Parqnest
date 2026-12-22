import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { File, Paths } from "expo-file-system";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { cloudLogin } from "../../packages/shared/src/cloud";
import { parkingQuote } from "../../packages/shared/src/index";
import {
  client,
  duration,
  friendlyError,
  money,
  type Search,
  type Session,
  type Space,
  type Trip,
  time,
  windowLabel,
} from "../../packages/shared/src/pilot";
import { art, type Glyph } from "./art";
import {
  afterLogin,
  defaults,
  isTab,
  mergeGuest,
  navigate,
  overlappingTrip,
  type Page,
  parsePreferences,
  routes,
  tabs,
} from "./flow";
import {
  Choice,
  Digits,
  fog,
  forest,
  Heading,
  Icon,
  ink,
  Link,
  Logo,
  lime,
  muted,
  Pair,
  Panel,
  Primary,
  Round,
  Row,
  T,
  Tap,
  Tile,
  u,
} from "./ui";

const base =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://127.0.0.1:4000");
const glyphs: Glyph[] = ["house", "ticket", "heart", "user-round"];
type Site = Pick<Space, "name" | "walk" | "rate" | "covered">;
const catalog: Site[] = [
  { name: "Bridge Square", walk: 250, rate: 4000, covered: true },
  { name: "Lake View", walk: 420, rate: 4500, covered: false },
  { name: "Market Lane", walk: 600, rate: 5500, covered: true },
];
const people = ["Mohan", "Priya"];
const cars = ["Silver Swift", "White City"];
const plates = ["4821", "1253"];

const isLive = (t: Trip) => t.status === "confirmed" || t.status === "parked";
const byArrival = (a: Trip, b: Trip) =>
  Number(b.status === "parked") - Number(a.status === "parked") ||
  Date.parse(a.start) - Date.parse(b.start);
const sub = (a: Site) => `${a.walk} m walk · ${a.covered ? "Covered" : "Open air"}`;
function SiteRow({ site, on, box }: { site: Site; on: () => void; box?: boolean }) {
  return (
    <Tile
      boxed={box}
      icon={
        site.name === "Bridge Square" ? "building-2" : site.name === "Lake View" ? "trees" : "store"
      }
      title={site.name}
      sub={sub(site)}
      on={on}
      trailing={
        <T size={17} weight="bold">
          {money(site.rate)}
          <T size={13} color={muted}>
            {" "}
            /h
          </T>
        </T>
      }
    />
  );
}
function Ticket({ trip, on }: { trip: Trip; on: () => void }) {
  const active = trip.status === "parked";
  return (
    <Tap on={on} style={{ marginBottom: 10 }}>
      <Panel
        etched
        tag={active ? "● PARKED" : "● UPCOMING"}
        title={trip.name}
        sub={windowLabel(trip.start, trip.end)}
      >
        <Row
          style={{
            paddingTop: 13,
            marginTop: 9,
            borderTopWidth: 1,
            borderColor: "#416054",
            gap: 6,
          }}
        >
          <Icon name="car-front" color="white" size={18} />
          <T style={{ flex: 1 }} color="white" size={13}>
            {trip.car} · {trip.bay}
          </T>
          <T color={lime} size={14} weight="semi">
            {active ? "View stay" : "View pass"}
          </T>
          <Icon name="arrow-right" size={16} color={lime} />
        </Row>
      </Panel>
    </Tap>
  );
}
function Receipt({ total, fee, minutes }: { total: number; fee: number; minutes: number }) {
  return (
    <View>
      <Pair label={`Parking · ${duration(minutes)}`} value={money(total - fee)} />
      <Pair label="Service fee" value={money(fee)} />
      <View style={[u.rule, { marginVertical: 8 }]} />
      <Pair big label="Total" value={money(total)} />
    </View>
  );
}

function localPrefs(index: number) {
  return new File(Paths.document, `parqnest-driver-${index}.json`);
}
function preferences(index: number) {
  try {
    const file = localPrefs(index);
    return file.exists ? parsePreferences(file.textSync()) : defaults;
  } catch {
    return defaults;
  }
}
export default function App() {
  const [fonts, fail] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
        <StatusBar style="dark" />
        {fonts || fail ? (
          <Driver />
        ) : (
          <View style={[u.spacer, { alignItems: "center", justifyContent: "center" }]}>
            <Logo wide />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function Driver() {
  const { width, height } = useWindowDimensions();
  const [stack, setStack] = useState<Page[]>(["welcome"]);
  const page = stack[stack.length - 1] ?? "welcome";
  const [session, setSession] = useState<Session>();
  const [index, setIndex] = useState(0);
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signup, setSignup] = useState(false);
  const [plate, setPlate] = useState("");
  const [prefs, setPrefs] = useState(defaults);
  const [nickname, setNickname] = useState("");
  const [minutes, setMinutes] = useState(0);
  const [delay, setDelay] = useState(0);
  const [query, setQuery] = useState("");
  const [covered, setCovered] = useState(false);
  const [search, setSearch] = useState<Search>();
  const [site, setSite] = useState<Site>(catalog[0]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState("Upcoming");
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [foreground, setForeground] = useState(true);
  const [now, setNow] = useState(Date.now);
  const lock = useRef(false);
  const revision = useRef(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const api = client(base, session);
  const trip = trips.find((t) => t.id === selected);
  const current = trips.filter(isLive).sort(byArrival);
  const next = current[0];
  const who = session
    ? prefs.nickname || (session.cloud ? "Driver" : people[session.index])
    : "Guest";
  const car = session?.cloud ? "Car" : cars[session?.index ?? index];
  const saved = prefs.saved.includes(site.name);
  const chosen = search?.spaces.find((i) => i.name === site.name);
  const showPlate = session?.cloud ? plate : plates[session?.index ?? index];
  const arrival = new Date(now + delay * 60000).toISOString();
  const leave = new Date(now + (delay + minutes) * 60000).toISOString();
  const quote = minutes ? parkingQuote(minutes, site.rate) : undefined;
  function update(p: Partial<typeof defaults>, owner = session) {
    const fresh = { ...prefs, ...p };
    setPrefs(fresh);
    if (owner && !owner.cloud)
      try {
        const file = localPrefs(owner.index);
        if (!file.exists) file.create();
        file.write(JSON.stringify(fresh));
      } catch {
        setProblem("This change is available for this session only.");
      }
  }
  const reset = useCallback((message = "") => {
    revision.current++;
    setSession(undefined);
    setCode("");
    setEmail("");
    setPassword("");
    setSignup(false);
    setPlate("");
    setSearch(undefined);
    setTrips([]);
    setSelected("");
    setMinutes(0);
    setDelay(0);
    setPrefs(defaults);
    setNickname("");
    setCovered(false);
    setQuery("");
    setFilter("Upcoming");
    setStack(["welcome"]);
    setProblem(message);
    setNotice("");
  }, []);
  function go(p: Page) {
    if (isTab(p)) {
      choose(0);
      setDelay(0);
    }
    Keyboard.dismiss();
    setProblem("");
    setNotice("");
    setNow(Date.now());
    setStack((prev) => navigate(prev, p));
  }
  const back = useCallback(() => {
    if (lock.current) return true;
    if (page === "welcome") return false;
    Keyboard.dismiss();
    setProblem("");
    setNotice("");
    setCode("");
    setPassword("");
    if (stack.length === 2) {
      setSearch(undefined);
      setMinutes(0);
      setDelay(0);
    }
    if (stack.length > 1) setStack((s) => s.slice(0, -1));
    else if (page !== "Home") setStack(["Home"]);
    else if (!session) setStack(["welcome"]);
    else return false;
    return true;
  }, [page, stack.length, session]);
  useEffect(() => {
    const b = BackHandler.addEventListener("hardwareBackPress", back);
    return () => b.remove();
  }, [back]);
  useEffect(() => {
    const a = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      setNow(Date.now());
      if (state !== "active") {
        revision.current++;
        setTrips((old) => old.map((t) => ({ ...t, pin: undefined, ready: false })));
      }
    });
    return () => a.remove();
  }, []);
  useEffect(() => {
    if (!foreground) return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [foreground]);
  const sync =
    page === "Trips" ||
    page === "Home" ||
    page === "pass" ||
    page === "inbox" ||
    page === "payments";
  useEffect(() => {
    if (!session || !foreground || !sync) return;
    let stopped = false,
      loading = false;
    const poll = async () => {
      if (stopped || loading || lock.current) return;
      const seq = revision.current;
      loading = true;
      try {
        const items = await client(base, session).trips();
        if (!stopped && seq === revision.current) {
          setTrips(items);
          setProblem((v) => (v.startsWith("Cannot reach") ? "" : v));
        }
      } catch (e) {
        if (!stopped && seq === revision.current) {
          const msg = friendlyError(e);
          if (msg.includes("Session expired")) reset(msg);
          else {
            setTrips((old) => old.map((t) => ({ ...t, pin: undefined, ready: false })));
            setProblem(msg);
          }
        }
      } finally {
        loading = false;
      }
    };
    void poll();
    const timer = setInterval(poll, page === "pass" ? 5000 : 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [page, foreground, session, sync, reset]);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    revision.current++;
    setBusy(true);
    setProblem("");
    setNotice("");
    Keyboard.dismiss();
    try {
      await fn();
    } catch (e) {
      const msg = friendlyError(e);
      if (msg.includes("Session expired")) reset(msg);
      else {
        setProblem(msg);
        scroll.current?.scrollTo({ y: 0, animated: true });
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function signIn(user: Session) {
    setSession(user);
    setCode("");
    setPassword("");
    const account = user.cloud ? defaults : preferences(user.index);
    if (prefs.saved.length || prefs.recent.length) update(mergeGuest(account, prefs), user);
    else setPrefs(account);
    setStack(afterLogin(stack));
  }
  function authenticate() {
    if (page === "cloud")
      return run(async () => {
        const account = await cloudLogin("driver", email.trim(), password, signup);
        setPassword("");
        if (account) signIn(account);
        else {
          setSignup(false);
          setNotice("Check your email to confirm your account, then sign in.");
        }
      });
    return run(async () => {
      const user = await api.login("driver", index, code);
      signIn(user);
    });
  }
  function act(action: "cancel" | "exit") {
    if (!trip) return;
    return run(async () => {
      const r = await api.act(trip.id, action);
      setTrips((old) =>
        old.map((t) =>
          t.id === trip.id
            ? { ...t, status: r.status as Trip["status"], pin: undefined, ready: false }
            : t,
        ),
      );
      setFilter(action === "cancel" ? "Cancelled" : "Past");
      setStack(["Trips", "pass"]);
    });
  }
  function openTrip(t: Trip) {
    setSelected(t.id);
    go("pass");
  }
  function openSite(s: Site) {
    if (page !== "results") {
      choose(0);
      setDelay(0);
    }
    setSite(s);
    go("details");
  }
  function choose(m: number) {
    setMinutes(m);
    setSearch(undefined);
  }
  function explore() {
    setQuery("");
    setCovered(false);
    setSearch(undefined);
    choose(0);
    setDelay(0);
    go("find");
  }
  function list() {
    const value = query.trim();
    if (value) update({ recent: [value, ...prefs.recent.filter((v) => v !== value)].slice(0, 5) });
    if (session && minutes)
      return run(async () => {
        setSearch(await api.search(minutes, delay));
        go("results");
      });
    setSearch(undefined);
    go("results");
  }
  function review() {
    if (!session) {
      go("login");
      return;
    }
    return run(async () => {
      const [q, active] = await Promise.all([api.search(minutes, delay), api.trips()]);
      setTrips(active);
      const conflict = overlappingTrip(active, q.start, q.minutes);
      if (conflict) {
        throw Error(
          `You already have a booking at ${conflict.name} (${windowLabel(conflict.start, conflict.end)}). Change your arrival time or duration.`,
        );
      }
      const target = q.spaces.find((s) => s.name === site.name);
      setSearch(q);
      if (!target) {
        setCovered(false);
        setQuery("");
        go("results");
        setProblem("That space is no longer available. Choose another or change the time.");
        return;
      }
      setSite(target);
      go("checkout");
    });
  }
  function reserve() {
    if (!search || !chosen || !session) return;
    return run(async () => {
      const t = await api.reserve(search, chosen, plate);
      setTrips((old) => [t, ...old.filter((i) => i.id !== t.id)]);
      setSelected(t.id);
      setStack(["Home", "pass"]);
      setSearch(undefined);
      setDelay(0);
      setMinutes(0);
      setFilter("Upcoming");
    });
  }
  const filtered = (search?.spaces ?? catalog).filter(
    (i) =>
      (!covered || i.covered) &&
      (!query.trim() ||
        /marathahalli|bengaluru|bangalore/i.test(query) ||
        i.name.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const guest = (
    <>
      <Heading sub="Sign in to manage your reservations and see your parking passes.">
        Sign in to continue
      </Heading>
      <Primary label="Sign in" on={() => go("login")} />
    </>
  );
  let header = isTab(page) ? "" : routes[page];
  let content: ReactNode = null,
    footer: ReactNode = null;
  const action = (label: string, on: () => void, disabled = false) => (
    <Primary label={busy ? "Please wait…" : label} on={on} disabled={busy || disabled} />
  );
  const field = (value: string, change: (v: string) => void, label: string) => (
    <TextInput
      accessibilityLabel={label}
      style={u.input}
      value={value}
      placeholder={label}
      placeholderTextColor={muted}
      onChangeText={change}
      maxLength={48}
    />
  );
  const hour = new Date(now + 330 * 60000).getUTCHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  const timing = (
    <Tile
      icon="clock-3"
      title={minutes ? `${duration(minutes)} · Edit time` : "Choose parking duration"}
      sub={minutes ? windowLabel(arrival, leave) : "Set arrival and how long you’ll stay"}
      on={() => go("duration")}
    />
  );
  const vehicle = (
    <Tile
      icon="car-front"
      title={car ?? "Car"}
      sub={showPlate ? `•• ${showPlate}` : "Set your vehicle number"}
      on={() => go("vehicles")}
    />
  );
  const browse = <Link label="Browse as a guest" on={() => go("Home")} />;
  const editProfile = () => {
    setNickname(prefs.nickname);
    go("edit");
  };
  const plateField = (
    <TextInput
      style={u.input}
      keyboardType="number-pad"
      accessibilityLabel="Last four digits of vehicle number"
      placeholder="Last four digits"
      placeholderTextColor={muted}
      maxLength={4}
      value={plate}
      onChangeText={(s) => setPlate(s.replace(/\D/g, "").slice(0, 4))}
    />
  );
  const history = trips.filter((t) => !isLive(t));
  const pickTime = stack[stack.length - 2] === "find" || stack[stack.length - 2] === "results";
  const artWidth = Math.min(width, 520);
  switch (page) {
    case "welcome":
      content = (
        <>
          <Row style={{ height: 68 }}>
            <Logo wide />
          </Row>
          <Image
            resizeMode="contain"
            source={art.welcome}
            style={{
              width: artWidth,
              height: Math.min((artWidth * 308) / 390, height * 0.37),
              marginHorizontal: -22,
            }}
          />
          <T size={40} weight="bold" style={{ lineHeight: 43, marginTop: 23, letterSpacing: -1.7 }}>
            {"Parking made\nsimple."}
          </T>
          <T size={16} color={muted} style={{ marginTop: 13, maxWidth: 330 }}>
            Find a nearby space, book it in advance and arrive with your pass ready.
          </T>
        </>
      );
      footer = (
        <>
          <Primary label="Get started" on={() => go("login")} arrow />
          {browse}
        </>
      );
      break;
    case "login":
      content = (
        <>
          <Heading sub="Choose your parking profile to continue.">Welcome back</Heading>
          <View style={u.soft}>
            <Row>
              <Icon name="shield-check" color={forest} />
              <T weight="semi">Local demo profile</T>
            </Row>
            <Choice
              options={people}
              value={people[index] ?? "Mohan"}
              on={(n) => {
                setCode("");
                setIndex(people.indexOf(n));
              }}
            />
            <T size={14} color={muted}>
              {cars[index]} · •• {plates[index]}
            </T>
          </View>
          <Tile
            icon="mail-check"
            title="Sign in or join with email"
            sub="Use a ParqNest account"
            on={() => {
              setSignup(false);
              go("cloud");
            }}
          />
          <Tile icon="shield-check" title="Terms & privacy" on={() => go("terms")} />
        </>
      );
      footer = (
        <>
          {action("Enter sign-in code", () => {
            setCode("");
            go("verify");
          })}
          {!stack.includes("duration") && browse}
        </>
      );
      break;
    case "cloud":
      content = (
        <>
          <Heading
            sub={
              signup
                ? "Use your email and a password of at least 12 characters."
                : "Sign in with your verified email."
            }
          >
            {signup ? "Create an account" : "Welcome back"}
          </Heading>
          <View style={u.stack}>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              autoCorrect={false}
              placeholder="Email"
              placeholderTextColor={muted}
              value={email}
              onChangeText={setEmail}
              style={u.input}
            />
            <TextInput
              accessibilityLabel="Password"
              autoCapitalize="none"
              autoComplete={signup ? "new-password" : "current-password"}
              secureTextEntry
              placeholder="Password"
              placeholderTextColor={muted}
              value={password}
              onChangeText={setPassword}
              style={u.input}
            />
          </View>
          <Link
            label={signup ? "Already registered? Sign in" : "Create an account"}
            on={() => {
              setPassword("");
              setSignup(!signup);
              setProblem("");
              setNotice("");
            }}
          />
        </>
      );
      footer = action(
        signup ? "Create account" : "Sign in",
        authenticate,
        !email.trim() || !password,
      );
      break;
    case "verify":
      content = (
        <>
          <View
            style={[u.square, { backgroundColor: "#EBF7DD", width: 54, height: 54, marginTop: 23 }]}
          >
            <Icon name="message-square-text" color={forest} size={26} />
          </View>
          <Heading sub={`Enter the 6-digit sign-in code for ${people[index]}.`}>
            Enter your code
          </Heading>
          <Digits
            value={code}
            on={(value) => {
              setCode(value);
              if (value.length === 6) Keyboard.dismiss();
            }}
          />
          <Row style={u.split}>
            <Link label="Change profile" on={back} />
            <Link label="Get help" on={() => go("help")} />
          </Row>
          <View style={[u.soft, { marginTop: 18 }]}>
            <T weight="semi">Demo access</T>
            <T color={muted} size={14}>
              Run this in the project terminal for a fresh code valid for 5 minutes.
            </T>
            <T size={14} weight="semi" color={forest} style={{ fontFamily: "monospace" }}>
              npm.cmd run code -- {index ? "priya" : "mohan"}
            </T>
          </View>
        </>
      );
      footer = action("Verify & sign in", authenticate, code.length !== 6);
      break;
    case "Home":
      content = (
        <>
          <Row style={[u.split, { height: 68 }]}>
            <Logo />
            <Round name="bell" label="Notifications" on={() => go("inbox")} />
          </Row>
          <T size={27} weight="semi" style={{ marginTop: 12 }}>
            {session ? `${greeting}, ${who}` : greeting}
          </T>
          <Tap style={[u.row, { minHeight: 37, gap: 6 }]} on={() => go("location")}>
            <Icon name="map-pin" color={forest} size={16} />
            <T size={13} color={muted}>
              Marathahalli, Bengaluru
            </T>
            <Icon name="chevron-down" color={muted} size={14} />
          </Tap>
          <Tap
            label="Find parking"
            on={explore}
            style={[
              u.row,
              u.box,
              {
                backgroundColor: "#F7F9F7",
                minHeight: 58,
                marginTop: 13,
                marginBottom: 20,
                paddingHorizontal: 15,
              },
            ]}
          >
            <Icon name="search" />
            <T color={muted} style={u.spacer}>
              Where are you going?
            </T>
            <View
              style={[
                u.square,
                { width: 35, height: 35, backgroundColor: "white", borderRadius: 10 },
              ]}
            >
              <Icon name="sliders-horizontal" size={18} />
            </View>
          </Tap>
          {next ? (
            <Ticket trip={next} on={() => openTrip(next)} />
          ) : (
            <Tap on={explore}>
              <Panel
                etched
                tag="● MARATHAHALLI"
                title="Find your space"
                sub="Choose when you arrive and how long you’ll stay."
              >
                <Row
                  style={{
                    paddingTop: 12,
                    marginTop: 6,
                    borderTopWidth: 1,
                    borderColor: "#416054",
                  }}
                >
                  <T color="white" size={13} style={u.spacer}>
                    From {money(catalog[0].rate)} / hour
                  </T>
                  <T size={14} weight="semi" color={lime}>
                    Find parking
                  </T>
                  <Icon name="arrow-right" size={17} color={lime} />
                </Row>
              </Panel>
            </Tap>
          )}
          <Row style={[u.split, { marginTop: 16, marginBottom: 4 }]}>
            <T weight="semi" size={19}>
              Parking nearby
            </T>
            <Link
              label="See all"
              on={() => {
                setQuery("");
                setCovered(false);
                setSearch(undefined);
                go("results");
              }}
            />
          </Row>
          {catalog.slice(0, 2).map((s) => (
            <SiteRow key={s.name} site={s} on={() => openSite(s)} />
          ))}
        </>
      );
      break;
    case "location":
      content = (
        <>
          <Heading sub="The pilot currently covers one area.">Parking area</Heading>
          <Tile
            icon="map-pin"
            title="Marathahalli"
            sub="Bengaluru, Karnataka"
            trailing={<Icon name="check" color={forest} />}
          />
        </>
      );
      footer = action("Find parking", explore);
      break;
    case "find":
      content = (
        <>
          <Heading>Where to?</Heading>
          <T weight="semi" style={{ marginBottom: 9 }}>
            Destination
          </T>
          {field(query, setQuery, "Marathahalli, Bengaluru")}
          <Tile
            icon="locate-fixed"
            title="Use pilot area"
            sub="Marathahalli, Bengaluru"
            on={() => setQuery("Marathahalli")}
          />
          <Text style={u.section}>Parking time</Text>
          {timing}
          {session && vehicle}
        </>
      );
      footer = action("Search spaces", list);
      break;
    case "results":
      content = (
        <>
          <Heading sub="Bengaluru">{query.trim() || "Marathahalli"}</Heading>
          {timing}
          <Row style={[u.split, { marginVertical: 13 }]}>
            <View
              style={{
                backgroundColor: "#EAF7DF",
                borderRadius: 24,
                paddingVertical: 7,
                paddingHorizontal: 11,
              }}
            >
              <T size={13} weight="semi" color={forest}>
                {search ? `${filtered.length} available` : "All spaces"}
              </T>
            </View>
            <Link
              icon={covered ? "check" : "sliders-horizontal"}
              label={covered ? "Show all" : "Covered only"}
              on={() => setCovered(!covered)}
            />
          </Row>
          {filtered.map((s) => (
            <SiteRow box key={s.name} site={s} on={() => openSite(s)} />
          ))}
          {!filtered.length && (
            <View style={u.soft}>
              <T weight="semi">No spaces found</T>
              <T color={muted}>Try a different time or search Marathahalli.</T>
              <Link label="Change search" on={explore} />
            </View>
          )}
        </>
      );
      footer = <Link label="Back home" on={() => go("Home")} />;
      break;
    case "details":
      content = (
        <>
          <Heading sub={`${sub(site)} parking`}>{site.name}</Heading>
          <Panel
            tag="PARKING RATE"
            title={`${money(site.rate)} / hour`}
            sub={`Staffed entry${chosen ? ` · ${chosen.free} available` : ""}`}
          />
          {timing}
          <Text style={u.section}>Before you arrive</Text>
          <T color={muted}>
            Show your pass at the gate. Your entry PIN appears 15 minutes before arrival.
          </T>
          <Row>
            <Link
              icon={saved ? "heart-minus" : "heart"}
              label={saved ? "Remove from saved" : "Save parking"}
              on={() =>
                update({
                  saved: saved
                    ? prefs.saved.filter((n) => n !== site.name)
                    : [...prefs.saved, site.name],
                })
              }
            />
          </Row>
        </>
      );
      footer = (
        <>
          {action(minutes ? "Review parking time" : "Choose duration", () => go("duration"))}
          <Link label="View saved parking" on={() => go("Saved")} />
        </>
      );
      break;
    case "duration":
      content = (
        <>
          <Heading
            small
            sub={
              (pickTime ? "Marathahalli" : site.name) +
              " · " +
              time(arrival, true).split(" · ")[0] +
              ", IST"
            }
          >
            How long will you park?
          </Heading>
          <Row style={[u.split, { marginBottom: 18 }]}>
            <T weight="bold" size={16}>
              Arrival
            </T>
            <Tap
              style={[u.row, { backgroundColor: fog, padding: 13, borderRadius: 13 }]}
              on={() => go("arrival")}
            >
              <T weight="semi" size={16}>
                {delay ? time(arrival) : `Now · ${time(arrival)}`}
              </T>
              <Icon name="clock-3" size={17} />
            </Tap>
          </Row>
          <View style={[u.soft, { gap: 15 }]}>
            <T color={muted} size={14}>
              Duration
            </T>
            <Row style={u.split}>
              <Round
                name="minus"
                label="Remove 30 minutes"
                disabled={minutes <= 30}
                on={() => choose(minutes - 30)}
              />
              <Row>
                <View
                  style={{
                    width: 88,
                    paddingVertical: 6,
                    backgroundColor: "white",
                    borderRadius: 12,
                    alignItems: "center",
                  }}
                >
                  <T weight="bold" size={32}>
                    {minutes ? minutes / 60 : "–"}
                  </T>
                </View>
                <T weight="medium">{minutes === 60 ? "hour" : "hours"}</T>
              </Row>
              <Round
                name="plus"
                label="Add 30 minutes"
                disabled={minutes >= 1440}
                on={() => choose(minutes + 30)}
              />
            </Row>
            <Choice
              options={["1 hr", "2 hr", "3 hr", "4 hr"]}
              value={duration(minutes)}
              on={(v) => choose(Number.parseInt(v, 10) * 60)}
            />
            <T size={13} color={muted} style={{ textAlign: "center" }}>
              Choose 30 minutes to 24 hours.
            </T>
          </View>
          {minutes > 0 && (
            <View style={{ marginTop: 17 }}>
              <Pair label="Departure" value={time(leave, true)} />
              {!pickTime && quote && (
                <Receipt minutes={minutes} total={quote.total} fee={quote.serviceFee} />
              )}
            </View>
          )}
        </>
      );
      footer = action(
        pickTime ? "Search spaces" : !session ? "Sign in to continue" : "Review booking",
        pickTime ? list : review,
        !minutes,
      );
      break;
    case "arrival":
      content = (
        <>
          <Heading sub="All times are in India Standard Time.">When will you arrive?</Heading>
          {[0, 30, 60, 90, 120, 180].map((m) => (
            <Tile
              key={m}
              icon="clock-3"
              title={m ? `In ${duration(m)}` : "Now"}
              sub={time(new Date(now + m * 60000).toISOString(), true)}
              trailing={m === delay ? <Icon name="check" color={forest} /> : undefined}
              on={() => {
                setDelay(m);
                setSearch(undefined);
                back();
              }}
            />
          ))}
        </>
      );
      break;
    case "checkout":
      if (search && chosen) {
        const { start, minutes: m } = search;
        const end = new Date(Date.parse(start) + m * 60000).toISOString();
        content = (
          <>
            <Heading sub={`${site.name} · ${time(start, true).split(" · ")[0]}`}>
              Review & pay
            </Heading>
            <Tile
              icon="clock-3"
              title={`${duration(m)} · Edit time`}
              sub={windowLabel(start, end)}
              on={back}
            />
            {session?.cloud ? (
              <View style={u.stack}>
                <T weight="semi">Vehicle number</T>
                {plateField}
              </View>
            ) : (
              vehicle
            )}
            <Text style={u.section}>Price breakdown</Text>
            <Receipt minutes={m} total={chosen.quote.total} fee={chosen.quote.serviceFee} />
            <Text style={u.section}>Payment</Text>
            <T color={muted}>UPI preview only. No money will be collected.</T>
          </>
        );
        footer = action(
          `Simulate ${money(chosen.quote.total)} payment`,
          reserve,
          !!session?.cloud && plate.length !== 4,
        );
      } else {
        content = <Heading>Choose your time again</Heading>;
        footer = action("Edit time", back);
      }
      break;
    case "Trips": {
      const items =
        filter === "Upcoming"
          ? current
          : history.filter((t) =>
              filter === "Cancelled" ? t.status === "cancelled" : t.status !== "cancelled",
            );
      content = (
        <>
          <Heading>My trips</Heading>
          {!session ? (
            guest
          ) : (
            <>
              <Choice options={["Upcoming", "Past", "Cancelled"]} value={filter} on={setFilter} />
              <View style={{ marginTop: 26 }}>
                {!items.length ? (
                  <View style={u.soft}>
                    <T weight="semi">
                      {filter === "Upcoming"
                        ? "No upcoming trips"
                        : filter === "Past"
                          ? "No past trips"
                          : "No cancellations"}
                    </T>
                    <T color={muted}>Your bookings will appear here.</T>
                  </View>
                ) : (
                  items.map((t) =>
                    isLive(t) ? (
                      <Ticket key={t.id} trip={t} on={() => openTrip(t)} />
                    ) : (
                      <Tile
                        key={t.id}
                        icon="receipt-text"
                        title={t.name}
                        sub={`${time(t.start, true)} · ${t.status.replace("_", " ")}`}
                        on={() => openTrip(t)}
                      />
                    ),
                  )
                )}
              </View>
              <Row>
                <Link label="Find parking" on={explore} />
              </Row>
            </>
          )}
        </>
      );
      break;
    }
    case "pass": {
      if (!trip) {
        content = <Heading>This pass is unavailable</Heading>;
        footer = action("My trips", () => go("Trips"));
        break;
      }
      const m = Math.round((Date.parse(trip.end) - Date.parse(trip.start)) / 60000);
      const remaining = Math.ceil((Date.parse(trip.end) - now) / 60000);
      const vehicleLabel = `${trip.car} · •• ${trip.plate.slice(-4)}`;
      if (trip.status === "confirmed") {
        const valid = foreground && !trip.blocked && trip.ready && remaining > 0 && trip.pin;
        content = (
          <>
            <Row style={{ marginTop: 12 }}>
              <View
                style={{
                  backgroundColor: "#EAF7DF",
                  borderRadius: 16,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <T weight="semi" size={12} color={forest}>
                  Confirmed
                </T>
              </View>
            </Row>
            <Heading sub={`Bay ${trip.bay} · ${windowLabel(trip.start, trip.end)}`}>
              {trip.name}
            </Heading>
            <View style={u.panel}>
              <T weight="semi" color="#CCF974" size={12} style={{ letterSpacing: 1 }}>
                {valid ? "SHOW STAFF YOUR ENTRY PIN" : "ENTRY PIN"}
              </T>
              {valid ? (
                <Digits value={trip.pin ?? ""} />
              ) : (
                <T color="white" size={17}>
                  {trip.blocked
                    ? "Entry locked. Ask gate staff for help."
                    : !foreground
                      ? "Pass hidden"
                      : problem
                        ? "Reconnect to refresh your pass."
                        : remaining <= 0
                          ? "Entry window closed."
                          : "Available from " +
                            time(new Date(Date.parse(trip.start) - 900000).toISOString(), true)}
                </T>
              )}
              <T color="white" size={14}>
                {vehicleLabel}
              </T>
            </View>
            <Tile
              icon="navigation"
              title="Gate entry"
              sub="View arrival instructions"
              on={() => go("gate")}
            />
            <Tile icon="life-buoy" title="Trouble getting in?" on={() => go("help")} />
          </>
        );
        footer = (
          <>
            {action("View arrival instructions", () => go("gate"))}
            <Link label="Cancel booking" on={() => go("cancel")} />
          </>
        );
      } else if (trip.status === "parked") {
        header = "Parked";
        content = (
          <>
            <Heading>{trip.name}</Heading>
            <Panel
              tag={`PARKED / BAY ${trip.bay}`}
              title={remaining > 0 ? `${duration(remaining)} left` : "Parking time has ended"}
              sub={`Ends at ${time(trip.end, true)}`}
            />
            <Tile icon="car-front" title={vehicleLabel} sub={windowLabel(trip.start, trip.end)} />
            <Tile icon="life-buoy" title="Get help" on={() => go("help")} />
          </>
        );
        footer = action("I’ve left the space", () => go("exit"));
      } else {
        header = "My trips";
        const completed = trip.status === "completed";
        content = (
          <>
            <Heading sub={`${trip.name} · ${time(trip.start, true)}`}>
              {completed
                ? "Parking receipt"
                : trip.status === "cancelled"
                  ? "Booking cancelled"
                  : "Entry missed"}
            </Heading>
            <Panel
              tag={completed ? "SIMULATED PAYMENT" : "ORIGINAL QUOTE"}
              title={money(trip.total)}
              sub={vehicleLabel}
            />
            <View style={{ marginTop: 18 }}>
              <Pair label="Parking time" value={windowLabel(trip.start, trip.end)} />
              <Receipt minutes={m} fee={trip.fee} total={trip.total} />
            </View>
            <T size={14} color={muted} style={{ marginTop: 14 }}>
              Demo only. No money was collected.
            </T>
          </>
        );
        footer = (
          <>
            {action("Back home", () => go("Home"))}
            <Link label="My trips" on={() => go("Trips")} />
          </>
        );
      }
      break;
    }
    case "gate":
      content = (
        <>
          <Heading sub={`${trip?.name} · Bay ${trip?.bay}`}>At the gate</Heading>
          <View style={u.soft}>
            <T weight="semi" size={18}>
              1. Stop at staffed entry
            </T>
            <T color={muted}>
              Have your pass ready. Check that the vehicle and arrival time match your booking.
            </T>
          </View>
          <Text style={u.section}>2. Show staff the four-digit PIN</Text>
          <T color={muted}>
            Staff will confirm your entry. Your pass will update automatically once you’re checked
            in.
          </T>
        </>
      );
      footer = action("Show my pass", back);
      break;
    case "cancel":
    case "exit": {
      const cancel = page === "cancel";
      content = (
        <>
          <Heading
            sub={
              cancel
                ? "The space will become available to other drivers."
                : "Only end your stay once your vehicle is out of the bay."
            }
          >
            {cancel ? "Release this bay?" : "Have you left?"}
          </Heading>
          <Panel
            tag={`BAY ${trip?.bay}`}
            title={trip?.name ?? "Parking"}
            sub={trip && windowLabel(trip.start, trip.end)}
          />
          <Pair label="Simulated payment" value={money(trip?.total ?? 0)} />
        </>
      );
      footer = (
        <>
          {action(cancel ? "Cancel booking" : "Confirm I’ve left", () =>
            act(cancel ? "cancel" : "exit"),
          )}
          <Link label={cancel ? "Keep my booking" : "Keep parking"} on={back} />
        </>
      );
      break;
    }
    case "Saved": {
      const spots = catalog.filter((s) => prefs.saved.includes(s.name));
      content = (
        <>
          <Heading sub="Your favourite spots in one place.">Saved parking</Heading>
          {spots.length ? (
            spots.map((s) => <SiteRow box key={s.name} site={s} on={() => openSite(s)} />)
          ) : (
            <View style={u.soft}>
              <T weight="semi">No saved parking yet</T>
              <T color={muted}>Open a space and tap Save parking to keep it here.</T>
            </View>
          )}
          <Row style={[u.split, { marginTop: 20 }]}>
            <T size={19} weight="semi">
              Recent searches
            </T>
            {!!prefs.recent.length && <Link label="Clear" on={() => update({ recent: [] })} />}
          </Row>
          {prefs.recent.length ? (
            prefs.recent.map((q) => (
              <Tile
                key={q}
                icon="history"
                title={q}
                sub="Bengaluru"
                on={() => {
                  setSearch(undefined);
                  setQuery(q);
                  setCovered(false);
                  go("results");
                }}
              />
            ))
          ) : (
            <T color={muted} style={{ marginTop: 12 }}>
              No recent searches
            </T>
          )}
          <Row>
            <Link label="Find more spaces" on={explore} />
          </Row>
        </>
      );
      break;
    }
    case "Profile":
      content = (
        <>
          <Heading>My profile</Heading>
          {session ? (
            <>
              <Row style={{ gap: 16, marginVertical: 15 }}>
                <View
                  style={[
                    u.circle,
                    { width: 68, height: 68, borderRadius: 34, backgroundColor: ink },
                  ]}
                >
                  <T weight="bold" size={25} color={lime}>
                    {who?.charAt(0).toUpperCase()}
                  </T>
                </View>
                <View style={u.spacer}>
                  <T weight="bold" size={21}>
                    {who}
                  </T>
                  <T color={muted} size={14}>
                    {session.cloud ? "ParqNest account" : "Demo driver"}
                  </T>
                </View>
                <Round name="pencil" label="Edit profile" on={editProfile} />
              </Row>
              <Tile icon="user-round" title="Personal details" on={editProfile} />
              <Tile icon="car-front" title="My vehicles" sub={car} on={() => go("vehicles")} />
              <Tile icon="receipt-text" title="Payments & refunds" on={() => go("payments")} />
              <Tile icon="bell" title="Notification settings" on={() => go("prefs")} />
            </>
          ) : (
            guest
          )}
          <Tile icon="shield-check" title="Privacy & security" on={() => go("terms")} />
          <Tile icon="life-buoy" title="Help & support" on={() => go("help")} />
        </>
      );
      break;
    case "edit":
      content = (
        <>
          <Heading
            sub={
              session?.cloud
                ? "Your display name applies to this session."
                : "Customise how we greet you on this device."
            }
          >
            Personal details
          </Heading>
          <View style={u.stack}>
            <T weight="semi">Display name</T>
            {field(nickname, setNickname, session?.cloud ? "Driver" : (people[index] ?? "Driver"))}
          </View>
          <Tile
            icon="shield-check"
            title={session?.cloud ? "Email account" : "Demo driver"}
            sub={session?.cloud ? email : people[index]}
          />
        </>
      );
      footer = (
        <>
          {action("Save changes", () => {
            back();
            update({ nickname: nickname.trim().slice(0, 24) });
          })}
          <Link label="Sign out" icon="log-out" danger on={() => go("signout")} />
        </>
      );
      break;
    case "signout":
      content = (
        <Heading sub="Your bookings will still be available when you sign in again.">
          Sign out of ParqNest?
        </Heading>
      );
      footer = (
        <>
          {action("Sign out", () =>
            run(async () => {
              try {
                await api.logout();
                reset();
              } catch {
                reset("Signed out on this device. Couldn’t confirm server sign-out.");
              }
            }),
          )}
          <Link label="Stay signed in" on={back} />
        </>
      );
      break;
    case "vehicles":
      content = (
        <>
          <Heading sub="Your vehicle for new bookings.">My vehicles</Heading>
          {session?.cloud ? (
            <>
              <T style={{ marginBottom: 10 }}>Last four digits of vehicle number</T>
              {plateField}
            </>
          ) : (
            <Tile
              icon="car-front"
              title={car ?? "Car"}
              sub={`Default vehicle · •• ${showPlate}`}
              trailing={<Icon name="check" color={forest} />}
            />
          )}
        </>
      );
      footer = action("Done", back, !!session?.cloud && plate.length !== 4);
      break;
    case "payments":
      content = (
        <>
          <Heading sub="Demo payments only. No money was collected.">Payments & refunds</Heading>
          {trips.length ? (
            trips.map((t) => (
              <Tile
                key={t.id}
                icon="receipt-text"
                title={t.name}
                sub={`${money(t.total)} · ${time(t.start, true)} · ${t.status.replace("_", " ")}`}
                on={() => openTrip(t)}
              />
            ))
          ) : (
            <T color={muted}>No transactions yet.</T>
          )}
        </>
      );
      break;
    case "prefs":
      content = (
        <>
          <Heading sub="Show booking updates in your ParqNest inbox.">
            Notification settings
          </Heading>
          <Choice
            options={["On", "Off"]}
            value={prefs.updates ? "On" : "Off"}
            on={(v) => update({ updates: v === "On" })}
          />
        </>
      );
      footer = action("Done", back);
      break;
    case "inbox":
      content = (
        <>
          <Heading>Notifications</Heading>
          {!session ? (
            guest
          ) : (
            <>
              {prefs.updates && trips.length ? (
                trips
                  .slice(0, 8)
                  .map((t) => (
                    <Tile
                      key={t.id}
                      icon="ticket"
                      title={`${t.name} · ${t.status.replace("_", " ")}`}
                      sub={time(t.start, true)}
                      on={() => openTrip(t)}
                    />
                  ))
              ) : (
                <T color={muted}>
                  {prefs.updates ? "No booking updates yet." : "Booking updates are off."}
                </T>
              )}
              <Tile icon="settings-2" title="Notification settings" on={() => go("prefs")} />
            </>
          )}
        </>
      );
      break;
    case "terms":
      content = (
        <>
          <Heading>Privacy & security</Heading>
          <Tile
            icon="shield-check"
            title="Keep your codes private"
            sub="Only enter your six-digit sign-in code in the app. Show your four-digit parking PIN only to gate staff."
          />
          <Tile
            icon="user-round"
            title="Your data"
            sub="Demo preferences are stored on this device. Email accounts use Supabase for authentication and bookings. Sign-in tokens stay in memory."
          />
          <Tile
            icon="credit-card"
            title="Pilot bookings"
            sub="These spaces and payments are for testing. They do not reserve real parking or charge your account."
          />
        </>
      );
      footer = action("Done", back);
      break;
    case "help":
      content = (
        <>
          <Heading>Help & support</Heading>
          <Tile
            icon="ticket"
            title="I can’t access my space"
            sub="Check the time on your pass. If your PIN is locked, speak to the gate attendant."
          />
          <Tile
            icon="credit-card"
            title="Payment or refund"
            sub="Payments are simulated. To release a space before check-in, open your pass and choose Cancel booking."
          />
          <Tile
            icon="shield-check"
            title="Sign-in trouble"
            sub="For demo profiles, use a fresh code from the project terminal. For an email account, confirm your email before signing in."
          />
        </>
      );
      footer = action("Done", back);
      break;
  }
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={u.spacer}>
      <View
        style={{ flex: 1, width: "100%", maxWidth: 520, alignSelf: "center" }}
        pointerEvents={busy ? "none" : "auto"}
      >
        {!!header && (
          <Row style={{ minHeight: 68, paddingHorizontal: 22 }}>
            <Round name="arrow-left" label="Back" on={back} />
            <T weight="semi" size={16} style={{ flex: 1, textAlign: "center" }}>
              {header}
            </T>
            <View style={{ width: 44 }} />
          </Row>
        )}
        <ScrollView
          key={page}
          ref={scroll}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 22,
            paddingBottom: isTab(page) ? 20 : 0,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {!!(problem || notice) && (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={[u.soft, { backgroundColor: problem ? "#FCEFEA" : fog, marginVertical: 8 }]}
            >
              <T color={problem ? "#953429" : forest}>{problem || notice}</T>
            </View>
          )}
          {content}
          {footer && (
            <View style={{ marginTop: "auto", paddingTop: 22, paddingBottom: 18, gap: 6 }}>
              {footer}
            </View>
          )}
        </ScrollView>
        {isTab(page) && (
          <Row style={{ borderTopColor: "#E7ECE8", borderTopWidth: 1, gap: 0, paddingVertical: 9 }}>
            {tabs.map((tab, i) => (
              <Tap
                key={tab}
                label={tab}
                selected={tab === page}
                on={() => go(tab)}
                style={{ alignItems: "center", flex: 1, gap: 3 }}
              >
                <View
                  style={[
                    u.circle,
                    { backgroundColor: tab === page ? lime : "white", height: 33, width: 56 },
                  ]}
                >
                  <Icon name={glyphs[i]} color={tab === page ? ink : muted} size={20} />
                </View>
                <T
                  size={12}
                  weight={tab === page ? "semi" : "regular"}
                  color={tab === page ? ink : muted}
                >
                  {tab}
                </T>
              </Tap>
            ))}
          </Row>
        )}
        {busy && (
          <ActivityIndicator color={forest} style={{ position: "absolute", top: 14, right: 18 }} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
