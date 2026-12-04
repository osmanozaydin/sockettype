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
}): Promise<LayaAnswers> {
  const apiKey = process.env.EVREN_API_KEY?.trim();
  if (!apiKey) throw new Error("EVREN_API_KEY tanımlı değil");

  const base = (process.env.EVREN_API_BASE?.trim() || DEFAULT_BASE).replace(
    /\/$/,
    "",
  );
  const model =
    params.model?.trim() ||
    process.env.EVREN_LAYA_MODEL?.trim() ||
    DEFAULT_MODEL;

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
      body: JSON.stringify({
        model,
        state: params.state,
        questions: params.questions,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json()) as LayaResponse;
    if (!res.ok) {
      const msg =
        typeof data.error === "string"
          ? data.error
          : data.error?.message ?? `Laya hatası (${res.status})`;
      throw new Error(msg);
    }
    if (!data.answers) throw new Error("Laya boş yanıt döndü");
    return data.answers;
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
