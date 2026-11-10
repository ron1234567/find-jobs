import mammoth from 'mammoth';
import { extractText, getDocumentProxy } from 'unpdf';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function extractResumeText(
  bytes: Uint8Array,
  mediaType: string,
  filename = '',
): Promise<string> {
  const lower = filename.toLowerCase();
  let text: string;

  if (mediaType === 'application/pdf' || lower.endsWith('.pdf')) {
    const pdf = await getDocumentProxy(bytes);
    const result = await extractText(pdf, { mergePages: true });
    text = result.text;
  } else if (mediaType === DOCX || lower.endsWith('.docx')) {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    text = result.value;
  } else {
    throw new Error('Unsupported file type. Upload a PDF or DOCX resume.');
  }

  text = text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < 200) {
    throw new Error(
      'Could not read enough text from the resume. If it is a scanned PDF, export it as a text PDF or DOCX.',
    );
  }
  return text;
}
