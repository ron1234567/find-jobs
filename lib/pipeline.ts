import { describeArea, hasArea } from './cities';
import type { UIMessageStreamWriter } from 'ai';
import pLimit from 'p-limit';
import { checkRequirements, passesGate, rejectionReason } from './agents/match';
import { parseResume } from './agents/parse-resume';
import { createSearchAgent, searchPrompt } from './agents/search-agent';
import { tailorResume } from './agents/tailor';
import { extractResumeText } from './extract';
import type { AppUIMessage, CandidateData, JobPosting, Resume, RunOptions, StatusData } from './schemas';
import { formatTokenUsage, tokenUsage } from './models';
import { JobStore } from './tools/jobs';

type Writer = UIMessageStreamWriter<AppUIMessage>;

/** The client never needs the full posting text. */
const meta = ({ description: _, ...rest }: JobPosting) => rest;

export async function runPipeline(
  writer: Writer,
  file: { bytes: Uint8Array; mediaType: string; filename: string },
  options: RunOptions,
  abortSignal?: AbortSignal,
) {
  const status = (stage: StatusData['stage'], message: string) =>
    writer.write({ type: 'data-status', id: 'status', data: { stage, message } });
  const log = (text: string) => writer.write({ type: 'data-log', data: { text }, transient: true });
  const candidate = (job: JobPosting, state: CandidateData['state'], reason?: string) => {
    writer.write({ type: 'data-candidate', id: job.id, data: { job: meta(job), state, reason } });
  };

  const usageAtStart = { ...tokenUsage };

  status('extract', 'Reading your resume…');
  const text = await extractResumeText(file.bytes, file.mediaType, file.filename);

  status('profile', 'Understanding your experience…');
  const profile = await parseResume(text, abortSignal);
  log(`Profile: ${profile.seniority}, ~${profile.totalYearsExperience} years. Target titles: ${profile.targetTitles.join(', ')}`);

  // Each candidate is screened and tailored as soon as the search agent finds it.
  const limit = pLimit(4);
  const work: Promise<void>[] = [];
  let matched = 0;

  const processJob = async (job: JobPosting, resume: Resume) => {
    try {
      candidate(job, 'checking');
      const report = await checkRequirements(resume, job, abortSignal);
      if (!passesGate(report)) {
        candidate(job, 'rejected', rejectionReason(report));
        return;
      }
      matched++;
      candidate(job, 'tailoring');
      const tailored = await tailorResume(resume, job, report, abortSignal);
      writer.write({
        type: 'data-result',
        id: job.id,
        data: { job: meta(job), report, resume: tailored.resume, revertedClaims: tailored.revertedClaims },
      });
      candidate(job, 'ready');
    } catch (err) {
      if (abortSignal?.aborted) throw err;
      candidate(job, 'failed', (err as Error).message);
    }
  };

  status('search', hasArea(options.area) ? `Searching for jobs ${describeArea(options.area)}…` : 'Searching for jobs in Israel…');
  const store = new JobStore(options.maxCandidates);
  const agent = createSearchAgent(
    store,
    {
      log,
      candidate: (job) => {
        candidate(job, 'found');
        work.push(limit(() => processJob(job, profile.resume)));
      },
    },
    options,
  );

  const search = await agent.generate({
    prompt: searchPrompt(profile, options),
    abortSignal,
    onStepEnd: ({ toolCalls }) => {
      for (const call of toolCalls) {
        if (call.toolName === 'web_search') {
          const query = (call.input as { query?: string } | undefined)?.query;
          if (query) log(`Web search: "${query}"`);
        }
      }
    },
  });
  log(`Search finished after ${search.steps.length} steps (${search.finishReason})${search.text ? `: ${search.text}` : ""}`);

  status('match', `Found ${store.candidates.size} candidate postings. Checking requirements…`);
  await Promise.all(work);
  log(`Tokens this run: ${formatTokenUsage(usageAtStart)}`);

  status(
    'done',
    store.candidates.size === 0
      ? 'No postings found. Try adding target roles or allowing remote jobs.'
      : `Done. ${matched} of ${store.candidates.size} postings meet the main requirements.`,
  );
}
