import { getAppSettings } from "@/lib/app-settings";
import { writeLlmLog } from "@/lib/llm-log";

const DEFAULT_BASE = "https://evren-llmapi.ssyz.org.tr/v1";
const DEFAULT_MODEL = "deepseek-v4.1-flash";

export type EvrenTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type EvrenMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  name?: string;
};

export type EvrenChatResponse = {
  choices?: Array<{
    message?: EvrenMessage;
    finish_reason?: string;
  }>;
  error?: { message?: string };
};

export function evrenConfigured() {
  return Boolean(process.env.EVREN_API_KEY?.trim());
}

export async function evrenChat(params: {
  messages: EvrenMessage[];
  tools?: EvrenTool[];
  toolChoice?: "auto" | "none" | { type: "function"; function: { name: string } };
  maxTokens?: number;
  timeoutMs?: number;
  userId?: string | null;
}): Promise<EvrenMessage> {
  const apiKey = process.env.EVREN_API_KEY?.trim();
  if (!apiKey) throw new Error("EVREN_API_KEY tanımlı değil");

  const settings = await getAppSettings().catch(() => null);
  const base = (process.env.EVREN_API_BASE?.trim() || DEFAULT_BASE).replace(
    /\/$/,
    "",
  );
  const model =
    settings?.llm.chatModel?.trim() ||
    process.env.EVREN_MODEL?.trim() ||
    DEFAULT_MODEL;

  const payload = {
    model,
    messages: params.messages,
    tools: params.tools,
    tool_choice: params.toolChoice ?? (params.tools ? "auto" : undefined),
    max_tokens: params.maxTokens ?? 2048,
    stream: false,
  };

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? 25_000,
  );

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json()) as EvrenChatResponse;
    const durationMs = Date.now() - started;
    if (!res.ok) {
      const err =
        data.error?.message ?? `Evren LLM hatası (${res.status})`;
      await writeLlmLog({
        provider: "evren",
        kind: "chat",
        model,
        status: "error",
        durationMs,
        request: payload,
        response: data,
        error: err,
        userId: params.userId,
      });
      throw new Error(err);
    }
    const message = data.choices?.[0]?.message;
    if (!message) {
      await writeLlmLog({
        provider: "evren",
        kind: "chat",
        model,
        status: "error",
        durationMs,
        request: payload,
        response: data,
        error: "Evren LLM boş yanıt döndü",
        userId: params.userId,
      });
      throw new Error("Evren LLM boş yanıt döndü");
    }
    await writeLlmLog({
      provider: "evren",
      kind: "chat",
      model,
      status: "ok",
      durationMs,
      request: payload,
      response: data,
      userId: params.userId,
    });
    return message;
  } catch (error) {
    if (!(error instanceof Error && error.message.includes("Evren"))) {
      await writeLlmLog({
        provider: "evren",
        kind: "chat",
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
