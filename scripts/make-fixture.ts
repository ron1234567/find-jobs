// Writes fixtures/sample-resume.docx: a fictional mid-level backend engineer in Tel Aviv.
import { mkdir, writeFile } from 'node:fs/promises';
import { renderResumeDocx } from '../lib/docx';
import type { Resume } from '../lib/schemas';

export const sampleResume: Resume = {
  name: 'Noa Levi',
  headline: 'Backend Software Engineer',
  contact: {
    email: 'noa.levi@example.com',
    phone: '+972-50-000-0000',
    location: 'Tel Aviv, Israel',
    links: ['github.com/noa-levi-example'],
  },
  summary:
    'Backend engineer with 5 years of experience building Node.js and Python services on AWS. Focused on APIs, data pipelines and reliability.',
  skills: ['Node.js', 'TypeScript', 'Python', 'PostgreSQL', 'Redis', 'AWS', 'Docker', 'Kubernetes', 'REST APIs', 'Kafka', 'Git', 'CI/CD'],
  experience: [
    {
      title: 'Backend Engineer',
      company: 'Fintechly (fictional)',
      location: 'Tel Aviv',
      start: 'Mar 2022',
      end: 'Present',
      bullets: [
        'Built and maintained payment REST APIs in Node.js and TypeScript serving 2M requests per day',
        'Designed a Kafka-based event pipeline for transaction processing',
        'Moved services from EC2 to Kubernetes (EKS), cutting deploy time from 40 to 8 minutes',
        'Mentored two junior engineers and ran code reviews',
      ],
    },
    {
      title: 'Software Engineer',
      company: 'DataWorks (fictional)',
      location: 'Herzliya',
      start: 'Jan 2020',
      end: 'Feb 2022',
      bullets: [
        'Developed Python ETL jobs loading data into PostgreSQL',
        'Added Redis caching to a reporting API, reducing p95 latency by 60%',
        'Wrote Docker-based CI pipelines in GitLab',
      ],
    },
  ],
  education: [{ degree: 'B.Sc. Computer Science', institution: 'Tel Aviv University', year: '2019' }],
  certifications: ['AWS Certified Developer – Associate'],
  languages: ['Hebrew (native)', 'English (fluent)'],
  other: [{ heading: 'Military Service', items: ['IDF, Computer Systems Operator, 2013-2016'] }],
};

if (process.argv[1]?.includes('make-fixture')) {
  await mkdir('fixtures', { recursive: true });
  await writeFile('fixtures/sample-resume.docx', await renderResumeDocx(sampleResume));
  console.log('Wrote fixtures/sample-resume.docx');
}
