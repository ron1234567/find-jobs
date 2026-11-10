import { createUIMessageStream, createUIMessageStreamResponse } from 'ai';
import { connection } from 'next/server';
import { checkPassword, passwordRequired } from '@/lib/auth';
import { runPipeline } from '@/lib/pipeline';
import { findCity } from '@/lib/cities';
import type { AppUIMessage, RunOptions } from '@/lib/schemas';

// Vercel Hobby allows at most 300 s per function. A run that takes longer is cut off.
export const maxDuration = 300;

type RunRequest = {
  messages: AppUIMessage[];
  maxCandidates?: number;
  roles?: string;
  includeRemote?: boolean;
  includeLowerLevel?: boolean;
  from?: string;
  to?: string;
  password?: string;
};

/** Tells the form whether to show the password field. */
export async function GET() {
  await connection(); // read the environment per request, not at build time
  return Response.json({ passwordRequired: passwordRequired() });
}

export async function POST(req: Request) {
  const body = (await req.json()) as RunRequest;
  const denied = checkPassword(body.password);
  if (denied) return denied;

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: 'ANTHROPIC_API_KEY is not set (in .env.local, or the Vercel project settings).' },
      { status: 500 },
    );
  }

  const filePart = body.messages
    .at(-1)
    ?.parts.find((p): p is Extract<typeof p, { type: 'file' }> => p.type === 'file');
  if (!filePart?.url.startsWith('data:')) {
    return Response.json({ error: 'Attach a PDF or DOCX resume.' }, { status: 400 });
  }

  const base64 = filePart.url.slice(filePart.url.indexOf(',') + 1);
  const file = {
    bytes: new Uint8Array(Buffer.from(base64, 'base64')),
    mediaType: filePart.mediaType,
    filename: filePart.filename ?? '',
  };
  const options: RunOptions = {
    maxCandidates: Math.min(Math.max(Number(body.maxCandidates) || 15, 3), 30),
    roles: body.roles?.trim() || undefined,
    includeRemote: body.includeRemote ?? true,
    includeLowerLevel: body.includeLowerLevel ?? true,
    // Unknown names are dropped, so a bad value can never filter out everything.
    area: { from: findCity(body.from)?.name, to: findCity(body.to)?.name },
  };

  const stream = createUIMessageStream<AppUIMessage>({
    execute: async ({ writer }) => {
      writer.write({ type: 'start' });
      await runPipeline(writer, file, options, req.signal);
    },
    onError: (error) => {
      console.error(error);
      return error instanceof Error ? error.message : 'Something went wrong.';
    },
  });

  return createUIMessageStreamResponse({ stream });
}
