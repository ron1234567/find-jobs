/**
 * Freshness filter: drop postings that are closed or were posted two months ago or more.
 * Checked in code (no tokens) when the search agent registers a posting.
 */
export const MAX_POSTING_AGE_DAYS = 60;

const DAY_MS = 86_400_000;

/** Banners that job sites show on closed postings (English and Hebrew). */
const CLOSED_PATTERNS = [
  /no longer (accepting applications|available|open|active)/i,
  /(job|position|posting|role|vacancy|opening) (has been|is|was) (closed|filled|removed|expired|archived)/i,
  /(job|position|posting|vacancy) (has )?expired/i,
  /applications? (are|is|have been) (now )?closed/i,
  /not (currently )?accepting (applications|candidates|resumes)/i,
  /(this|the) (job|position|posting) is not available/i,
  /המשרה (אינה|לא) (פעילה|רלוונטית|זמינה)/,
  /המשרה (נסגרה|אוישה|הוסרה)/,
  /משרה זו (אינה|כבר לא|לא)/,
];

/** Closed banners sit near the top of a page; looking further would catch unrelated boilerplate. */
export function looksClosed(text: string) {
  const head = text.slice(0, 4_000);
  return CLOSED_PATTERNS.some((pattern) => pattern.test(head));
}

const UNIT_DAYS: Record<string, number> = {
  minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365,
  דקה: 0, דקות: 0, שעה: 0, שעות: 0, יום: 1, ימים: 1, שבוע: 7, שבועות: 7, חודש: 30, חודשים: 30, שנה: 365, שנים: 365,
};

const POSTED_WORD = String.raw`(?:posted|published|reposted|listed|date posted|פורסם|פורסמה)`;
const RELATIVE = String.raw`(?:about |over |more than )?(\d+)\+?\s*(minute|hour|day|week|month|year)s?\s+ago`;
const RELATIVE_HE = String.raw`לפני\s+(\d+)\s+(דקות|דקה|שעות|שעה|ימים|יום|שבועות|שבוע|חודשים|חודש|שנים|שנה)`;
const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const ABSOLUTE = String.raw`(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{4}|(?:${MONTHS})[a-z]*\.? \d{1,2},? \d{4}|\d{1,2} (?:${MONTHS})[a-z]* \d{4})`;

function parseAbsolute(raw: string): Date | undefined {
  const dayFirst = raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/); // Israeli format: DD/MM/YYYY
  const date = dayFirst ? new Date(Number(dayFirst[3]), Number(dayFirst[2]) - 1, Number(dayFirst[1])) : new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Posting date written in the page text, such as "Posted 3 weeks ago", "לפני 5 ימים" or
 * "Date posted: 12/09/2026". A bare "3 weeks ago" counts only near the top (job site headers),
 * so "founded 10 years ago" in a company blurb isn't read as the posting date.
 */
export function postedAtFromText(text: string, now = new Date()): Date | undefined {
  const head = text.slice(0, 3_000);
  const recent = new RegExp(String.raw`${POSTED_WORD}\s*:?\s*(just now|today|yesterday|היום|אתמול)`, 'i').exec(head);
  if (recent) return new Date(now.getTime() - (/yesterday|אתמול/i.test(recent[1]) ? DAY_MS : 0));
  const relative =
    new RegExp(String.raw`${POSTED_WORD}\s*:?\s*${RELATIVE}`, 'i').exec(head) ??
    new RegExp(RELATIVE, 'i').exec(head.slice(0, 800));
  if (relative) return new Date(now.getTime() - Number(relative[1]) * UNIT_DAYS[relative[2].toLowerCase()] * DAY_MS);
  const hebrew = new RegExp(String.raw`(?:${POSTED_WORD}\s*)?${RELATIVE_HE}`).exec(head.slice(0, 800));
  if (hebrew) return new Date(now.getTime() - Number(hebrew[1]) * UNIT_DAYS[hebrew[2]] * DAY_MS);
  const absolute = new RegExp(String.raw`${POSTED_WORD}(?: on)?\s*:?\s*${ABSOLUTE}`, 'i').exec(head);
  return absolute ? parseAbsolute(absolute[1]) : undefined;
}

export type FreshnessInput = {
  text: string;
  /** From structured data: JSON-LD datePosted, Greenhouse first_published, Lever createdAt… */
  postedAt?: string;
  /** JSON-LD validThrough or Greenhouse application_deadline. */
  validThrough?: string;
};

export type FreshnessCheck = { ok: true; postedAt?: string } | { ok: false; reason: string };

const validDate = (value?: string) => {
  const date = value ? new Date(value) : undefined;
  return date && !Number.isNaN(date.getTime()) ? date : undefined;
};

/** Postings with no date anywhere are kept: there is no way to tell their age. */
export function checkFreshness(page: FreshnessInput, now = new Date()): FreshnessCheck {
  if (looksClosed(page.text)) return { ok: false, reason: 'the posting says it is closed' };
  const deadline = validDate(page.validThrough);
  if (deadline && deadline.getTime() < now.getTime() - DAY_MS) {
    return { ok: false, reason: `applications closed on ${deadline.toISOString().slice(0, 10)}` };
  }
  let posted = validDate(page.postedAt) ?? postedAtFromText(page.text, now);
  if (posted && posted.getTime() > now.getTime() + DAY_MS) posted = undefined; // a misread future date
  if (!posted) return { ok: true };
  const days = Math.floor((now.getTime() - posted.getTime()) / DAY_MS);
  if (days >= MAX_POSTING_AGE_DAYS) {
    return { ok: false, reason: `posted ${days} days ago (limit: under ${MAX_POSTING_AGE_DAYS} days)` };
  }
  return { ok: true, postedAt: posted.toISOString().slice(0, 10) };
}
