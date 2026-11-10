import { generateText, Output } from 'ai';
import { model } from '../models';
import { cachedSystem, clip, compactResume } from '../prompt';
import { matchReportSchema, type JobPosting, type MatchReport, type Resume } from '../schemas';

const RULES = `You are an experienced hiring manager screening a resume against a job posting. Be rigorous about real qualifications and fair about everything else.
List every requirement in the posting as a separate item.
- Only the requirements / qualifications / "you have" / "what you bring" / advantages sections count. Responsibilities ("you will…", "what you'll do") are duties, not requirements: do not list them.
- Do not list work conditions at all: office location, hybrid/office days, hours, weekends, travel, start date.
- type "must": items in the requirements section, or stated without hedging.
- type "nice": anything marked advantage, bonus, preferred, "nice to have", "a plus".
- Soft traits that no resume can prove (communication, ownership, curiosity, team player, "deep understanding of systems you worked on", fast learner) are always type "nice". So are team working practices (collaborative development, pair programming, code reviews, agile/scrum, cross-functional work) and code-quality statements ("robust, secure code", "high coding standards", "clean code"). Only concrete, checkable qualifications can be "must": skills, technologies, years, degrees, certifications, domain experience, languages, location/eligibility.
- core = true for the main requirements of the role, the ones a hiring manager would never waive. Usually 2-5 items:
  - the role's primary language/framework/stack (C#/.NET for a .NET developer, React for a React developer),
  - the minimum years of experience and the required degree,
  - the kind of work the role is about (backend, full stack, data engineering, team management for a team lead),
  - anything the posting explicitly calls mandatory, critical or a must,
  - for an infrastructure, DevOps or cloud role, its central infra technologies.
  Everything else is core = false: supporting tools and platforms (cloud, Docker/Kubernetes, message queues, specific databases beyond the main one), testing practices, architecture styles (microservices, DDD), secondary languages, frontend skills in a backend role and vice versa. Nice-to-haves are always core = false.
- met = true when the resume clearly shows it, judged the way an experienced hiring manager would:
  - Years of experience must add up from the resume's dates. Having more years than a minimum ("3+ years") meets it.
  - An upper limit on experience ("up to 5 years", "2-4 years") is always type "nice": being more experienced than the range is not a missing qualification.
  - Judge a compound requirement by its core ("3+ years backend, with a focus on infrastructure" is met by 3+ years of backend work that includes infra such as Kubernetes or CI/CD).
  - Direct equivalents in the same category count when the posting names the category or gives examples (PostgreSQL for "relational databases (MySQL)", GCP for "cloud (AWS)", Jest for "testing frameworks"). A specifically required technology with no equivalent on the resume does not count (Go is not Node.js).
  - A requirement listing several tools ("daily use of Git, Visual Studio and VS Code") is met when the candidate has the central ones; a missing minor tool (an editor, a ticketing system) does not fail it. A requirement listing several core technologies joined by "and" ("REST APIs and microservices") needs each core technology.
  - Experience implied by concrete bullets counts ("built payment REST APIs" meets "experience building APIs"). Equivalent degrees count.
  - Native/fluent language claims must appear in the resume.
- evidence: quote the resume text that proves it. Empty string if not met.
When there is genuinely no evidence, met = false.`;

export async function checkRequirements(
  resume: Resume,
  job: JobPosting,
  abortSignal?: AbortSignal,
): Promise<MatchReport> {
  const { output } = await generateText({
    model,
    abortSignal,
    output: Output.object({ schema: matchReportSchema }),
    // Rules + resume are the same for every posting in a run, so Anthropic caches them.
    instructions: [cachedSystem(`${RULES}\n\nRESUME (JSON)\n${compactResume(resume)}`)],
    prompt: `JOB POSTING
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}

${clip(job.description)}`,
  });
  return output;
}

export { gaps, mustScore, passesGate, rejectionReason, unmetCore, unmetMustHaves } from '../gate';
