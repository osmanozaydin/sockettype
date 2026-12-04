import { prisma } from "@/lib/prisma";

export async function writeLlmLog(input: {
  provider: string;
  kind: string;
  model: string;
  status: string;
  durationMs: number;
  request: unknown;
  response?: unknown;
  error?: string;
  userId?: string | null;
  meta?: unknown;
}) {
  try {
    await prisma.llmLog.create({
      data: {
        provider: input.provider,
        kind: input.kind,
        model: input.model,
        status: input.status,
        durationMs: input.durationMs,
        requestJson: JSON.stringify(input.request ?? {}),
        responseJson:
          input.response === undefined
            ? null
            : JSON.stringify(input.response),
        error: input.error ?? null,
        userId: input.userId ?? null,
        metaJson: input.meta ? JSON.stringify(input.meta) : null,
      },
    });
  } catch (error) {
    console.error("writeLlmLog failed", error);
  }
}
