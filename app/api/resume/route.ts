import { renderResumeDocx } from '@/lib/docx';
import { renderResumePdf, UnsupportedPdfTextError } from '@/lib/pdf';
import { resumeSchema } from '@/lib/schemas';

const TYPES = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
} as const;

/** Builds a tailored resume file on demand from its JSON, as Word (.docx) or PDF. Nothing is stored. */
export async function POST(req: Request) {
  const { resume: input, filename, format = 'docx' } = (await req.json()) as {
    resume: unknown;
    filename?: string;
    format?: string;
  };
  if (format !== 'docx' && format !== 'pdf') {
    return Response.json({ error: 'format must be "docx" or "pdf"' }, { status: 400 });
  }
  const parsed = resumeSchema.safeParse(input);
  if (!parsed.success) {
    return Response.json({ error: 'Invalid resume data' }, { status: 400 });
  }

  let buffer: Buffer;
  try {
    buffer = format === 'pdf' ? await renderResumePdf(parsed.data) : await renderResumeDocx(parsed.data);
  } catch (err) {
    if (err instanceof UnsupportedPdfTextError) return Response.json({ error: err.message }, { status: 422 });
    throw err;
  }
  const safeName = (filename || 'resume').replace(/[^\w\- ]+/g, '').trim().slice(0, 80) || 'resume';

  return new Response(new Uint8Array(buffer), {
    headers: {
      'content-type': TYPES[format],
      'content-disposition': `attachment; filename="${safeName}.${format}"`,
    },
  });
}
