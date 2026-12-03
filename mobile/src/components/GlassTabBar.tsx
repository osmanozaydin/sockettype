import { BlurView } from "expo-blur";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/src/theme";

const LABELS: Record<string, string> = {
  index: "Harita",
  routes: "Rotalar",
  settings: "Ayarlar",
};

const ICONS: Record<string, string> = {
  index: "◎",
  routes: "⇢",
  settings: "⚙",
};

type Props = {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors: Record<string, { options: { title?: string } }>;
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    navigate: (name: string) => void;
    emit?: (event: {
      type: string;
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented?: boolean };
  };
};

export function GlassTabBar({
  state,
  descriptors,
  navigateToTab,
  navigation,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}
    >
      <View style={styles.dock}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={55} tint="light" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.androidFill]} />
        )}
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const { options } = descriptors[route.key];
            const label = LABELS[route.name] ?? options.title ?? route.name;
            const onPress = () => {
              if (focused) return;
              if (navigateToTab) {
                navigateToTab(route.key);
                return;
              }
              navigation?.navigate(route.name);
            };
            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.item}
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
              >
                <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                  <Text style={[styles.icon, focused && styles.iconActive]}>
                    {ICONS[route.name] ?? "•"}
                  </Text>
                </View>
                <Text style={[styles.label, focused && styles.labelActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 20,
  },
  dock: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.65)",
    backgroundColor: "rgba(255,255,255,0.55)",
    shadowColor: "#1A2332",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  androidFill: {
    backgroundColor: "rgba(255,255,255,0.92)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
  },
  iconWrap: {
    width: 42,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: colors.accentSoft,
  },
  icon: {
    fontSize: 16,
    color: colors.muted,
    fontWeight: "700",
  },
  iconActive: {
    color: colors.accentStrong,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.muted,
  },
  labelActive: {
    color: colors.accentStrong,
  },
});
