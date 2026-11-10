// Pure pass/fail rules for a MatchReport. No AI imports, so the client can use them too.
import type { MatchReport } from './schemas';

/** Share of must-haves (core and secondary) a passing job needs, so one with many gaps still fails. */
const MIN_MUST_RATIO = 0.5;

export function unmetMustHaves(report: MatchReport) {
  return report.requirements.filter((r) => r.type === 'must' && !r.met);
}

/** Unmet main requirements; any of these fails the job. */
export function unmetCore(report: MatchReport) {
  return report.requirements.filter((r) => r.type === 'must' && r.core && !r.met);
}

/** Unmet secondary must-haves: the job can still pass, but the candidate should know about them. */
export function gaps(report: MatchReport) {
  return report.requirements.filter((r) => r.type === 'must' && !r.core && !r.met);
}

/** Share of must-haves met, 0-1. */
export function mustScore(report: MatchReport) {
  const musts = report.requirements.filter((r) => r.type === 'must');
  return musts.length ? musts.filter((r) => r.met).length / musts.length : 0;
}

export function passesGate(report: MatchReport) {
  return (
    report.isRealJobPosting &&
    report.requirements.some((r) => r.type === 'must' && r.core) &&
    unmetCore(report).length === 0 &&
    mustScore(report) >= MIN_MUST_RATIO
  );
}

/** Why a job failed the gate, for display. */
export function rejectionReason(report: MatchReport) {
  if (!report.isRealJobPosting) return 'Not a single, open job posting';
  const core = unmetCore(report);
  if (core.length) return `Missing main requirement: ${core.map((r) => r.requirement).join('; ')}`;
  if (!report.requirements.some((r) => r.type === 'must' && r.core)) return 'No clear requirements listed';
  return `Meets the main requirements but only ${Math.round(mustScore(report) * 100)}% of must-haves. Missing: ${gaps(report)
    .map((r) => r.requirement)
    .join('; ')}`;
}
