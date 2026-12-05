import { useCallback } from "react";
import { api } from "@/src/api/client";
import { PostList } from "@/src/components/social/PostList";

export default function SavedPostsScreen() {
  const load = useCallback(() => api.getSocialPosts({ mode: "saved" }).then((d) => d.posts), []);
  return (
    <PostList
      load={load}
      removeOnUnsave
      emptyTitle="Henüz bir şey kaydetmedin"
      emptyCopy="Gönderilerdeki yer imi simgesine dokun. Kaydettiklerini yalnızca sen görürsün."
    />
  );
}
