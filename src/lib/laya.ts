import { getAppSettings } from "@/lib/app-settings";
import { writeLlmLog } from "@/lib/llm-log";

const DEFAULT_BASE = "https://evren-llmapi.ssyz.org.tr/v1";
const DEFAULT_MODEL = "laya";

/** Laya SystemOne question shapes — score criteria zorunlu (level 0 önce). */
export type LayaQuestion =
  | {
      type: "noul";
      instructions: string;
      criteria?: { true?: string; false?: string };
    }
  | {
      type: "score";
      instructions: string;
      /** Sıralı seviye açıklamaları, index 0 = en düşük */
      criteria: string[];
    }
  | {
      type: "choice";
      instructions: string;
      criteria: Record<string, string> | string[];
    };

type LayaRawAnswer = {
  type?: string;
  noul?: number;
  yes?: number;
  no?: number;
  score?: number;
  choice?: string;
  legend?: Record<string, string>;
  probabilities?: Record<string, number>;
  confidence?: number;
  answer_confidence?: number;
};

export type LayaNoulAnswer = {
  type: "noul";
  noul: number;
  confidence?: number;
};

export type LayaScoreAnswer = {
  type: "score";
  /** Beklenen seviye (0 .. criteria.length-1), kesirli olabilir */
  score: number;
  levelCount: number;
  confidence?: number;
};

export type LayaChoiceAnswer = {
  type: "choice";
  choice: string;
  probs: Record<string, number>;
  confidence?: number;
};

export type LayaAnswers = Record<
  string,
  LayaNoulAnswer | LayaScoreAnswer | LayaChoiceAnswer
>;

type LayaResponse = {
  answers?: Record<string, LayaRawAnswer>;
  error?: string | { message?: string };
};

export function layaConfigured() {
  return Boolean(process.env.EVREN_API_KEY?.trim());
}

function normalizeAnswers(
  raw: Record<string, LayaRawAnswer>,
  questions: Record<string, LayaQuestion>,
): LayaAnswers {
  const out: LayaAnswers = {};
  for (const [key, a] of Object.entries(raw)) {
    const q = questions[key];
    if (
      a.type === "score" ||
      (typeof a.score === "number" && a.type !== "noul" && a.type !== "choice")
    ) {
      const levelCount =
        q?.type === "score" ? Math.max(2, q.criteria.length) : 2;
      out[key] = {
        type: "score",
        score: Number(a.score),
        levelCount,
        confidence: a.confidence,
      };
      continue;
    }
    if (a.type === "noul" || typeof a.noul === "number") {
      const noul =
        typeof a.noul === "number"
          ? a.noul
          : typeof a.yes === "number"
            ? a.yes
            : 0;
      out[key] = {
        type: "noul",
        noul,
        confidence: a.confidence,
      };
      continue;
    }
    if (a.type === "choice" || typeof a.choice === "string") {
      out[key] = {
        type: "choice",
        choice: a.choice ?? "",
        probs: a.probabilities ?? {},
        confidence: a.confidence,
      };
    }
  }
  return out;
}

export async function layaSystemOne(params: {
  state: string;
  questions: Record<string, LayaQuestion>;
  model?: string;
  timeoutMs?: number;
  userId?: string | null;
}): Promise<LayaAnswers> {
  const apiKey = process.env.EVREN_API_KEY?.trim();
  if (!apiKey) throw new Error("EVREN_API_KEY tanımlı değil");

  const settings = await getAppSettings().catch(() => null);
  const base = (process.env.EVREN_API_BASE?.trim() || DEFAULT_BASE).replace(
    /\/$/,
    "",
  );
  const model =
    params.model?.trim() ||
    settings?.llm.layaModel?.trim() ||
    process.env.EVREN_LAYA_MODEL?.trim() ||
    DEFAULT_MODEL;

  // Validate score questions before wire
  for (const [id, q] of Object.entries(params.questions)) {
    if (q.type === "score") {
      if (!Array.isArray(q.criteria) || q.criteria.length < 2) {
        throw new Error(
          `Laya score '${id}' için criteria en az 2 seviye listesi olmalı`,
        );
      }
    }
  }

  const payload = {
    model,
    state: params.state,
    questions: params.questions,
  };

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? 8_000,
  );

  try {
    const res = await fetch(`${base}/systemone`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json()) as LayaResponse;
    const durationMs = Date.now() - started;
    if (!res.ok) {
      const msg =
        typeof data.error === "string"
          ? data.error
          : data.error?.message ?? `Laya hatası (${res.status})`;
      await writeLlmLog({
        provider: "evren",
        kind: "systemone",
        model,
        status: "error",
        durationMs,
        request: payload,
        response: data,
        error: msg,
        userId: params.userId,
      });
      throw new Error(msg);
    }
    if (!data.answers) {
      await writeLlmLog({
        provider: "evren",
        kind: "systemone",
        model,
        status: "error",
        durationMs,
        request: payload,
        response: data,
        error: "Laya boş yanıt döndü",
        userId: params.userId,
      });
      throw new Error("Laya boş yanıt döndü");
    }
    const answers = normalizeAnswers(data.answers, params.questions);
    await writeLlmLog({
      provider: "evren",
      kind: "systemone",
      model,
      status: "ok",
      durationMs,
      request: payload,
      response: data,
      userId: params.userId,
    });
    return answers;
  } catch (error) {
    if (!(error instanceof Error && error.message.includes("Laya"))) {
      await writeLlmLog({
        provider: "evren",
        kind: "systemone",
        model,
        status: "error",
        durationMs: Date.now() - started,
        request: payload,
        error: error instanceof Error ? error.message : "unknown",
        userId: params.userId,
      });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** noul = P(true). threshold üzerindeyse true. */
export function layaYes(answers: LayaAnswers, key: string, threshold = 0.55) {
  const a = answers[key];
  if (!a || a.type !== "noul") return false;
  return a.noul >= threshold;
}

/** Ham beklenen seviye (0 .. n-1). */
export function layaScore(answers: LayaAnswers, key: string) {
  const a = answers[key];
  if (!a || a.type !== "score") return null;
  return a.score;
}

/** Skoru 0–1 aralığına normalize eder. */
export function layaScore01(answers: LayaAnswers, key: string) {
  const a = answers[key];
  if (!a || a.type !== "score") return null;
  const denom = Math.max(1, a.levelCount - 1);
  return Math.min(1, Math.max(0, a.score / denom));
}
