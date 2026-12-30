// Best-effort mail from the Rhozeland team. Failures never block the caller.
// This path does not read or replay email_send_log, pending queues, or the dead-letter queue.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { stripHeader, utf8Base64Url } from "./mail-encode.ts";
import { maySendWorkspaceEmail } from "./workspace-email.ts";

const cors = { "Content-Type": "application/json" };

export async function sendCollabEmail(opts: {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
}) {
  const to = stripHeader(opts.to);
  if (!to.includes("@")) return { ok: false, via: "none", error: "missing recipient" };
  const key = stripHeader(opts.idempotencyKey);
  // Allowlist is the default. A blocked address is logged and never mailed.
  const gate = maySendWorkspaceEmail({
    to,
    mode: Deno.env.get("WORKSPACE_EMAIL_MODE"),
    allowlist: Deno.env.get("WORKSPACE_EMAIL_ALLOWLIST"),
  });
  if (!gate.send) {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (supabaseUrl && service) {
      const admin = createClient(supabaseUrl, service);
      await admin.from("email_dry_run_log").insert({
        recipient: to,
        subject: stripHeader(opts.subject),
        reason: gate.reason,
        idempotency_key: key,
      }).then(() => null).catch(() => null);
    }
    return { ok: true, via: "blocked", error: gate.reason };
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const admin = supabaseUrl && service ? createClient(supabaseUrl, service) : null;
  // Claim the key first. A second payment event then sees the same key and stops.
  let claimed = false;
  if (admin && key) {
    const claim = await admin.from("rz_mail_keys").insert({ idempotency_key: key });
    if (claim.error?.code === "23505") return { ok: true, via: "duplicate" };
    claimed = !claim.error;
  }

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/send-transactional-email`, {
      method: "POST",
      headers: { Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        templateName: "portal-update",
        recipientEmail: to,
        idempotencyKey: key,
        templateData: { title: stripHeader(opts.subject), line: opts.text },
      }),
    });
    if (res.ok) return { ok: true, via: "transactional" };
  } catch {
    /* Lovable transactional email is disabled on this project. Fall through. */
  }

  const lovable = Deno.env.get("LOVABLE_API_KEY") || "";
  const gmail = Deno.env.get("GOOGLE_MAIL_API_KEY") || Deno.env.get("GMAIL_API_KEY") || "";
  if (!lovable || !gmail) {
    // The send did not happen. Free the key so a later retry can still mail.
    if (admin && key && claimed) await admin.from("rz_mail_keys").delete().eq("idempotency_key", key);
    return { ok: false, via: "none", error: "Email is not connected yet." };
  }

  try {
    const raw = [
      "From: Rhozeland team <collab@rhozeland.com>",
      `To: ${to}`,
      `Subject: ${stripHeader(opts.subject)}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      `${opts.text}\n\nThe Rhozeland team`,
    ].join("\r\n");
    const encoded = utf8Base64Url(raw);
    const sent = await fetch("https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovable}`,
        "X-Connection-Api-Key": gmail,
        ...cors,
      },
      body: JSON.stringify({ raw: encoded }),
    });
    if (!sent.ok) {
      if (admin && key && claimed) await admin.from("rz_mail_keys").delete().eq("idempotency_key", key);
      return { ok: false, via: "gmail", error: "Gmail send failed" };
    }
    return { ok: true, via: "gmail" };
  } catch {
    if (admin && key && claimed) await admin.from("rz_mail_keys").delete().eq("idempotency_key", key);
    return { ok: false, via: "gmail", error: "Gmail send failed" };
  }
}
