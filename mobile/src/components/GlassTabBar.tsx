import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, gradients } from "@/src/theme";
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
          index: "home",
          map: "map",
          routes: "git-branch",
          settings: "person-circle",
          social: "sparkles",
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

  const activeGrad = socialMode ? gradients.social : gradients.brand;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: GLASS_TAB_SIDE - 26,
        },
      ]}
    >
      <View style={[styles.dock, socialMode && styles.dockSocial]}>
        {Platform.OS === "ios" ? (
          <BlurView
            intensity={60}
            tint="systemChromeMaterialDark"
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.androidFill]} />
        )}
        <View style={styles.sheen} pointerEvents="none" />
        <View style={styles.row}>
          {items.map((item) => {
            const exit = socialMode && item.key === "exit";
            return (
              <Pressable
                key={item.key}
                onPress={item.onPress}
                style={[styles.item, item.focused && styles.itemFocused]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={item.focused ? { selected: true } : {}}
                hitSlop={4}
              >
                {item.focused ? (
                  <LinearGradient
                    colors={activeGrad}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.activePill}
                  >
                    <Ionicons name={item.icon} size={19} color={colors.onAccent} />
                    <Text style={styles.activeLabel} numberOfLines={1}>
                      {item.label}
                    </Text>
                  </LinearGradient>
                ) : (
                  <View style={[styles.iconWrap, exit && styles.exitWrap]}>
                    <Ionicons
                      name={item.icon}
                      size={21}
                      color={exit ? colors.teal : colors.muted}
                    />
                  </View>
                )}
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
    maxWidth: 380,
    height: GLASS_TAB_DOCK + 8,
    borderRadius: 30,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(10,14,22,0.42)",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  dockSocial: {
    borderColor: "rgba(255,92,147,0.28)",
  },
  androidFill: {
    backgroundColor: "rgba(12,16,25,0.97)",
  },
  sheen: {
    position: "absolute",
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    gap: 2,
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    height: "100%",
  },
  itemFocused: { flex: 1.9 },
  iconWrap: {
    width: 44,
    height: 40,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  exitWrap: {
    backgroundColor: "rgba(31,216,176,0.1)",
  },
  activePill: {
    height: 44,
    alignSelf: "stretch",
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  activeLabel: {
    color: colors.onAccent,
    fontSize: 13,
    fontWeight: "800",
  },
});
