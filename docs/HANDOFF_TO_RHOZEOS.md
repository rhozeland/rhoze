# Handoff to RhozeOS

rhozeland.com and RhozeOS keep separate accounts. A person is matched by a verified email and a one-time signed token. This is the contract the RhozeOS import should follow. `docs/ACCOUNTS_AND_HANDOFF.md` was not on the RhozeOS repo when this was written, so this file is the source until that doc lands. If the two disagree later, the RhozeOS doc wins and this side should change.

## Token

HS256 JWT. Secret name on both sides: `RHOZEOS_HANDOFF_SECRET`.

Claims:

- `iss`: `rhozeland.com`
- `aud`: `rhozeos`
- `sub`: rhozeland user id
- `email`, `email_verified` (must be true)
- `handoff_id`, `snapshot_hash`, `schema_version` (1), `exp` (15 minutes), `jti`

Browser redirect: `{RHOZEOS_APP_BASE}/handoff?token=...` (default `https://rhozeland.app/handoff`). `VITE_RHOZEOS_APP_BASE` on the site and `RHOZEOS_APP_BASE` on the handoff function override that host. A set value is kept as given, including an older `app.rhozeland.com` host.

## Export

`GET /functions/v1/handoff-export?token=...`

Response: `{ snapshot, handoff_id }`.

The row flips to `used`. A second call returns `409` and `token_reused`. A bad or expired token returns `401` and `token_expired`. A hash mismatch returns `400` and `validation`.

Snapshot fields: `schema_version`, `source` (`rhozeland`), `source_ref` (release id), `project` (title, summary, creator_name, cover_url, categories), `pitch` (goal_cad, deadline_at, backers_get), `roadmap` (title, deliverable, due_on, status), `team` (name, role), `files`, `payments`, `account`.

`account` is the link between the two sites. It carries `user_id`, `email`, `email_verified`, `name`, `avatar_url`, `bio`, `socials` (`website`, `portfolio`, `handle`, `instagram`), `points_balance`, and `rewards` (`total` plus up to 8 recent `rz_points_ledger` rows: `kind`, `points`, `reference`, `created_at`). Payroll, phone, and address are not included. `points_balance` is also a claim on the token. The same handoff writes `rhozeos_links` as `sent` until RhozeOS stores `rhozeos_user_id`, which this site shows as connected.

Payments are included only when the owner ticks them, and each row has `visibility: "owner"` and `source: "square"`. Roadmap rows do not include amounts. Team rows do not include email.

## Complete

After a successful import, RhozeOS may store the pitch URL on its side. rhozeland.com shows "On RhozeOS" from `rz_handoffs.rhozeos_url` once that column is set by a later update. Re-running Take this to RhozeOS returns the existing URL when status is `imported`.
