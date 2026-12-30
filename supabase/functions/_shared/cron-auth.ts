// Cron calls prove themselves with a shared secret. A blank secret never counts as a match.
export function cronRequestAllowed(opts: {
  secretHeader: string | null;
  expectedSecret: string;
  authorization: string;
  serviceRole: string;
}) {
  const expected = opts.expectedSecret.trim();
  const got = (opts.secretHeader || "").trim();
  // Both sides must be present. An empty env and an empty header would otherwise match.
  if (expected && got && got === expected) return true;
  const service = opts.serviceRole.trim();
  if (service && opts.authorization === `Bearer ${service}`) return true;
  return false;
}
