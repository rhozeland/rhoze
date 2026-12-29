// Best-effort mail from the Rhozeland team. Failures never block the caller.
// This path does not read or replay email_send_log, pending queues, or the dead-letter queue.

const cors = { "Content-Type": "application/json" };

export async function sendCollabEmail(opts: {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
}) {
  const to = String(opts.to || "").trim();
  if (!to.includes("@")) return { ok: false, via: "none", error: "missing recipient" };

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/send-transactional-email`, {
      method: "POST",
      headers: { Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        templateName: "portal-update",
        recipientEmail: to,
        idempotencyKey: opts.idempotencyKey,
        templateData: { title: opts.subject, line: opts.text },
      }),
    });
    if (res.ok) return { ok: true, via: "transactional" };
  } catch {
    /* Lovable transactional email is disabled on this project. Fall through. */
  }

  const lovable = Deno.env.get("LOVABLE_API_KEY") || "";
  const gmail = Deno.env.get("GOOGLE_MAIL_API_KEY") || Deno.env.get("GMAIL_API_KEY") || "";
  if (!lovable || !gmail) {
    return { ok: false, via: "none", error: "Connect the Lovable Gmail connector for collab@, or re-enable transactional email." };
  }

  try {
    const raw = [
      "From: Rhozeland team <collab@rhozeland.com>",
      `To: ${to}`,
      `Subject: ${opts.subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "",
      `${opts.text}\n\nThe Rhozeland team`,
    ].join("\r\n");
    const encoded = btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    const sent = await fetch("https://connector-gateway.lovable.dev/google_mail/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovable}`,
        "X-Connection-Api-Key": gmail,
        ...cors,
      },
      body: JSON.stringify({ raw: encoded }),
    });
    if (!sent.ok) return { ok: false, via: "gmail", error: "Gmail send failed" };
    return { ok: true, via: "gmail" };
  } catch {
    return { ok: false, via: "gmail", error: "Gmail send failed" };
  }
}
