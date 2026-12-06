import { Feather } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "@/src/api/client";
import type { CorridorStation, GeoPlace, RoutePlan, RouteStrategy, RouteViaItem, SocketFilter } from "@/src/api/types";
import {
  SOCKET_OPTIONS,
  STRATEGY_OPTIONS,
  alongKmOf,
  formatKwh,
  formatTl,
  socketLabel,
  strategyLabel,
  thinCoords,
  timelineOf,
  toVia,
  type TimelineItem,
} from "@/src/lib/route-options";
import { colors, radius } from "@/src/theme";

/* ───────────────────────── Tercih seçici ───────────────────────── */

export function RoutePrefs({
  strategy,
  socketFilter,
  onStrategy,
  onSocketFilter,
}: {
  strategy: RouteStrategy;
  socketFilter: SocketFilter;
  onStrategy: (s: RouteStrategy) => void;
  onSocketFilter: (s: SocketFilter) => void;
}) {
  const hint = STRATEGY_OPTIONS.find((o) => o.id === strategy)?.hint;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Rota tercihi</Text>
        <View style={s.chipGrid}>
          {STRATEGY_OPTIONS.map((o) => {
            const on = strategy === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => onStrategy(o.id)}
                style={[s.chip, on && s.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                {o.id === "auto" ? <Feather name="star" size={12} color={on ? colors.onAccent : colors.ink2} /> : null}
                <Text style={[s.chipText, on && s.chipTextOn]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {hint ? <Text style={s.hint}>{hint}</Text> : null}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={s.label}>Şarj soketi</Text>
        <View style={s.seg}>
          {SOCKET_OPTIONS.map((o) => {
            const on = socketFilter === o.id;
            return (
              <Pressable
                key={o.id}
                onPress={() => onSocketFilter(o.id)}
                style={[s.segBtn, on && s.segBtnOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[s.segText, on && s.segTextOn]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/* ───────────────────────── Düzenlenebilir durak listesi ───────────────────────── */

type PickerState = { mode: "replace"; index: number; aroundKm: number } | { mode: "add" } | null;

export function EditableStops({
  plan,
  busy,
  focusedStopId,
  onFocusStop,
  onApply,
}: {
  plan: RoutePlan;
  busy: boolean;
  focusedStopId: number | null;
  onFocusStop?: (stationId: number) => void;
  onApply: (via: RouteViaItem[], fill: boolean) => void;
}) {
  const items = useMemo(() => timelineOf(plan), [plan]);
  const [selected, setSelected] = useState<number | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [pendingPlace, setPendingPlace] = useState<GeoPlace | null>(null);
  const [pinned, setPinned] = useState<Set<number>>(() => new Set());

  const apply = (next: TimelineItem[], fill = false) => {
    setSelected(null);
    onApply(toVia(next), fill);
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    apply(next);
  };

  const remove = (i: number) => apply(items.filter((_, k) => k !== i));

  const placeStation = (st: CorridorStation) => {
    setPinned((p) => new Set(p).add(st.id));
    const entry: TimelineItem = {
      kind: "charge",
      along: st.alongKm,
      stop: {
        order: 0,
        stationId: st.id,
        title: st.title,
        brand: st.brand,
        lat: st.lat,
        lng: st.lng,
        alongRouteKm: st.alongKm,
        arriveSoc: 0,
        departSoc: 0,
        available: st.available,
      },
    };
    const next = [...items];
    if (picker?.mode === "replace") next[picker.index] = entry;
    else {
      const at = next.findIndex((it) => it.along > st.alongKm);
      next.splice(at < 0 ? next.length : at, 0, entry);
    }
    setPicker(null);
    apply(next);
  };

  const addWaypoint = (regenerate: boolean) => {
    if (!pendingPlace) return;
    const along = alongKmOf(plan.coords, pendingPlace.lat, pendingPlace.lng);
    const wp: TimelineItem = {
      kind: "waypoint",
      along,
      wp: { label: pendingPlace.label, lat: pendingPlace.lat, lng: pendingPlace.lng, alongRouteKm: along, arriveSoc: 0 },
    };
    const base = regenerate ? items.filter((it) => it.kind === "waypoint" || pinned.has(it.stop.stationId)) : items;
    const next = [...base];
    const at = next.findIndex((it) => it.along > along);
    next.splice(at < 0 ? next.length : at, 0, wp);
    setPendingPlace(null);
    apply(next, regenerate);
  };

  const warnings = plan.warnings ?? [];
  const batteryWarn = warnings.some((w) => /batarya/i.test(w));
  const tags = [
    plan.strategy && plan.strategy !== "auto" ? strategyLabel(plan.strategy) : null,
    plan.socketFilter && plan.socketFilter !== "any" ? socketLabel(plan.socketFilter) : null,
    plan.edited ? "Elle düzenlendi" : null,
  ].filter((x): x is string => Boolean(x));

  return (
    <View style={{ gap: 10 }}>
      {tags.length ? (
        <View style={s.tagRow}>
          {tags.map((t) => (
            <View key={t} style={s.tag}>
              <Text style={s.tagText}>{t}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {plan.chargeTimeSec || plan.chargeCost ? (
        <View style={s.totals}>
          <View style={s.total}>
            <Text style={s.hint}>Toplam şarj</Text>
            <Text style={s.totalValue}>{plan.chargeTimeSec ? `${Math.round(plan.chargeTimeSec / 60)} dk` : "—"}</Text>
          </View>
          <View style={s.total}>
            <Text style={s.hint}>Tahmini ücret</Text>
            <Text style={s.totalValue}>{plan.chargeCost != null ? `~${formatTl(plan.chargeCost)}` : "Bilinmiyor"}</Text>
          </View>
        </View>
      ) : null}

      {warnings.length ? (
        <View style={s.warnBox}>
          {warnings.map((w) => (
            <View key={w} style={s.warnRow}>
              <Feather name="alert-triangle" size={13} color={colors.warn} style={{ marginTop: 2 }} />
              <Text style={s.warnText}>{w}</Text>
            </View>
          ))}
          {plan.edited && batteryWarn ? (
            <Pressable style={[s.btn, s.btnPrimary]} disabled={busy} onPress={() => onApply(toVia(items), true)}>
              <Feather name="zap" size={14} color={colors.onAccent} />
              <Text style={[s.btnText, { color: colors.onAccent }]}>Eksik şarj duraklarını ekle</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View>
        <View style={s.endRow}>
          <View style={[s.endDot, { backgroundColor: colors.ink }]}>
            <Text style={s.endDotText}>A</Text>
          </View>
          <Text style={s.endLabel} numberOfLines={1}>
            {plan.origin.label}
          </Text>
        </View>

        {items.length === 0 ? <Text style={[s.hint, { paddingLeft: 40, paddingVertical: 6 }]}>Ara şarj gerekmiyor.</Text> : null}

        {items.map((it, i) => {
          const isSel = selected === i;
          const prevAlong = i === 0 ? 0 : items[i - 1].along;
          const legKm = Math.max(0, Math.round(it.along - prevAlong));
          if (it.kind === "waypoint") {
            return (
              <View key={`wp-${i}`} style={[s.item, isSel && s.itemSel]}>
                <Pressable style={s.itemMain} onPress={() => setSelected(isSel ? null : i)}>
                  <View style={[s.badge, { backgroundColor: colors.amber }]}>
                    <Feather name="flag" size={13} color="#fff" />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.title} numberOfLines={2}>
                      {it.wp.label}
                    </Text>
                    <Text style={s.hint}>
                      Ara durak · +{legKm} km · varış %{it.wp.arriveSoc}
                    </Text>
                    {it.wp.warning ? <Text style={[s.hint, { color: colors.danger }]}>{it.wp.warning}</Text> : null}
                  </View>
                </Pressable>
                {isSel ? <RowActions i={i} n={items.length} busy={busy} onMove={move} onRemove={remove} /> : null}
              </View>
            );
          }
          const st = it.stop;
          const focused = focusedStopId === st.stationId;
          return (
            <View key={`st-${st.stationId}-${i}`} style={[s.item, (isSel || focused) && s.itemSel]}>
              <Pressable
                style={s.itemMain}
                onPress={() => {
                  onFocusStop?.(st.stationId);
                  setSelected(isSel ? null : i);
                }}
              >
                <View style={[s.badge, { backgroundColor: colors.accent }]}>
                  <Text style={s.badgeText}>{st.order}</Text>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Text style={[s.title, { flexShrink: 1 }]} numberOfLines={2}>
                      {st.title}
                    </Text>
                    {pinned.has(st.stationId) ? <Feather name="map-pin" size={12} color={colors.accent} /> : null}
                  </View>
                  <Text style={s.hint}>
                    {st.brand} · +{legKm} km
                  </Text>
                  <View style={s.tagRow}>
                    <View style={[s.pill, { backgroundColor: colors.warnSoft }]}>
                      <Text style={[s.pillText, { color: colors.warn }]}>%{st.arriveSoc}</Text>
                    </View>
                    <Feather name="arrow-right" size={11} color={colors.faint} />
                    <View style={[s.pill, { backgroundColor: colors.tealSoft }]}>
                      <Text style={[s.pillText, { color: colors.teal }]}>%{st.departSoc}</Text>
                    </View>
                    {st.socketType ? (
                      <View style={[s.pill, { backgroundColor: colors.accentSoft }]}>
                        <Text style={[s.pillText, { color: colors.accent }]}>
                          {st.socketType}
                          {st.powerKw ? ` ${Math.round(st.powerKw)} kW` : ""}
                        </Text>
                      </View>
                    ) : null}
                    {!st.available ? (
                      <View style={[s.pill, { backgroundColor: colors.tint }]}>
                        <Text style={[s.pillText, { color: colors.muted }]}>Meşgul olabilir</Text>
                      </View>
                    ) : null}
                  </View>
                  {st.chargeMin != null || st.pricePerKwh != null ? (
                    <Text style={s.meta}>
                      {[
                        st.chargeMin != null ? `~${st.chargeMin} dk şarj` : null,
                        st.pricePerKwh != null ? formatKwh(st.pricePerKwh) : null,
                        st.cost != null ? `~${formatTl(st.cost)}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  ) : null}
                  {st.warning ? <Text style={[s.hint, { color: colors.warn }]}>{st.warning}</Text> : null}
                </View>
                <Feather name={isSel ? "chevron-up" : "more-horizontal"} size={16} color={colors.faint} />
              </Pressable>
              {isSel ? (
                <RowActions
                  i={i}
                  n={items.length}
                  busy={busy}
                  onMove={move}
                  onRemove={remove}
                  onReplace={() => setPicker({ mode: "replace", index: i, aroundKm: st.alongRouteKm })}
                />
              ) : null}
            </View>
          );
        })}

        <View style={s.endRow}>
          <View style={[s.endDot, { backgroundColor: colors.danger }]}>
            <Text style={s.endDotText}>B</Text>
          </View>
          <Text style={s.endLabel} numberOfLines={1}>
            {plan.destination.label}
          </Text>
        </View>
      </View>

      {pendingPlace ? (
        <View style={s.askBox}>
          <Text style={s.askText}>
            <Text style={{ fontWeight: "700" }}>{pendingPlace.label}</Text> ara durak olarak eklenecek. Yeni durağa göre şarj
            durakları yeniden oluşturulsun mu?
          </Text>
          <Pressable style={[s.btn, s.btnPrimary]} disabled={busy} onPress={() => addWaypoint(true)}>
            <Text style={[s.btnText, { color: colors.onAccent }]}>Evet, yeniden oluştur</Text>
          </Pressable>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable style={[s.btn, { flex: 1 }]} disabled={busy} onPress={() => addWaypoint(false)}>
              <Text style={s.btnText}>Hayır, sadece ekle</Text>
            </Pressable>
            <Pressable style={[s.btn, { flex: 1 }]} onPress={() => setPendingPlace(null)}>
              <Text style={s.btnText}>Vazgeç</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable
          style={[s.btn, { flex: 1 }, (busy || items.length >= 12) && { opacity: 0.5 }]}
          disabled={busy || items.length >= 12}
          onPress={() => setPicker({ mode: "add" })}
        >
          <Feather name="zap" size={14} color={colors.ink} />
          <Text style={s.btnText}>İstasyon ekle</Text>
        </Pressable>
        <Pressable
          style={[s.btn, { flex: 1 }, (busy || items.length >= 12) && { opacity: 0.5 }]}
          disabled={busy || items.length >= 12}
          onPress={() => setPlaceOpen(true)}
        >
          <Feather name="plus" size={14} color={colors.ink} />
          <Text style={s.btnText}>Durak ekle</Text>
        </Pressable>
      </View>
      {plan.edited ? (
        <Pressable
          style={[s.btn, s.btnQuiet]}
          disabled={busy}
          onPress={() => {
            setPinned(new Set());
            onApply(toVia(items.filter((it) => it.kind === "waypoint")), true);
          }}
        >
          <Feather name="star" size={13} color={colors.ink2} />
          <Text style={[s.btnText, { color: colors.ink2 }]}>Şarj duraklarını sistem seçsin</Text>
        </Pressable>
      ) : null}
      {busy ? (
        <View style={{ flexDirection: "row", gap: 8, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="small" color={colors.muted} />
          <Text style={s.hint}>Rota güncelleniyor…</Text>
        </View>
      ) : null}

      <StationPicker
        state={picker}
        plan={plan}
        exclude={plan.stops.map((x) => x.stationId)}
        onClose={() => setPicker(null)}
        onPick={placeStation}
      />
      <PlaceSearch
        visible={placeOpen}
        onClose={() => setPlaceOpen(false)}
        onPick={(p) => {
          setPlaceOpen(false);
          setPendingPlace(p);
        }}
      />
    </View>
  );
}

function RowActions({
  i,
  n,
  busy,
  onMove,
  onRemove,
  onReplace,
}: {
  i: number;
  n: number;
  busy: boolean;
  onMove: (i: number, dir: -1 | 1) => void;
  onRemove: (i: number) => void;
  onReplace?: () => void;
}) {
  return (
    <View style={s.actions}>
      {onReplace ? (
        <Pressable style={s.actBtn} disabled={busy} onPress={onReplace}>
          <Feather name="repeat" size={13} color={colors.ink} />
          <Text style={s.actText}>Değiştir</Text>
        </Pressable>
      ) : null}
      <Pressable
        style={[s.actBtn, i === 0 && { opacity: 0.4 }]}
        disabled={busy || i === 0}
        onPress={() => onMove(i, -1)}
        accessibilityLabel="Yukarı taşı"
      >
        <Feather name="arrow-up" size={14} color={colors.ink} />
      </Pressable>
      <Pressable
        style={[s.actBtn, i === n - 1 && { opacity: 0.4 }]}
        disabled={busy || i === n - 1}
        onPress={() => onMove(i, 1)}
        accessibilityLabel="Aşağı taşı"
      >
        <Feather name="arrow-down" size={14} color={colors.ink} />
      </Pressable>
      <Pressable style={s.actBtn} disabled={busy} onPress={() => onRemove(i)}>
        <Feather name="trash-2" size={13} color={colors.danger} />
        <Text style={[s.actText, { color: colors.danger }]}>Kaldır</Text>
      </Pressable>
    </View>
  );
}

/* ───────────────────────── İstasyon seçici ───────────────────────── */

function SheetHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <View style={s.sheetHead}>
      <View style={{ width: 60 }} />
      <Text style={s.sheetTitle}>{title}</Text>
      <Pressable onPress={onClose} hitSlop={8} style={{ width: 60, alignItems: "flex-end" }}>
        <Text style={s.sheetDone}>Kapat</Text>
      </Pressable>
    </View>
  );
}

function StationPicker({
  state,
  plan,
  exclude,
  onClose,
  onPick,
}: {
  state: PickerState;
  plan: RoutePlan;
  exclude: number[];
  onClose: () => void;
  onPick: (st: CorridorStation) => void;
}) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ key: string; list: CorridorStation[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = state != null;
  const aroundKm = state?.mode === "replace" ? state.aroundKm : undefined;
  const key = `${open}|${aroundKm ?? ""}|${q.trim()}|${plan.socketFilter ?? "any"}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const handle = setTimeout(
      () => {
        api
          .routeStations({
            coords: thinCoords(plan.coords),
            aroundKm,
            windowKm: aroundKm != null ? 45 : undefined,
            q: q.trim() || undefined,
            socketFilter: plan.socketFilter ?? "any",
            exclude: exclude.slice(0, 30),
            limit: 40,
          })
          .then((d) => {
            if (cancelled) return;
            setError(null);
            setResult({ key, list: d.stations });
          })
          .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "İstasyonlar yüklenemedi"));
      },
      q ? 350 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = open && result?.key !== key && !error;
  const list = result?.list ?? [];
  const close = () => {
    setQ("");
    onClose();
  };

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <SheetHead title={state?.mode === "replace" ? "Durağı değiştir" : "İstasyon ekle"} onClose={close} />
        <View style={s.searchWrap}>
          <Feather name="search" size={15} color={colors.faint} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="İstasyon ya da firma ara"
            placeholderTextColor={colors.faint}
            style={s.searchInput}
          />
          {loading ? <ActivityIndicator size="small" color={colors.faint} /> : null}
        </View>
        <Text style={[s.hint, { paddingHorizontal: 16, paddingBottom: 6 }]}>
          {state?.mode === "replace"
            ? "Bu durağın yakınındaki, rota üzerindeki istasyonlar."
            : "Seçtiğin istasyon güzergahtaki yerine eklenir."}
        </Text>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 8 }} keyboardShouldPersistTaps="handled">
          {error ? <Text style={[s.hint, { color: colors.danger }]}>{error}</Text> : null}
          {!loading && !list.length && !error ? (
            <Text style={[s.hint, { textAlign: "center", marginTop: 20 }]}>Uygun istasyon bulunamadı.</Text>
          ) : null}
          {list.map((st) => {
            const price = [st.dcPrice, st.acPrice].filter((x): x is number => x != null);
            return (
              <Pressable
                key={st.id}
                style={({ pressed }) => [s.pickRow, pressed && { opacity: 0.7 }, loading && { opacity: 0.6 }]}
                onPress={() => {
                  setQ("");
                  onPick(st);
                }}
              >
                <View style={s.pickIcon}>
                  <Feather name="zap" size={15} color={colors.accent} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={s.title} numberOfLines={2}>
                    {st.title}
                  </Text>
                  <Text style={s.hint}>
                    {st.brand} · {Math.round(st.alongKm)}. km
                    {st.offsetKm >= 0.5 ? ` · yoldan ${st.offsetKm.toLocaleString("tr-TR")} km` : " · yol üstünde"}
                  </Text>
                  <View style={s.tagRow}>
                    {st.dcKw ? (
                      <View style={[s.pill, { backgroundColor: colors.accentSoft }]}>
                        <Text style={[s.pillText, { color: colors.accent }]}>DC {Math.round(st.dcKw)} kW</Text>
                      </View>
                    ) : null}
                    {st.acKw ? (
                      <View style={[s.pill, { backgroundColor: colors.tint }]}>
                        <Text style={[s.pillText, { color: colors.ink2 }]}>AC {Math.round(st.acKw)} kW</Text>
                      </View>
                    ) : null}
                    {price.length ? (
                      <View style={[s.pill, { backgroundColor: colors.tealSoft }]}>
                        <Text style={[s.pillText, { color: colors.teal }]}>{formatKwh(Math.min(...price))}</Text>
                      </View>
                    ) : null}
                    {!st.known ? (
                      <View style={[s.pill, { backgroundColor: colors.tint }]}>
                        <Text style={[s.pillText, { color: colors.muted }]}>Detay alınamadı</Text>
                      </View>
                    ) : null}
                    {!st.available ? (
                      <View style={[s.pill, { backgroundColor: colors.warnSoft }]}>
                        <Text style={[s.pillText, { color: colors.warn }]}>Meşgul olabilir</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

/* ───────────────────────── Ara durak arama ───────────────────────── */

function PlaceSearch({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (p: GeoPlace) => void }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ q: string; list: GeoPlace[] } | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (!visible || term.length < 2) return;
    let cancelled = false;
    const handle = setTimeout(() => {
      api
        .geocode(term)
        .then((d) => !cancelled && setResult({ q: term, list: d.results ?? [] }))
        .catch(() => !cancelled && setResult({ q: term, list: [] }));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [q, visible]);

  const term = q.trim();
  const list = term.length >= 2 && result ? result.list : [];
  const loading = term.length >= 2 && result?.q !== term;
  const close = () => {
    setQ("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <SheetHead title="Ara durak ekle" onClose={close} />
        <View style={s.searchWrap}>
          <Feather name="search" size={15} color={colors.faint} />
          <TextInput
            autoFocus
            value={q}
            onChangeText={setQ}
            placeholder="Şehir, adres ya da mekan"
            placeholderTextColor={colors.faint}
            style={s.searchInput}
          />
          {loading ? <ActivityIndicator size="small" color={colors.faint} /> : null}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 4 }} keyboardShouldPersistTaps="handled">
          {term.length < 2 ? (
            <Text style={[s.hint, { textAlign: "center", marginTop: 16 }]}>Uğramak istediğin yeri yaz.</Text>
          ) : null}
          {!loading && term.length >= 2 && !list.length ? (
            <Text style={[s.hint, { textAlign: "center", marginTop: 16 }]}>Sonuç yok.</Text>
          ) : null}
          {list.map((p) => (
            <Pressable
              key={`${p.lat},${p.lng}`}
              style={({ pressed }) => [s.placeRow, pressed && { backgroundColor: colors.tint }]}
              onPress={() => {
                setQ("");
                onPick(p);
              }}
            >
              <Feather name="map-pin" size={15} color={colors.accent} />
              <Text style={[s.title, { flex: 1, fontWeight: "500" }]} numberOfLines={2}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 16 },
  meta: { fontSize: 12, color: colors.ink2 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  chipTextOn: { color: colors.onAccent },
  seg: {
    flexDirection: "row",
    padding: 2,
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: colors.sunken,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segBtn: { flex: 1, height: 32, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  segBtnOn: { backgroundColor: colors.surface, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segText: { fontSize: 13, fontWeight: "600", color: colors.faint },
  segTextOn: { color: colors.ink },
  tagRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.accentSoft },
  tagText: { fontSize: 11.5, fontWeight: "600", color: colors.accent },
  totals: { flexDirection: "row", gap: 8 },
  total: { flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: colors.tint, gap: 2 },
  totalValue: { fontSize: 15, fontWeight: "700", color: colors.ink },
  warnBox: { gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: colors.warnSoft },
  warnRow: { flexDirection: "row", gap: 6 },
  warnText: { flex: 1, fontSize: 12.5, color: colors.ink, lineHeight: 17 },
  endRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 },
  endDot: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#fff" },
  endDotText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  endLabel: { flex: 1, fontSize: 13, color: colors.ink2 },
  item: { borderRadius: radius.lg, padding: 8, marginVertical: 2 },
  itemSel: { backgroundColor: colors.tint },
  itemMain: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  badge: { width: 28, height: 28, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  badgeText: { color: "#fff", fontSize: 12.5, fontWeight: "800" },
  title: { fontSize: 14, fontWeight: "700", color: colors.ink },
  pill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill },
  pillText: { fontSize: 11, fontWeight: "700" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8, paddingLeft: 38 },
  actBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  actText: { fontSize: 12.5, fontWeight: "600", color: colors.ink },
  askBox: { gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.accentSoft },
  askText: { fontSize: 13, color: colors.ink, lineHeight: 18 },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnQuiet: { backgroundColor: "transparent", borderColor: "transparent", height: 34 },
  btnText: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  sheetTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  sheetDone: { fontSize: 15, fontWeight: "600", color: colors.accent },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  pickRow: {
    flexDirection: "row",
    gap: 10,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pickIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.sunken,
    alignItems: "center",
    justifyContent: "center",
  },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 8, borderRadius: radius.md },
});
