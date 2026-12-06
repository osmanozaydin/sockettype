import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { adminApi } from "@/src/api/admin";
import { AdminGate, AdminScroll, Intro, SectionTitle, useAdminData } from "@/src/components/admin/ui";
import { colors, hexA, mono, radius, shadow } from "@/src/theme";

type Item = { href: string; title: string; subtitle: string; icon: keyof typeof Feather.glyphMap; tint: string };

const SECTIONS: { title: string; items: Item[] }[] = [
  {
    title: "Moderasyon",
    items: [
      { href: "/admin/reports", title: "Şikayetler", subtitle: "Bildirilen içerikler ve yaptırımlar", icon: "flag", tint: colors.danger },
      { href: "/admin/social", title: "ST Sosyal", subtitle: "Gönderiler, hikayeler, sosyal kullanıcılar", icon: "bar-chart-2", tint: colors.social },
      { href: "/admin/users", title: "Kullanıcılar", subtitle: "Roller ve hesap yaptırımları", icon: "users", tint: colors.accent },
    ],
  },
  {
    title: "İçerik ve veri",
    items: [
      { href: "/admin/news", title: "Haberler", subtitle: "EV haberleri yayınla ve yönet", icon: "book-open", tint: colors.news },
      { href: "/admin/brands", title: "Firmalar", subtitle: "Şarj firmaları ve EPDK senkronu", icon: "shopping-bag", tint: colors.amber },
      { href: "/admin/routes", title: "Rotalar", subtitle: "Kayıtlı kullanıcı rotaları", icon: "navigation", tint: colors.teal },
      { href: "/admin/favorites", title: "Favoriler", subtitle: "İstasyon ve firma favorileri", icon: "heart", tint: colors.social },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/llm-logs", title: "LLM logları", subtitle: "Asistan istek ve yanıtları", icon: "cpu", tint: colors.violet },
      { href: "/admin/settings", title: "Uygulama ayarları", subtitle: "Site, mobil ve LLM ayarları", icon: "settings", tint: colors.ink2 },
    ],
  },
];

export default function AdminHome() {
  return (
    <AdminGate>
      <Hub />
    </AdminGate>
  );
}

function Hub() {
  const router = useRouter();
  const { data: stats, refreshing, refresh } = useAdminData(async () => {
    const [users, routes, brands, favorites, logs, reports] = await Promise.all([
      adminApi.users(),
      adminApi.routes(),
      adminApi.brands(),
      adminApi.favorites(),
      adminApi.llmLogs("", 100),
      adminApi.reports("open"),
    ]);
    return {
      users: users.users.length,
      routes: routes.routes.length,
      brands: brands.brands.length,
      brandFavorites: favorites.brandFavorites.length,
      llmOk: logs.logs.filter((l) => l.status === "ok").length,
      llmError: logs.logs.filter((l) => l.status === "error").length,
      openReports: reports.counts.open ?? reports.groups.length,
    };
  });

  const kpis: [string, number | undefined, string?][] = [
    ["Açık şikayet", stats?.openReports, (stats?.openReports ?? 0) > 0 ? colors.danger : undefined],
    ["Kullanıcı", stats?.users],
    ["Kayıtlı rota", stats?.routes],
    ["Firma", stats?.brands],
    ["Firma favorisi", stats?.brandFavorites],
    ["LLM başarılı", stats?.llmOk, colors.teal],
    ["LLM hata", stats?.llmError, (stats?.llmError ?? 0) > 0 ? colors.danger : undefined],
  ];

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Web admin panelindeki tüm işlemler burada da var. LLM sayıları son 100 kayda göredir.</Intro>
      <View style={s.kpis}>
        {kpis.map(([label, value, tint]) => (
          <View key={label} style={s.kpi}>
            <Text style={s.kpiLabel}>{label}</Text>
            <Text style={[s.kpiValue, tint ? { color: tint } : null]}>{value ?? "—"}</Text>
          </View>
        ))}
      </View>
      {SECTIONS.map((sec) => (
        <View key={sec.title} style={{ gap: 8 }}>
          <SectionTitle>{sec.title}</SectionTitle>
          <View style={s.group}>
            {sec.items.map((it, i) => (
              <Pressable
                key={it.href}
                onPress={() => router.push(it.href as never)}
                style={({ pressed }) => [s.row, i > 0 && s.divider, pressed && { backgroundColor: colors.tint }]}
              >
                <View style={[s.icon, { backgroundColor: hexA(it.tint, 0.11), borderColor: hexA(it.tint, 0.2) }]}>
                  <Feather name={it.icon} size={16} color={it.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{it.title}</Text>
                  <Text style={s.rowSub}>{it.subtitle}</Text>
                </View>
                {it.href === "/admin/reports" && (stats?.openReports ?? 0) > 0 ? (
                  <Text style={s.count}>{stats?.openReports}</Text>
                ) : null}
                <Feather name="chevron-right" size={17} color={colors.faint} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpi: {
    flexBasis: "31%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...shadow.sm,
  },
  kpiLabel: { fontSize: 11.5, color: colors.muted },
  kpiValue: { marginTop: 4, fontFamily: mono, fontSize: 21, fontWeight: "600", color: colors.ink },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    ...shadow.sm,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 34, height: 34, borderRadius: 9, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  rowSub: { marginTop: 1, fontSize: 12.5, color: colors.muted },
  count: {
    overflow: "hidden",
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
    backgroundColor: colors.danger,
  },
});
