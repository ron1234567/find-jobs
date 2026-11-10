import { anthropic, type AnthropicLanguageModelOptions } from '@ai-sdk/anthropic';
import { defaultSettingsMiddleware, wrapLanguageModel, type LanguageModelMiddleware } from 'ai';

/** Running token totals for this process, so tests and scripts can report what they spent. */
export const tokenUsage = { calls: 0, input: 0, cacheRead: 0, cacheWrite: 0, output: 0 };

const countTokens: LanguageModelMiddleware = {
  wrapGenerate: async ({ doGenerate }) => {
    const result = await doGenerate();
    const { inputTokens, outputTokens } = result.usage;
    tokenUsage.calls++;
    tokenUsage.input += inputTokens.total ?? 0;
    tokenUsage.cacheRead += inputTokens.cacheRead ?? 0;
    tokenUsage.cacheWrite += inputTokens.cacheWrite ?? 0;
    tokenUsage.output += outputTokens.total ?? 0;
    return result;
  },
};

/** Totals since process start, or since `since` (a copy of tokenUsage taken earlier). */
export function formatTokenUsage(since?: typeof tokenUsage) {
  const u = since
    ? (Object.fromEntries(Object.entries(tokenUsage).map(([k, v]) => [k, v - since[k as keyof typeof tokenUsage]])) as typeof tokenUsage)
    : tokenUsage;
  return `${u.calls} model calls, ${u.input.toLocaleString()} input tokens (${u.cacheRead.toLocaleString()} read from cache), ${u.output.toLocaleString()} output tokens`;
}

type Effort = NonNullable<AnthropicLanguageModelOptions['effort']>;

/**
 * One model for every stage (profile, search agent, screening, tailoring, fact-check):
 * Claude Haiku 5.5 at low effort, the cheapest setup. Low effort means less thinking,
 * fewer tool calls and shorter answers. Override with MODEL / EFFORT in .env.local.
 * Reads ANTHROPIC_API_KEY from the environment.
 */
export const model = wrapLanguageModel({
  model: anthropic(process.env.MODEL ?? 'claude-haiku-5-5'),
  middleware: [
    defaultSettingsMiddleware({
      settings: {
        providerOptions: {
          anthropic: { effort: (process.env.EFFORT as Effort | undefined) ?? 'low' } satisfies AnthropicLanguageModelOptions,
        },
      },
    }),
    countTokens,
  ],
});
