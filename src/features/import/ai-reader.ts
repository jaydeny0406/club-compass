import "server-only";
// Reads a school's document with Claude, Anthropic's AI service. The client finds its own sign-in:
// an ANTHROPIC_API_KEY setting, or `ant auth login` on a developer's computer (see the README).
// Nothing here is kept: the caller gets the answers and the number of tokens used.
import Anthropic, { APIConnectionError, APIError, APIUserAbortError, AuthenticationError, CredentialsError } from "@anthropic-ai/sdk";
import type { z } from "zod";
import { clubReadingSchema, outlineSchema } from "@/lib/import/reading-schema";
import { answerFormat } from "./ai-format";
import { CLUB_INSTRUCTIONS, clubRequest, OUTLINE_INSTRUCTIONS, outlineRequest } from "./ai-prompts";
import { addUsage, NO_USAGE, ReaderProblem, type DirectoryReader, type Usage } from "./reader";

const MODEL = "claude-opus-5-6";
// Below the page's own time limit, and below the 4 minutes after which a club is handed out again.
const OUTLINE_LIMIT = { maxTokens: 64_000, milliseconds: 280_000 };
const CLUB_LIMIT = { maxTokens: 16_000, milliseconds: 220_000 };

const NOT_CONNECTED = "The AI service isn't connected. Ask the person who runs this site to connect it (the steps are in the guide for going online).";

type Question<T> = { schema: z.ZodType<T>; instructions: string; request: string; limit: { maxTokens: number; milliseconds: number } };

/** One question with a fixed answer format. An answer that doesn't fit the format is asked for once more. */
async function ask<T>({ schema, instructions, request, limit }: Question<T>): Promise<{ value: T; usage: Usage }> {
  const format = answerFormat(schema);
  const signal = AbortSignal.timeout(limit.milliseconds);
  let usage = NO_USAGE;
  try {
    const client = new Anthropic();
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const message = await client.beta.messages
        .stream(
          {
            model: MODEL,
            max_tokens: limit.maxTokens,
            // When the model's safety checks decline a request, the service tries another Claude model.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { format, effort: "medium" },
            system: [{ type: "text", text: instructions, cache_control: { type: "ephemeral" } }],
            messages: [{ role: "user", content: request }],
          },
          { signal },
        )
        .finalMessage();
      usage = addUsage(usage, {
        input: message.usage.input_tokens,
        cacheWrite: message.usage.cache_creation_input_tokens ?? 0,
        cacheRead: message.usage.cache_read_input_tokens ?? 0,
        output: message.usage.output_tokens,
      });
      if (message.stop_reason === "refusal") throw new ReaderProblem("The AI service declined to read this part. Please add it by hand.", "club");
      if (message.stop_reason === "max_tokens" || message.stop_reason === "model_context_window_exceeded") {
        throw new ReaderProblem("This part of the document is too long to read in one go.", "club");
      }
      if (message.stop_reason === "end_turn") {
        const answer = schema.safeParse(parseJson(message.content.findLast((block) => block.type === "text")?.text));
        if (answer.success) return { value: answer.data, usage };
      }
      // "schema_enforcement_failed", or an answer that isn't in the right format: ask again.
    }
    throw new ReaderProblem("The AI's answer for this part couldn't be used. Try again, or add it by hand.", "club");
  } catch (error) {
    throw toProblem(error);
  }
}

function parseJson(text: string | undefined): unknown {
  try {
    return JSON.parse(text ?? "");
  } catch {
    return null;
  }
}

/** Says what went wrong in words an administrator can act on, without details of the document. */
function toProblem(error: unknown): ReaderProblem {
  if (error instanceof ReaderProblem) return error;
  if (error instanceof CredentialsError || error instanceof AuthenticationError) return new ReaderProblem(NOT_CONNECTED, "service");
  if (error instanceof APIUserAbortError || (error instanceof Error && error.name === "TimeoutError")) {
    return new ReaderProblem("The AI service took too long to answer. Please try again.", "service");
  }
  if (error instanceof APIConnectionError) return new ReaderProblem("The AI service couldn't be reached. Check the internet connection and try again.", "service");
  if (error instanceof APIError) {
    const said = error.apiMessage ?? "";
    console.error("Directory import: the AI request failed", { status: error.status, type: error.type, requestId: error.requestID });
    if (error.status === 402 || /credit balance|spend limit|usage limits/i.test(said) || /spend_limit/.test(error.errorCode ?? "")) {
      return new ReaderProblem("The AI account is out of credit or has reached its spending limit. Add credit to it, then continue.", "service");
    }
    if (/retention/i.test(said)) return new ReaderProblem("The AI account's data settings don't allow this model. It needs 30-day data retention.", "service");
    if (error.status === 401 || error.status === 403 || error.status === 404) return new ReaderProblem("The AI account isn't allowed to use the reading model.", "service");
    if (error.status === 429 || (error.status ?? 500) >= 500) return new ReaderProblem("The AI service is busy right now.", "busy");
    return new ReaderProblem("The AI service couldn't read this part of the document.", "club");
  }
  console.error("Directory import: reading failed", error instanceof Error ? error.name : "unknown error");
  return new ReaderProblem("Something went wrong while reading. Please try again.", "club");
}

export const aiReader: DirectoryReader = {
  async outline(lines) {
    const { value, usage } = await ask({ schema: outlineSchema, instructions: OUTLINE_INSTRUCTIONS, request: outlineRequest(lines), limit: OUTLINE_LIMIT });
    return { outline: value, usage };
  },
  async readClub(club) {
    const { value, usage } = await ask({ schema: clubReadingSchema, instructions: CLUB_INSTRUCTIONS, request: clubRequest(club), limit: CLUB_LIMIT });
    return { reading: value, usage };
  },
};

/** Whether the AI service can be used. Asks for the model's name only, which is free. */
export async function checkAiConnection(): Promise<{ connected: true } | { connected: false; message: string }> {
  try {
    await new Anthropic().models.retrieve(MODEL, {}, { timeout: 8_000, maxRetries: 0 });
    return { connected: true };
  } catch (error) {
    return { connected: false, message: toProblem(error).message };
  }
}
