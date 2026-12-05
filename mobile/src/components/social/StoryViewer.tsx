import { Feather } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialStoryGroup } from "@/src/api/types";
import { timeAgo } from "@/src/lib/time";
import { Avatar } from "./Avatar";

const DURATION = 5000;

export function StoryViewer({
  groups,
  startIndex,
  onClose,
}: {
  groups: SocialStoryGroup[];
  startIndex: number | null;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={startIndex !== null}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {startIndex !== null ? (
        <ViewerBody key={startIndex} groups={groups} startIndex={startIndex} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

function ViewerBody({
  groups,
  startIndex,
  onClose,
}: {
  groups: SocialStoryGroup[];
  startIndex: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [g, setG] = useState(startIndex);
  const [s, setS] = useState(0);
  const group = groups[g];
  const story = group?.stories[s];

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

  useEffect(() => {
    const t = setTimeout(next, DURATION);
    return () => clearTimeout(t);
  }, [next]);

  if (!group || !story) return null;

  return (
    <View style={styles.root}>
      <Image
        source={{ uri: api.absoluteUrl(story.imageUrl) ?? undefined }}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
        alt=""
      />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <View style={styles.bars}>
          {group.stories.map((item, i) => (
            <View key={item.id} style={styles.bar}>
              <View style={[styles.barFill, { width: i <= s ? "100%" : "0%", opacity: i < s ? 1 : i === s ? 0.9 : 0 }]} />
            </View>
          ))}
        </View>
        <View style={styles.userRow}>
          <Avatar name={group.user.name} src={group.user.avatarUrl} size={30} />
          <Text style={styles.user}>{group.user.username}</Text>
          <Text style={styles.time}>{timeAgo(story.createdAt)}</Text>
          <Pressable onPress={onClose} style={styles.close} hitSlop={10}>
            <Feather name="x" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
      <View style={styles.tapRow} pointerEvents="box-none">
        <Pressable style={{ flex: 1 }} onPress={prev} accessibilityLabel="Önceki" />
        <Pressable style={{ flex: 2 }} onPress={next} accessibilityLabel="Sonraki" />
      </View>
      {story.text ? (
        <View style={[styles.caption, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={styles.captionText}>{story.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  top: { position: "absolute", left: 12, right: 12, top: 0, zIndex: 3 },
  bars: { flexDirection: "row", gap: 4 },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.28)",
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: "#fff" },
  userRow: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 8 },
  user: { color: "#fff", fontWeight: "600", fontSize: 14 },
  time: { color: "rgba(255,255,255,0.6)", fontSize: 12 },
  close: {
    marginLeft: "auto",
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  tapRow: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", zIndex: 2, top: 90 },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 40,
    backgroundColor: "rgba(0,0,0,0.45)",
    zIndex: 3,
  },
  captionText: { color: "#fff", fontSize: 15, lineHeight: 21 },
});
