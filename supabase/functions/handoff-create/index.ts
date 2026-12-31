// Issues a one-time signed handoff. The browser only receives a short token, not the snapshot.
// Rhoze points come from user_rewards_ledger. Files travel as ids, not private storage paths.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { buildAccount, buildSnapshot, handoffRedirect, sha256Hex, signHandoff, type HandoffClaims } from "../_shared/handoff-contract.ts";
import { clientVisibleAudience, mapRewardsLedger } from "../_shared/handoff-hmac.ts";
import { mapAttachmentFiles, mapOpenRoles, mapReleaseMilestones, mapTeamMembers, pickReleaseHero, releaseSummary } from "../_shared/handoff-snapshot.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user?.email || !user.email_confirmed_at) return json({ error: "Confirm your email before linking Rhoze" }, 401);
    const body = await req.json();
    const releaseId = String(body.release_id || "");
    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    // Public page fields: milestones JSON, coin image, and answers (description, roles, media, attachments).
    const { data: release } = await sb.from("releases").select("id,title,creator_name,cover_url,coin_image,milestones,answers,user_id,kind,client_status,status").eq("id", releaseId).maybeSingle();
    if (!release) return json({ error: "Project not found" }, 404);
    const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
    const owner = release.user_id === user.id;
    if (!owner && !(team && body.owner_consent)) return json({ error: "Only the owner can send this" }, 403);
    // Finished projects distribute. Earlier active states still use the older Continue path.
    // A published project can open its Rhoze draft even while the client pipeline is still moving.
    const ready = release.status === "published" || release.kind !== "client" || ["active", "paused", "completed", "complete", "in_production", "delivered", "deposit_paid"].includes(release.client_status);
    if (!ready) {
      const waiting = release.client_status === "pending_approval";
      return json({ error: waiting ? "Rhozeland still needs to approve this project." : "This project is not ready to distribute." }, 409);
    }

    // An imported pitch still needs a fresh token. Returning the old URL skipped export, so the app never filled the draft.
    const { data: imported } = await sb.from("rz_handoffs").select("id,rhozeos_url").eq("release_id", releaseId).eq("status", "imported").order("created_at", { ascending: false }).limit(1);
    const isUpdate = Boolean(imported?.[0]?.rhozeos_url);

    const ticks = body.ticks || {};
    const [{ data: paymentMilestones }, { data: workspaceMilestones }, { data: members }, { data: files }, { data: payments }, { data: profile }, { data: creator }, { data: ledger }] = await Promise.all([
      // Payment status and funded state live here. Titles on the public page still come from releases.milestones.
      sb.from("release_milestones").select("title,position,status,due_date").eq("release_id", releaseId).order("position"),
      sb.from("rz_milestones").select("title,deliverable,due_on,status,position").eq("release_id", releaseId).order("position"),
      sb.from("release_team_members").select("id,display_name").eq("release_id", releaseId),
      sb.from("rz_files").select("id,name,storage_path,kind,audience,size_bytes,drive_file_id,web_view_link").eq("release_id", releaseId),
      sb.from("rz_invoices").select("kind,status,paid_at,amount_cents").eq("release_id", releaseId),
      sb.from("profiles").select("display_name,avatar_url,bio,website,portfolio_url,social_handle").eq("id", user.id).maybeSingle(),
      sb.from("creator_directory").select("display_name,photo_url,bio,instagram_url,website_url,portfolio_url").eq("user_id", user.id).maybeSingle(),
      // Member rewards live in user_rewards_ledger, the same ledger as the Rewards page.
      sb.from("user_rewards_ledger").select("kind,amount,ref_id,created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    // Team-only files stay on rhozeland.com. Drive rows the client can see still travel as ids.
    const fileRows = (files || []).filter((f) => clientVisibleAudience(f.audience));
    const attachmentFiles = mapAttachmentFiles(release.answers?.attachments);
    const packedFiles = [
      ...fileRows.map((f) => ({
        id: f.id,
        name: f.name || "File",
        url: /^https:\/\//i.test(String(f.web_view_link || "")) ? String(f.web_view_link) : "",
        kind: f.kind,
      })),
      ...attachmentFiles,
    ];
    // `files: true` means every visible file. An id list still means only those files.
    const wantedFiles = ticks.files === true ? packedFiles.map((f) => f.id) : Array.isArray(ticks.files) ? ticks.files.filter((id: string) => packedFiles.some((f) => f.id === id)) : [];
    const rewards = mapRewardsLedger(ledger || []);
    const account = buildAccount({
      user_id: user.id,
      email: user.email,
      name: profile?.display_name || creator?.display_name || release.creator_name,
      avatar_url: profile?.avatar_url || creator?.photo_url,
      bio: profile?.bio || creator?.bio,
      website: profile?.website || creator?.website_url,
      portfolio: profile?.portfolio_url || creator?.portfolio_url,
      handle: profile?.social_handle,
      instagram: creator?.instagram_url,
      // Map the member ledger onto the handoff packet. amount is the Rhoze points value.
      ledger: rewards.ledger,
    });
    const hero = pickReleaseHero({
      release_id: releaseId,
      cover_url: release.cover_url,
      coin_image: release.coin_image,
      answers: release.answers,
    });
    const snapshot = buildSnapshot({
      release_id: releaseId,
      title: release.title || "",
      // Same order as the public release page: description first, then making.
      making: releaseSummary(release.answers),
      creator_name: release.creator_name || "",
      cover_url: hero.cover_url,
      video_url: hero.video_url,
      cover_fallback: hero.cover_fallback,
      categories: Array.isArray(release.answers?.categories) ? release.answers.categories : [],
      phases: mapReleaseMilestones({
        jsonMilestones: release.milestones,
        paymentMilestones: paymentMilestones || [],
        workspaceMilestones: workspaceMilestones || [],
      }),
      team: mapTeamMembers(members || [], release.answers?.team_roster),
      roles: mapOpenRoles(release.answers?.roles),
      // Ids only. handoff-files later signs short download links for the ticked rows.
      files: packedFiles,
      payments: (payments || []).map((p) => ({ label: p.kind, status: p.status, paid_at: p.paid_at, amount_cents: p.amount_cents })),
      update: isUpdate,
    }, {
      roadmap: !!ticks.roadmap,
      team: !!ticks.team,
      files: wantedFiles,
      payments: !!ticks.payments,
      goalCad: ticks.goal_cad == null ? null : Number(ticks.goal_cad),
      deadline: ticks.deadline || null,
      backersGet: String(ticks.backers_get || ""),
    }, account);
    const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
    if (!secret) return json({ error: "Handoff signing is not configured" }, 500);
    const hash = await sha256Hex(JSON.stringify(snapshot));
    const exp = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const { data: row } = await sb.from("rz_handoffs").insert({
      release_id: releaseId, user_id: user.id, snapshot_hash: hash, snapshot, selected: ticks, status: "issued", expires_at: exp,
    }).select("id").single();
    const claims: HandoffClaims = {
      iss: "rhozeland.com", aud: "rhozeos", sub: user.id, email: user.email, email_verified: true,
      handoff_id: row.id, snapshot_hash: hash, schema_version: 1, exp: Math.floor(Date.now() / 1000) + 15 * 60, jti: row.id,
      points_balance: account.points_balance,
    };
    const token = await signHandoff(secret, claims);
    // Remember that this account traveled with a project. Do not wipe a link Rhoze already confirmed.
    const { data: link } = await sb.from("rhozeos_links").select("rhozeos_user_id,status").eq("rhozeland_user_id", user.id).maybeSingle();
    if (!link) {
      await sb.from("rhozeos_links").insert({ rhozeland_user_id: user.id, email: user.email, status: "sent" });
    } else if (!link.rhozeos_user_id && link.status !== "linked") {
      await sb.from("rhozeos_links").update({ email: user.email, status: "sent" }).eq("rhozeland_user_id", user.id);
    }
    const rawBase = Deno.env.get("RHOZEOS_APP_BASE") || "https://rhozeland.app";
    const base = /lovable\.app|atlas/i.test(rawBase) ? "https://rhozeland.app" : rawBase;
    // Always send a token. The app matches source_ref and fills the existing pitch instead of opening a second one.
    return json({ redirect: handoffRedirect(base, token), handoff_id: row.id, update: isUpdate });
  } catch (e) {
    console.error("handoff-create", e);
    return json({ error: "We couldn't take this over. Nothing was sent." }, 500);
  }
});
