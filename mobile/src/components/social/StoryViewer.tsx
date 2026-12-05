import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialStoryGroup } from "@/src/api/types";
import { StoryMedia } from "@/src/components/story/StoryMedia";
import { StoryOverlayView } from "@/src/components/story/StoryOverlayView";
import { useAuth } from "@/src/context/AuthContext";
import { timeAgo } from "@/src/lib/time";
import { Avatar } from "./Avatar";

const IMAGE_DURATION = 5000;

export function StoryViewer({
  groups,
  startIndex,
  onClose,
  onChanged,
}: {
  groups: SocialStoryGroup[];
  startIndex: number | null;
  onClose: () => void;
  /** Bir hikaye silindiğinde listeyi yenilemek için */
  onChanged?: () => void;
}) {
  return (
    <Modal
      visible={startIndex !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {startIndex !== null ? (
        <ViewerBody
          key={startIndex}
          groups={groups}
          startIndex={startIndex}
          onClose={onClose}
          onChanged={onChanged}
        />
      ) : null}
    </Modal>
  );
}

function ViewerBody({
  groups,
  startIndex,
  onClose,
  onChanged,
}: {
  groups: SocialStoryGroup[];
  startIndex: number;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user: me } = useAuth();
  const { width, height } = useWindowDimensions();
  const [g, setG] = useState(startIndex);
  const [s, setS] = useState(0);
  const [paused, setPaused] = useState(false);
  const [measured, setMeasured] = useState<Record<string, { w: number; h: number }>>({});
  const group = groups[g];
  const story = group?.stories[s];

  // 9:16 kare: ekrana sığan en büyük boy
  const availH = height - insets.top - insets.bottom;
  const frameW = Math.min(width, (availH * 9) / 16);
  const frameH = (frameW * 16) / 9;

  const [progress] = useState(() => new Animated.Value(0));
  const durationRef = useRef(IMAGE_DURATION);
  const [loaded, setLoaded] = useState(false);

  const next = useCallback(() => {
    if (!group) return;
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setS(0);
    } else onClose();
  }, [g, s, group, groups.length, onClose]);

  const prev = useCallback(() => {
    if (s > 0) setS(s - 1);
    else if (g > 0) {
      setG(g - 1);
      setS(groups[g - 1].stories.length - 1);
    }
  }, [g, s, groups]);

  // Yeni hikayede ilerleme sıfırlanır, medya yüklenince başlar
  useEffect(() => {
    progress.stopAnimation();
    progress.setValue(0);
    durationRef.current = IMAGE_DURATION;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hikaye değişince sıfırla
    setLoaded(false);
  }, [g, s, progress]);

  useEffect(() => {
    if (!loaded || paused) {
      progress.stopAnimation();
      return;
    }
    let current = 0;
    progress.stopAnimation((v) => {
      current = v;
    });
    const remaining = Math.max(50, durationRef.current * (1 - current));
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: remaining,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    anim.start(({ finished }) => {
      if (finished) next();
    });
    return () => anim.stop();
  }, [loaded, paused, next, progress]);

  const onReady = useCallback((sec: number) => {
    durationRef.current = sec > 0 ? Math.min(sec, 60) * 1000 : IMAGE_DURATION;
    setLoaded(true);
  }, []);

  if (!group || !story) return null;

  const isMine = me?.id === group.user.id;
  const mediaUri = api.absoluteUrl(story.mediaUrl ?? story.imageUrl) ?? "";
  const mediaType = story.mediaType ?? "image";

  function openProfile(username: string) {
    onClose();
    router.push({ pathname: "/user/[username]", params: { username } });
  }

  function remove() {
    if (!story) return;
    setPaused(true);
    Alert.alert("Hikaye silinsin mi?", undefined, [
      { text: "Vazgeç", style: "cancel", onPress: () => setPaused(false) },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          api
            .deleteStory(story.id)
            .then(() => {
              onChanged?.();
              onClose();
            })
            .catch((e: Error) => {
              Alert.alert("Silinemedi", e.message);
              setPaused(false);
            });
        },
      },
    ]);
  }

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.frame,
          { width: frameW, height: frameH, marginTop: insets.top + (availH - frameH) / 2 },
        ]}
      >
        <StoryMedia
          key={story.id}
          uri={mediaUri}
          type={mediaType}
          paused={paused}
          loop={false}
          onReady={onReady}
        />

        {/* Dokunma alanları: sol önceki, sağ sonraki, basılı tut duraklat */}
        <View style={styles.tapRow}>
          <Pressable
            style={{ flex: 1 }}
            onPress={prev}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
            accessibilityLabel="Önceki"
          />
          <Pressable
            style={{ flex: 2 }}
            onPress={next}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
            accessibilityLabel="Sonraki"
          />
        </View>

        {(story.overlays ?? []).map((o) => (
          <StoryOverlayView
            key={`${story.id}-${o.id}`}
            overlay={o}
            frameWidth={frameW}
            frameHeight={frameH}
            measured={measured[`${story.id}-${o.id}`]}
            onMeasure={(id, size) =>
              setMeasured((m) => ({ ...m, [`${story.id}-${id}`]: size }))
            }
            onPress={o.type === "mention" ? () => openProfile(o.username) : undefined}
          />
        ))}

        {story.text ? (
          <View style={styles.caption} pointerEvents="none">
            <Text style={styles.captionText}>{story.text}</Text>
          </View>
        ) : null}

        <View style={styles.top} pointerEvents="box-none">
          <View style={styles.bars}>
            {group.stories.map((item, i) => (
              <View key={item.id} style={styles.bar}>
                {i < s ? (
                  <View style={[styles.barFill, { width: "100%" }]} />
                ) : i === s ? (
                  <Animated.View
                    style={[
                      styles.barFill,
                      {
                        width: progress.interpolate({
                          inputRange: [0, 1],
                          outputRange: ["0%", "100%"],
                        }),
                      },
                    ]}
                  />
                ) : null}
              </View>
            ))}
          </View>
          <View style={styles.userRow}>
            <Pressable
              style={styles.userBtn}
              onPress={() => openProfile(group.user.username)}
              hitSlop={6}
            >
              <Avatar name={group.user.name} src={group.user.avatarUrl} size={30} />
              <Text style={styles.user}>{group.user.username}</Text>
            </Pressable>
            <Text style={styles.time}>{timeAgo(story.createdAt)}</Text>
            <View style={styles.actions}>
              {isMine ? (
                <Pressable onPress={remove} style={styles.iconBtn} hitSlop={8} accessibilityLabel="Sil">
                  <Feather name="trash-2" size={16} color="#fff" />
                </Pressable>
              ) : null}
              <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={10} accessibilityLabel="Kapat">
                <Feather name="x" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000", alignItems: "center" },
  frame: { borderRadius: 14, overflow: "hidden", backgroundColor: "#111" },
  top: { position: "absolute", left: 10, right: 10, top: 10, zIndex: 3 },
  bars: { flexDirection: "row", gap: 4 },
  bar: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.32)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#fff" },
  userRow: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  userBtn: { flexDirection: "row", alignItems: "center", gap: 8 },
  user: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowRadius: 3,
  },
  time: { color: "rgba(255,255,255,0.75)", fontSize: 12 },
  actions: { marginLeft: "auto", flexDirection: "row", gap: 8 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  tapRow: { ...StyleSheet.absoluteFill, flexDirection: "row" },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 40,
    paddingBottom: 24,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  captionText: { color: "#fff", fontSize: 15, lineHeight: 21 },
});
