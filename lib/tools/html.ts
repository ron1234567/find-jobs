import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';

const BLOCK_END = /<\/(p|li|h[1-6]|div|ul|ol|tr|section|article)>|<br\s*\/?>/gi;

export function htmlToText(html: string): string {
  const { document } = parseHTML(
    `<!doctype html><html><body>${html.replace(BLOCK_END, '$&\n')}</body></html>`,
  );
  return tidy(document.body?.textContent ?? '');
}

/** Greenhouse returns its content HTML-escaped (&lt;p&gt;...). */
export function decodeEntities(text: string): string {
  const { document } = parseHTML(`<!doctype html><html><body><textarea>${text}</textarea></body></html>`);
  return document.querySelector('textarea')?.textContent ?? text;
}

export function tidy(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

type PageContent = { title: string; text: string; company?: string; location?: string; postedAt?: string; validThrough?: string };

/**
 * Prefer schema.org JobPosting JSON-LD (LinkedIn, Comeet, most ATSs embed it),
 * fall back to Readability's main-content extraction.
 */
export function extractPage(html: string, url: string): PageContent {
  const { document } = parseHTML(html);

  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(script.textContent ?? '');
      const items = (Array.isArray(data) ? data : data['@graph'] ?? [data]) as Record<string, unknown>[];
      const posting = items.find((item) => item?.['@type'] === 'JobPosting');
      if (posting?.description) {
        const org = posting.hiringOrganization as { name?: string } | undefined;
        const loc = posting.jobLocation as
          | { address?: { addressLocality?: string; addressCountry?: string } }
          | { address?: { addressLocality?: string; addressCountry?: string } }[]
          | undefined;
        const address = (Array.isArray(loc) ? loc[0] : loc)?.address;
        return {
          title: String(posting.title ?? ''),
          text: htmlToText(decodeEntities(String(posting.description))),
          company: org?.name,
          location: [address?.addressLocality, address?.addressCountry].filter(Boolean).join(', ') || undefined,
          postedAt: typeof posting.datePosted === 'string' ? posting.datePosted : undefined,
          validThrough: typeof posting.validThrough === 'string' ? posting.validThrough : undefined,
        };
      }
    } catch {
      // ignore malformed JSON-LD
    }
  }

  const article = new Readability(document as unknown as Document, { charThreshold: 200 }).parse();
  if (article?.content) {
    return { title: article.title ?? '', text: htmlToText(article.content) };
  }
  return { title: document.title ?? url, text: tidy(document.body?.textContent ?? '') };
}
