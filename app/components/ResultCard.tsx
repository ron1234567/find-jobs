'use client';

import { useState } from 'react';
import { gaps, mustScore } from '@/lib/gate';
import type { ResultData } from '@/lib/schemas';

export function ResultCard({ result }: { result: ResultData }) {
  const { job, report, resume, revertedClaims } = result;
  const [downloading, setDownloading] = useState<'docx' | 'pdf' | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const musts = report.requirements.filter((r) => r.type === 'must');
  const core = musts.filter((r) => r.core);
  const nices = report.requirements.filter((r) => r.type === 'nice');
  const missing = gaps(report);

  async function download(format: 'docx' | 'pdf') {
    setDownloading(format);
    setDownloadError('');
    try {
      const filename = `${resume.name} - ${job.company} - ${job.title}`;
      const res = await fetch('/api/resume', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ resume, filename, format }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Download failed.');
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename.replace(/[^\w\- ]+/g, '')}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError((err as Error).message);
    } finally {
      setDownloading(null);
    }
  }

  return (
    <article className="rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{job.title}</h3>
          <p className="text-sm text-neutral-500">
            {job.company} · {job.location}
            {job.postedAt && ` · Posted ${job.postedAt}`}
          </p>
          <a
            href={job.url}
            target="_blank"
            rel="noreferrer"
            className="mt-1 block truncate text-sm text-blue-600 hover:underline dark:text-blue-400"
          >
            {job.url}
          </a>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => download('docx')}
            disabled={downloading !== null}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {downloading === 'docx' ? 'Preparing…' : 'Word (.docx)'}
          </button>
          <button
            onClick={() => download('pdf')}
            disabled={downloading !== null}
            className="rounded-lg border border-blue-600 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-950"
          >
            {downloading === 'pdf' ? 'Preparing…' : 'PDF'}
          </button>
        </div>
      </div>
      {downloadError && <p className="mt-2 text-sm text-red-600">{downloadError}</p>}

      <p className="mt-3 text-sm">{report.summary}</p>

      <p className="mt-3 text-sm font-medium">
        All {core.length} main requirements met · {musts.filter((r) => r.met).length} of {musts.length} must-haves (
        {Math.round(mustScore(report) * 100)}%)
      </p>

      {missing.length > 0 && (
        <div className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <p className="font-medium">Gaps to prepare for (not added to your resume)</p>
          <ul className="mt-1 list-disc pl-5">
            {missing.map((r, i) => (
              <li key={i}>{r.requirement}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-neutral-600 dark:text-neutral-400">
          All requirements
          {nices.length > 0 && ` (${nices.filter((n) => n.met).length}/${nices.length} nice-to-haves met)`}
        </summary>
        <ul className="mt-2 space-y-1.5">
          {report.requirements.map((r, i) => (
            <li key={i} className="flex gap-2">
              <span className={r.met ? 'text-green-600' : 'text-neutral-400'}>{r.met ? '✓' : '–'}</span>
              <span>
                <span className="font-medium">{r.requirement}</span>
                {r.core && <span className="text-neutral-400"> (main)</span>}
                {r.type === 'nice' && <span className="text-neutral-400"> (nice to have)</span>}
                {r.evidence && <span className="block text-neutral-500">“{r.evidence}”</span>}
              </span>
            </li>
          ))}
        </ul>
      </details>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-neutral-600 dark:text-neutral-400">Preview tailored summary & skills</summary>
        <p className="mt-2 font-medium">{resume.headline}</p>
        <p className="mt-1">{resume.summary}</p>
        <p className="mt-2 text-neutral-500">{resume.skills.join(' • ')}</p>
      </details>

      {revertedClaims.length > 0 && (
        <p className="mt-2 text-xs text-amber-600">
          {revertedClaims.length} rewritten line{revertedClaims.length > 1 ? 's' : ''} reverted to your original wording
          because the fact-check couldn&apos;t verify {revertedClaims.length > 1 ? 'them' : 'it'}.
        </p>
      )}
    </article>
  );
}
