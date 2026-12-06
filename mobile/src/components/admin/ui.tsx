import { Feather } from "@expo/vector-icons";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, radius, shadow } from "@/src/theme";

/** Bir admin uç noktasını yükler; çek-yenile ve yeniden yükleme desteği verir. */
export function useAdminData<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const key = JSON.stringify(deps);
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({ key, data: null, error: null });
  const [refreshing, setRefreshing] = useState(false);
  const loadRef = useRef(load);
  useLayoutEffect(() => {
    loadRef.current = load;
  });

  const run = useCallback(async (forKey: string, pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const data = await loadRef.current();
      setState({ key: forKey, data, error: null });
    } catch (e) {
      setState((prev) => ({ key: forKey, data: prev.key === forKey ? prev.data : null, error: e instanceof Error ? e.message : "Yüklenemedi" }));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void run(key);
  }, [key, run]);

  const fresh = state.key === key;
  return {
    data: fresh ? state.data : null,
    error: fresh ? state.error : null,
    refreshing,
    reload: () => run(key),
    refresh: () => run(key, true),
  };
}

/** Admin ekranlarının ortak kaydırma alanı (çek-yenile destekli). */
export function AdminScroll({
  children,
  refreshing,
  onRefresh,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.muted} /> : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function Intro({ children }: { children: ReactNode }) {
  return <Text style={s.intro}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

type Tone = "blue" | "danger" | "muted" | "teal" | "warn";
const TONES: Record<Tone, { fg: string; bg: string }> = {
  blue: { fg: colors.accent, bg: colors.accentSoft },
  danger: { fg: colors.danger, bg: colors.dangerSoft },
  muted: { fg: colors.ink2, bg: colors.surface3 },
  teal: { fg: colors.teal, bg: colors.tealSoft },
  warn: { fg: colors.warn, bg: colors.warnSoft },
};

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: Tone }) {
  const t = TONES[tone];
  return <Text style={[s.badge, { color: t.fg, backgroundColor: t.bg }]}>{children}</Text>;
}

type BtnVariant = "primary" | "ghost" | "danger" | "solidDanger" | "teal";

export function Btn({
  label,
  onPress,
  variant = "ghost",
  disabled,
  icon,
  small = true,
}: {
  label: string;
  onPress: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  icon?: keyof typeof Feather.glyphMap;
  small?: boolean;
}) {
  const v = BTN[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        small ? s.btnSm : s.btnMd,
        { backgroundColor: v.bg, borderColor: v.border },
        (pressed || disabled) && { opacity: disabled ? 0.45 : 0.75 },
      ]}
    >
      {icon ? <Feather name={icon} size={small ? 13 : 15} color={v.fg} /> : null}
      <Text style={[s.btnText, small && { fontSize: 12.5 }, { color: v.fg }]}>{label}</Text>
    </Pressable>
  );
}

const BTN: Record<BtnVariant, { fg: string; bg: string; border: string }> = {
  primary: { fg: colors.onAccent, bg: colors.accent, border: colors.accent },
  ghost: { fg: colors.ink, bg: colors.surface, border: colors.lineStrong },
  danger: { fg: colors.danger, bg: "transparent", border: "rgba(207,61,54,0.28)" },
  solidDanger: { fg: "#fff", bg: colors.danger, border: colors.danger },
  teal: { fg: colors.teal, bg: "transparent", border: "rgba(18,146,92,0.3)" },
};

export function BtnRow({ children }: { children: ReactNode }) {
  return <View style={s.btnRow}>{children}</View>;
}

/** Yatay kaydırılan filtre çipleri (web'deki .chip seçimi). */
export function Chips<T extends string | number>({
  items,
  value,
  onChange,
}: {
  items: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
      {items.map(([id, label]) => {
        const active = id === value;
        return (
          <Pressable
            key={String(id)}
            onPress={() => onChange(id)}
            style={[s.chip, active && s.chipActive]}
            accessibilityState={{ selected: active }}
          >
            <Text style={[s.chipText, active && { color: colors.bg }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Field({ label, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={s.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.faint}
        {...props}
        style={[s.field, props.multiline && { minHeight: 90, paddingTop: 10, textAlignVertical: "top" }, props.style]}
      />
    </View>
  );
}

export function ToggleRow({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
}) {
  return (
    <View style={s.toggle}>
      <View style={{ flex: 1 }}>
        <Text style={s.toggleLabel}>{label}</Text>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.ink, false: colors.lineStrong }} />
    </View>
  );
}

export function Notice({ text, error }: { text: string | null; error?: boolean }) {
  if (!text) return null;
  return <Text style={[s.notice, error && { color: colors.danger, backgroundColor: colors.dangerSoft }]}>{text}</Text>;
}

export function Loading() {
  return <ActivityIndicator style={{ marginTop: 30 }} color={colors.muted} />;
}

export function Empty({ text }: { text: string }) {
  return <Text style={s.empty}>{text}</Text>;
}

export function Meta({ children }: { children: ReactNode }) {
  return <Text style={s.meta}>{children}</Text>;
}

/** Yıkıcı işlemler için onay; kabul edilirse işlemi çalıştırır. */
export function confirmThen(title: string, message: string, run: () => void, destructive = true) {
  Alert.alert(title, message, [
    { text: "Vazgeç", style: "cancel" },
    { text: "Onayla", style: destructive ? "destructive" : "default", onPress: run },
  ]);
}

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const s = StyleSheet.create({
  intro: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
    ...shadow.sm,
  },
  section: { ...eyebrow, marginTop: 8, marginLeft: 4 },
  badge: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 11.5,
    fontWeight: "700",
  },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, borderWidth: 1 },
  btnSm: { height: 32, paddingHorizontal: 11, borderRadius: 8 },
  btnMd: { height: 42, paddingHorizontal: 16, borderRadius: 10 },
  btnText: { fontSize: 14, fontWeight: "600" },
  btnRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chips: { gap: 6, paddingVertical: 2 },
  chip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  fieldLabel: { fontSize: 12.5, fontWeight: "500", color: colors.ink2 },
  field: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.sunken,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 15,
  },
  toggle: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  toggleLabel: { fontSize: 15, fontWeight: "500", color: colors.ink },
  hint: { marginTop: 2, fontSize: 12, color: colors.muted },
  notice: {
    overflow: "hidden",
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: "600",
    color: colors.accentStrong,
    backgroundColor: colors.accentSoft,
  },
  empty: { marginTop: 20, textAlign: "center", color: colors.muted },
  meta: { fontSize: 12, color: colors.muted },
  gate: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, padding: 24, backgroundColor: colors.bg },
  gateTitle: { fontSize: 17, fontWeight: "700", color: colors.ink },
});

/** Yalnızca ADMIN rolündeki hesaplara içeriği gösterir (sunucu da her istekte doğrular). */
export function AdminGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "ADMIN") return <>{children}</>;
  return (
    <View style={s.gate}>
      <Feather name="lock" size={22} color={colors.faint} />
      <Text style={s.gateTitle}>Yetkin yok</Text>
      <Text style={s.intro}>Bu bölüm yalnızca yöneticiler içindir.</Text>
    </View>
  );
}

