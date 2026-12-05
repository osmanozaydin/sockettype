import type { Metadata } from "next";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { PostDetail } from "./PostDetail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = await prisma.post
    .findUnique({
      where: { id },
      select: {
        text: true,
        imageUrl: true,
        user: { select: { name: true, username: true, bannedAt: true } },
      },
    })
    .catch(() => null);
  if (!post || post.user.bannedAt) return { title: "Gönderi · ST Sosyal" };
  const who = post.user.username ? `@${post.user.username}` : post.user.name;
  const text = post.text?.trim() || "Görsel paylaşım";
  return {
    title: `${who}: “${text.slice(0, 60)}${text.length > 60 ? "…" : ""}” · ST Sosyal`,
    description: text.slice(0, 200),
    openGraph: {
      title: `${who} ST Sosyal'de paylaştı`,
      description: text.slice(0, 200),
      images: post.imageUrl ? [post.imageUrl] : undefined,
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <PostDetail id={id} />
    </Suspense>
  );
}
