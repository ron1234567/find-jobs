import type { Area } from './cities';
import { z } from 'zod';
import type { UIMessage } from 'ai';

export const experienceSchema = z.object({
  title: z.string(),
  company: z.string(),
  location: z.string().optional(),
  start: z.string().describe('Start date exactly as written in the resume'),
  end: z.string().describe('End date exactly as written, or "Present"'),
  bullets: z.array(z.string()),
});

export const educationSchema = z.object({
  degree: z.string(),
  institution: z.string(),
  year: z.string().optional(),
  details: z.string().optional(),
});

export const resumeSchema = z.object({
  name: z.string(),
  headline: z.string().describe('One-line professional title'),
  contact: z.object({
    email: z.string().optional(),
    phone: z.string().optional(),
    location: z.string().optional(),
    links: z.array(z.string()).describe('LinkedIn, GitHub, portfolio URLs'),
  }),
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(experienceSchema),
  education: z.array(educationSchema),
  certifications: z.array(z.string()),
  languages: z.array(z.string()),
  other: z
    .array(z.object({ heading: z.string(), items: z.array(z.string()) }))
    .describe('Any other sections (projects, military service, volunteering, awards)'),
});
export type Resume = z.infer<typeof resumeSchema>;

export const profileSchema = z.object({
  resume: resumeSchema,
  totalYearsExperience: z.number(),
  seniority: z.enum(['student', 'junior', 'mid', 'senior', 'lead', 'executive']),
  targetTitles: z
    .array(z.string())
    .describe('3-5 job titles this person is realistically qualified for right now'),
  keySkills: z.array(z.string()).describe('The 8-12 most marketable skills'),
});
export type Profile = z.infer<typeof profileSchema>;

export type JobPosting = {
  id: string;
  url: string;
  title: string;
  company: string;
  location: string;
  description: string;
  source: string;
  /** YYYY-MM-DD, when the posting date could be found. */
  postedAt?: string;
};

export const matchReportSchema = z.object({
  requirements: z.array(
    z.object({
      requirement: z.string(),
      type: z.enum(['must', 'nice']),
      core: z
        .boolean()
        .describe('true if this is one of the main requirements of the role (only ever true for type "must")'),
      met: z.boolean(),
      evidence: z
        .string()
        .describe('Quote or close paraphrase from the resume proving it is met; empty if not met'),
    }),
  ),
  isRealJobPosting: z
    .boolean()
    .describe('false if the text is a listing page, expired notice, login wall, or not a single job ad'),
  summary: z.string().describe('One sentence on overall fit'),
});
export type MatchReport = z.infer<typeof matchReportSchema>;

export const tailorSchema = z.object({
  headline: z.string(),
  summary: z.string(),
  skills: z
    .array(z.string())
    .describe('Skills copied exactly from the original skills list, most relevant to this job first'),
  experience: z.array(
    z.object({
      index: z.number().int().describe('Index of this role in the original experience array'),
      bullets: z.array(
        z.object({
          sourceIndex: z.number().int().describe('Index of the original bullet this one rewrites'),
          text: z.string(),
        }),
      ),
    }),
  ),
});
export type TailorOutput = z.infer<typeof tailorSchema>;

export const fabricationCheckSchema = z.object({
  unsupported: z.array(
    z.object({
      id: z.string().describe('The id of the tailored item, e.g. "summary" or "exp-0-2"'),
      reason: z.string(),
    }),
  ),
});

export type RunOptions = {
  maxCandidates: number;
  roles?: string;
  includeRemote: boolean;
  /** Also search one seniority level below the candidate's (e.g. mid-level roles for a senior). */
  includeLowerLevel: boolean;
  /** Optional From / To cities (names from lib/cities.ts). Postings must be located between them. */
  area: Area;
};

export type StatusData = {
  stage: 'extract' | 'profile' | 'search' | 'match' | 'tailor' | 'done' | 'error';
  message: string;
};

export type CandidateData = {
  job: Omit<JobPosting, 'description'>;
  state: 'found' | 'checking' | 'matched' | 'rejected' | 'tailoring' | 'ready' | 'failed';
  reason?: string;
};

export type ResultData = {
  job: Omit<JobPosting, 'description'>;
  report: MatchReport;
  resume: Resume;
  revertedClaims: string[];
};

export type AppUIMessage = UIMessage<
  never,
  {
    status: StatusData;
    log: { text: string };
    candidate: CandidateData;
    result: ResultData;
  }
>;
