import { Suspense } from "react";
import { MessagesHome } from "./MessagesHome";

export const metadata = { title: "Mesajlar · ST Sosyal" };

export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesHome />
    </Suspense>
  );
}
