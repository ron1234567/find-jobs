import type { ModelMessage, SystemModelMessage } from 'ai';
import type { Resume } from './schemas';

/** Longest posting text sent to the screener; the rest is usually benefits and boilerplate. */
export const MAX_POSTING_CHARS = 6_000;

export function clip(text: string, max = MAX_POSTING_CHARS) {
  return text.length > max ? `${text.slice(0, max)}\n[…truncated]` : text;
}

/** Resume as compact JSON: no indentation and no empty fields (about 15% smaller). */
export function compactResume(resume: Resume) {
  return JSON.stringify(resume, (_key, value) =>
    value === '' || (Array.isArray(value) && value.length === 0) ? undefined : value,
  );
}

/**
 * A system message Anthropic caches, for text that repeats across calls in one run
 * (rules + the resume). Later calls read it at a tenth of the input price.
 */
export function cachedSystem(content: string): SystemModelMessage {
  return { role: 'system', content, providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } };
}

/**
 * For agent loops: move the single cache breakpoint to the newest message, so each step
 * reads the whole earlier conversation from cache instead of paying for it again.
 * Anthropic allows only 4 breakpoints, so older ones are removed.
 */
export function cacheLastMessage(messages: ModelMessage[]): ModelMessage[] {
  return messages.map((message, i) => {
    const { anthropic, ...otherProviders } = message.providerOptions ?? {};
    const { cacheControl: _, ...anthropicRest } = (anthropic ?? {}) as Record<string, unknown>;
    const isLast = i === messages.length - 1;
    const nextAnthropic = isLast ? { ...anthropicRest, cacheControl: { type: 'ephemeral' } } : anthropicRest;
    return {
      ...message,
      providerOptions: Object.keys(nextAnthropic).length ? { ...otherProviders, anthropic: nextAnthropic } : otherProviders,
    } as ModelMessage;
  });
}
