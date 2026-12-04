import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/src/theme";

const DOCS: Record<
  string,
  { title: string; updatedAt: string; sections: Array<{ heading: string; body: string }> }
> = {
  "kullanim-kosullari": {
    title: "Kullanım Koşulları",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Hizmet",
        body: "SocketType; elektrikli araç şarj haritası, rota planlama, haberler ve ST Sosyal özelliklerini sunar.",
      },
      {
        heading: "2. Hesap ve yaş",
        body: "Hesap oluşturmak için 18 yaşını doldurmuş olmanız gerekir.",
      },
      {
        heading: "3. İçerik",
        body: "ST Sosyal’de paylaştığınız içeriklerden siz sorumlusunuz. Uygunsuz içerik kaldırılabilir.",
      },
      {
        heading: "4. Harita verisi",
        body: "İstasyon bilgileri değişebilir; rota önerileri yardımcı niteliktedir.",
      },
    ],
  },
  gizlilik: {
    title: "Gizlilik Politikası",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Veriler",
        body: "Ad, kullanıcı adı, e-posta, doğum tarihi, favoriler, rotalar ve sosyal etkileşimler işlenebilir.",
      },
      {
        heading: "2. Amaç",
        body: "Hizmeti sunmak, kişiselleştirmek ve güvenliği sağlamak için kullanılır.",
      },
      {
        heading: "3. Haklar",
        body: "Profilinizi güncelleyebilir, destek üzerinden silme talebi iletebilirsiniz.",
      },
    ],
  },
  cerez: {
    title: "Çerez Politikası",
    updatedAt: "2026-05-04",
    sections: [
      {
        heading: "1. Web çerezleri",
        body: "Web’de oturum ve tercih çerezleri kullanılır. Mobil uygulama çerez banner’ı göstermez; cihaz depolaması oturum için kullanılır.",
      },
      {
        heading: "2. Tercih",
        body: "Web’de çerezleri kabul veya reddedebilirsiniz. Red halinde yalnızca zorunlu oturum çerezleri kalır.",
      },
    ],
  },
};

export default function LegalScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const doc = DOCS[String(slug)] ?? DOCS["kullanim-kosullari"];
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: doc.title }} />
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <Text style={styles.updated}>Son güncelleme: {doc.updatedAt}</Text>
        {doc.sections.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading}>{section.heading}</Text>
            <Text style={styles.body}>{section.body}</Text>
          </View>
        ))}
        <View style={styles.links}>
          {Object.keys(DOCS).map((key) => (
            <Pressable
              key={key}
              onPress={() => router.push(`/legal/${key}` as never)}
            >
              <Text
                style={[
                  styles.link,
                  key === slug && { color: colors.accent, fontWeight: "800" },
                ]}
              >
                {DOCS[key].title}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  updated: { color: colors.muted, marginBottom: 16 },
  section: { marginBottom: 18 },
  heading: { fontSize: 17, fontWeight: "800", color: colors.ink },
  body: { marginTop: 6, color: colors.muted, lineHeight: 22 },
  links: { marginTop: 12, gap: 10 },
  link: { color: colors.muted, fontWeight: "600" },
});
