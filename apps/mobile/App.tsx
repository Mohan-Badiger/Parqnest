import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
export default function App() {
  const [ready, error] = useFonts({ DMSans_600SemiBold });
  const [minutes, setMinutes] = useState<number | null>(null);
  if (!ready && !error) return null;
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.main}>
        <StatusBar style="dark" />
        <Text style={styles.name}>ParqNest</Text>
        <Text>Marathahalli, Bengaluru · Local preview</Text>
        <View style={styles.card}>
          <Text style={styles.caption}>BRIDGE SQUARE</Text>
          <Text style={styles.price}>
            {minutes === null ? "Choose a duration" : "₹" + ((minutes * 40) / 60 + 4) + " total"}
          </Text>
          <Text style={{ color: "white" }}>₹40 per hour · ₹4 service fee</Text>
        </View>
        <View style={styles.row}>
          {[30, 60, 90, 120].map((m) => (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityState={{ selected: m === minutes }}
              style={[styles.btn, minutes === m && { backgroundColor: "#b2eb09" }]}
              onPress={() => setMinutes(m)}
            >
              <Text>{m} min</Text>
            </Pressable>
          ))}
        </View>
        <Text>Sample calculation only. No reservation is made.</Text>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  main: { flex: 1, padding: 20, gap: 18, backgroundColor: "#fff" },
  name: { fontFamily: "DMSans_600SemiBold", fontSize: 32, color: "#0d2219" },
  card: { backgroundColor: "#0d2219", borderRadius: 22, padding: 22, gap: 15 },
  caption: { color: "#b2eb09", letterSpacing: 1.4 },
  price: { fontSize: 26, fontFamily: "DMSans_600SemiBold", color: "white" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  btn: { padding: 14, backgroundColor: "#f2f5f1", borderRadius: 14 },
});
