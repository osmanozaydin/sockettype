import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/src/theme";
import { GLASS_TAB_DOCK, GLASS_TAB_SIDE } from "@/src/theme/layout";

type TabItem = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  focused: boolean;
  label: string;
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
  const pathname = usePathname();
  const current = state.routes[state.index]?.name;
  const socialMode = current === "social" || pathname.includes("/social");

  const goMain = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) {
      navigation?.navigate(name);
      return;
    }
    if (navigateToTab) {
      navigateToTab(route.key);
      return;
    }
    navigation?.navigate(name);
  };

  const socialFocus = (part: string) => {
    if (part === "index") {
      return (
        pathname.endsWith("/social") ||
        pathname.endsWith("/social/") ||
        pathname.includes("/social/index")
      );
    }
    return pathname.includes(`/social/${part}`);
  };

  const items: TabItem[] = socialMode
    ? [
        {
          key: "exit",
          icon: "flash",
          label: "SocketType",
          focused: false,
          onPress: () => goMain("index"),
        },
        {
          key: "feed",
          icon: "home",
          label: "Akış",
          focused: socialFocus("index"),
          onPress: () => navigation?.navigate("social", { screen: "index" }),
        },
        {
          key: "discover",
          icon: "compass",
          label: "Keşfet",
          focused: socialFocus("discover"),
          onPress: () =>
            navigation?.navigate("social", { screen: "discover" }),
        },
        {
          key: "create",
          icon: "add-circle",
          label: "Paylaş",
          focused: socialFocus("create"),
          onPress: () => navigation?.navigate("social", { screen: "create" }),
        },
        {
          key: "profile",
          icon: "person",
          label: "Profil",
          focused: socialFocus("profile"),
          onPress: () => navigation?.navigate("social", { screen: "profile" }),
        },
      ]
    : state.routes.map((route, index) => {
        const focused = state.index === index;
        const title = descriptors[route.key]?.options.title ?? route.name;
        const iconMap: Record<string, keyof typeof Ionicons.glyphMap> = {
          index: "grid",
          map: "map",
          routes: "navigate",
          settings: "options-outline",
          social: "planet",
        };
        return {
          key: route.key,
          icon: iconMap[route.name] ?? "ellipse-outline",
          label: title,
          focused,
          onPress: () => {
            if (focused) {
              if (route.name === "settings") {
                navigation?.navigate("settings", { screen: "index" });
              }
              return;
            }
            goMain(route.name);
          },
        };
      });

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
      <View style={[styles.dock, socialMode && styles.dockSocial]}>
        {Platform.OS === "ios" ? (
          <BlurView intensity={48} tint="light" style={StyleSheet.absoluteFill} />
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              socialMode ? styles.androidFillSocial : styles.androidFill,
            ]}
          />
        )}
        <View style={styles.row}>
          {items.map((item) => (
            <Pressable
              key={item.key}
              onPress={item.onPress}
              style={styles.item}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={item.focused ? { selected: true } : {}}
              hitSlop={6}
            >
              <View
                style={[
                  styles.iconWrap,
                  item.focused &&
                    (socialMode ? styles.iconWrapSocial : styles.iconWrapActive),
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={22}
                  color={
                    item.focused
                      ? socialMode
                        ? "#C2410C"
                        : colors.accentStrong
                      : socialMode && item.key === "exit"
                        ? colors.accent
                        : colors.muted
                  }
                />
              </View>
            </Pressable>
          ))}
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
    maxWidth: 320,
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
  dockSocial: {
    maxWidth: 360,
    borderColor: "rgba(254,215,170,0.9)",
    backgroundColor: "rgba(255,247,237,0.72)",
  },
  androidFill: {
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  androidFillSocial: {
    backgroundColor: "rgba(255,247,237,0.96)",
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
  iconWrapSocial: {
    backgroundColor: "rgba(194,65,12,0.14)",
  },
});
