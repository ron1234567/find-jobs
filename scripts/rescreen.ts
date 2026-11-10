// Re-runs the requirement gate on postings from an earlier search, without a new web search.
// Postings that pass get a tailored DOCX in output/.
// Run: npm run rescreen -- <resume.pdf|docx> [results.md]
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import pLimit from 'p-limit';
import { checkRequirements, gaps, passesGate, rejectionReason } from '../lib/agents/match';
import { parseResume } from '../lib/agents/parse-resume';
import { tailorResume } from '../lib/agents/tailor';
import { renderResumeDocx } from '../lib/docx';
import { renderResumePdf } from '../lib/pdf';
import { extractResumeText } from '../lib/extract';
import { checkFreshness } from '../lib/freshness';
import { formatTokenUsage } from '../lib/models';
import type { Resume } from '../lib/schemas';
import { createJobTools, JobStore, normalizeUrl } from '../lib/tools/jobs';

const [resumePath, resultsPath = 'output/results.md'] = process.argv.slice(2);
if (!resumePath) throw new Error('Usage: rescreen.ts <resume> [results.md]');

// The parsed resume is cached by file hash, so re-runs skip that model call.
const bytes = new Uint8Array(await readFile(resumePath));
const cacheFile = `output/.cache/profile-${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.json`;
const resume: Resume = await readFile(cacheFile, 'utf8')
  .then((json) => JSON.parse(json))
  .catch(async () => {
    const mediaType = resumePath.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/docx';
    const { resume } = await parseResume(await extractResumeText(bytes, mediaType, resumePath));
    await mkdir('output/.cache', { recursive: true });
    await writeFile(cacheFile, JSON.stringify(resume));
    return resume;
  });

const entries = [...(await readFile(resultsPath, 'utf8')).matchAll(/\[(.+?) — (.+?)\]\((https?:[^)]+)\)/g)];
const store = new JobStore(entries.length);
const tools = createJobTools(store, { log: () => {}, candidate: () => {} }, { includeRemote: false, area: {} });
const ctx = { toolCallId: 'rescreen', messages: [] } as never;

const screen = async ([, title, company, url]: RegExpExecArray) => {
  const page = (await tools.fetchJobPage.execute!({ url }, ctx)) as { error?: string };
  if (page.error) return console.log(`?? ${title} @ ${company}: ${page.error}`);
  const cached = store.pages.get(normalizeUrl(url))!;
  const fresh = checkFreshness(cached);
  if (!fresh.ok) return console.log(`skip ${title} @ ${company}
     ${fresh.reason}`);
  const description = cached.text;
  const job = { id: url, url, title, company, location: '', description, source: '' };
  const report = await checkRequirements(resume, job);
  if (!passesGate(report)) return console.log(`fail ${title} @ ${company}\n     ${rejectionReason(report)}`);
  const missing = gaps(report).map((r) => r.requirement);
  console.log(`PASS ${title} @ ${company}${missing.length ? `\n     gaps: ${missing.join(' | ')}` : ''}`);

  const tailored = await tailorResume(resume, job, report);
  const name = `${resume.name} - ${company} - ${title}`.replace(/[^\w\- ]+/g, '').slice(0, 120);
  await mkdir('output', { recursive: true });
  await writeFile(`output/${name}.docx`, await renderResumeDocx(tailored.resume));
  await renderResumePdf(tailored.resume)
    .then((pdf) => writeFile(`output/${name}.pdf`, pdf))
    .catch((err: Error) => console.log(`     (no PDF: ${err.message})`));
  await writeFile(`output/${name}.json`, JSON.stringify({ job: { title, company, url }, report, ...tailored }, null, 2));
  const reverted = tailored.revertedClaims.length ? ` (reverted: ${tailored.revertedClaims.join(' | ')})` : '';
  console.log(`     -> output/${name}.docx and .pdf${reverted}`);
};

// Screen one posting first so the cached rules + resume exist before the parallel calls read them.
const [first, ...rest] = entries;
if (first) await screen(first);
const limit = pLimit(4);
await Promise.all(rest.map((entry) => limit(() => screen(entry))));
console.log(`\n${formatTokenUsage()}`);
