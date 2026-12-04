import { Platform } from "react-native";

/**
 * Relay — SocketType design system (shared with web).
 * Warm paper background, white surfaces, 1px hairlines, graphite ink
 * primary, tone-tinted badges and mono uppercase eyebrows.
 * Keys from earlier themes are kept so every screen picks up the palette.
 */
export const colors = {
  bg: "#F5F4F1",
  sunken: "#ECEAE6",
  elevated: "#FFFFFF",
  surface: "#FFFFFF",
  surface2: "#FAF9F7",
  surface3: "#F2F1EE",
  glass: "rgba(245,244,241,0.82)",
  glassStrong: "rgba(255,255,255,0.96)",
  ink: "#15171A",
  ink2: "#50565F",
  muted: "#50565F",
  faint: "#80868F",
  line: "rgba(20,22,26,0.075)",
  lineStrong: "rgba(20,22,26,0.12)",
  line3: "rgba(20,22,26,0.2)",
  accent: "#2F6FE0",
  accentStrong: "#2259C0",
  accentSoft: "rgba(47,111,224,0.12)",
  teal: "#12925C",
  tealSoft: "rgba(18,146,92,0.12)",
  /** Text/icon colour on accent or ink fills */
  onAccent: "#FFFFFF",
  danger: "#CF3D36",
  dangerSoft: "rgba(207,61,54,0.10)",
  warn: "#B7770F",
  warnSoft: "rgba(183,119,15,0.13)",
  available: "#12925C",
  availableSoft: "rgba(18,146,92,0.12)",
  busy: "#B7770F",
  social: "#CC3F6C",
  socialSoft: "rgba(204,63,108,0.11)",
  news: "#6A4FE0",
  violet: "#6A4FE0",
  amber: "#C86F1A",
  cyan: "#0E8A99",
  white: "#FFFFFF",
  /** Subtle ink tint for pressed / filled states */
  tint: "rgba(20,22,26,0.05)",
};

/** Kept as tuples for LinearGradient call sites — intentionally flat colours. */
export const gradients = {
  brand: [colors.ink, colors.ink] as const,
  social: [colors.social, colors.social] as const,
  news: [colors.news, colors.news] as const,
  night: [colors.bg, colors.bg] as const,
};

export const radius = { xs: 5, sm: 7, md: 10, lg: 14, xl: 20, pill: 999 };

/** Headings use the system sans (SF / Roboto) with tight tracking — no serif. */
export const serif = undefined;

/** Monospace for eyebrows, kbd hints and figures. */
export const mono = Platform.select({ ios: "Menlo", default: "monospace" });

/** Relay eyebrow: mono, uppercase, small, tracked. */
export const eyebrow = {
  fontFamily: mono,
  fontSize: 10.5,
  letterSpacing: 0.9,
  textTransform: "uppercase" as const,
  color: colors.faint,
};

/** Tone helpers: tinted background / border for an accent colour. */
export function toneBg(hex: string, alpha = 0.11) {
  return hexA(hex, alpha);
}

export function hexA(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export const shadow = {
  sm: {
    shadowColor: "#14161A",
    shadowOpacity: 0.06,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  md: {
    shadowColor: "#14161A",
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
};
