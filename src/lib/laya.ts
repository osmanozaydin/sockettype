import { getAppSettings } from "@/lib/app-settings";
import { writeLlmLog } from "@/lib/llm-log";

const DEFAULT_BASE = "https://evren-llmapi.ssyz.org.tr/v1";
const DEFAULT_MODEL = "laya";

export type LayaQuestion =
  | { type: "noul"; instructions: string }
  | { type: "score"; instructions: string }
  | {
      type: "choice";
      instructions: string;
      choices: string[];
    };

export type LayaNoulAnswer = {
  type: "noul";
  yes: number;
  no: number;
};

export type LayaScoreAnswer = {
  type: "score";
  score: number;
};

export type LayaChoiceAnswer = {
  type: "choice";
  probs: Record<string, number>;
};

export type LayaAnswers = Record<
  string,
  LayaNoulAnswer | LayaScoreAnswer | LayaChoiceAnswer
>;

type LayaResponse = {
  answers?: LayaAnswers;
  error?: string | { message?: string };
};

export function layaConfigured() {
  return Boolean(process.env.EVREN_API_KEY?.trim());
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
    return data.answers;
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

export function layaYes(answers: LayaAnswers, key: string, threshold = 0.55) {
  const a = answers[key];
  if (!a || a.type !== "noul") return false;
  return a.yes >= threshold;
}

export function layaScore(answers: LayaAnswers, key: string) {
  const a = answers[key];
  if (!a || a.type !== "score") return null;
  return a.score;
}
