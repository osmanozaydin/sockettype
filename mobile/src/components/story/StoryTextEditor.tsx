import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { readableOn } from "./StoryOverlayView";

export const STORY_COLORS = [
  "#FFFFFF",
  "#111111",
  "#CC3F6C",
  "#F2545B",
  "#F5A524",
  "#FFE14D",
  "#4CD07D",
  "#12925C",
  "#2F6FE0",
  "#6A4FE0",
  "#B44FE0",
];

const STYLES = ["plain", "solid", "soft"] as const;
export type TextStyleKind = (typeof STYLES)[number];

export type TextDraft = {
  id?: string;
  text: string;
  color: string;
  style: TextStyleKind;
};

/** Instagram tarzı tam ekran yazı düzenleyici: renk ve arka plan stili seçilir. */
export function StoryTextEditor({
  initial,
  onDone,
}: {
  initial: TextDraft;
  onDone: (draft: TextDraft) => void;
}) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(initial.text);
  const [color, setColor] = useState(initial.color);
  const [style, setStyle] = useState<TextStyleKind>(initial.style);

  const solid = style === "solid";
  const soft = style === "soft";
  const finish = () => onDone({ id: initial.id, text: text.trim(), color, style });

  return (
    <KeyboardAvoidingView
      style={[StyleSheet.absoluteFill, styles.root]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => setStyle(STYLES[(STYLES.indexOf(style) + 1) % STYLES.length])}
          style={[styles.styleBtn, style !== "plain" && styles.styleBtnOn]}
          accessibilityLabel="Yazı arka planı"
          hitSlop={8}
        >
          <Text style={[styles.styleBtnText, style !== "plain" && { color: "#111" }]}>A</Text>
        </Pressable>
        <Pressable onPress={finish} hitSlop={10}>
          <Text style={styles.done}>Bitti</Text>
        </Pressable>
      </View>

      <Pressable style={styles.center} onPress={finish}>
        <View
          style={[
            styles.inputWrap,
            (solid || soft) && styles.inputWrapBox,
            solid && { backgroundColor: color },
            soft && { backgroundColor: "rgba(0,0,0,0.55)" },
          ]}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            multiline
            maxLength={200}
            placeholder="Bir şeyler yaz…"
            placeholderTextColor="rgba(255,255,255,0.55)"
            selectionColor={solid ? readableOn(color) : color}
            style={[styles.input, { color: solid ? readableOn(color) : color }]}
          />
        </View>
      </Pressable>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.colors}
        style={{ flexGrow: 0, marginBottom: 12 }}
      >
        {STORY_COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setColor(c)}
            style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchOn]}
            accessibilityLabel={`Renk ${c}`}
          />
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: "rgba(0,0,0,0.62)", zIndex: 50 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  styleBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  styleBtnOn: { backgroundColor: "#fff" },
  styleBtnText: { color: "#fff", fontWeight: "800", fontSize: 17 },
  done: { color: "#fff", fontWeight: "700", fontSize: 17 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  inputWrap: { maxWidth: "100%", borderRadius: 12 },
  inputWrapBox: { paddingHorizontal: 14, paddingVertical: 6 },
  input: {
    minWidth: 60,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 4,
  },
  colors: { gap: 10, paddingHorizontal: 18, alignItems: "center" },
  swatch: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.9)" },
  swatchOn: { transform: [{ scale: 1.25 }], borderWidth: 3 },
});
