import { generateText, Output } from 'ai';
import { model } from '../models';
import { profileSchema, type Profile } from '../schemas';

export async function parseResume(text: string, abortSignal?: AbortSignal): Promise<Profile> {
  const { output } = await generateText({
    model,
    abortSignal,
    output: Output.object({ schema: profileSchema }),
    instructions: `You convert resumes into structured data.
- Copy facts verbatim: names, employers, titles, dates, numbers, technologies. Do not improve or invent anything.
- Keep every bullet point; fix only obvious extraction artifacts (broken words, stray characters).
- If the resume is in Hebrew, keep the content in the original language.
- targetTitles must be roles the person is qualified for today, based on actual experience, not aspirations.`,
    prompt: `Resume text:\n\n${text}`,
  });
  return output;
}
