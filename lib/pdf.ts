import PDFDocument from 'pdfkit';
import type { Resume } from './schemas';

/** Same layout as lib/docx.ts: centered header, accent-colored section headings, dates on the right. */
const ACCENT = '#1F3864';
const GREY = '#555555';
const TEXT = '#000000';
const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';
const ITALIC = 'Helvetica-Oblique';
const MARGIN_X = 42.5; // matches the Word margins (850 twips)
const MARGIN_Y = 36;

/** The built-in PDF fonts cover Latin text only, so Hebrew would print as garbage. */
export class UnsupportedPdfTextError extends Error {}
const HEBREW = /[֐-׿]/;

export async function renderResumePdf(resume: Resume): Promise<Buffer> {
  if (HEBREW.test(JSON.stringify(resume))) {
    throw new UnsupportedPdfTextError('This resume contains Hebrew text, which the PDF version cannot show yet. Download the Word version instead.');
  }

  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN_Y, bottom: MARGIN_Y, left: MARGIN_X, right: MARGIN_X },
    info: { Title: `${resume.name} — Resume`, Author: resume.name },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const left = MARGIN_X;
  const width = doc.page.width - MARGIN_X * 2;
  const pageBottom = () => doc.page.height - MARGIN_Y;

  /** Start a new page instead of leaving a heading or a role title alone at the bottom. */
  const keepRoom = (points: number) => {
    if (doc.y + points > pageBottom()) doc.addPage();
  };

  const heading = (text: string) => {
    keepRoom(60);
    doc.moveDown(0.6);
    doc.font(BOLD).fontSize(11).fillColor(ACCENT).text(text.toUpperCase(), left, doc.y, { width, characterSpacing: 0.3 });
    const y = doc.y + 1;
    doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.75).strokeColor(ACCENT).stroke();
    doc.y = y + 4;
  };

  const paragraph = (text: string) => {
    doc.font(REGULAR).fontSize(10).fillColor(TEXT).text(text, left, doc.y, { width, lineGap: 1.5 });
  };

  const bullet = (text: string) => {
    const y = doc.y;
    doc.font(REGULAR).fontSize(10).fillColor(TEXT).text('•', left + 6, y);
    doc.text(text, left + 18, y, { width: width - 18, lineGap: 1.5 });
    doc.y += 2;
  };

  /** Bold left text with grey right-aligned text (dates) on the same line. */
  const titleLine = (leftText: string, rightText?: string) => {
    keepRoom(40);
    doc.y += 3;
    const y = doc.y;
    doc.font(REGULAR).fontSize(10);
    const rightWidth = rightText ? doc.widthOfString(rightText) + 4 : 0;
    if (rightText) doc.fillColor(GREY).text(rightText, left + width - rightWidth, y, { width: rightWidth, align: 'right', lineBreak: false });
    doc.font(BOLD).fontSize(10.5).fillColor(TEXT).text(leftText, left, y, { width: width - rightWidth - 8 });
    doc.y += 1;
  };

  // Header
  doc.font(BOLD).fontSize(18).fillColor(ACCENT).text(resume.name, left, doc.y, { width, align: 'center' });
  if (resume.headline) doc.font(REGULAR).fontSize(11).fillColor(TEXT).text(resume.headline, { width, align: 'center' });
  const contact = [resume.contact.email, resume.contact.phone, resume.contact.location, ...resume.contact.links]
    .filter(Boolean)
    .join('  |  ');
  if (contact) doc.moveDown(0.2).font(REGULAR).fontSize(9).fillColor(GREY).text(contact, { width, align: 'center' });

  if (resume.summary) {
    heading('Summary');
    paragraph(resume.summary);
  }

  if (resume.skills.length) {
    heading('Skills');
    paragraph(resume.skills.join('  •  '));
  }

  if (resume.experience.length) {
    heading('Experience');
    for (const job of resume.experience) {
      titleLine(`${job.title} — ${job.company}`, `${job.start} – ${job.end}`);
      if (job.location) doc.font(ITALIC).fontSize(10).fillColor(GREY).text(job.location, left, doc.y, { width });
      doc.y += 2;
      job.bullets.forEach(bullet);
    }
  }

  if (resume.education.length) {
    heading('Education');
    for (const ed of resume.education) {
      titleLine(`${ed.degree} — ${ed.institution}`, ed.year);
      if (ed.details) bullet(ed.details);
    }
  }

  if (resume.certifications.length) {
    heading('Certifications');
    resume.certifications.forEach(bullet);
  }

  for (const section of resume.other) {
    if (!section.items.length) continue;
    heading(section.heading);
    section.items.forEach(bullet);
  }

  if (resume.languages.length) {
    heading('Languages');
    paragraph(resume.languages.join('  •  '));
  }

  doc.end();
  return done;
}
