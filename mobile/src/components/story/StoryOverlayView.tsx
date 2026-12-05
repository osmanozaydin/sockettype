import { Feather } from "@expo/vector-icons";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from "react-native";
import type { StoryOverlay } from "@/src/api/types";
import { colors } from "@/src/theme";

/** Arka planı açık renkse koyu yazı kullan. */
export function readableOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? "#111111" : "#FFFFFF";
}

/**
 * Tek bir hikaye katmanını (yazı, konum, etiket) karenin içinde çizer.
 * Konum normalize (0–1) değerlerden hesaplanır; böylece editörde ve
 * görüntüleyicide birebir aynı yerleşim elde edilir.
 */
export const StoryOverlayView = memo(function StoryOverlayView({
  overlay,
  frameWidth,
  frameHeight,
  measured,
  onMeasure,
  onPress,
  dimmed,
}: {
  overlay: StoryOverlay;
  frameWidth: number;
  frameHeight: number;
  measured?: { w: number; h: number };
  onMeasure?: (id: string, size: { w: number; h: number }) => void;
  onPress?: () => void;
  dimmed?: boolean;
}) {
  const fontSize = Math.max(10, overlay.size * frameWidth);
  const w = measured?.w ?? 0;
  const h = measured?.h ?? 0;

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - w) > 0.5 || Math.abs(height - h) > 0.5) {
      onMeasure?.(overlay.id, { w: width, h: height });
    }
  };

  const content = renderContent(overlay, fontSize, frameWidth);

  const style = [
    styles.abs,
    {
      maxWidth: frameWidth * 0.9,
      left: overlay.x * frameWidth - w / 2,
      top: overlay.y * frameHeight - h / 2,
      opacity: measured ? (dimmed ? 0.45 : 1) : 0,
      transform: [{ rotate: `${overlay.rotation}deg` }],
    },
  ];

  if (onPress) {
    return (
      <Pressable onLayout={handleLayout} onPress={onPress} style={style} hitSlop={6}>
        {content}
      </Pressable>
    );
  }
  return (
    <View onLayout={handleLayout} style={style} pointerEvents="none">
      {content}
    </View>
  );
});

function renderContent(overlay: StoryOverlay, fontSize: number, frameWidth: number) {
  if (overlay.type === "text") {
    const solid = overlay.style === "solid";
    const soft = overlay.style === "soft";
    return (
      <View
        style={[
          styles.textBox,
          {
            paddingHorizontal: solid || soft ? fontSize * 0.45 : 0,
            paddingVertical: solid || soft ? fontSize * 0.22 : 0,
            borderRadius: fontSize * 0.35,
            backgroundColor: solid
              ? overlay.color
              : soft
                ? "rgba(0,0,0,0.55)"
                : "transparent",
          },
        ]}
      >
        <Text
          style={[
            styles.text,
            {
              fontSize,
              lineHeight: fontSize * 1.22,
              color: solid ? readableOn(overlay.color) : overlay.color,
            },
            !solid && !soft && styles.textShadow,
          ]}
        >
          {overlay.text}
        </Text>
      </View>
    );
  }

  const pillFont = fontSize * 0.82;
  const icon = overlay.type === "location" ? "map-pin" : "at-sign";
  const label =
    overlay.type === "location" ? overlay.label.toLocaleUpperCase("tr-TR") : overlay.username;
  return (
    <View
      style={[
        styles.pill,
        {
          gap: pillFont * 0.3,
          paddingHorizontal: pillFont * 0.6,
          paddingVertical: pillFont * 0.38,
          borderRadius: pillFont * 0.45,
          maxWidth: frameWidth * 0.85,
        },
      ]}
    >
      <Feather name={icon} size={pillFont * 1.05} color={colors.social} />
      <Text
        numberOfLines={1}
        style={[styles.pillText, { fontSize: pillFont, lineHeight: pillFont * 1.2 }]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: "absolute" },
  textBox: { alignSelf: "center" },
  text: { fontWeight: "700", textAlign: "center", letterSpacing: -0.2 },
  textShadow: {
    textShadowColor: "rgba(0,0,0,0.45)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pillText: { fontWeight: "800", color: colors.social, letterSpacing: 0.2 },
});
