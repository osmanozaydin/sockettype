import { BlurView } from "expo-blur";
import { Feather } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, shadow } from "@/src/theme";
import { GLASS_TAB_DOCK, GLASS_TAB_SIDE } from "@/src/theme/layout";

type SocialScreen = "index" | "discover" | "create" | "profile";

type TabItem = {
  key: string;
  icon: keyof typeof Feather.glyphMap;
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
  const router = useRouter();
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

  const goSocial = (screen: SocialScreen) => {
    // Parent Tabs → nested Social Tabs: screen param şart
    try {
      navigation?.navigate("social", { screen });
      return;
    } catch {
      // fallback below
    }
    const href =
      screen === "index" ? "/(tabs)/social" : `/(tabs)/social/${screen}`;
    router.navigate(href as never);
  };

  const socialFocus = (part: SocialScreen) => {
    if (part === "index") {
      return (
        /\/social\/?$/.test(pathname) ||
        pathname.includes("/social/index") ||
        (pathname.includes("/social") &&
          !pathname.includes("/social/discover") &&
          !pathname.includes("/social/create") &&
          !pathname.includes("/social/profile") &&
          !pathname.includes("/social/u/"))
      );
    }
    return pathname.includes(`/social/${part}`);
  };

  const items: TabItem[] = socialMode
    ? [
        {
          key: "exit",
          icon: "arrow-left",
          label: "Ana",
          focused: false,
          onPress: () => goMain("index"),
        },
        {
          key: "feed",
          icon: "home",
          label: "Akış",
          focused: socialFocus("index"),
          onPress: () => goSocial("index"),
        },
        {
          key: "discover",
          icon: "compass",
          label: "Keşfet",
          focused: socialFocus("discover"),
          onPress: () => goSocial("discover"),
        },
        {
          key: "create",
          icon: "plus-circle",
          label: "Paylaş",
          focused: socialFocus("create"),
          onPress: () => goSocial("create"),
        },
        {
          key: "profile",
          icon: "user",
          label: "Profil",
          focused: socialFocus("profile"),
          onPress: () => goSocial("profile"),
        },
      ]
    : state.routes.map((route, index) => {
        const focused = state.index === index;
        const title = descriptors[route.key]?.options.title ?? route.name;
        const iconMap: Record<string, keyof typeof Feather.glyphMap> = {
          index: "home",
          map: "map",
          routes: "navigation",
          settings: "settings",
          social: "users",
        };
        return {
          key: route.key,
          icon: iconMap[route.name] ?? "circle",
          label: title,
          focused,
          onPress: () => {
            if (focused) {
              if (route.name === "settings") {
                navigation?.navigate("settings", { screen: "index" });
              }
              if (route.name === "social") {
                goSocial("index");
              }
              return;
            }
            if (route.name === "social") {
              goSocial("index");
              return;
            }
            goMain(route.name);
          },
        };
      });

  const activeTone = socialMode ? colors.social : colors.ink;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          paddingBottom: Math.max(insets.bottom, 8),
          paddingHorizontal: Math.max(8, GLASS_TAB_SIDE - 26),
        },
      ]}
    >
      <View style={styles.dock} pointerEvents="auto">
        {Platform.OS === "ios" ? (
          <BlurView
            intensity={70}
            tint="systemChromeMaterialLight"
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : (
          <View
            style={[StyleSheet.absoluteFill, styles.androidFill]}
            pointerEvents="none"
          />
        )}
        <View style={styles.row}>
          {items.map((item) => {
            const exit = socialMode && item.key === "exit";
            const tone = item.focused
              ? activeTone
              : exit
                ? colors.ink
                : colors.faint;
            return (
              <Pressable
                key={item.key}
                onPress={item.onPress}
                style={styles.item}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={item.focused ? { selected: true } : {}}
                hitSlop={6}
              >
                <View style={[styles.cell, item.focused && styles.cellActive]}>
                  <Feather name={item.icon} size={19} color={tone} />
                  <Text
                    style={[
                      styles.label,
                      { color: item.focused ? colors.ink : colors.faint },
                      item.focused && styles.labelActive,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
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
    zIndex: 100,
    elevation: 100,
  },
  dock: {
    width: "100%",
    maxWidth: 380,
    height: GLASS_TAB_DOCK + 8,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(20,22,26,0.16)",
    backgroundColor: "rgba(245,244,241,0.55)",
    shadowColor: "#14161A",
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  androidFill: {
    backgroundColor: "rgba(255,255,255,0.97)",
  },
  row: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 5,
  },
  item: {
    flex: 1,
    height: "100%",
    justifyContent: "center",
  },
  cell: {
    marginHorizontal: 2,
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  cellActive: {
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(20,22,26,0.14)",
    ...shadow.sm,
  },
  label: { fontSize: 10.5, fontWeight: "500" },
  labelActive: { fontWeight: "600" },
});
