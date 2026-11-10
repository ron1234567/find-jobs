import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Site password for the search endpoint, so a public deployment can't spend your
 * Anthropic credits. Set APP_PASSWORD in the environment.
 * Locally it's optional; on Vercel the search refuses to run until it is set (fails closed).
 */
export function passwordRequired() {
  return Boolean(process.env.APP_PASSWORD || process.env.VERCEL);
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Returns an error response when the password is missing or wrong, otherwise undefined. */
export function checkPassword(given: unknown): Response | undefined {
  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    if (!process.env.VERCEL) return undefined;
    return Response.json(
      { error: 'This site has no password yet. Add APP_PASSWORD in the Vercel project settings, then redeploy.' },
      { status: 503 },
    );
  }
  // Compare fixed-length hashes so the check takes the same time for any input.
  if (typeof given !== 'string' || !timingSafeEqual(digest(given), digest(expected))) {
    return Response.json({ error: 'Wrong password.' }, { status: 401 });
  }
  return undefined;
}
