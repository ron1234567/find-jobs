// Exercises the parts that need no AI key: resume extraction, job-board tools, page reading.
// Run: npm run test:tools [greenhouseBoard] [leverCompany]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkArea, citiesInArea, describeArea } from '../lib/cities';
import { extractResumeText } from '../lib/extract';
import { checkFreshness } from '../lib/freshness';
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

type Listing = { total?: number; jobs?: { url: string; title: string; postedAt?: string }[]; error?: string };
const gh = (await tools.greenhouseJobs.execute!({ board, israelOnly: true }, ctx)) as Listing;
console.log(`Greenhouse "${board}":`, gh.error ?? `${gh.jobs?.length} Israel jobs of ${gh.total}`, gh.jobs?.slice(0, 3));

const lv = (await tools.leverJobs.execute!({ company: lever }, ctx)) as Listing;
console.log(`Lever "${lever}":`, lv.error ?? `${lv.jobs?.length} jobs`, lv.jobs?.slice(0, 3));

// Board listings are open by definition; pick one posted recently enough to pass the freshness filter.
const isRecent = (j: { postedAt?: string }) => !j.postedAt || checkFreshness({ text: '', postedAt: j.postedAt }).ok;
const first = gh.jobs?.find(isRecent) ?? lv.jobs?.find(isRecent);
if (!first) console.log('No recent board job to add; skipped the addCandidate success check.');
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

// Freshness: closed postings and postings 60+ days old are refused; undated ones are kept.
const now = new Date('2026-11-10T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
assert.equal(checkFreshness({ text: 'Backend role', postedAt: daysAgo(10) }, now).ok, true);
assert.equal(checkFreshness({ text: 'Backend role', postedAt: daysAgo(59) }, now).ok, true);
assert.equal(checkFreshness({ text: 'Backend role', postedAt: daysAgo(60) }, now).ok, false);
assert.equal(checkFreshness({ text: 'Backend role', validThrough: daysAgo(5) }, now).ok, false, 'deadline passed');
assert.equal(checkFreshness({ text: 'This job is no longer accepting applications. Backend role' }, now).ok, false);
assert.equal(checkFreshness({ text: 'המשרה אינה פעילה' }, now).ok, false);
assert.equal(checkFreshness({ text: 'Tel Aviv, Israel 3 months ago 40 applicants. Backend role' }, now).ok, false);
assert.equal(checkFreshness({ text: 'Tel Aviv · 2 weeks ago · Backend role' }, now).ok, true);
assert.equal(checkFreshness({ text: 'Posted 30+ days ago' }, now).ok, true, '30+ days is under the limit');
assert.equal(checkFreshness({ text: 'פורסם לפני 3 חודשים' }, now).ok, false);
assert.equal(checkFreshness({ text: 'Date posted: 01/08/2026. Backend role' }, now).ok, false, 'DD/MM/YYYY is 1 August');
assert.equal(checkFreshness({ text: 'Posted on October 30, 2026' }, now).ok, true);
assert.equal(checkFreshness({ text: `${'Intro. '.repeat(200)}We were founded 10 years ago.` }, now).ok, true, 'company age is not the posting date');
assert.equal(checkFreshness({ text: 'Backend role with no date' }, now).ok, true, 'undated postings are kept');
console.log('Freshness checks passed');

console.log('\nAll tool checks passed.');
