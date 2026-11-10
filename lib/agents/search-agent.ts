import { anthropic } from '@ai-sdk/anthropic';
import { isStepCount, ToolLoopAgent, type StopCondition } from 'ai';
import { citiesInArea, describeArea, hasArea } from '../cities';
import { model } from '../models';
import { cacheLastMessage } from '../prompt';
import type { Profile, RunOptions } from '../schemas';
import { createJobTools, type JobEvents, type JobStore } from '../tools/jobs';

const INSTRUCTIONS = `You are a job-search agent for a candidate based in Israel.
Your goal: collect open job postings in the candidate's field and register each with addCandidate. A separate, careful screening step decides whether the candidate meets the role's main requirements, so your job is coverage: find many real, readable postings for roles that fit the candidate's main stack and level.

Where to look:
- web_search for postings in Israel: LinkedIn (linkedin.com/jobs/view/...), Comeet (comeet.com/jobs/...), Greenhouse (boards.greenhouse.io, job-boards.greenhouse.io), Lever (jobs.lever.co), il.indeed.com, AllJobs, Drushim, JobMaster, SecretTLV, and company career pages.
- Many Israeli tech companies post on Greenhouse or Lever. When you spot a company on one of those, call greenhouseJobs / leverJobs with a keyword to get all its relevant openings at once.
- Prefer direct links to a single posting. Search result pages and aggregator list pages are not postings.
- LinkedIn, Comeet, Drushim and Glassdoor pages often come back empty (JavaScript or login). When fetchJobPage fails, look for a readable copy of the same job: freehire.me, devjobs.co.il, techjob.co.il, the company's own careers page, or its Greenhouse/Lever board.

Search budget: web searches are limited, so get the most from each one. Read every promising posting in a search's results before searching again, and use the Greenhouse/Lever board tools (unlimited) whenever a company uses them.

How to work:
1. Run several searches with different titles and key skills from the profile (English queries, plus Hebrew if the resume is Hebrew). Include "Israel" or a city in queries.
2. Read promising postings with fetchJobPage (or use board tools). Skip a posting only if it is closed or expired, was posted 2 months ago or more (addCandidate refuses those, so prefer recent listings and use date filters like "past month" when a site offers them), in a different field or main stack (e.g. a Java or Go role for a .NET developer), outside the levels the prompt asks for (e.g. architect/team lead with 10+ years, or a student/junior position), or needs a security clearance. Do not skip because of a secondary technology the candidate may lack; the screening step handles that.
3. Call addCandidate for each such posting. Do not add the same job twice from different sites.
4. Keep going until addCandidate says the list is full. Vary titles, skills, cities (Tel Aviv, Herzliya, Ramat Gan, Petah Tikva, Haifa, Jerusalem) and sources, and mine Greenhouse/Lever boards of companies you discover. Only stop early if web search is no longer available and the boards are exhausted.
5. Do not write explanations or summaries between steps. Your final reply is one short sentence.`;

export function createSearchAgent(
  store: JobStore,
  events: JobEvents,
  options: RunOptions,
) {
  // Budget scales with how many postings were asked for, so a 3-posting test stays small.
  const maxSearches = Math.min(20, 3 + options.maxCandidates * 2);

  const tools = {
    // Basic version on purpose: 20260318 runs searches inside code execution, whose nested
    // server tool calls break the agent loop ("Tool call srvtoolu_… not found").
    // No userLocation: it rejects country "IL", so queries name Israel/cities instead.
    web_search: anthropic.tools.webSearch_20250305({ maxUses: maxSearches }),
    ...createJobTools(store, events, { includeRemote: options.includeRemote, area: options.area }),
  };

  const candidatesFull: StopCondition<typeof tools> = () => store.full;

  return new ToolLoopAgent({
    model,
    instructions: INSTRUCTIONS,
    tools,
    stopWhen: [candidatesFull, isStepCount(6 + maxSearches * 2)],
    prepareStep: ({ messages }) => ({ messages: cacheLastMessage(messages) }),
  });
}

export function searchPrompt(profile: Profile, options: RunOptions) {
  const { resume } = profile;
  return `Find up to ${options.maxCandidates} job postings for this candidate.

Location: Israel${options.includeRemote ? ' (remote roles open to Israel residents are also fine)' : ' (on-site or hybrid in Israel)'}.
${
  hasArea(options.area)
    ? `Area: only jobs located ${describeArea(options.area)}. Cities in the area: ${citiesInArea(options.area).map((c) => c.name).join(', ')}. Put these cities in your search queries. addCandidate rejects postings outside the area or with no city named.
`
    : ''
}${options.roles ? `Roles the candidate wants: ${options.roles}\n` : ''}Qualified titles: ${profile.targetTitles.join(', ')}
Seniority: ${profile.seniority}, ~${profile.totalYearsExperience} years of experience
${
  options.includeLowerLevel
    ? `Levels to search: ${profile.seniority} AND one level below it (for a senior, also mid-level roles and titles without a level, like "${profile.targetTitles[0]?.replace(/^senior\s+/i, '') ?? 'Developer'}"). Split your searches roughly evenly between the levels, and add postings of both levels.`
    : `Levels to search: ${profile.seniority} only.`
}
Key skills: ${profile.keySkills.join(', ')}
All skills: ${resume.skills.join(', ')}
Education: ${resume.education.map((e) => `${e.degree}, ${e.institution}`).join('; ') || 'none listed'}
Recent roles: ${resume.experience
    .slice(0, 3)
    .map((e) => `${e.title} at ${e.company} (${e.start}–${e.end})`)
    .join('; ')}
Languages: ${resume.languages.join(', ') || 'not listed'}`;
}
