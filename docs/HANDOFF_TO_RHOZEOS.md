# Handoff to RhozeOS

One email is one account. The same address signs in on rhozeland.com and on RhozeOS. Points live on rhozeland.com. RhozeOS reads them and spends them with the calls below. The shared secret is `RHOZEOS_HANDOFF_SECRET` on both sides.

`docs/ACCOUNTS_AND_HANDOFF.md` was not on the RhozeOS repo when this was written, so this file is the source until that doc lands. If the two disagree later, the RhozeOS doc wins and this side should change.

## Sign in from RhozeOS

RhozeOS signs an HS256 JWT with `RHOZEOS_HANDOFF_SECRET` and sends the browser to `https://www.rhozeland.com/auth/handoff?token=...`.

Claims:

- `iss`: `rhozeos`
- `aud`: `rhozeland.com`
- `email`
- `email_verified`: `true`
- `exp` (short, minutes)
- `sub` optional

rhozeland.com checks the token, creates the auth user when that email is new, and opens a session. A bad or expired token does not sign anyone in.

## Points

Both calls send these headers:

- `X-Rhoze-Timestamp`: unix seconds, within 5 minutes
- `X-Rhoze-Signature`: base64url HMAC-SHA256 of the message, key `RHOZEOS_HANDOFF_SECRET`

The message is `{timestamp}.{METHOD}.{name}.{payload}`.

`GET /functions/v1/points-balance?email=ada@example.com`

Payload is the email, trimmed and lowercase. Response: `{ email, user_id, points_balance }`. Unknown email: `404` `user_not_found`.

`POST /functions/v1/points-redeem`

Body, signed as the exact bytes you send:

```json
{ "email": "ada@example.com", "points": 500, "pledge_id": "pledge_123", "idempotency_key": "pledge_123", "pledge_cents": 2000 }
```

`pledge_cents` is required. 1 point is 1 cent of pledge credit. `points` cannot be more than half of `pledge_cents` (`over_half`, 422). The same `idempotency_key` returns the first result and does not spend again. The same `pledge_id` cannot be redeemed twice (`already_redeemed`, 409). Not enough points: `insufficient_points`, 409.

A bad signature is `401` `bad_signature`.

The project handoff token also carries `points_balance`, and the snapshot includes `account: { user_id, email, points_balance }`.

## Token

HS256 JWT. Secret name on both sides: `RHOZEOS_HANDOFF_SECRET`.

Claims:

- `iss`: `rhozeland.com`
- `aud`: `rhozeos`
- `sub`: rhozeland user id
- `email`, `email_verified` (must be true)
- `handoff_id`, `snapshot_hash`, `schema_version` (1), `exp` (15 minutes), `jti`

Browser redirect: `{RHOZEOS_APP_BASE}/handoff?token=...` (default `https://app.rhozeland.com/handoff`).

## Export

`GET /functions/v1/handoff-export?token=...`

Response: `{ snapshot, handoff_id }`.

The row flips to `used`. A second call returns `409` and `token_reused`. A bad or expired token returns `401` and `token_expired`. A hash mismatch returns `400` and `validation`.

Snapshot fields: `schema_version`, `source` (`rhozeland`), `source_ref` (release id), `project` (title, summary, creator_name, cover_url, categories), `pitch` (goal_cad, deadline_at, backers_get), `roadmap` (title, deliverable, due_on, status), `team` (name, role), `files`, `payments`.

Payments are included only when the owner ticks them, and each row has `visibility: "owner"` and `source: "square"`. Roadmap rows do not include amounts. Team rows do not include email.

## Complete

After a successful import, RhozeOS may store the pitch URL on its side. rhozeland.com shows "On RhozeOS" from `rz_handoffs.rhozeos_url` once that column is set by a later update. Re-running Take this to RhozeOS returns the existing URL when status is `imported`.
