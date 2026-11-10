'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useEffect, useMemo, useState } from 'react';
import { CitySelect } from './components/CitySelect';
import { ResultCard } from './components/ResultCard';
import { citiesInArea, describeArea, hasArea } from '@/lib/cities';
import type { AppUIMessage, CandidateData, ResultData, StatusData } from '@/lib/schemas';

/** Server errors arrive as the raw response body, often {"error": "…"}. */
function errorText(message: string) {
  try {
    return (JSON.parse(message) as { error?: string }).error ?? message;
  } catch {
    return message;
  }
}

const STATE_LABEL: Record<CandidateData['state'], string> = {
  found: 'Queued',
  checking: 'Checking requirements…',
  matched: 'Matched',
  rejected: 'Not a full match',
  tailoring: 'Tailoring resume…',
  ready: 'Ready',
  failed: 'Error',
};

export default function Page() {
  const [files, setFiles] = useState<FileList | undefined>();
  const [roles, setRoles] = useState('');
  const [maxCandidates, setMaxCandidates] = useState(15);
  const [includeRemote, setIncludeRemote] = useState(true);
  const [includeLowerLevel, setIncludeLowerLevel] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const area = { from: from || undefined, to: to || undefined };
  const areaCities = hasArea(area) ? citiesInArea(area) : [];
  const [logs, setLogs] = useState<string[]>([]);
  const [formError, setFormError] = useState('');
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [password, setPassword] = useState('');

  useEffect(() => {
    fetch('/api/run')
      .then((res) => res.json() as Promise<{ passwordRequired: boolean }>)
      .then((data) => setPasswordRequired(data.passwordRequired))
      .catch(() => {});
  }, []);

  const { messages, sendMessage, setMessages, status, stop, error } = useChat<AppUIMessage>({
    transport: new DefaultChatTransport({ api: '/api/run' }),
    onData: (part) => {
      if (part.type === 'data-log') setLogs((prev) => [...prev.slice(-60), part.data.text]);
    },
  });

  const running = status === 'submitted' || status === 'streaming';

  const { stage, candidates, results } = useMemo(() => {
    const parts = messages.findLast((m) => m.role === 'assistant')?.parts ?? [];
    let stage: StatusData | undefined;
    const candidates: CandidateData[] = [];
    const results: ResultData[] = [];
    for (const part of parts) {
      if (part.type === 'data-status') stage = part.data;
      if (part.type === 'data-candidate') candidates.push(part.data);
      if (part.type === 'data-result') results.push(part.data);
    }
    return { stage, candidates, results };
  }, [messages]);

  function start(e: React.FormEvent) {
    e.preventDefault();
    const file = files?.[0];
    if (!file) return setFormError('Choose your resume first.');
    if (!/\.(pdf|docx)$/i.test(file.name)) return setFormError('Use a PDF or DOCX file.');
    if (file.size > 3 * 1024 * 1024) return setFormError('File is larger than 3 MB.');
    if (passwordRequired && !password) return setFormError('Enter the site password.');
    setFormError('');
    setLogs([]);
    setMessages([]);
    sendMessage({ text: 'Find matching jobs', files }, { body: { roles, maxCandidates, includeRemote, includeLowerLevel, from, to, password } });
  }

  const rejected = candidates.filter((c) => c.state === 'rejected' || c.state === 'failed');
  const inProgress = candidates.filter((c) => !['rejected', 'failed', 'ready'].includes(c.state));

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Job Matcher</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        Upload your resume. An agent searches for open positions in Israel, keeps those where you meet the main
        requirements, and writes a tailored resume for each one, listing any remaining gaps.
      </p>

      <form onSubmit={start} className="mt-8 space-y-4 rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
        <label className="block">
          <span className="text-sm font-medium">Resume (PDF or DOCX)</span>
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => setFiles(e.target.files ?? undefined)}
            className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-neutral-100 file:px-3 file:py-2 dark:file:bg-neutral-800"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Roles you want (optional)</span>
          <input
            value={roles}
            onChange={(e) => setRoles(e.target.value)}
            placeholder="e.g. Backend Engineer, Data Engineer"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm dark:border-neutral-700"
          />
        </label>
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <CitySelect label="From" value={from} onChange={setFrom} />
            <CitySelect label="To" value={to} onChange={setTo} />
          </div>
          <p className="mt-1.5 text-xs text-neutral-500">
            {areaCities.length > 0
              ? `Only jobs ${describeArea(area)}: ${areaCities.map((c) => c.name).join(', ')}.`
              : 'Choose one or two cities to only get jobs located between them.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm">
            Postings to check
            <input
              type="number"
              min={3}
              max={30}
              value={maxCandidates}
              onChange={(e) => setMaxCandidates(Number(e.target.value))}
              className="w-20 rounded-lg border border-neutral-300 bg-transparent px-2 py-1 dark:border-neutral-700"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={includeRemote} onChange={(e) => setIncludeRemote(e.target.checked)} />
            Include remote jobs
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={includeLowerLevel} onChange={(e) => setIncludeLowerLevel(e.target.checked)} />
            Include roles one level below mine
          </label>
        </div>
        {passwordRequired && (
          <label className="block">
            <span className="text-sm font-medium">Site password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 text-sm dark:border-neutral-700"
            />
          </label>
        )}
        {formError && <p className="text-sm text-red-600">{formError}</p>}
        <div className="flex gap-3">
          <button
            type="submit"
            disabled={running}
            className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50 dark:bg-white dark:text-neutral-900"
          >
            {running ? 'Working…' : 'Find jobs'}
          </button>
          {running && (
            <button type="button" onClick={stop} className="rounded-lg border px-4 py-2 text-sm">
              Stop
            </button>
          )}
        </div>
      </form>

      {(stage || running) && (
        <section className="mt-8">
          <div className="flex items-center gap-3">
            {running && <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />}
            <p className="font-medium">{stage?.message ?? 'Starting…'}</p>
          </div>
          {logs.length > 0 && running && (
            <ul className="mt-2 max-h-40 overflow-y-auto font-mono text-xs text-neutral-500">
              {logs.slice(-8).map((l, i) => (
                <li key={i} className="truncate">
                  {l}
                </li>
              ))}
            </ul>
          )}
          {inProgress.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm">
              {inProgress.map((c) => (
                <li key={c.job.id} className="flex justify-between gap-4">
                  <span className="truncate">
                    {c.job.title} · {c.job.company}
                  </span>
                  <span className="shrink-0 text-neutral-500">{STATE_LABEL[c.state]}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {error && <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{errorText(error.message)}</p>}

      {results.length > 0 && (
        <section className="mt-8 space-y-4">
          <h2 className="text-xl font-semibold">
            {results.length} matching position{results.length > 1 ? 's' : ''}
          </h2>
          {results.map((r) => (
            <ResultCard key={r.job.id} result={r} />
          ))}
        </section>
      )}

      {rejected.length > 0 && (
        <details className="mt-8 text-sm">
          <summary className="cursor-pointer text-neutral-600 dark:text-neutral-400">
            {rejected.length} posting{rejected.length > 1 ? 's' : ''} skipped
          </summary>
          <ul className="mt-3 space-y-2">
            {rejected.map((c) => (
              <li key={c.job.id}>
                <a href={c.job.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                  {c.job.title} · {c.job.company}
                </a>
                <span className="block text-neutral-500">{c.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </main>
  );
}
