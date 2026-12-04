import { Platform } from "react-native";

/**
 * "Midnight Current" — SocketType dark design system (shared with web).
 * Keys from the old light theme are kept so every screen picks up the new palette.
 */
export const colors = {
  bg: "#05070B",
  elevated: "#0F141E",
  surface: "#0F141E",
  surface2: "#151B27",
  surface3: "#1C2433",
  glass: "rgba(13,18,28,0.78)",
  glassStrong: "rgba(11,15,23,0.96)",
  ink: "#F3F6FB",
  ink2: "#C9D1DE",
  muted: "#8892A6",
  faint: "#566074",
  line: "rgba(255,255,255,0.08)",
  lineStrong: "rgba(255,255,255,0.14)",
  accent: "#3D8BFF",
  accentStrong: "#8DB8FF",
  accentSoft: "rgba(61,139,255,0.14)",
  teal: "#1FD8B0",
  tealSoft: "rgba(31,216,176,0.14)",
  onAccent: "#041021",
  danger: "#FF5D6C",
  dangerSoft: "rgba(255,93,108,0.12)",
  warn: "#FFB547",
  warnSoft: "rgba(255,181,71,0.13)",
  available: "#1FD8B0",
  availableSoft: "rgba(31,216,176,0.13)",
  busy: "#FFB547",
  social: "#FF5C93",
  socialSoft: "rgba(255,92,147,0.14)",
  white: "#FFFFFF",
};

export const gradients = {
  brand: ["#3D8BFF", "#1FD8B0"] as const,
  social: ["#FF5C93", "#FF9A4D"] as const,
  news: ["#8B7CFF", "#3D8BFF"] as const,
  night: ["#0B1424", "#05070B"] as const,
};

export const radius = { sm: 12, md: 16, lg: 22, xl: 28, pill: 999 };

export const mono = Platform.select({ ios: "Menlo", default: "monospace" });
