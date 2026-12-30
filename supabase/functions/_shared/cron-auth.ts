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

// Ask the database whether this header matches vault. Blank headers never leave the function.
export async function cronVaultAllowed(
  admin: { rpc: (fn: string, args: { candidate: string }) => PromiseLike<{ data: unknown; error: unknown }> },
  secretHeader: string | null,
) {
  const candidate = (secretHeader || "").trim();
  if (!candidate) return false;
  const { data, error } = await admin.rpc("rz_check_cron_secret", { candidate });
  if (error) return false;
  return data === true;
}
