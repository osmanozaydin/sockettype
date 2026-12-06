import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { BrandItem } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function FavoriteBrandsSettings() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [allBrands, setAllBrands] = useState<BrandItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const padBottom = glassTabClearance(insets, 16);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      setLoading(true);
      try {
        const [brands, favs] = await Promise.all([
          api.getBrands(),
          api.getFavoriteBrands(),
        ]);
        setAllBrands(brands.brands ?? []);
        setSelectedIds(new Set((favs.brands ?? []).map((b) => b.id)));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Yüklenemedi");
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const filtered = useMemo(() => {
    const query = q.trim().toLocaleLowerCase("tr-TR");
    if (!query) return allBrands;
    return allBrands.filter((b) =>
      b.name.toLocaleLowerCase("tr-TR").includes(query),
    );
  }, [allBrands, q]);

  if (!user) {
    return (
      <View style={[styles.root, { paddingBottom: padBottom }]}>
        <Text style={styles.muted}>Giriş gerekli</Text>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: padBottom }]}>
      <Text style={styles.help}>
        Seçtiğin firmalar haritada öncelikli gösterilir. Boş bırakırsan tüm
        istasyonlar gelir.
      </Text>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Firma ara…"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
      >
        {(() => {
          const renderBrand = (b: BrandItem) => {
          const checked = selectedIds.has(b.id);
          return (
            <Pressable
              key={b.id}
              style={[styles.item, checked && styles.itemActive]}
              onPress={() => {
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(b.id)) next.delete(b.id);
                  else next.add(b.id);
                  return next;
                });
              }}
            >
              <Text style={styles.itemText}>{b.name}</Text>
              <Text style={styles.check}>{checked ? "✓" : ""}</Text>
            </Pressable>
          );
          };
          const picked = filtered.filter((b) => selectedIds.has(b.id));
          const rest = filtered.filter((b) => !selectedIds.has(b.id));
          return (
            <>
              {picked.length ? (
                <Text style={styles.section}>Seçtiklerin · {picked.length}</Text>
              ) : null}
              {picked.map(renderBrand)}
              {picked.length && rest.length ? (
                <Text style={styles.section}>Diğer firmalar</Text>
              ) : null}
              {rest.map(renderBrand)}
            </>
          );
        })()}
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          style={styles.secondary}
          onPress={() => setSelectedIds(new Set())}
        >
          <Text style={styles.secondaryText}>Temizle</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, busy && { opacity: 0.6 }]}
          disabled={busy}
          onPress={() => {
            setBusy(true);
            setError(null);
            setMessage(null);
            void api
              .setFavoriteBrands(Array.from(selectedIds))
              .then(() =>
                setMessage(
                  selectedIds.size
                    ? `${selectedIds.size} firma kaydedildi`
                    : "Filtre temizlendi",
                ),
              )
              .catch((e) =>
                setError(e instanceof Error ? e.message : "Kaydedilemedi"),
              )
              .finally(() => setBusy(false));
          }}
        >
          <Text style={styles.btnText}>
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 12,
    marginBottom: 6,
    fontSize: 11.5,
    fontWeight: "600",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
  },
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  help: { color: colors.muted, marginBottom: 12 },
  muted: { color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.elevated,
    color: colors.ink,
    marginBottom: 12,
  },
  item: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.elevated,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: 6,
  },
  itemActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  itemText: { fontWeight: "700", color: colors.ink, flex: 1 },
  check: { color: colors.accentStrong, fontWeight: "600", fontSize: 16 },
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  secondary: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: colors.elevated,
  },
  secondaryText: { fontWeight: "700", color: colors.ink },
  btn: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingVertical: 14,
    alignItems: "center",
  },
  btnText: { color: colors.onAccent, fontWeight: "600" },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
  ok: {
    color: colors.accentStrong,
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
});
