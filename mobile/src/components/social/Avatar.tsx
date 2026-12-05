import { Image, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";

const TONES = ["#2F6FE0", "#12925C", "#6A4FE0", "#CC3F6C", "#B7770F", "#50565F"];

function pick(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TONES[h % TONES.length];
}

export function Avatar({
  name,
  src,
  size = 38,
}: {
  name: string;
  src?: string | null;
  size?: number;
}) {
  const uri = api.absoluteUrl(src);
  return (
    <View
      style={[
        styles.root,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: pick(name) },
      ]}
    >
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} alt="" />
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.4 }]}>
          {name.trim().charAt(0).toLocaleUpperCase("tr-TR") || "?"}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  initial: { color: "#fff", fontWeight: "600" },
});
