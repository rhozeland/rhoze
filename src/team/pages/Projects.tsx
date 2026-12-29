// One Projects desk: the public request inbox and the client pipeline.
// Old /intake and /client-projects addresses land here.
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSearchParam } from "../lib/searchTab";
import { useSearchParams } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const OPEN = ["new", "concierge", "pending"];
const PIPE = [
  ["pending_approval", "Pending approval"],
  ["brief", "Brief"],
  ["estimate_sent", "Estimate sent"],
  ["deposit_pending", "Payment pending"],
  ["proposal_sent", "Proposal sent"],
  ["accepted", "Accepted"],
  ["in_production", "In production"],
  ["active", "Active"],
  ["completed", "Completed"],
] as const;

type RequestRow = {
  id: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  message: string | null;
  status: string;
  cart: unknown;
  release_id: string | null;
  created_at: string;
};

type ReleaseRow = {
  id: string;
  title: string | null;
  client_status: string;
  creator_name: string | null;
  creator_email: string | null;
  assigned_to: string | null;
  priority: string | null;
  updated_at: string;
};

type Person = { id: string; display_name: string | null; email: string | null };

const priorityTone: Record<string, string> = {
  urgent: "rhoze-gradient text-[#231F20]",
  high: "rhoze-gradient text-[#231F20]",
  normal: "bg-[#231F20] text-[#F4F6F7]",
  low: "border border-[#231F20]/30 text-[#231F20] dark:border-[#F4F6F7]/30 dark:text-[#F4F6F7]",
};

