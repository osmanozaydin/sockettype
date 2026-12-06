import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { adminApi } from "@/src/api/admin";
import { api } from "@/src/api/client";
import {
  AdminGate,
  AdminScroll,
  Badge,
  Btn,
  BtnRow,
  Card,
  Empty,
  Field,
  Intro,
  Loading,
  Meta,
  Notice,
  SectionTitle,
  ToggleRow,
  confirmThen,
  useAdminData,
} from "@/src/components/admin/ui";
import { compressImage } from "@/src/lib/media";
import { colors, radius } from "@/src/theme";

export default function AdminNews() {
  return (
    <AdminGate>
      <News />
    </AdminGate>
  );
}

function News() {
  const { data, refreshing, refresh, reload, error } = useAdminData(() => adminApi.news());
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [published, setPublished] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      setMessage({ text: ok, ok: true });
      await reload();
      return true;
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "İşlem başarısız", ok: false });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pickCover = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    setUploading(true);
    try {
      const file = await compressImage(res.assets[0].uri, "post");
      const up = await api.uploadFile({ uri: file.uri, mimeType: file.mimeType }, "news");
      setCoverImage(up.url);
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Görsel yüklenemedi", ok: false });
    } finally {
      setUploading(false);
    }
  };

  const create = async () => {
    const ok = await run(
      () => adminApi.createNews({ title: title.trim(), summary: summary.trim(), content: content.trim(), coverImage, published }),
      published ? "Haber yayınlandı" : "Taslak kaydedildi",
    );
    if (ok) {
      setTitle("");
      setSummary("");
      setContent("");
      setCoverImage("");
    }
  };

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Uygulamadaki “EV Haberleri” bölümünde görünen içerikler.</Intro>
      <Card>
        <SectionTitle>Yeni haber</SectionTitle>
        <Field placeholder="Başlık" value={title} onChangeText={setTitle} />
        <Field placeholder="Özet" value={summary} onChangeText={setSummary} multiline />
        <Field placeholder="İçerik" value={content} onChangeText={setContent} multiline style={{ minHeight: 160 }} />
        {coverImage ? <Image alt="" source={{ uri: coverImage }} style={s.cover} resizeMode="cover" /> : null}
        <BtnRow>
          <Btn
            label={uploading ? "Yükleniyor…" : coverImage ? "Kapağı değiştir" : "Kapak görseli seç"}
            icon="image"
            disabled={uploading}
            onPress={() => void pickCover()}
          />
          {coverImage ? <Btn label="Kapağı kaldır" variant="danger" onPress={() => setCoverImage("")} /> : null}
        </BtnRow>
        <ToggleRow label="Hemen yayınla" value={published} onChange={setPublished} />
        <Btn
          label={busy ? "Kaydediliyor…" : "Kaydet"}
          variant="primary"
          small={false}
          disabled={busy || uploading || !title.trim() || !summary.trim() || !content.trim()}
          onPress={() => void create()}
        />
      </Card>
      <Notice text={message?.text ?? error} error={message ? !message.ok : Boolean(error)} />

      <SectionTitle>Haberler</SectionTitle>
      {!data ? <Loading /> : null}
      {data?.articles.map((a) => (
        <Card key={a.id}>
          <View style={s.row}>
            {a.coverImage ? <Image alt="" source={{ uri: a.coverImage }} style={s.thumb} resizeMode="cover" /> : null}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.title} numberOfLines={2}>
                {a.title}
              </Text>
              <Meta>/{a.slug}</Meta>
              <Badge tone={a.published ? "teal" : "muted"}>{a.published ? "Yayında" : "Taslak"}</Badge>
            </View>
          </View>
          <Text style={s.summary} numberOfLines={3}>
            {a.summary}
          </Text>
          <BtnRow>
            <Btn
              label={a.published ? "Yayından kaldır" : "Yayınla"}
              disabled={busy}
              onPress={() => void run(() => adminApi.setNewsPublished(a.id, !a.published), a.published ? "Yayından kaldırıldı" : "Yayınlandı")}
            />
            <Btn
              label="Sil"
              variant="danger"
              disabled={busy}
              onPress={() => confirmThen("Haber silinsin mi?", a.title, () => void run(() => adminApi.deleteNews(a.id), "Haber silindi"))}
            />
          </BtnRow>
        </Card>
      ))}
      {data && !data.articles.length ? <Empty text="Henüz haber yok." /> : null}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: radius.md, backgroundColor: colors.surface3 },
  row: { flexDirection: "row", gap: 12 },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.surface3 },
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  summary: { fontSize: 13, lineHeight: 18, color: colors.muted },
});
