// Runs a full search against the running app and saves the tailored resumes to output/.
// Run: npm run search -- <resume.pdf|docx> [maxCandidates] [roles]   (needs `npm run dev`)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { renderResumeDocx } from '../lib/docx';
import { renderResumePdf } from '../lib/pdf';
import { gaps, mustScore } from '../lib/gate';
import type { CandidateData, ResultData } from '../lib/schemas';

const [path = 'fixtures/sample-resume.docx', max = '10', roles = ''] = process.argv.slice(2);
const base = process.env.APP_URL ?? 'http://localhost:3000';
const mediaType = path.toLowerCase().endsWith('.pdf')
  ? 'application/pdf'
  : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const data = (await readFile(path)).toString('base64');

const res = await fetch(`${base}/api/run`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    maxCandidates: Number(max),
    roles,
    includeRemote: true,
    includeLowerLevel: process.env.INCLUDE_LOWER_LEVEL !== '0',
    from: process.env.FROM,
    to: process.env.TO,
    messages: [
      {
        id: 'u1',
        role: 'user',
        parts: [
          { type: 'text', text: 'Find matching jobs' },
          { type: 'file', mediaType, filename: basename(path), url: `data:${mediaType};base64,${data}` },
        ],
      },
    ],
  }),
});
if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}: ${await res.text()}`);

const candidates = new Map<string, CandidateData>();
const results: ResultData[] = [];
let errored = false;
const started = Date.now();
const elapsed = () => `${Math.round((Date.now() - started) / 1000)}s`.padStart(5);

let buffer = '';
const decoder = new TextDecoder();
const reader = res.body.getReader();
for (let next = await reader.read(); !next.done; next = await reader.read()) {
  buffer += decoder.decode(next.value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() ?? '';
  for (const line of lines) {
    if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
    const part = JSON.parse(line.slice(6));
    if (part.type === 'data-status') console.log(`${elapsed()} == ${part.data.message}`);
    else if (part.type === 'data-log') console.log(`${elapsed()}    ${part.data.text}`);
    else if (part.type === 'data-candidate') {
      const c = part.data as CandidateData;
      candidates.set(c.job.id, c);
      console.log(`${elapsed()}    [${c.state}] ${c.job.title} @ ${c.job.company}${c.reason ? ` — ${c.reason}` : ''}`);
    } else if (part.type === 'data-result') results.push(part.data);
    else if (part.type === 'error') {
      errored = true;
      console.error(`${elapsed()} !! ${part.errorText}`);
    }
  }
}

await mkdir('output', { recursive: true });
const lines = [`# Matching jobs for ${basename(path)}`, ''];
for (const r of results) {
  const name = `${r.resume.name} - ${r.job.company} - ${r.job.title}`.replace(/[^\w\- ]+/g, '').slice(0, 120);
  await writeFile(`output/${name}.docx`, await renderResumeDocx(r.resume));
  await renderResumePdf(r.resume)
    .then((pdf) => writeFile(`output/${name}.pdf`, pdf))
    .catch((err: Error) => console.log(`   (no PDF for ${name}: ${err.message})`));
  await writeFile(`output/${name}.json`, JSON.stringify(r, null, 2));
  lines.push(`## ${r.job.title} — ${r.job.company}`, `- Link: ${r.job.url}`, `- Location: ${r.job.location}`,
    ...(r.job.postedAt ? [`- Posted: ${r.job.postedAt}`] : []), `- Resume: output/${name}.docx (also .pdf)`, `- Fit: ${r.report.summary}`);
  lines.push(`- Must-haves met: ${Math.round(mustScore(r.report) * 100)}%`);
  const missing = gaps(r.report).map((g) => g.requirement);
  if (missing.length) lines.push(`- Gaps (not on your resume): ${missing.join('; ')}`);
  if (r.revertedClaims.length) lines.push(`- Reverted by fact-check: ${r.revertedClaims.join(' | ')}`);
  lines.push('');
}
const skipped = [...candidates.values()].filter((c) => c.state === 'rejected' || c.state === 'failed');
if (skipped.length) {
  lines.push('## Skipped', '');
  for (const c of skipped) lines.push(`- [${c.job.title} — ${c.job.company}](${c.job.url}): ${c.reason}`);
}
await writeFile('output/results.md', lines.join('\n') + '\n');
if (errored) process.exitCode = 1;
console.log(`\n${results.length} tailored resumes, ${skipped.length} skipped. Summary: output/results.md (${elapsed().trim()})`);
