import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { CatalogVariant, UserVehicle } from "@/src/api/types";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Props = {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
  embedded?: boolean;
};

export function VehiclesSheet({
  open,
  onClose,
  onChanged,
  embedded = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [variants, setVariants] = useState<CatalogVariant[]>([]);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [catalogId, setCatalogId] = useState("");
  const [plate, setPlate] = useState("");
  const [nickname, setNickname] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMessage, setOkMessage] = useState<string | null>(null);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === catalogId) ?? null,
    [variants, catalogId],
  );

  async function loadVehicles() {
    setLoading(true);
    try {
      const data = await api.getVehicles();
      setVehicles(data.vehicles ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Araçlar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setError(null);
    setOkMessage(null);
    void (async () => {
      try {
        const brandsData = await api.getCatalogBrands();
        setBrands(brandsData.brands ?? []);
      } catch {
        setBrands([]);
      }
      await loadVehicles();
    })();
  }, [open]);

  useEffect(() => {
    if (!brand) {
      setModels([]);
      setModel("");
      setVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const data = await api.getCatalogModels(brand);
      setModels(data.models ?? []);
      setModel("");
      setVariants([]);
      setCatalogId("");
    })();
  }, [brand]);

  useEffect(() => {
    if (!brand || !model) {
      setVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const data = await api.getCatalogVariants(brand, model);
      const next = data.variants ?? [];
      setVariants(next);
      setCatalogId(next[0]?.id ?? "");
    })();
  }, [brand, model]);

  async function onSubmit() {
    if (!catalogId) {
      setError("Marka, model ve versiyon seçin");
      return;
    }
    setSaving(true);
    setError(null);
    setOkMessage(null);
    try {
      await api.createVehicle({
        catalogId,
        plate: plate.trim() || null,
        nickname: nickname.trim() || null,
      });
      setOkMessage("Araç eklendi");
      setPlate("");
      setNickname("");
      await loadVehicles();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Araç eklenemedi");
    } finally {
      setSaving(false);
    }
  }

  async function removeVehicle(id: string) {
    setError(null);
    try {
      await api.deleteVehicle(id);
      setVehicles((prev) => prev.filter((v) => v.id !== id));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Silinemedi");
    }
  }

  const padBottom = glassTabClearance(insets, embedded ? 16 : 24);

  const body = (
      <View
        style={[
          styles.root,
          embedded ? { paddingTop: 12 } : { paddingTop: insets.top + 8 },
        ]}
      >
        {!embedded ? (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>Garajım</Text>
            <Text style={styles.title}>Araçlarım</Text>
            <Text style={styles.sub}>
              Katalogdan seçin; WLTP menzili otomatik gelir.
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={12}
          >
            <Text style={styles.closeText}>Kapat</Text>
          </Pressable>
        </View>
        ) : (
          <Text style={[styles.sub, { marginBottom: 12 }]}>
            Katalogdan seçin; WLTP menzili otomatik gelir.
          </Text>
        )}

        <ScrollView
          contentContainerStyle={{ paddingBottom: padBottom }}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
        >
          <View style={styles.card}>
            <Text style={styles.label}>Marka</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.chipRow}>
                {brands.map((b) => (
                  <Pressable
                    key={b}
                    onPress={() => setBrand(b)}
                    style={[styles.chip, brand === b && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        brand === b && styles.chipTextActive,
                      ]}
                    >
                      {b}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            {models.length > 0 ? (
              <>
                <Text style={[styles.label, { marginTop: 14 }]}>Model</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.chipRow}>
                    {models.map((m) => (
                      <Pressable
                        key={m}
                        onPress={() => setModel(m)}
                        style={[styles.chip, model === m && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            model === m && styles.chipTextActive,
                          ]}
                        >
                          {m}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </>
            ) : null}

            {variants.length > 0 ? (
              <>
                <Text style={[styles.label, { marginTop: 14 }]}>Versiyon</Text>
                {variants.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => setCatalogId(v.id)}
                    style={[
                      styles.variantRow,
                      catalogId === v.id && styles.variantRowActive,
                    ]}
                  >
                    <Text style={styles.variantTitle}>
                      {v.variant || v.model}
                    </Text>
                    <Text style={styles.variantMeta}>{v.wltpKm} km WLTP</Text>
                  </Pressable>
                ))}
              </>
            ) : null}

            {selectedVariant ? (
              <Text style={styles.selectedHint}>
                Seçili: {selectedVariant.brand} {selectedVariant.model} ·{" "}
                {selectedVariant.wltpKm} km
              </Text>
            ) : null}

            <Text style={[styles.label, { marginTop: 14 }]}>Plaka (opsiyonel)</Text>
            <TextInput
              value={plate}
              onChangeText={setPlate}
              placeholder="34 ABC 123"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              style={styles.input}
            />

            <Text style={[styles.label, { marginTop: 10 }]}>
              Takma ad (opsiyonel)
            </Text>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="Ev arabası"
              placeholderTextColor={colors.muted}
              style={styles.input}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {okMessage ? <Text style={styles.ok}>{okMessage}</Text> : null}

            <Pressable
              style={[styles.primaryBtn, saving && { opacity: 0.6 }]}
              disabled={saving}
              onPress={() => void onSubmit()}
            >
              <Text style={styles.primaryBtnText}>
                {saving ? "Kaydediliyor…" : "Araç ekle"}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Kayıtlı araçlar</Text>
          {loading ? (
            <ActivityIndicator color={colors.accent} />
          ) : vehicles.length === 0 ? (
            <Text style={styles.empty}>Henüz araç yok.</Text>
          ) : (
            vehicles.map((v) => (
              <View key={v.id} style={styles.vehicleCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vehicleTitle}>
                    {v.nickname ? `${v.nickname} · ` : ""}
                    {v.brand} {v.model}
                  </Text>
                  <Text style={styles.vehicleMeta}>
                    {v.variant ? `${v.variant} · ` : ""}
                    {v.wltpKm} km
                    {v.plate ? ` · ${v.plate}` : ""}
                  </Text>
                </View>
                <Pressable onPress={() => void removeVehicle(v.id)}>
                  <Text style={styles.delete}>Sil</Text>
                </Pressable>
              </View>
            ))
          )}
        </ScrollView>
      </View>
  );

  if (embedded) {
    if (!open) return null;
    return body;
  }

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet">
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  header: { flexDirection: "row", gap: 12, marginBottom: 16 },
  eyebrow: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 4,
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.5,
  },
  sub: { marginTop: 4, color: colors.muted, fontSize: 14 },
  closeBtn: {
    alignSelf: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.elevated,
  },
  closeText: { fontWeight: "700", color: colors.ink },
  card: {
    borderRadius: 26,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  label: { color: colors.muted, fontSize: 13, marginBottom: 8, fontWeight: "600" },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  chipTextActive: { color: colors.accentStrong },
  variantRow: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 8,
    backgroundColor: colors.bg,
  },
  variantRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  variantTitle: { fontWeight: "700", color: colors.ink },
  variantMeta: { marginTop: 2, color: colors.muted, fontSize: 12 },
  selectedHint: {
    marginTop: 8,
    color: colors.accentStrong,
    fontWeight: "600",
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
  },
  error: {
    marginTop: 10,
    color: colors.danger,
    fontWeight: "600",
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  ok: {
    marginTop: 10,
    color: colors.accentStrong,
    fontWeight: "600",
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  primaryBtn: {
    marginTop: 14,
    borderRadius: 16,
    backgroundColor: colors.white,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "800" },
  sectionTitle: {
    marginTop: 22,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: "800",
    color: colors.ink,
  },
  empty: { color: colors.muted },
  vehicleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.elevated,
    padding: 14,
    marginBottom: 8,
  },
  vehicleTitle: { fontWeight: "800", color: colors.ink },
  vehicleMeta: { marginTop: 2, color: colors.muted, fontSize: 13 },
  delete: { color: colors.danger, fontWeight: "700" },
});
