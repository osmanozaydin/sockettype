import { prisma } from "@/lib/prisma";

export const DEFAULT_APP_SETTINGS = {
  site: {
    title: "SocketType",
    supportEmail: "destek@sockettype.com",
    maintenanceMode: false,
  },
  mobile: {
    minAppVersion: "1.0.0",
    forceUpdate: false,
    routeUsesFavoriteBrands: true,
    showBrandFallbackPrompt: true,
  },
  llm: {
    enabled: true,
    chatModel: "deepseek-v4.1-flash",
    layaModel: "laya",
    useLayaGate: true,
    useDeepSeekTools: true,
    maxToolRounds: 6,
  },
} as const;

export type AppSettings = {
  site: {
    title: string;
    supportEmail: string;
    maintenanceMode: boolean;
  };
  mobile: {
    minAppVersion: string;
    forceUpdate: boolean;
    routeUsesFavoriteBrands: boolean;
    showBrandFallbackPrompt: boolean;
  };
  llm: {
    enabled: boolean;
    chatModel: string;
    layaModel: string;
    useLayaGate: boolean;
    useDeepSeekTools: boolean;
    maxToolRounds: number;
  };
};

function deepMerge<T extends Record<string, unknown>>(
  base: T,
  patch: Partial<T> | undefined,
): T {
  if (!patch) return base;
  const out = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof (base as Record<string, unknown>)[key] === "object"
    ) {
      (out as Record<string, unknown>)[key] = deepMerge(
        (base as Record<string, unknown>)[key] as Record<string, unknown>,
        value as Record<string, unknown>,
      );
    } else if (value !== undefined) {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

export async function getAppSettings(): Promise<AppSettings> {
  const rows = await prisma.appSetting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const parse = (key: string) => {
    try {
      return map[key] ? JSON.parse(map[key]) : undefined;
    } catch {
      return undefined;
    }
  };

  return {
    site: deepMerge(
      { ...DEFAULT_APP_SETTINGS.site },
      parse("site") as Partial<AppSettings["site"]>,
    ),
    mobile: deepMerge(
      { ...DEFAULT_APP_SETTINGS.mobile },
      parse("mobile") as Partial<AppSettings["mobile"]>,
    ),
    llm: deepMerge(
      { ...DEFAULT_APP_SETTINGS.llm },
      parse("llm") as Partial<AppSettings["llm"]>,
    ),
  };
}

export async function saveAppSettings(patch: {
  site?: Partial<AppSettings["site"]>;
  mobile?: Partial<AppSettings["mobile"]>;
  llm?: Partial<AppSettings["llm"]>;
}) {
  const current = await getAppSettings();
  const next: AppSettings = {
    site: deepMerge(current.site, patch.site),
    mobile: deepMerge(current.mobile, patch.mobile),
    llm: deepMerge(current.llm, patch.llm),
  };

  await prisma.$transaction([
    prisma.appSetting.upsert({
      where: { key: "site" },
      create: { key: "site", value: JSON.stringify(next.site) },
      update: { value: JSON.stringify(next.site) },
    }),
    prisma.appSetting.upsert({
      where: { key: "mobile" },
      create: { key: "mobile", value: JSON.stringify(next.mobile) },
      update: { value: JSON.stringify(next.mobile) },
    }),
    prisma.appSetting.upsert({
      where: { key: "llm" },
      create: { key: "llm", value: JSON.stringify(next.llm) },
      update: { value: JSON.stringify(next.llm) },
    }),
  ]);

  return next;
}
