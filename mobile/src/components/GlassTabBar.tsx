import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/src/theme";
import { GLASS_TAB_DOCK, GLASS_TAB_SIDE } from "@/src/theme/layout";

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: "map",
  routes: "navigate",
  settings: "options-outline",
};

type Props = {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  descriptors: Record<string, { options: { title?: string } }>;
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    navigate: (name: string, params?: Record<string, unknown>) => void;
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
      style={[
        styles.wrap,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: GLASS_TAB_SIDE,
        },
      ]}
    >
      <View style={styles.dock}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={48} tint="light" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.androidFill]} />
        )}
        <View style={styles.row}>
          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const title =
              descriptors[route.key]?.options.title ?? route.name;
            const icon = ICONS[route.name] ?? "ellipse-outline";
            const onPress = () => {
              if (focused) {
                // Ayarlar alt sayfasındayken aynı taba basınca köke dön
                if (route.name === "settings") {
                  navigation?.navigate("settings", { screen: "index" });
                }
                return;
              }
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
                accessibilityLabel={title}
                accessibilityState={focused ? { selected: true } : {}}
                hitSlop={6}
              >
                <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
                  <Ionicons
                    name={icon}
                    size={22}
                    color={focused ? colors.accentStrong : colors.muted}
                  />
                </View>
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
    zIndex: 20,
  },
  dock: {
    width: "100%",
    maxWidth: 280,
    height: GLASS_TAB_DOCK,
    borderRadius: 26,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.72)",
    backgroundColor: "rgba(255,255,255,0.48)",
    shadowColor: "#1A2332",
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  androidFill: {
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 6,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  iconWrap: {
    width: 40,
    height: 36,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapActive: {
    backgroundColor: "rgba(10,110,255,0.14)",
  },
});
