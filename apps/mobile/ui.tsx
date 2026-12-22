import type { ReactNode } from "react";
import {
  Image,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextStyle,
  View,
  type ViewStyle,
} from "react-native";
import { art, type Glyph } from "./art";

export const ink = "#0D2219",
  forest = "#08633F",
  fog = "#F3F6F3",
  muted = "#52655B",
  lime = "#B2EB09",
  line = "#E7ECE8",
  dark = "#102C22";
const faces = {
  regular: "DMSans_400Regular",
  medium: "DMSans_500Medium",
  semi: "DMSans_600SemiBold",
  bold: "DMSans_700Bold",
};
export function T({
  children,
  size = 15,
  color = ink,
  weight = "regular",
  style,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  weight?: keyof typeof faces;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Text
      style={[
        {
          fontFamily: faces[weight],
          color,
          fontSize: size,
          lineHeight: Math.round(size * (size >= 24 ? 1.19 : 1.39)),
          letterSpacing: size >= 24 ? -size * 0.04 : -0.17,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Icon({
  name,
  size = 21,
  color = ink,
}: {
  name: Glyph;
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={art[name]}
      style={{ height: size, width: size, tintColor: color }}
      resizeMode="contain"
      accessible={false}
    />
  );
}
export function Tap({
  children,
  on,
  label,
  disabled = false,
  style,
  selected,
}: {
  children: ReactNode;
  on: () => void;
  label?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={on}
      style={({ pressed }) => [style, { opacity: disabled ? 0.5 : pressed ? 0.68 : 1 }]}
    >
      {children}
    </Pressable>
  );
}
export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[u.row, style]}>{children}</View>;
}
export function Logo({ wide = false }: { wide?: boolean }) {
  return (
    <Image
      accessibilityLabel="ParqNest"
      source={require("../../design/brand/logos/02-secondary-logo.png")}
      resizeMode="contain"
      style={{ width: wide ? 162 : 141, height: wide ? 44 : 38, marginLeft: -7 }}
    />
  );
}
export function Round({
  name,
  label,
  on,
  disabled,
}: {
  name: Glyph;
  label: string;
  on: () => void;
  disabled?: boolean;
}) {
  return (
    <Tap on={on} label={label} disabled={disabled} style={u.circle}>
      <Icon name={name} />
    </Tap>
  );
}
export function Heading({
  children,
  sub,
  small = false,
}: {
  children: ReactNode;
  sub?: string;
  small?: boolean;
}) {
  return (
    <View style={{ gap: 8, marginTop: 15, marginBottom: 22 }}>
      <T size={small ? 28 : 32} weight={small ? "semi" : "bold"}>
        {children}
      </T>
      {sub ? <T color={muted}>{sub}</T> : null}
    </View>
  );
}
export function Link({
  label,
  on,
  icon,
  danger = false,
  disabled,
}: {
  label: string;
  on: () => void;
  icon?: Glyph;
  danger?: boolean;
  disabled?: boolean;
}) {
  const color = danger ? "#A23F37" : forest;
  return (
    <Tap
      label={label}
      disabled={disabled}
      on={on}
      style={[u.row, { minHeight: 46, justifyContent: "center", gap: 7 }]}
    >
      {icon && <Icon name={icon} color={color} size={19} />}
      <T size={15} weight="semi" color={color}>
        {label}
      </T>
    </Tap>
  );
}
export function Primary({
  label,
  on,
  disabled,
  arrow,
}: {
  label: string;
  on: () => void;
  disabled?: boolean;
  arrow?: boolean;
}) {
  return (
    <Tap label={label} disabled={disabled} on={on} style={[u.row, u.primary]}>
      <T size={16} weight="bold" style={{ textAlign: "center" }}>
        {label}
      </T>
      {arrow && <Icon name="arrow-right" />}
    </Tap>
  );
}
export function Tile({
  icon,
  title,
  sub,
  on,
  trailing,
  boxed = false,
}: {
  icon: Glyph;
  title: string;
  sub?: string;
  on?: () => void;
  trailing?: ReactNode;
  boxed?: boolean;
}) {
  const contents = (
    <Row style={[{ minHeight: 71, paddingVertical: 11, gap: 13 }, boxed ? u.box : u.rule]}>
      <View
        style={[
          u.square,
          boxed && {
            width: 54,
            height: 54,
            borderRadius: 16,
            backgroundColor: icon === "trees" ? "#EFF1E1" : "#E6F0EA",
          },
        ]}
      >
        <Icon name={icon} size={boxed ? 26 : 21} color={icon === "trees" ? "#51622D" : forest} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="semi" size={boxed ? 16 : 15}>
          {title}
        </T>
        {sub && (
          <T size={13} color={muted}>
            {sub}
          </T>
        )}
      </View>
      {trailing ?? (on && <Icon name="chevron-right" color={muted} size={17} />)}
    </Row>
  );
  return on ? <Tap on={on}>{contents}</Tap> : contents;
}
export function Panel({
  tag,
  title,
  sub,
  children,
  etched = false,
}: {
  tag: string;
  title: string;
  sub?: string;
  children?: ReactNode;
  etched?: boolean;
}) {
  return (
    <View style={u.panel}>
      {etched && (
        <Image
          source={art.etch}
          style={{ width: 130, height: 125, position: "absolute", right: 0, top: 0 }}
        />
      )}
      <T weight="semi" color="#CCF974" size={11.5} style={{ letterSpacing: 1 }}>
        {tag}
      </T>
      <T
        size={etched ? 24 : 30}
        weight={etched ? "semi" : "bold"}
        style={etched ? { marginRight: 51 } : undefined}
        color="white"
      >
        {title}
      </T>
      {sub && (
        <T size={14} color="white">
          {sub}
        </T>
      )}
      {children}
    </View>
  );
}
export function Choice({
  value,
  options,
  on,
}: {
  value: string;
  options: string[];
  on: (v: string) => void;
}) {
  return (
    <Row style={{ gap: 6 }}>
      {options.map((o) => (
        <Tap
          key={o}
          selected={o === value}
          style={[u.choice, o === value && { backgroundColor: ink, borderColor: ink }]}
          on={() => on(o)}
        >
          <T
            color={o === value ? "white" : ink}
            size={14}
            weight="semi"
            style={{ textAlign: "center" }}
          >
            {o}
          </T>
        </Tap>
      ))}
    </Row>
  );
}
export function Pair({
  label,
  value,
  big = false,
}: {
  label: string;
  value: string;
  big?: boolean;
}) {
  return (
    <Row style={{ minHeight: 34, justifyContent: "space-between", paddingVertical: 4 }}>
      <T color={big ? ink : muted} weight={big ? "bold" : "medium"} size={14}>
        {label}
      </T>
      <T size={big ? 22 : 15} weight="semi" style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </T>
    </Row>
  );
}
const keys = ["first", "second", "third", "fourth", "fifth", "sixth"];
export function Digits({ value, on }: { value: string; on?: (s: string) => void }) {
  return (
    <Row style={{ gap: 8, marginVertical: 10 }}>
      {keys.slice(0, on ? 6 : 4).map((k, i) => (
        <View
          key={k}
          style={[
            u.cell,
            on
              ? {
                  backgroundColor: value[i] ? fog : "white",
                  borderColor: i === value.length ? forest : line,
                }
              : { maxWidth: 56 },
          ]}
        >
          <T weight="semi" size={on ? 23 : 28}>
            {value[i] ?? ""}
          </T>
        </View>
      ))}
      {on && (
        <TextInput
          accessibilityLabel="Six-digit sign-in code"
          style={[StyleSheet.absoluteFill, { color: "transparent", fontSize: 20 }]}
          caretHidden
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          value={value}
          onChangeText={(v) => on(v.replace(/\D/g, "").slice(0, 6))}
        />
      )}
    </Row>
  );
}
export const u = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  circle: {
    height: 44,
    width: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: fog,
  },
  square: {
    height: 44,
    width: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: fog,
  },
  primary: {
    minHeight: 55,
    paddingHorizontal: 15,
    paddingVertical: 12,
    justifyContent: "center",
    backgroundColor: lime,
    borderRadius: 16,
  },
  panel: { backgroundColor: dark, borderRadius: 22, padding: 20, gap: 7, overflow: "hidden" },
  soft: { backgroundColor: fog, borderRadius: 20, padding: 17, gap: 10 },
  rule: { borderBottomWidth: 1, borderColor: line },
  box: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: line,
    paddingHorizontal: 12,
    marginBottom: 11,
  },
  choice: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 45,
    padding: 6,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: line,
    backgroundColor: "white",
  },
  cell: {
    flex: 1,
    height: 58,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderColor: "white",
    borderWidth: 1.5,
    backgroundColor: "white",
  },
  input: {
    fontFamily: faces.medium,
    fontSize: 16,
    paddingHorizontal: 15,
    paddingVertical: 12,
    minHeight: 52,
    color: ink,
    backgroundColor: fog,
    borderRadius: 14,
  },
  section: {
    fontFamily: faces.semi,
    fontSize: 19,
    letterSpacing: -0.6,
    color: ink,
    marginTop: 24,
    marginBottom: 10,
  },
  split: { justifyContent: "space-between" },
  spacer: { flex: 1 },
  stack: { gap: 13 },
});
