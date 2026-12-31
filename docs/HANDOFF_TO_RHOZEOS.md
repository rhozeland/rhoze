# Handoff to Rhoze

rhozeland.com and the Rhoze app keep separate accounts. A person is matched by a verified email and a one-time signed token.

## Token

HS256 JWT. Secret name on both sides: `RHOZEOS_HANDOFF_SECRET`.

Claims:

- `iss`: `rhozeland.com`
- `aud`: `rhozeos`
- `sub`: rhozeland user id
- `email`, `email_verified` (must be true)
- `handoff_id`, `snapshot_hash`, `schema_version` (1), `exp` (15 minutes), `jti`

Browser redirect: `{RHOZEOS_APP_BASE}/handoff?token=...` (default `https://rhozeland.app/handoff`). `VITE_RHOZEOS_APP_BASE` on the site and `RHOZEOS_APP_BASE` on the handoff function override that host.

## Export

`GET /functions/v1/handoff-export?token=...`

Response: `{ snapshot, handoff_id }`.

The row flips to `used`. A second call returns `409` and `token_reused`. A bad or expired token returns `401` and `token_expired`. A hash mismatch returns `400` and `validation`.

Snapshot fields: `schema_version`, `source` (`rhozeland`), `source_ref` (release id), `update` (true when this release was already imported), `project` (title, summary, creator_name, cover_url, video_url, cover_fallback, categories), `pitch` (goal_cad, deadline_at, backers_get), `roadmap` (title, deliverable, due_on, status, funded_percent, order), `team` (name, role), `roles` (name, count), `files`, `payments`, `account`.

`project.summary` is `answers.description`, then `answers.making`. Roadmap rows come from `releases.milestones`, then `release_milestones`. `roles` are the public `answers.roles` openings. If the release has no cover, image, or video, `cover_url` and `video_url` are the public hero loop and `cover_fallback` is true.

A later "Send an update" still issues a new token and snapshot. `source_ref` stays the release id, so Rhoze fills the same pitch.

Files in the snapshot are `{ id, name, kind }` and an `https` url only when one already exists. Private storage paths stay on this server.

`account` is the link between the two sites. It carries `user_id`, `email`, `email_verified`, `name`, `avatar_url`, `bio`, `socials` (`website`, `portfolio`, `handle`, `instagram`), `points_balance`, and `rewards` (`total` plus up to 8 recent `user_rewards_ledger` rows mapped as `kind`, `points`, `reference`, `created_at`). Payroll, phone, and address are not included. Rhoze points have no cash value. The same handoff writes `rhozeos_links` as `sent` until Rhoze stores `rhozeos_user_id`, which this site shows as connected.

Payments are included only when the owner ticks them, and each row has `visibility: "owner"` and `source: "square"`. Roadmap rows do not include amounts. Team rows do not include email.

## Files

`GET /functions/v1/handoff-files?token=...`

The Rhoze receive function calls this after export, with the same token. The token may already be `used`. The JWT still has to be unexpired and match the snapshot hash.

Response: `{ files, projects, project, handoff_id, source_ref }`.

Each file has `id`, `name`, `kind`, `size`, and a 10 minute signed `url` when the bytes can be copied. Files over 200 MB stay listed with `open_on_rhozeland: true`. Team-only files are omitted. `projects` lists only the token owner's projects: id, title, cover, status.

## Points

`POST /functions/v1/points-snapshot`

Header `X-Rhozeos-Signature` is lowercase hex HMAC-SHA256 of the raw body, using `RHOZEOS_HANDOFF_SECRET`.

Body: `{ "email": "person@example.com" }`

Answer: `{ "ok": true, "balance": 510, "recent": [{ "kind", "points", "reference", "created_at" }], "unit": "Rhoze points", "cash_value": false }`

The balance comes from `user_rewards_ledger`. An unknown or unconfirmed email returns a zero balance and no account details.

## Complete

`POST /functions/v1/handoff-complete`

Same HMAC header and secret as points-snapshot.

The live Rhoze publish call sends `{ "pitch_id", "pitch_url" }`. This function also accepts `handoff_id`, `source_ref`, `release_id`, `email`, `token`, `rhozeland_user_id`, and `rhozeos_user_id` when the app includes them.

On success it sets `rz_handoffs.status` to `imported`, stores `rhozeos_url`, `rhozeos_project_id`, and `pitch_id`, and marks `rhozeos_links` as `linked`. The workspace then shows On Rhoze with the pitch link.

`pitch_url` must be an https Rhoze pitch path.
