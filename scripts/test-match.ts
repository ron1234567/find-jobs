// Checks the requirement gate and the tailor/fact-check step against two fixed postings.
// One model call per check: the fitting posting has a secondary gap (Elasticsearch), so it also
// covers "main requirements met, gap listed" without an extra posting.
// Run: npm run test:match   (needs ANTHROPIC_API_KEY in .env.local)
import assert from 'node:assert/strict';
import { checkRequirements, gaps, passesGate, unmetCore } from '../lib/agents/match';
import { tailorResume } from '../lib/agents/tailor';
import { formatTokenUsage } from '../lib/models';
import type { JobPosting } from '../lib/schemas';
import { sampleResume } from './make-fixture';

const fits: JobPosting = {
  id: 'fit',
  url: 'https://example.com/jobs/backend',
  title: 'Backend Engineer',
  company: 'Example Ltd',
  location: 'Tel Aviv',
  source: 'fixture',
  description: `We are looking for a Backend Engineer to join our payments team in Tel Aviv.
Requirements:
- 3+ years of backend development experience
- Strong experience with Node.js and TypeScript
- Experience with relational databases (PostgreSQL / MySQL)
- Experience with AWS
- Experience with Elasticsearch
- B.Sc. in Computer Science or equivalent
Advantages:
- Experience with Kafka
- Experience with Go`,
};

const missesDegreeAndYears: JobPosting = {
  ...fits,
  id: 'miss',
  title: 'Principal Backend Engineer',
  description: `Principal Backend Engineer.
Requirements:
- 12+ years of backend development experience
- M.Sc. or Ph.D. in Computer Science
- Deep expertise in Rust and C++
- Experience with PostgreSQL`,
};

const fitReport = await checkRequirements(sampleResume, fits);
console.log('fit:', passesGate(fitReport), 'gaps:', gaps(fitReport).map((r) => r.requirement));
assert.ok(passesGate(fitReport), 'expected the matching posting to pass');
assert.ok(
  gaps(fitReport).some((r) => /elasticsearch/i.test(r.requirement)),
  'expected Elasticsearch to be listed as a gap, not a reason to reject',
);

const missReport = await checkRequirements(sampleResume, missesDegreeAndYears);
console.log('miss:', passesGate(missReport), 'unmet core:', unmetCore(missReport).map((r) => r.requirement));
assert.ok(!passesGate(missReport), 'expected the overqualified posting to fail');

const { resume, revertedClaims } = await tailorResume(sampleResume, fits, fitReport);
console.log('\nTailored headline:', resume.headline);
console.log('Tailored summary:', resume.summary);
console.log('Skills:', resume.skills.join(', '));
console.log('Reverted:', revertedClaims);

// Deterministic guarantees, independent of the model.
const original = new Set(sampleResume.skills);
assert.ok(resume.skills.every((s) => original.has(s)), 'tailored skills must come from the original list');
assert.equal(resume.skills.length, sampleResume.skills.length, 'no skills may be lost');
assert.deepEqual(
  resume.experience.map((e) => [e.title, e.company, e.start, e.end]),
  sampleResume.experience.map((e) => [e.title, e.company, e.start, e.end]),
  'roles, employers and dates must be unchanged',
);
assert.ok(!/\bGo\b|Golang/.test(JSON.stringify(resume)), 'must not claim Go, which the candidate lacks');
assert.ok(!/elasticsearch/i.test(JSON.stringify(resume)), 'must not claim Elasticsearch, a listed gap');
console.log(`\nAll checks passed. ${formatTokenUsage()}`);
