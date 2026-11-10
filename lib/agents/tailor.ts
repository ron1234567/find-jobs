import { generateText, Output } from 'ai';
import { model } from '../models';
import { cachedSystem, compactResume } from '../prompt';
import {
  fabricationCheckSchema,
  tailorSchema,
  type JobPosting,
  type MatchReport,
  type Resume,
  type TailorOutput,
} from '../schemas';

const TAILOR_RULES = `You tailor a resume to one specific job posting. The candidate meets the posting's main requirements; your job is to make that obvious to a recruiter and an ATS. Requirements marked "not met" are real gaps: never imply the candidate has them.

Allowed:
- Rewrite the headline to match the posting's title, as long as it truthfully describes the candidate.
- Rewrite the summary (3-4 sentences) around the posting's top requirements, using only facts from the resume.
- Reorder skills so the posting's requirements come first. Use only skills from the original list, spelled as in the original; omit irrelevant ones.
- Rephrase bullets to use the posting's terminology where the original describes the same thing, and lead with relevance. Reorder bullets within a role. Drop weak, irrelevant bullets from older roles (keep at least one per role).

Forbidden:
- Adding any skill, technology, tool, employer, title, degree, certification, number, metric, team size, date, or achievement that is not in the original.
- Inflating scope ("helped with" → "led"), or converting a "nice to have" the candidate lacks into a claim.

Every role in the original must appear once, by its original index. Every bullet must point to the original bullet it rewrites via sourceIndex.`;

export async function tailorResume(
  resume: Resume,
  job: JobPosting,
  report: MatchReport,
  abortSignal?: AbortSignal,
): Promise<{ resume: Resume; revertedClaims: string[] }> {
  const { output } = await generateText({
    model,
    abortSignal,
    output: Output.object({ schema: tailorSchema }),
    // Rules + resume repeat for every job in a run, so they are cached. The screening's
    // requirement list stands in for the full posting text.
    instructions: [
      cachedSystem(
        `${TAILOR_RULES}\n\nORIGINAL RESUME (JSON; experience and bullets are indexed by array position)\n${compactResume(resume)}`,
      ),
    ],
    prompt: `JOB POSTING: ${job.title} at ${job.company} (${job.location})

REQUIREMENTS AND EVIDENCE (from screening)
${report.requirements.map((r) => `- [${r.type}${r.met ? ', met' : ', not met'}] ${r.requirement}${r.evidence ? ` — evidence: ${r.evidence}` : ''}`).join('\n')}`,
  });

  const draft = assemble(resume, output);
  const flagged = await checkFabrication(resume, draft, abortSignal);
  return revert(resume, draft, flagged);
}

type Draft = { resume: Resume; sources: Map<string, { role: number; bullet: number }> };

/** Build a full resume from the tailored pieces, keeping everything not tailored from the original. */
function assemble(original: Resume, t: TailorOutput): Draft {
  const sources = new Map<string, { role: number; bullet: number }>();
  const known = new Map(original.skills.map((s) => [s.trim().toLowerCase(), s]));
  const skills = [...new Set(t.skills.map((s) => known.get(s.trim().toLowerCase())).filter((s): s is string => !!s))];
  // Never silently lose skills the model forgot to list; append them after the prioritized ones.
  const remaining = original.skills.filter((s) => !skills.includes(s));

  const seen = new Set<number>();
  const experience = t.experience
    .filter((e) => e.index >= 0 && e.index < original.experience.length && !seen.has(e.index) && seen.add(e.index))
    .sort((a, b) => a.index - b.index)
    .map((e) => {
      const orig = original.experience[e.index];
      const bullets = e.bullets.filter((b) => b.sourceIndex >= 0 && b.sourceIndex < orig.bullets.length);
      const used = bullets.length ? bullets : orig.bullets.map((text, i) => ({ sourceIndex: i, text }));
      used.forEach((b, pos) => sources.set(`exp-${e.index}-${pos}`, { role: e.index, bullet: b.sourceIndex }));
      return { ...orig, bullets: used.map((b) => b.text) };
    });
  // Roles the model dropped come back unchanged.
  original.experience.forEach((orig, i) => {
    if (!seen.has(i)) experience.splice(i, 0, orig);
  });

  return {
    resume: { ...original, headline: t.headline, summary: t.summary, skills: [...skills, ...remaining], experience },
    sources,
  };
}

async function checkFabrication(original: Resume, draft: Draft, abortSignal?: AbortSignal) {
  const items = [
    `[headline] ${draft.resume.headline}`,
    `[summary] ${draft.resume.summary}`,
    ...draft.resume.experience.flatMap((role, r) =>
      role.bullets.map((b, pos) => (draft.sources.has(`exp-${r}-${pos}`) ? `[exp-${r}-${pos}] (${role.title} at ${role.company}) ${b}` : '')),
    ),
  ].filter(Boolean);

  const { output } = await generateText({
    model,
    abortSignal,
    output: Output.object({ schema: fabricationCheckSchema }),
    instructions: `You audit a tailored resume against the original for fabrication.
Flag an item only if it states something the original resume does not support: a new skill/technology/tool, a number or metric, a larger scope or seniority, a responsibility, employer, title, degree or achievement that is not in the original.
Rewording, reordering, and using synonyms for the same thing are fine. Return an empty list if nothing is fabricated.`,
    prompt: `ORIGINAL RESUME
${compactResume(original)}

TAILORED ITEMS
${items.join('\n')}`,
  });
  return output.unsupported;
}

function revert(original: Resume, draft: Draft, flagged: { id: string; reason: string }[]) {
  const resume = structuredClone(draft.resume);
  const revertedClaims: string[] = [];

  for (const { id, reason } of flagged) {
    if (id === 'headline') {
      revertedClaims.push(`Headline "${resume.headline}" (${reason})`);
      resume.headline = original.headline;
    } else if (id === 'summary') {
      revertedClaims.push(`Summary (${reason})`);
      resume.summary = original.summary;
    } else {
      const match = /^exp-(\d+)-(\d+)$/.exec(id);
      const source = match && draft.sources.get(id);
      if (!match || !source) continue;
      const [role, pos] = [Number(match[1]), Number(match[2])];
      revertedClaims.push(`"${resume.experience[role].bullets[pos]}" (${reason})`);
      resume.experience[role].bullets[pos] = original.experience[source.role].bullets[source.bullet];
    }
  }
  return { resume, revertedClaims };
}
