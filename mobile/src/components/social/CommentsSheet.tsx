import { Feather } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialComment } from "@/src/api/types";
import { timeAgo } from "@/src/lib/time";
import { colors, eyebrow, radius } from "@/src/theme";
import { startReport } from "@/src/lib/report";
import { Avatar } from "./Avatar";

type Props = {
  postId: string | null;
  canComment: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onCountChange: (postId: string, count: number) => void;
};

export function CommentsSheet(props: Props) {
  return (
    <Modal
      visible={Boolean(props.postId)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={props.onClose}
    >
      {props.postId ? <CommentsBody key={props.postId} {...props} postId={props.postId} /> : null}
    </Modal>
  );
}

function CommentsBody({
  postId,
  canComment,
  onClose,
  onRequireAuth,
  onCountChange,
}: Props & { postId: string }) {
  const insets = useSafeAreaInsets();
  const [comments, setComments] = useState<SocialComment[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getComments(postId)
      .then((d) => {
        if (!cancelled) setComments(d.comments);
      })
      .catch((e) => {
        if (cancelled) return;
        setComments([]);
        setError(e instanceof Error ? e.message : "Yorumlar yüklenemedi");
      });
    return () => {
      cancelled = true;
    };
  }, [postId]);

  const submit = () => {
    if (!canComment) {
      onRequireAuth();
      return;
    }
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    api
      .addComment(postId, value)
      .then((d) => {
        setComments((prev) => [...(prev ?? []), d.comment]);
        onCountChange(postId, d.commentCount);
        setText("");
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Yorum gönderilemedi"))
      .finally(() => setBusy(false));
  };

  const remove = (id: string) => {
    api
      .deleteComment(id)
      .then((d) => {
        setComments((prev) => (prev ?? []).filter((c) => c.id !== id));
        onCountChange(postId, d.commentCount);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Silinemedi"));
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.head}>
        <View>
          <Text style={eyebrow}>ST Sosyal</Text>
          <Text style={styles.title}>Yorumlar</Text>
        </View>
        <Pressable onPress={onClose} style={styles.close} hitSlop={8}>
          <Feather name="x" size={18} color={colors.ink} />
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {comments === null ? (
        <ActivityIndicator color={colors.social} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={comments}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 16, gap: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <Text style={styles.empty}>Henüz yorum yok. İlk yorumu sen yaz.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Avatar name={item.user.name} src={item.user.avatarUrl} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={styles.meta}>
                  <Text style={styles.user}>{item.user.username}</Text> ·{" "}
                  {timeAgo(item.createdAt)}
                </Text>
                <Text style={styles.text}>{item.text}</Text>
              </View>
              {item.canDelete ? (
                <Pressable onPress={() => remove(item.id)} hitSlop={8}>
                  <Feather name="trash-2" size={14} color={colors.faint} />
                </Pressable>
              ) : canComment ? (
                <Pressable
                  onPress={() =>
                    startReport({
                      targetType: "comment",
                      targetId: item.id,
                      user: { id: item.user.id, username: item.user.username },
                      onBlocked: (uid) => setComments((prev) => (prev ?? []).filter((c) => c.user.id !== uid)),
                    })
                  }
                  hitSlop={8}
                  accessibilityLabel="Yorumu şikayet et"
                >
                  <Feather name="flag" size={13} color={colors.faint} />
                </Pressable>
              ) : null}
            </View>
          )}
        />
      )}

      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          onFocus={() => {
            if (!canComment) onRequireAuth();
          }}
          placeholder={canComment ? "Yorum yaz…" : "Yorum için giriş yap"}
          placeholderTextColor={colors.faint}
          maxLength={500}
          style={styles.input}
          returnKeyType="send"
          onSubmitEditing={submit}
        />
        <Pressable
          onPress={submit}
          disabled={busy || !text.trim()}
          style={[styles.send, (busy || !text.trim()) && { opacity: 0.45 }]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Feather name="send" size={16} color="#fff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  head: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  title: { marginTop: 4, fontSize: 22, fontWeight: "600", letterSpacing: -0.6, color: colors.ink },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  error: { marginHorizontal: 16, marginTop: 12, color: colors.danger, fontWeight: "600" },
  empty: { marginTop: 40, textAlign: "center", color: colors.muted },
  row: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  meta: { fontSize: 12.5, color: colors.faint },
  user: { fontWeight: "600", color: colors.ink },
  text: { marginTop: 2, fontSize: 14.5, lineHeight: 20, color: colors.ink },
  composer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sunken,
    color: colors.ink,
    fontSize: 15,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.social,
  },
});
