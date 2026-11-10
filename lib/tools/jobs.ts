import { tool } from 'ai';
import { z } from 'zod';
import { checkArea, type Area } from '../cities';
import { checkFreshness, MAX_POSTING_AGE_DAYS } from '../freshness';
import type { JobPosting } from '../schemas';
import { decodeEntities, extractPage, htmlToText } from './html';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const MAX_STORED_CHARS = 20_000;
const PREVIEW_CHARS = 1_000;

type CachedPage = {
  title: string;
  text: string;
  company?: string;
  location?: string;
  source: string;
  postedAt?: string;
  validThrough?: string;
};

export type JobEvents = {
  log: (text: string) => void;
  candidate: (job: JobPosting) => void;
};

/** Per-run state shared by the search tools. */
export class JobStore {
  pages = new Map<string, CachedPage>();
  candidates = new Map<string, JobPosting>();
  constructor(public readonly maxCandidates: number) {}

  get full() {
    return this.candidates.size >= this.maxCandidates;
  }
}

export function normalizeUrl(raw: string): string {
  try {
    const url = new URL(raw.trim());
    url.hash = '';
    if (url.hostname.endsWith('linkedin.com')) {
      url.search = '';
      url.hostname = 'www.linkedin.com';
      url.pathname = url.pathname.replace(/^\/jobs\/view\/[^/]*?(\d+)\/?$/, '/jobs/view/$1/');
    }
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|ref|trk|tracking|gh_src|source$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return raw.trim();
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json() as Promise<T>;
}

function matchesKeyword(title: string, keyword?: string) {
  if (!keyword) return true;
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  const t = title.toLowerCase();
  return words.some((w) => t.includes(w));
}

function store(s: JobStore, url: string, page: CachedPage) {
  s.pages.set(normalizeUrl(url), { ...page, text: page.text.slice(0, MAX_STORED_CHARS) });
}

export function createJobTools(s: JobStore, events: JobEvents, opts: { includeRemote: boolean; area: Area }) {
  const fetchJobPage = tool({
    description:
      'Download a single job posting page and return its title, company, location and the start of its text. ' +
      'You must fetch a posting with this tool before calling addCandidate for it.',
    inputSchema: z.object({ url: z.string().url() }),
    execute: async ({ url }) => {
      const key = normalizeUrl(url);
      const cached = s.pages.get(key);
      if (cached) return { url: key, ...cached, text: cached.text.slice(0, PREVIEW_CHARS) };
      events.log(`Reading ${new URL(key).hostname}…`);
      try {
        const res = await fetch(key, {
          headers: { 'user-agent': USER_AGENT, 'accept-language': 'en-US,en;q=0.9,he;q=0.8' },
          redirect: 'follow',
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) return { url: key, error: `HTTP ${res.status}. Try a different source for this job.` };
        const page = extractPage(await res.text(), key);
        if (page.text.length < 300) {
          return {
            url: key,
            error: 'Page has almost no readable text (probably rendered with JavaScript or behind a login). Find this job on another site.',
          };
        }
        store(s, key, { ...page, source: new URL(key).hostname });
        return { url: key, ...page, text: page.text.slice(0, PREVIEW_CHARS), totalChars: page.text.length };
      } catch (err) {
        return { url: key, error: `Fetch failed: ${(err as Error).message}` };
      }
    },
  });

  const greenhouseJobs = tool({
    description:
      'List open jobs from a company Greenhouse board (boards.greenhouse.io/<board> or job-boards.greenhouse.io/<board>). ' +
      'Full descriptions are cached, so listed jobs can be added with addCandidate without fetching.',
    inputSchema: z.object({
      board: z.string().describe('Board token, e.g. "wiz" from boards.greenhouse.io/wiz'),
      keyword: z.string().optional().describe('Filter titles containing any of these words'),
      israelOnly: z.boolean().default(true),
    }),
    execute: async ({ board, keyword, israelOnly }) => {
      events.log(`Checking Greenhouse board "${board}"…`);
      try {
        const data = await getJson<{
          jobs: {
            title: string;
            absolute_url: string;
            location?: { name?: string };
            content?: string;
            first_published?: string;
            application_deadline?: string | null;
          }[];
        }>(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`);
        const jobs = data.jobs
          .filter((j) => matchesKeyword(j.title, keyword))
          .filter((j) => !israelOnly || /israel|tel aviv|tel-aviv|herzliya|haifa|jerusalem|petah|ramat gan|ra'anana|raanana|be'er sheva|netanya|remote/i.test(j.location?.name ?? ''))
          .slice(0, 10);
        for (const j of jobs) {
          store(s, j.absolute_url, {
            title: j.title,
            company: board,
            location: j.location?.name,
            text: htmlToText(decodeEntities(j.content ?? '')),
            source: 'greenhouse',
            postedAt: j.first_published,
            validThrough: j.application_deadline ?? undefined,
          });
        }
        return { total: data.jobs.length, jobs: jobs.map((j) => ({ url: normalizeUrl(j.absolute_url), title: j.title, location: j.location?.name, postedAt: j.first_published?.slice(0, 10) })) };
      } catch (err) {
        return { error: (err as Error).message };
      }
    },
  });

  const leverJobs = tool({
    description:
      'List open jobs from a company Lever board (jobs.lever.co/<company>). Descriptions are cached for addCandidate.',
    inputSchema: z.object({
      company: z.string().describe('Lever site name, e.g. "lemonade" from jobs.lever.co/lemonade'),
      keyword: z.string().optional(),
    }),
    execute: async ({ company, keyword }) => {
      events.log(`Checking Lever board "${company}"…`);
      try {
        const data = await getJson<
          {
            text: string;
            hostedUrl: string;
            categories?: { location?: string };
            descriptionPlain?: string;
            createdAt?: number;
            lists?: { text: string; content: string }[];
            additionalPlain?: string;
          }[]
        >(`https://api.lever.co/v0/postings/${encodeURIComponent(company)}?mode=json`);
        const jobs = data.filter((j) => matchesKeyword(j.text, keyword)).slice(0, 10);
        for (const j of jobs) {
          const lists = (j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`).join('\n\n');
          store(s, j.hostedUrl, {
            title: j.text,
            company,
            location: j.categories?.location,
            text: [j.descriptionPlain, lists, j.additionalPlain].filter(Boolean).join('\n\n'),
            source: 'lever',
            postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
          });
        }
        return { total: data.length, jobs: jobs.map((j) => ({
            url: normalizeUrl(j.hostedUrl),
            title: j.text,
            location: j.categories?.location,
            postedAt: j.createdAt ? new Date(j.createdAt).toISOString().slice(0, 10) : undefined,
          })),
        };
      } catch (err) {
        return { error: (err as Error).message };
      }
    },
  });

  const remotiveJobs = tool({
    description: 'Search remote jobs on Remotive (free API). Descriptions are cached for addCandidate.',
    inputSchema: z.object({ search: z.string() }),
    execute: async ({ search }) => {
      events.log(`Searching Remotive for "${search}"…`);
      try {
        const data = await getJson<{
          jobs: {
            url: string;
            title: string;
            company_name: string;
            candidate_required_location: string;
            description: string;
            publication_date?: string;
          }[];
        }>(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(search)}&limit=20`);
        const jobs = data.jobs.filter((j) => /worldwide|anywhere|israel|emea|europe/i.test(j.candidate_required_location));
        for (const j of jobs) {
          store(s, j.url, {
            title: j.title,
            company: j.company_name,
            location: `Remote (${j.candidate_required_location})`,
            text: htmlToText(j.description),
            source: 'remotive',
            postedAt: j.publication_date,
          });
        }
        return { jobs: jobs.map((j) => ({ url: normalizeUrl(j.url), title: j.title, company: j.company_name, location: j.candidate_required_location })) };
      } catch (err) {
        return { error: (err as Error).message };
      }
    },
  });

  const addCandidate = tool({
    description:
      'Add one job posting that looks like a plausible fit to the candidate list for detailed requirement checking. ' +
      'The posting must already have been read via fetchJobPage or listed by a board tool.',
    inputSchema: z.object({
      url: z.string().url(),
      title: z.string(),
      company: z.string(),
      location: z.string(),
    }),
    execute: async ({ url, title, company, location }) => {
      const key = normalizeUrl(url);
      if (s.full) return { added: false, message: 'Candidate list is full. Stop searching.' };
      if (s.candidates.has(key)) return { added: false, message: 'Already added.' };
      const duplicate = [...s.candidates.values()].find(
        (c) => c.company.toLowerCase() === company.toLowerCase() && c.title.toLowerCase() === title.toLowerCase(),
      );
      if (duplicate) return { added: false, message: 'Same job already added from another URL.' };
      const page = s.pages.get(key);
      if (!page) return { added: false, message: 'Not read yet. Call fetchJobPage on this URL first.' };

      // Checked in code (free) so closed, old and out-of-area postings never reach the screening model.
      const fresh = checkFreshness(page);
      if (!fresh.ok) {
        events.log(`Skipped: ${title} @ ${company} (${fresh.reason})`);
        return { added: false, message: `Not added: ${fresh.reason}. Look for postings from the last ${MAX_POSTING_AGE_DAYS} days.` };
      }
      const area = checkArea(opts.area, [location, page.location].filter(Boolean).join(' / '), page.text, opts.includeRemote);
      if (!area.ok) {
        events.log(`Outside the area: ${title} @ ${company} (${area.reason})`);
        return { added: false, message: `Not added: ${area.reason}. Look for jobs in the area cities.` };
      }

      const job: JobPosting = {
        id: `job-${s.candidates.size + 1}`,
        url: key,
        title,
        company,
        location,
        description: page.text,
        source: page.source,
        postedAt: fresh.postedAt,
      };
      s.candidates.set(key, job);
      events.candidate(job);
      return { added: true, total: s.candidates.size, remaining: s.maxCandidates - s.candidates.size };
    },
  });

  return {
    fetchJobPage,
    greenhouseJobs,
    leverJobs,
    addCandidate,
    ...(opts.includeRemote ? { remotiveJobs } : {}),
  };
}
