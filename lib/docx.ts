import {
  AlignmentType,
  BorderStyle,
  Document,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from 'docx';
import type { Resume } from './schemas';

const FONT = 'Calibri';
const ACCENT = '1F3864';

function sectionHeading(text: string) {
  return new Paragraph({
    spacing: { before: 240, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: ACCENT, space: 2 } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 22, color: ACCENT, font: FONT })],
  });
}

function bullet(text: string) {
  return new Paragraph({
    numbering: { reference: 'bullets', level: 0 },
    spacing: { after: 40 },
    children: [new TextRun({ text, size: 20, font: FONT })],
  });
}

function line(left: string, right?: string, opts: { bold?: boolean; italics?: boolean } = {}) {
  const children = [new TextRun({ text: left, bold: opts.bold, italics: opts.italics, size: 21, font: FONT })];
  if (right) children.push(new TextRun({ text: `\t${right}`, size: 20, font: FONT, color: '555555' }));
  return new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: 10_200 }],
    spacing: { before: 60, after: 20 },
    children,
  });
}

export async function renderResumeDocx(resume: Resume): Promise<Buffer> {
  const contact = [resume.contact.email, resume.contact.phone, resume.contact.location, ...resume.contact.links]
    .filter(Boolean)
    .join('  |  ');

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: resume.name, bold: true, size: 36, font: FONT, color: ACCENT })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [new TextRun({ text: resume.headline, size: 22, font: FONT })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: contact, size: 18, font: FONT, color: '555555' })],
    }),
  ];

  if (resume.summary) {
    children.push(sectionHeading('Summary'));
    children.push(new Paragraph({ children: [new TextRun({ text: resume.summary, size: 20, font: FONT })] }));
  }

  if (resume.skills.length) {
    children.push(sectionHeading('Skills'));
    children.push(new Paragraph({ children: [new TextRun({ text: resume.skills.join(' • '), size: 20, font: FONT })] }));
  }

  if (resume.experience.length) {
    children.push(sectionHeading('Experience'));
    for (const job of resume.experience) {
      children.push(line(`${job.title} — ${job.company}`, `${job.start} – ${job.end}`, { bold: true }));
      if (job.location) children.push(line(job.location, undefined, { italics: true }));
      job.bullets.forEach((b) => children.push(bullet(b)));
    }
  }

  if (resume.education.length) {
    children.push(sectionHeading('Education'));
    for (const ed of resume.education) {
      children.push(line(`${ed.degree} — ${ed.institution}`, ed.year, { bold: true }));
      if (ed.details) children.push(bullet(ed.details));
    }
  }

  if (resume.certifications.length) {
    children.push(sectionHeading('Certifications'));
    resume.certifications.forEach((c) => children.push(bullet(c)));
  }

  for (const section of resume.other) {
    if (!section.items.length) continue;
    children.push(sectionHeading(section.heading));
    section.items.forEach((item) => children.push(bullet(item)));
  }

  if (resume.languages.length) {
    children.push(sectionHeading('Languages'));
    children.push(new Paragraph({ children: [new TextRun({ text: resume.languages.join(' • '), size: 20, font: FONT })] }));
  }

  const doc = new Document({
    creator: resume.name,
    title: `${resume.name} — Resume`,
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 360, hanging: 240 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 720, bottom: 720, left: 850, right: 850 } } },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
