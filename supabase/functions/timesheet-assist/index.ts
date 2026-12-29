// Suggest timesheet wording from the person's own huddle work. Never writes the sheet.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const Body = z.object({
  mode: z.enum(["draft_entries", "wrap_up", "clearer", "flags", "improve_entry"]).default("flags"),
  text: z.string().max(800).default(""),
  entries: z.array(z.record(z.unknown())).max(40).default([]),
  wrap: z.record(z.unknown()).default({}),
  tasks: z.array(z.object({ title: z.string(), done: z.boolean().optional() })).max(20).default([]),
  objectives: z.array(z.object({ title: z.string() })).max(12).default([]),
  deliverables: z.array(z.object({ title: z.string() })).max(12).default([]),
});

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: auth } } },
    );
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return json({ error: "Sign in required." }, 401);
    const { data: team } = await supabase.rpc("is_team_member", { _user_id: uid });
    if (!team) return json({ error: "Team only." }, 403);

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return json({ error: "AI is not configured." }, 500);

    const raw = await req.text();
    if (raw.length > 24000) return json({ error: "That request is too large." }, 413);
    const parsed = Body.safeParse(JSON.parse(raw || "{}"));
    if (!parsed.success) return json({ error: "Invalid input" }, 400);
    const body = parsed.data;

    const prompt = `You help a Rhozeland teammate write a timesheet. You only suggest. Do not invent client names, pay, hours, or results.
Mode: ${body.mode}
Current text: ${body.text}
Tasks: ${JSON.stringify(body.tasks)}
Objectives: ${JSON.stringify(body.objectives)}
Deliverables: ${JSON.stringify(body.deliverables)}
Entries: ${JSON.stringify(body.entries)}
Wrap-up: ${JSON.stringify(body.wrap)}

Return JSON only with keys:
- entries: string[] of suggested sentences for work blocks
- wrap: { work_summary, huddle_progress, kpi_progress, blockers, next_period_goals }
- wording: clearer version of Current text, using only facts already in Current text
- flags: { code, message }[] using codes vague, missing_proof, overlap, odd_hours, unlinked, short
If Mode is improve_entry, rewrite Current text only. Do not add work, hours, or outcomes the person did not write.
Keep wording plain and specific. Proof is optional for routine admin.`;

    const upstream = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "fetch" },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        input: prompt,
        stream: true,
        reasoning: { effort: "low" },
      }),
    });

    if (!upstream.ok || !upstream.body) {
      if (upstream.status === 429) return json({ error: "Too many requests — try again in a moment." }, 429);
      return json({ error: "Could not draft a suggestion." }, upstream.status >= 500 ? 502 : upstream.status);
    }

    const reader = upstream.body.getReader();
    const dec = new TextDecoder();
    let buf = "", text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const ev = JSON.parse(data);
          if (ev.type === "response.output_text.delta") text += ev.delta ?? "";
        } catch { /* ignore a torn stream chunk */ }
      }
    }

    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return json({ error: "The AI returned an empty suggestion." }, 502);
    const parsedOut = JSON.parse(match[0]);
    return json(parsedOut);
  } catch (e) {
    console.error(e);
    return json({ error: "Could not draft a suggestion." }, 500);
  }
});
