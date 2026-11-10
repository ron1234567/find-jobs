// Exercises the parts that need no AI key: resume extraction, job-board tools, page reading.
// Run: npm run test:tools [greenhouseBoard] [leverCompany]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkArea, citiesInArea, describeArea } from '../lib/cities';
import { extractResumeText } from '../lib/extract';
import { createJobTools, JobStore } from '../lib/tools/jobs';

const [board = 'taboola', lever = 'lemonade'] = process.argv.slice(2);

const text = await extractResumeText(
  new Uint8Array(await readFile('fixtures/sample-resume.docx')),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'sample-resume.docx',
);
assert.match(text, /Noa Levi/);
assert.match(text, /Kafka-based event pipeline/);
console.log(`Extracted ${text.length} chars from the fixture DOCX`);

const store = new JobStore(3);
const tools = createJobTools(store, { log: console.log, candidate: (j) => console.log('candidate:', j.title) }, { includeRemote: true, area: {} });
// Tool execute options are only used for metadata here.
const ctx = { toolCallId: 'test', messages: [] } as never;

const gh = (await tools.greenhouseJobs.execute!({ board, israelOnly: true }, ctx)) as { total?: number; jobs?: { url: string; title: string }[]; error?: string };
console.log(`Greenhouse "${board}":`, gh.error ?? `${gh.jobs?.length} Israel jobs of ${gh.total}`, gh.jobs?.slice(0, 3));

const lv = (await tools.leverJobs.execute!({ company: lever }, ctx)) as { total?: number; jobs?: { url: string; title: string }[]; error?: string };
console.log(`Lever "${lever}":`, lv.error ?? `${lv.jobs?.length} jobs`, lv.jobs?.slice(0, 3));

const first = gh.jobs?.[0] ?? lv.jobs?.[0];
if (first) {
  const page = (await tools.fetchJobPage.execute!({ url: first.url }, ctx)) as { title?: string; text?: string; error?: string };
  console.log('fetchJobPage:', page.error ?? `${page.title} — ${page.text?.length} chars preview`);
  const added = await tools.addCandidate.execute!({ url: first.url, title: first.title, company: board, location: 'Israel' }, ctx);
  console.log('addCandidate:', added);
  assert.equal(store.candidates.size, 1);
  assert.ok([...store.candidates.values()][0].description.length > 300, 'candidate should carry the full description');
}

const missing = await tools.addCandidate.execute!({ url: 'https://example.com/never-fetched', title: 'x', company: 'y', location: 'z' }, ctx);
assert.deepEqual((missing as { added: boolean }).added, false);

// From / To area: Haifa to Tel Aviv covers the coastal cities between them, not Jerusalem or Beersheba.
const area = { from: 'Haifa', to: 'Tel Aviv-Yafo' };
const corridor = citiesInArea(area).map((c) => c.name);
for (const city of ['Haifa', 'Yokneam', 'Netanya', 'Herzliya', 'Petah Tikva', 'Tel Aviv-Yafo']) assert.ok(corridor.includes(city), `${city} should be in the area`);
for (const city of ['Jerusalem', 'Beersheba', 'Ashdod', 'Tiberias']) assert.ok(!corridor.includes(city), `${city} should be outside`);
assert.deepEqual(checkArea(area, 'Herzliya Pituach, Israel', '', false), { ok: true, city: 'Herzliya' });
assert.deepEqual(checkArea(area, 'פתח תקווה', '', false), { ok: true, city: 'Petah Tikva' });
assert.equal(checkArea(area, 'Jerusalem, Israel', '', true).ok, false);
assert.equal(checkArea(area, 'Israel', 'We are based in Netanya.', false).ok, true, 'falls back to the posting text');
assert.equal(checkArea(area, 'Israel', 'No city here.', false).ok, false);
assert.equal(checkArea(area, 'Remote', '', true).ok, true);
assert.equal(checkArea(area, 'Remote', '', false).ok, false);
assert.equal(checkArea({}, 'Eilat', '', false).ok, true, 'no area means no filter');
console.log(`Area ${describeArea(area)}: ${corridor.length} cities`);

const areaStore = new JobStore(3);
const areaTools = createJobTools(areaStore, { log: () => {}, candidate: () => {} }, { includeRemote: false, area });
areaStore.pages.set('https://example.com/jlm', { title: 'Dev', text: 'Office in Jerusalem.', location: 'Jerusalem', source: 'test' });
const outside = (await areaTools.addCandidate.execute!({ url: 'https://example.com/jlm', title: 'Dev', company: 'Acme', location: 'Jerusalem' }, ctx)) as { added: boolean };
assert.equal(outside.added, false, 'addCandidate should refuse a posting outside the area');
assert.equal(areaStore.candidates.size, 0);

console.log('\nAll tool checks passed.');
