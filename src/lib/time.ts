/** "3 dk", "2 sa", "5 g" gibi kısa göreli zaman */
export function timeAgo(iso: string | Date) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const diff = Math.max(0, Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "şimdi";
  if (diff < 3600) return `${Math.floor(diff / 60)} dk`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} sa`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} g`;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
}
