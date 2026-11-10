import { renderResumeDocx } from '@/lib/docx';
import { resumeSchema } from '@/lib/schemas';

export async function POST(req: Request) {
  const { resume: input, filename } = (await req.json()) as { resume: unknown; filename?: string };
  const parsed = resumeSchema.safeParse(input);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid resume data' }, { status: 400 });
  }

  const buffer = await renderResumeDocx(parsed.data);
  const safeName = (filename || 'resume').replace(/[^\w\- ]+/g, '').trim().slice(0, 80) || 'resume';

  return new Response(new Uint8Array(buffer), {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'content-disposition': `attachment; filename="${safeName}.docx"`,
    },
  });
}
