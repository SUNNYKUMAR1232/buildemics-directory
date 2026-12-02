import { type ZodType, type ZodTypeDef } from "zod";

const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

export type LlmProvider = "gemini" | "openai";
export type PipelineExecutionMode = "llm" | "heuristic-fallback";

export interface CallStructuredJsonLlmOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  fallback: () => T | Promise<T>;
  timeoutMs?: number;
}

export interface StructuredJsonLlmResult<T> {
  data: T;
  mode: PipelineExecutionMode;
  provider?: LlmProvider;
  warning?: string;
}

/**
 * Returns true if either GEMINI_API_KEY or OPENAI_API_KEY is configured in the environment.
 */
export function hasConfiguredLlmProvider(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()
  );
}

/**
 * Strips optional Markdown code fences and extracts the JSON payload text.
 */
function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim();
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
}

function parseAndValidateJson<T>(
  rawText: string,
  schema: ZodType<T, ZodTypeDef, unknown>
): T {
  const cleaned = extractJsonText(rawText);
  const parsed: unknown = JSON.parse(cleaned);
  const validated = schema.safeParse(parsed);

  if (!validated.success) {
    const issueSummary = validated.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Structured JSON validation failed (${issueSummary})`);
  }

  return validated.data;
}

async function callGeminiJson<T>(
  apiKey: string,
  options: CallStructuredJsonLlmOptions<T>
): Promise<T> {
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: options.systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: options.userPrompt }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const rawText = parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();

  if (!rawText) {
    throw new Error("Gemini API returned an empty response body");
  }

  return parseAndValidateJson(rawText, options.schema);
}

async function callOpenAiJson<T>(
  apiKey: string,
  options: CallStructuredJsonLlmOptions<T>
): Promise<T> {
  const baseUrl = (
    process.env.OPENAI_BASE_URL?.trim() || DEFAULT_OPENAI_BASE_URL
  ).replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: options.systemPrompt },
        { role: "user", content: options.userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API returned HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
      };
    }>;
  };

  const rawText = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!rawText) {
    throw new Error("OpenAI API returned an empty message content");
  }

  return parseAndValidateJson(rawText, options.schema);
}

/**
 * Calls a configured LLM provider (Gemini or OpenAI-compatible) expecting a strict
 * Zod-validated JSON payload, with a 20s timeout and guaranteed fallback execution
 * so the application never fails offline or without API keys.
 */
export async function callStructuredJsonLLM<T>(
  options: CallStructuredJsonLlmOptions<T>
): Promise<StructuredJsonLlmResult<T>> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  const attempts: Array<{
    provider: LlmProvider;
    run: () => Promise<T>;
  }> = [];

  if (geminiKey) {
    attempts.push({
      provider: "gemini",
      run: () => callGeminiJson(geminiKey, options),
    });
  }

  if (openaiKey) {
    attempts.push({
      provider: "openai",
      run: () => callOpenAiJson(openaiKey, options),
    });
  }

  if (attempts.length === 0) {
    const data = await options.fallback();
    return {
      data,
      mode: "heuristic-fallback",
    };
  }

  const errors: string[] = [];

  for (const attempt of attempts) {
    try {
      const data = await attempt.run();
      return {
        data,
        mode: "llm",
        provider: attempt.provider,
      };
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : "Unknown LLM error";
      errors.push(`${attempt.provider}: ${reason}`);
    }
  }

  const data = await options.fallback();
  return {
    data,
    mode: "heuristic-fallback",
    warning: `LLM call failed (${errors.join(" | ")}); used deterministic fallback.`,
  };
}
