import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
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

const base =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android" ? "http://10.0.2.2:4000" : "http://127.0.0.1:4000");
const names = ["Mohan", "Priya"];
const tabs = ["Find parking", "My trips", "Profile"] as const;
type Tab = (typeof tabs)[number];
const ink = "#0d2219",
  lime = "#b2eb09",
  mist = "#f3f6f1",
  bold = "DMSans_600SemiBold";
const digits = ["first", "second", "third", "fourth", "fifth", "sixth"];
function Button({
  label,
  onPress,
  selected = false,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        selected && { backgroundColor: ink },
        primary && { backgroundColor: lime, minHeight: 54 },
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={[s.label, selected && { color: "white" }]}>{label}</Text>
    </Pressable>
  );
}
function Code({ value, change }: { value: string; change?: (v: string) => void }) {
  return (
    <View style={s.row}>
      {digits.slice(0, change ? 6 : 4).map((id, i) => (
        <Text
          key={id}
          style={[s.digit, change && value.length === i ? { borderColor: ink } : null]}
        >
          {value[i]}
        </Text>
      ))}
      {change && (
        <TextInput
          accessibilityLabel="Six-digit code"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          onChangeText={(t) => change(t.replace(/\D/g, "").slice(0, 6))}
          value={value}
          style={[StyleSheet.absoluteFill, { opacity: 0.02 }]}
        />
      )}
    </View>
  );
}
function Receipt({ total, fee }: { total: number; fee: number }) {
  return (
    <View style={s.stack}>
      <Text style={s.copy}>
        Parking {money(total - fee)} · Service fee {money(fee)}
      </Text>
      <Text style={s.heading}>Total {money(total)}</Text>
    </View>
  );
}
export default function App() {
  const [ready, fontError] = useFonts({ DMSans_600SemiBold, DMSans_400Regular });
  const [session, setSession] = useState<Session>();
  const [index, setIndex] = useState(0);
  const [code, setCode] = useState("");
  const [tab, setTab] = useState<Tab>("Find parking");
  const [minutes, setMinutes] = useState(0);
  const [delay, setDelay] = useState(0);
  const [covered, setCovered] = useState(false);
  const [search, setSearch] = useState<Search>();
  const [place, setPlace] = useState<Space>();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [chosen, setChosen] = useState("");
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const running = useRef(false);
  const revision = useRef(0);
  const api = client(base, session);
  const active = trips.find((t) => t.id === chosen);
  const spaces = search?.spaces.filter((p) => !covered || p.covered) ?? [];
  useEffect(() => {
    if (!session || tab !== "My trips") return;
    let stale = false;
    let polling = false;
    const tick = setInterval(async () => {
      if (running.current || polling) return;
      const version = revision.current;
      polling = true;
      try {
        const rows = await client(base, session).trips();
        if (!stale && !running.current && revision.current === version) {
          setTrips(rows);
          setError((prev) => (prev.startsWith("Cannot reach the API") ? "" : prev));
        }
      } catch (err) {
        if (!stale && !running.current && revision.current === version) {
          setTrips([]);
          if (friendlyError(err).includes("Session expired")) {
            setSession(undefined);
            setChosen("");
            setTab("Find parking");
            setPlace(undefined);
            setSearch(undefined);
            setEdit(false);
          }
          setError(friendlyError(err));
        }
      }
      polling = false;
    }, 5000);
    return () => {
      stale = true;
      clearInterval(tick);
    };
  }, [session, tab]);
  function top() {
    Keyboard.dismiss();
    requestAnimationFrame(() => scroll.current?.scrollTo({ y: 0, animated: false }));
  }
  function navigate(next: Tab) {
    setTab(next);
    setError("");
    setChosen("");
    setEdit(false);
    setSearch(undefined);
    setPlace(undefined);
    top();
  }
  function clear() {
    setSession(undefined);
    setCode("");
    setTrips([]);
    setMinutes(0);
    setDelay(0);
    setCovered(false);
    navigate("Find parking");
  }
  async function run(task: () => Promise<void>) {
    if (running.current) return;
    revision.current++;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      const message = friendlyError(e);
      if (message.includes("Session expired")) clear();
      setError(message);
      top();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  function selectTab(t: Tab) {
    navigate(t);
    if (t === "My trips") void refresh();
  }
  function refresh() {
    return run(async () => {
      setTrips(await api.trips());
    });
  }
  function finish(trip: Trip) {
    const action = trip.status === "parked" ? "exit" : "cancel";
    Alert.alert(
      action === "exit" ? "Have you left the bay?" : "Cancel your reservation?",
      action === "exit" ? "This releases your bay." : "Your demo payment will be refunded.",
      [
        { text: "Go back", style: "cancel" },
        {
          text: "Confirm",
          onPress: () =>
            void run(async () => {
              const result = await api.act(trip.id, action);
              setTrips((old) =>
                old.map((t) =>
                  t.id === trip.id
                    ? { ...t, status: result.status as Trip["status"], pin: undefined }
                    : t,
                ),
              );
              top();
            }),
        },
      ],
    );
  }
  if (!ready && !fontError) return null;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.main}>
        <StatusBar style="dark" />
        <View style={s.header}>
          <Image
            source={require("../../design/brand/logos/02-secondary-logo.png")}
            style={{ width: 121, height: 36 }}
            resizeMode="contain"
          />
          <Text style={s.kicker}>LOCAL DEMO</Text>
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
        >
          {error ? (
            <Text accessibilityRole="alert" style={[s.copy, { color: "#962b19" }]}>
              {error}
            </Text>
          ) : null}
          {busy && (
            <Text accessibilityLiveRegion="polite" style={s.copy}>
              Updating…
            </Text>
          )}
          {!session ? (
            <>
              <Text style={s.kicker}>BENGALURU / DRIVER</Text>
              <Text style={s.title}>Parking made simple.</Text>
              <View style={s.card}>
                <Text style={s.heading}>Enter your code</Text>
                <View style={s.row}>
                  {names.map((n, i) => (
                    <Button
                      key={n}
                      label={n}
                      onPress={() => {
                        setIndex(i);
                        setCode("");
                      }}
                      selected={index === i}
                    />
                  ))}
                </View>
                <Text style={s.copy}>Choose a demo driver and enter the six-digit code.</Text>
                <Code value={code} change={setCode} />
                <Text style={s.copy}>
                  Run npm.cmd run code -- {index ? "priya" : "mohan"} in the project terminal. Valid
                  once for five minutes.
                </Text>
                <Button
                  label="Continue   →"
                  primary
                  disabled={busy || code.length !== 6}
                  onPress={() =>
                    run(async () => {
                      setSession(await api.login("driver", index, code));
                      setCode("");
                      top();
                    })
                  }
                />
                <Text style={s.copy}>Test accounts only. No SMS or real charges.</Text>
              </View>
            </>
          ) : tab === "Profile" ? (
            <>
              <Text style={s.title}>{names[session.index]}</Text>
              <View style={s.card}>
                <Text style={s.kicker}>YOUR VEHICLE</Text>
                <Text style={s.heading}>
                  {session.index ? "White City  •• 1253" : "Silver Swift  •• 4821"}
                </Text>
                <Button label="Personal details" onPress={() => setEdit(!edit)} />
                {edit && (
                  <>
                    <Text style={s.copy}>Local driver account · {names[session.index]}</Text>
                    <Button
                      label="Sign out"
                      onPress={() =>
                        run(async () => {
                          try {
                            await api.logout();
                          } finally {
                            clear();
                          }
                        })
                      }
                    />
                  </>
                )}
              </View>
            </>
          ) : tab === "My trips" ? (
            <>
              <View style={s.row}>
                <Text style={[s.title, { flex: 2 }]}>{active ? "Trip details" : "My trips"}</Text>
                <Button label="Refresh" disabled={busy} onPress={refresh} />
              </View>
              {active ? (
                <View style={s.card}>
                  <Text style={s.kicker}>
                    BAY {active.bay} /{" "}
                    {active.status === "no_show"
                      ? "EXPIRED"
                      : active.status === "cancelled"
                        ? "REFUNDED"
                        : active.status.toUpperCase()}
                  </Text>
                  <Text style={s.heading}>{active.name}</Text>
                  <Text style={s.copy}>{windowLabel(active.start, active.end)} IST</Text>
                  <Text style={s.label}>
                    {active.car} •• {active.plate}
                  </Text>
                  {active.status === "confirmed" &&
                    (active.blocked ? (
                      <Text style={s.copy}>PIN locked. Contact gate staff.</Text>
                    ) : active.pin ? (
                      <View style={s.dark}>
                        <Text style={[s.kicker, { color: lime }]}>SHOW STAFF YOUR ENTRY PIN</Text>
                        <Code value={active.pin} />
                        <Text style={[s.copy, { color: "white" }]}>
                          Refresh after staff admits you.
                        </Text>
                      </View>
                    ) : (
                      <Text style={s.copy}>
                        Refresh during the entry window, from 15 minutes before arrival until the
                        scheduled end.
                      </Text>
                    ))}
                  <Receipt total={active.total} fee={active.fee} />
                  {(active.status === "confirmed" || active.status === "parked") && (
                    <Button
                      primary={active.status === "parked"}
                      disabled={busy}
                      label={active.status === "parked" ? "End parking" : "Cancel reservation"}
                      onPress={() => finish(active)}
                    />
                  )}
                  <Button label="All trips" onPress={() => selectTab("My trips")} />
                </View>
              ) : trips.length ? (
                trips.map((t) => (
                  <Pressable
                    accessibilityRole="button"
                    key={t.id}
                    style={s.card}
                    onPress={() => {
                      setChosen(t.id);
                      top();
                    }}
                  >
                    <Text style={s.kicker}>
                      {t.bay} / {t.status.toUpperCase()}
                    </Text>
                    <Text style={s.heading}>{t.name} ›</Text>
                    <Text style={s.copy}>{windowLabel(t.start, t.end)}</Text>
                  </Pressable>
                ))
              ) : (
                !busy &&
                !error && (
                  <Text style={s.copy}>No trips yet. Find a space to get your parking pass.</Text>
                )
              )}
            </>
          ) : search ? (
            place ? (
              <>
                <Text style={s.kicker}>REVIEW & PAY</Text>
                <Text style={s.title}>{place.name}</Text>
                <View style={s.card}>
                  <Text style={s.label}>
                    {duration(search.minutes)} from {time(search.start, true)} IST
                  </Text>
                  <Text style={s.copy}>
                    {session.index ? "White City  •• 1253" : "Silver Swift  •• 4821"}
                  </Text>
                  <Receipt total={place.quote.total} fee={place.quote.serviceFee} />
                  <Button
                    label={"Simulate " + money(place.quote.total) + " payment"}
                    primary
                    disabled={busy}
                    onPress={() =>
                      run(async () => {
                        const trip = await api.reserve(search, place);
                        setTrips((old) => [trip, ...old.filter((t) => t.id !== trip.id)]);
                        navigate("My trips");
                        setChosen(trip.id);
                        setMinutes(0);
                        setDelay(0);
                        setCovered(false);
                      })
                    }
                  />
                  <Text style={s.copy}>This reserves a demo bay. No real charge.</Text>
                  <Button
                    label="Back to spaces"
                    disabled={busy}
                    onPress={() => {
                      setPlace(undefined);
                      setError("");
                    }}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={s.kicker}>MARATHAHALLI / {duration(minutes).toUpperCase()}</Text>
                <Text style={s.title}>Available parking</Text>
                <Text style={s.copy}>Arriving {time(search.start, true)} IST</Text>
                <Button label="Change search" onPress={() => navigate("Find parking")} />
                {!spaces.length && (
                  <Text style={s.copy}>No matching spaces. Try a different arrival time.</Text>
                )}
                {spaces.map((p) => (
                  <Pressable
                    key={p.id}
                    style={s.card}
                    accessibilityRole="button"
                    onPress={() => {
                      setPlace(p);
                      top();
                    }}
                  >
                    <Text style={s.kicker}>
                      {p.walk} M WALK / {p.covered ? "COVERED" : "OPEN AIR"} / {p.free} FREE
                    </Text>
                    <Text style={s.heading}>{p.name}</Text>
                    <Text style={s.label}>
                      {money(p.rate)}/hr · {money(p.quote.total)} total →
                    </Text>
                  </Pressable>
                ))}
              </>
            )
          ) : (
            <>
              <Text style={s.kicker}>MARATHAHALLI / BENGALURU</Text>
              <Text style={s.title}>Find your space.</Text>
              <View style={s.dark}>
                <Text style={[s.kicker, { color: lime }]}>PARKING DURATION</Text>
                <Text style={[s.heading, { color: "white" }]}>
                  {minutes ? duration(minutes) : "Choose how long"}
                </Text>
                <View style={s.row}>
                  {[30, 60, 120, 180].map((m) => (
                    <Button
                      label={duration(m)}
                      key={m}
                      primary={minutes === m}
                      onPress={() => setMinutes(m)}
                    />
                  ))}
                </View>
                <View style={s.row}>
                  <Button
                    label="− 30 min"
                    disabled={minutes <= 30}
                    onPress={() => setMinutes(minutes - 30)}
                  />
                  <Button
                    label="+ 30 min"
                    disabled={minutes >= 1440}
                    onPress={() => setMinutes(minutes + 30)}
                  />
                </View>
              </View>
              <View style={s.card}>
                <Text style={s.label}>Arrival</Text>
                <View style={s.row}>
                  {[0, 30, 60, 120].map((d) => (
                    <Button
                      key={d}
                      selected={delay === d}
                      label={d ? "+" + duration(d) : "Now"}
                      onPress={() => setDelay(d)}
                    />
                  ))}
                </View>
                <Text style={s.label}>Parking type</Text>
                <View style={s.row}>
                  <Button
                    label="All spaces"
                    selected={!covered}
                    onPress={() => setCovered(false)}
                  />
                  <Button
                    label="Covered only"
                    selected={covered}
                    onPress={() => setCovered(true)}
                  />
                </View>
                <Button
                  primary
                  label="Find parking   →"
                  disabled={busy || !minutes}
                  onPress={() =>
                    run(async () => {
                      setSearch(await api.search(minutes, delay));
                      top();
                    })
                  }
                />
              </View>
            </>
          )}
        </ScrollView>
        {session && (
          <View style={[s.header, { gap: 4, paddingHorizontal: 12 }]}>
            {tabs.map((t) => (
              <Button
                key={t}
                label={t}
                selected={t === tab}
                disabled={busy}
                onPress={() => selectTab(t)}
              />
            ))}
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
const s = StyleSheet.create({
  main: { flex: 1, backgroundColor: "white" },
  header: {
    backgroundColor: "white",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  content: {
    backgroundColor: mist,
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingVertical: 26,
    gap: 16,
  },
  card: {
    borderWidth: 1,
    borderColor: "#dce5dc",
    backgroundColor: "white",
    borderRadius: 24,
    padding: 18,
    gap: 16,
  },
  dark: { backgroundColor: ink, padding: 18, gap: 16, borderRadius: 22 },
  row: { flexDirection: "row", gap: 6, alignItems: "center" },
  stack: { gap: 7 },
  button: {
    backgroundColor: mist,
    paddingHorizontal: 5,
    paddingVertical: 11,
    minHeight: 46,
    flexGrow: 1,
    flexBasis: "auto",
    flexShrink: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  label: { fontFamily: bold, fontSize: 14, color: ink, textAlign: "center" },
  title: { fontFamily: bold, fontSize: 31, letterSpacing: -1.4, color: ink },
  heading: { fontFamily: bold, fontSize: 23, letterSpacing: -0.7, color: ink },
  kicker: { fontFamily: bold, fontSize: 11, letterSpacing: 1.4, color: "#29503e" },
  copy: { fontFamily: "DMSans_400Regular", fontSize: 15, lineHeight: 22, color: "#526758" },
  digit: {
    flex: 1,
    borderRadius: 13,
    textAlign: "center",
    fontFamily: bold,
    fontSize: 22,
    lineHeight: 50,
    color: ink,
    backgroundColor: mist,
    borderWidth: 1,
    borderColor: "#dce5dc",
  },
});
