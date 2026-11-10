# Job Matcher

Upload a resume (PDF or DOCX). An AI agent searches for open positions in Israel, keeps the ones where the resume meets the **main requirements** of the role (and at least half of all must-haves), and writes a tailored resume (DOCX) for each, with a link to the posting.

Built with Next.js 16 and the Vercel AI SDK 7 (`ToolLoopAgent`, structured output, UI message streams) on Anthropic Claude Haiku 5.5 at low effort.

## Setup

```bash
npm install
cp .env.example .env.local   # then put your ANTHROPIC_API_KEY in it
npm run dev                  # http://localhost:3000
```

Web search must be enabled for your Anthropic organization (Console → Settings → Privacy). Searches cost about $10 per 1,000 on top of tokens. With Haiku at low effort, tokens cost a few cents per run; the web searches are most of the bill.

## How it works

| Stage | File | What happens |
| --- | --- | --- |
| Extract | `lib/extract.ts` | PDF (`unpdf`) or DOCX (`mammoth`) to text |
| Profile | `lib/agents/parse-resume.ts` | Structured resume + target titles, seniority, key skills |
| Search | `lib/agents/search-agent.ts`, `lib/tools/jobs.ts` | `ToolLoopAgent` with Claude web search (Israel), page reader (JSON-LD / Readability), free Greenhouse, Lever and Remotive APIs. Registers postings with `addCandidate` |
| Gate | `lib/agents/match.ts` | Lists every requirement as must/nice, marks the main (core) ones, with resume evidence. Kept if every core requirement is met and at least 50% of must-haves (`MIN_MUST_RATIO` in `lib/gate.ts`). Unmet secondary must-haves are shown as gaps |
| Tailor | `lib/agents/tailor.ts` | Rewrites headline, summary, skill order and bullets toward the posting. Every bullet maps to an original bullet; skills are filtered to the original list in code |
| Fact-check | `lib/agents/tailor.ts` | A second model flags unsupported claims; flagged lines revert to the original wording |
| Word and PDF | `lib/docx.ts`, `lib/pdf.ts`, `app/api/resume` | Rendered on demand when you click Word or PDF (same layout in both). PDF uses the built-in Helvetica font, so a resume with Hebrew text is offered as Word only |

Screening and tailoring start as soon as each posting is found, 4 at a time.

**Recent, open postings only.** `addCandidate` refuses, in code, postings that say they are closed (English or Hebrew banners), whose application deadline has passed, or that were posted 60 days ago or more (`MAX_POSTING_AGE_DAYS` in `lib/freshness.ts`). The date comes from Greenhouse/Lever/Remotive data, JSON-LD `datePosted`, or the page text ("Posted 3 weeks ago", "לפני 5 ימים", "Date posted: 12/09/2026"). Postings with no date anywhere are kept. Results show the posting date when known.

**From / To area (optional).** Pick one or two Israeli cities in the form (searchable, English or Hebrew). With both, only jobs located between them count: a corridor around the straight line between the two cities, 8–20 km wide on each side depending on the distance, reaching 8 km past each end. With one city, it is a 15 km radius. The form lists the cities that fall in the area. The search agent is told those cities, and `addCandidate` refuses postings outside the area (or naming no city) in code, before any screening tokens are spent. Remote postings pass only when "Include remote jobs" is checked. Cities and the area rules are in `lib/cities.ts`.

## Scripts

- `npm run test:tools`: no API key needed. Checks resume extraction and the live Greenhouse/Lever/page-reading tools.
- `npm run test:match`: needs the key. Runs the gate on a posting the sample resume fits (with one secondary gap) and one it doesn't, then tailors and asserts nothing was invented and the gap wasn't claimed. 4 model calls, about 9k input tokens and 2.3k output tokens.
- `npm run test:search`: needs the key and `npm run dev`. A 3-posting search with the sample resume; the search budget scales down with the posting count. About 40 seconds and 16 model calls.
- `npm run search -- <resume.pdf|docx> [postings] [roles]`: full search from the command line against the running dev server. Set `FROM` / `TO` (city names as in `lib/cities.ts`) to limit the area. Writes each tailored DOCX and `output/results.md`.
- `npm run rescreen -- <resume> [results.md]`: re-checks the postings listed in a `results.md` without a new web search, and tailors any that pass. Cheap way to try screener changes. The parsed resume is cached in `output/.cache`.
- `npm run fixture`: regenerates `fixtures/sample-resume.docx` (fictional person).

Every script prints its token use. To keep it low: the rules and resume are sent as a cached system prompt (later calls read them at a tenth of the price), the search agent caches its growing conversation each step, prompts use compact JSON, posting text is capped at 6,000 characters, page previews at 1,000 and board lists at 10 jobs, and tailoring gets the screened requirement list instead of the full posting.

## Deploying (Vercel)

The search spends your Anthropic credits, so a deployed copy is password-protected. In the Vercel project settings (Environment Variables), add `ANTHROPIC_API_KEY` and `APP_PASSWORD`, then redeploy. The form shows a password field when the server needs one. On Vercel, searches refuse to run until `APP_PASSWORD` is set; locally it is optional. `/api/run` has a 300 s limit (the Hobby plan maximum), so very large runs may be cut off.

## Config

Every stage (profile, search agent, screening, tailoring, fact-check) uses one model: `MODEL` (default `claude-haiku-5-5`) at `EFFORT` (default `low`), set in `lib/models.ts`. Low effort means less thinking, fewer tool calls and shorter answers. If results get worse, try `EFFORT=medium` first, then `MODEL=claude-sonnet-5-5`.
