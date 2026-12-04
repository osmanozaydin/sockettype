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
}): Promise<EvrenMessage> {
  const apiKey = process.env.EVREN_API_KEY?.trim();
  if (!apiKey) throw new Error("EVREN_API_KEY tanımlı değil");

  const base = (process.env.EVREN_API_BASE?.trim() || DEFAULT_BASE).replace(
    /\/$/,
    "",
  );
  const model = process.env.EVREN_MODEL?.trim() || DEFAULT_MODEL;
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
      body: JSON.stringify({
        model,
        messages: params.messages,
        tools: params.tools,
        tool_choice: params.toolChoice ?? (params.tools ? "auto" : undefined),
        max_tokens: params.maxTokens ?? 2048,
        stream: false,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const data = (await res.json()) as EvrenChatResponse;
    if (!res.ok) {
      throw new Error(
        data.error?.message ?? `Evren LLM hatası (${res.status})`,
      );
    }
    const message = data.choices?.[0]?.message;
    if (!message) throw new Error("Evren LLM boş yanıt döndü");
    return message;
  } finally {
    clearTimeout(timer);
  }
}
