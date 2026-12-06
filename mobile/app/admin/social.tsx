import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { adminApi, type AdminPostRow, type AdminSocialUserRow, type AdminStoryRow } from "@/src/api/admin";
import { RestrictionBadges, UserModeration } from "@/src/components/admin/UserModeration";
import {
  AdminGate,
  AdminScroll,
  Badge,
  Btn,
  BtnRow,
  Card,
  Chips,
  Empty,
  Field,
  Intro,
  Loading,
  Meta,
  Notice,
  confirmThen,
  fmtDate,
  useAdminData,
} from "@/src/components/admin/ui";
import { colors, radius } from "@/src/theme";

type Tab = "posts" | "stories" | "users";
type Data = { posts?: AdminPostRow[]; stories?: AdminStoryRow[]; users?: AdminSocialUserRow[] };

const TABS = [
  ["posts", "Gönderiler"],
  ["stories", "Hikayeler"],
  ["users", "Kullanıcılar"],
] as const;

export default function AdminSocial() {
  return (
    <AdminGate>
      <Social />
    </AdminGate>
  );
}

function Social() {
  const [tab, setTab] = useState<Tab>("posts");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, refreshing, refresh, reload, error } = useAdminData<Data>(async () => {
    if (tab === "posts") return { posts: (await adminApi.socialPosts()).posts };
    if (tab === "stories") return { stories: (await adminApi.socialStories()).stories };
    return { users: (await adminApi.socialUsers()).users };
  }, [tab]);

  const done = (text: string, ok: boolean) => {
    setMessage({ text, ok });
    if (ok) void reload();
  };

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      await adminApi.socialAction(body);
      done("İşlem tamamlandı", true);
    } catch (e) {
      done(e instanceof Error ? e.message : "İşlem başarısız", false);
    } finally {
      setBusy(false);
    }
  };

  const q = query.trim().toLocaleLowerCase("tr-TR");
  const match = (...parts: (string | null | undefined)[]) =>
    !q || parts.some((p) => p?.toLocaleLowerCase("tr-TR").includes(q));

  const posts = data?.posts?.filter((p) => match(p.text, p.user.name, p.user.username, p.user.email));
  const stories = data?.stories?.filter((st) => match(st.text, st.user.name, st.user.username, st.user.email));
  const users = data?.users?.filter((u) => match(u.name, u.username, u.email));

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>ST Sosyal içerikleri ve kullanıcıları. Silme işlemleri geri alınamaz.</Intro>
      <Chips items={TABS} value={tab} onChange={setTab} />
      <Field placeholder="Ara: metin, isim, kullanıcı adı, e-posta" value={query} onChangeText={setQuery} autoCapitalize="none" />
      <Notice text={message?.text ?? error} error={message ? !message.ok : Boolean(error)} />
      {!data ? <Loading /> : null}

      {posts?.map((post) => (
        <Card key={post.id}>
          <Author u={post.user} />
          {post.imageUrl ? <Image alt="" source={{ uri: post.imageUrl }} style={s.img} resizeMode="cover" /> : null}
          {post.text ? <Text style={s.text}>{post.text}</Text> : null}
          <Meta>
            ♥ {post.likeCount} · {fmtDate(post.createdAt)}
          </Meta>
          <BtnRow>
            <Btn
              label="Gönderiyi sil"
              variant="danger"
              disabled={busy}
              onPress={() => confirmThen("Gönderi silinsin mi?", "Bu işlem geri alınamaz.", () => void act({ action: "delete_post", postId: post.id }))}
            />
            <Btn
              label="Kullanıcıyı banla"
              disabled={busy || Boolean(post.user.bannedAt)}
              onPress={() =>
                confirmThen(`@${post.user.username} banlansın mı?`, "Hesap kalıcı olarak banlanır.", () =>
                  void act({ action: "ban_user", userId: post.user.id, reason: "Uygunsuz paylaşım" }),
                )
              }
            />
          </BtnRow>
        </Card>
      ))}
      {posts && !posts.length ? <Empty text="Gönderi yok." /> : null}

      {stories?.map((story) => (
        <Card key={story.id}>
          <Author u={story.user} />
          <Image alt="" source={{ uri: story.imageUrl }} style={[s.img, { aspectRatio: 9 / 12 }]} resizeMode="cover" />
          {story.text ? <Text style={s.text}>{story.text}</Text> : null}
          <Meta>{fmtDate(story.createdAt)}</Meta>
          <BtnRow>
            <Btn
              label="Hikayeyi sil"
              variant="danger"
              disabled={busy}
              onPress={() => confirmThen("Hikaye silinsin mi?", "Bu işlem geri alınamaz.", () => void act({ action: "delete_story", storyId: story.id }))}
            />
          </BtnRow>
        </Card>
      ))}
      {stories && !stories.length ? <Empty text="Hikaye yok." /> : null}

      {users?.map((u) => <UserCard key={u.id} u={u} onDone={done} />)}
      {users && !users.length ? <Empty text="Kullanıcı yok." /> : null}
    </AdminScroll>
  );
}

function Author({ u }: { u: AdminPostRow["user"] }) {
  const router = useRouter();
  return (
    <Pressable onPress={() => u.username && router.push(`/user/${u.username}` as never)} style={s.author}>
      <Text style={s.name} numberOfLines={1}>
        {u.name} <Text style={s.handle}>@{u.username}</Text>
      </Text>
      {u.bannedAt ? <Badge tone="danger">Banlı</Badge> : null}
    </Pressable>
  );
}

function UserCard({ u, onDone }: { u: AdminSocialUserRow; onDone: (text: string, ok: boolean) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => u.username && router.push(`/user/${u.username}` as never)}>
        <Text style={s.name}>
          {u.name} {u.username ? <Text style={s.handle}>@{u.username}</Text> : null}
        </Text>
        <Meta>{u.email}</Meta>
      </Pressable>
      <Meta>
        {u._count.posts} gönderi · {u._count.stories} hikaye · {u._count.followers} takipçi
      </Meta>
      <View style={s.badges}>
        {u.bannedAt ? <Badge tone="danger">{`Banlı${u.banReason ? ` — ${u.banReason}` : ""}`}</Badge> : <Badge tone="blue">{u.role}</Badge>}
      </View>
      <RestrictionBadges r={u.restrictions} />
      <Pressable onPress={() => setOpen((v) => !v)}>
        <Text style={s.link}>{open ? "Yaptırımları gizle" : "Yaptırım uygula…"}</Text>
      </Pressable>
      {open ? <UserModeration userId={u.id} isAdmin={u.role === "ADMIN"} restrictions={u.restrictions} onDone={onDone} /> : null}
    </Card>
  );
}

const s = StyleSheet.create({
  img: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.surface3 },
  text: { fontSize: 14, lineHeight: 20, color: colors.ink },
  author: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flexShrink: 1, fontSize: 14.5, fontWeight: "600", color: colors.ink },
  handle: { fontWeight: "400", color: colors.muted },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  link: { fontSize: 13, fontWeight: "600", color: colors.accent },
});