export default function Projects() {
  const qc = useQueryClient();
  const [tab, setTab] = useSearchParam("tab", "inbox", ["inbox", "pipeline"]);
  const [params] = useSearchParams();
  const focusId = params.get("req");
  const [scope, setScope] = useState("");
  const [price, setPrice] = useState("");

  const requests = useQuery({
    queryKey: ["project-inbox"],
    queryFn: async () => {
      const { data, error } = await supabase.from("intake_requests").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as RequestRow[];
    },
  });

  const pipeline = useQuery({
    queryKey: ["project-pipeline"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("releases")
        .select("id, title, client_status, creator_name, creator_email, assigned_to, priority, updated_at")
        .eq("kind", "client")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ReleaseRow[];
    },
  });

  const roster = useQuery({
    queryKey: ["project-roster"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, email").eq("employment_status", "active").order("display_name");
      if (error) throw error;
      return (data ?? []) as Person[];
    },
  });

  // The list refreshes itself when a request arrives or a status moves.
  useEffect(() => {
    const channel = supabase
      .channel("project-desk")
      .on("postgres_changes", { event: "*", schema: "public", table: "intake_requests" }, () => qc.invalidateQueries({ queryKey: ["project-inbox"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "releases" }, () => qc.invalidateQueries({ queryKey: ["project-pipeline"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const openRows = (requests.data ?? []).filter((row) => OPEN.includes(row.status));
  const otherRows = (pipeline.data ?? []).filter((row) => !PIPE.some(([id]) => id === row.client_status));

  const accept = async (row: RequestRow) => {
    const { error } = await supabase.rpc("rz_accept_intake", { p_intake: row.id });
    if (error) {
      toast({ title: "Couldn't accept that request", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Approved", description: `${row.contact_name} can open the same workspace as the team.` });
    qc.invalidateQueries({ queryKey: ["project-inbox"] });
    qc.invalidateQueries({ queryKey: ["project-pipeline"] });
    setTab("pipeline");
  };

  const dismiss = async (row: RequestRow) => {
    const { error } = await supabase.rpc("rz_dismiss_intake", { p_intake: row.id });
    if (error) {
      toast({ title: "Couldn't archive that request", description: error.message, variant: "destructive" });
      return;
    }
    qc.invalidateQueries({ queryKey: ["project-inbox"] });
  };

  const move = async (id: string, status: string) => {
    const { error } = await supabase.rpc("rz_set_client_status", { p_release: id, p_status: status });
    if (error) toast({ title: "Status didn't save", description: error.message, variant: "destructive" });
    qc.invalidateQueries({ queryKey: ["project-pipeline"] });
  };

  const assign = async (id: string, personId: string) => {
    const { error } = await supabase.rpc("rz_assign_client", { p_release: id, p_assignee: personId || null });
    if (error) toast({ title: "Assignment didn't save", description: error.message, variant: "destructive" });
    qc.invalidateQueries({ queryKey: ["project-pipeline"] });
  };

  const prioritize = async (id: string, priority: string) => {
    const { error } = await supabase.rpc("rz_set_client_priority", { p_release: id, p_priority: priority });
    if (error) toast({ title: "Priority didn't save", description: error.message, variant: "destructive" });
    qc.invalidateQueries({ queryKey: ["project-pipeline"] });
  };

  const propose = async (id: string) => {
    const cents = Math.round(Number(price) * 100);
    const { error } = await supabase.rpc("rz_send_proposal", {
      p_release: id,
      p_scope: scope,
      p_roadmap: [],
      p_price_cents: Number.isFinite(cents) ? cents : 0,
    });
    if (error) {
      toast({ title: "Proposal didn't send", description: error.message, variant: "destructive" });
      return;
    }
    // Square publish is idempotent. A missing token leaves the local invoice unpaid.
    const invoice = await supabase.functions.invoke("square-create-invoice", {
      body: { release_id: id, amount_cents: Number.isFinite(cents) ? cents : 0, title: scope || "Project invoice", description: scope },
    });
    if (invoice.error || invoice.data?.error) {
      toast({ title: "Proposal sent", description: invoice.data?.error || "Square invoice is not ready yet. Set the Square secrets, then sync." });
    } else toast({ title: "Proposal and invoice sent" });
    qc.invalidateQueries({ queryKey: ["project-pipeline"] });
  };

  const syncSquare = async () => {
    const { data, error } = await supabase.functions.invoke("square-sync", { body: {} });
    if (error) toast({ title: "Square sync failed", description: error.message, variant: "destructive" });
    else toast({ title: "Square sync finished", description: `${data?.updated ?? 0} invoices updated` });
  };

  return (
    <div className="space-y-5 text-[#231F20] dark:text-[#F4F6F7]">
      <header>
        <h1 className="text-3xl font-semibold">Projects</h1>
        <p className="mt-1 text-sm opacity-70">New requests wait for approval. Accepting one unlocks the shared workspace.</p>
      </header>
      <div className="flex gap-2">
        {(["inbox", "pipeline"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full border px-4 py-1.5 text-sm capitalize ${tab === id ? "border-[#231F20] rhoze-gradient text-[#231F20]" : "border-[#231F20]/20 dark:border-[#F4F6F7]/25"}`}
          >
            {id}{id === "inbox" ? ` (${openRows.length})` : ""}
          </button>
        ))}
      </div>

      {tab === "inbox" && (
        <div className="space-y-3">
          {openRows.length === 0 && <p className="text-sm opacity-70">No open requests. New, concierge, and pending briefs all show up here.</p>}
          {openRows.map((row) => (
            <article
              key={row.id}
              id={`req-${row.id}`}
              className={`rounded-lg border bg-[#F4F6F7] p-4 dark:bg-[#231F20] ${focusId === row.id ? "rhoze-gradient-ring" : "border-[#231F20]/15 dark:border-[#F4F6F7]/20"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{row.contact_name}</h2>
                  <p className="text-sm">{row.contact_email}{row.contact_phone ? ` · ${row.contact_phone}` : ""}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide opacity-70">{row.status} · {new Date(row.created_at).toLocaleString()}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button className="rhoze-gradient text-[#231F20] hover:brightness-[1.03]" onClick={() => accept(row)}>Approve</Button>
                  {row.release_id && <Button variant="outline" asChild><a href={`/workspace/${row.release_id}`}>Review submitted brief</a></Button>}
                  <Button variant="outline" onClick={() => dismiss(row)}>Dismiss</Button>
                </div>
              </div>
              <pre className="mt-3 whitespace-pre-wrap rounded-md bg-white p-3 text-sm text-[#231F20] dark:bg-black/30 dark:text-[#F4F6F7]">{row.message || "No brief yet."}</pre>
              {Array.isArray(row.cart) && row.cart.length > 0 && (
                <pre className="mt-2 overflow-x-auto text-xs opacity-80">{JSON.stringify(row.cart, null, 2)}</pre>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === "pipeline" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input placeholder="Proposal scope" value={scope} onChange={(e) => setScope(e.target.value)} className="max-w-sm bg-white text-[#231F20]" />
            <Input placeholder="Full price in CAD" value={price} onChange={(e) => setPrice(e.target.value)} className="max-w-[12rem] bg-white text-[#231F20]" />
            <Button variant="outline" onClick={syncSquare}>Sync Square</Button>
          </div>
          {PIPE.map(([status, label]) => {
            const rows = (pipeline.data ?? []).filter((row) => row.client_status === status);
            return (
              <section key={status}>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide">{label} <span className="opacity-60">{rows.length}</span></h2>
                <div className="space-y-2">
                  {rows.map((row) => (
                    <ReleaseCard
                      key={row.id}
                      row={row}
                      people={roster.data ?? []}
                      onMove={move}
                      onAssign={assign}
                      onPriority={prioritize}
                      onPropose={() => propose(row.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
          {otherRows.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide">Other</h2>
              <div className="space-y-2">
                {otherRows.map((row) => (
                  <ReleaseCard key={row.id} row={row} people={roster.data ?? []} onMove={move} onAssign={assign} onPriority={prioritize} onPropose={() => propose(row.id)} />
                ))}
              </div>
            </section>
          )}
          {(pipeline.data ?? []).length === 0 && <p className="text-sm opacity-70">No client projects yet. Accept a request to start one.</p>}
        </div>
      )}
    </div>
  );
}

function ReleaseCard({
  row, people, onMove, onAssign, onPriority, onPropose,
}: {
  row: ReleaseRow;
  people: Person[];
  onMove: (id: string, status: string) => void;
  onAssign: (id: string, personId: string) => void;
  onPriority: (id: string, priority: string) => void;
  onPropose: () => void;
}) {
  const tone = priorityTone[row.priority || "normal"] ?? priorityTone.normal;
  return (
    <article className="rounded-lg border border-[#231F20]/15 bg-[#F4F6F7] p-3 dark:border-[#F4F6F7]/20 dark:bg-[#231F20]">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{row.title || row.creator_name || "Untitled"}</h3>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${tone}`}>{row.priority || "normal"}</span>
        <span className="text-xs opacity-70">{row.creator_email}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <select
          value={row.assigned_to ?? ""}
          onChange={(e) => onAssign(row.id, e.target.value)}
          className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-[#231F20] dark:text-[#F4F6F7]"
          aria-label="Assignee"
        >
          <option value="">Unassigned</option>
          {people.map((person) => <option key={person.id} value={person.id}>{person.display_name || person.email}</option>)}
        </select>
        <select
          value={row.priority || "normal"}
          onChange={(e) => onPriority(row.id, e.target.value)}
          className="rounded-md border border-[#231F20]/20 bg-white px-2 py-1 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-[#231F20] dark:text-[#F4F6F7]"
          aria-label="Priority"
        >
          {["low", "normal", "high", "urgent"].map((level) => <option key={level} value={level}>{level}</option>)}
        </select>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {PIPE.map(([status, label]) => (
          <button
            key={status}
            type="button"
            onClick={() => onMove(row.id, status)}
            className={`rounded-full border px-2 py-1 text-xs ${row.client_status === status ? "border-[#231F20] rhoze-gradient text-[#231F20]" : "border-[#231F20]/20 dark:border-[#F4F6F7]/25"}`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={onPropose} className="rhoze-gradient-border rounded-full border border-[#231F20] px-2 py-1 text-xs">Send proposal and invoice</button>
        {/* Same room the client opens after approval. */}
        <a href={`/workspace/${row.id}`} className="rhoze-gradient rounded-full px-2 py-1 text-xs font-medium text-[#231F20]">Open Project Workspace</a>
      </div>
      <TeamProjectTools releaseId={row.id} />
    </article>
  );
}

function TeamProjectTools({ releaseId }: { releaseId: string }) {
  const [deliverable, setDeliverable] = useState("");
  const [update, setUpdate] = useState("");
  const [folder, setFolder] = useState("");
  const [note, setNote] = useState("");
  const postDeliverable = async () => {
    const { error } = await supabase.rpc("rz_post_deliverable" as never, { p_release: releaseId, p_title: deliverable, p_kind: "file", p_path: "", p_note: "" } as never);
    setNote(error ? "Deliverable did not post." : "Deliverable posted.");
    if (!error) setDeliverable("");
  };
  const postUpdate = async () => {
    const { error } = await supabase.rpc("rz_post_update" as never, { p_release: releaseId, p_body: update } as never);
    setNote(error ? "Update did not post." : "Update posted.");
    if (!error) setUpdate("");
  };
  const linkFolder = async () => {
    const { data, error } = await supabase.functions.invoke("google-drive-project-folder", { body: { release_id: releaseId, action: "link", folder_id: folder } });
    setNote(error || data?.error || "Drive folder linked.");
  };
  const makeFolder = async () => {
    const { data, error } = await supabase.functions.invoke("google-drive-project-folder", { body: { release_id: releaseId, action: "create" } });
    setNote(error || data?.error || "Drive folder ready.");
  };
  return (
    <div className="mt-3 grid gap-2">
      <div className="flex flex-wrap gap-2">
        <input value={deliverable} onChange={(e) => setDeliverable(e.target.value)} placeholder="Deliverable title" className="rounded-md border px-2 py-1 text-sm" />
        <button type="button" className="rounded-full border px-2 py-1 text-xs" onClick={postDeliverable}>Post deliverable</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={update} onChange={(e) => setUpdate(e.target.value)} placeholder="Update for the client" className="rounded-md border px-2 py-1 text-sm" />
        <button type="button" className="rounded-full border px-2 py-1 text-xs" onClick={postUpdate}>Post update</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="Existing Drive folder id" className="rounded-md border px-2 py-1 text-sm" />
        <button type="button" className="rounded-full border px-2 py-1 text-xs" onClick={linkFolder}>Link folder</button>
        <button type="button" className="rounded-full border px-2 py-1 text-xs" onClick={makeFolder}>Create folder</button>
      </div>
      {note && <p className="text-xs opacity-70">{note}</p>}
    </div>
  );
}
