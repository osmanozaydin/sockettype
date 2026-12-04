export function slugify(input: string): string {
  return input
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#([\p{L}\p{N}_]+)/gu) ?? [];
  const tags = matches
    .map((m) => m.slice(1).toLocaleLowerCase("tr-TR"))
    .filter(Boolean);
  return [...new Set(tags)];
}

export function makeUsernameBase(name: string, email: string): string {
  const fromName = slugify(name).replace(/-/g, "");
  const fromEmail = slugify(email.split("@")[0] ?? "user").replace(/-/g, "");
  const base = (fromName || fromEmail || "user").slice(0, 20);
  return base || "user";
}
