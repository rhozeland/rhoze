// Admin review: hours, proof, huddle alignment, and feedback the member can read.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Check, X } from "lucide-react";
import { formatCents, formatDate } from "../lib/format";
import { cn } from "@/lib/utils";
import { entryWageCents, payrollTotals } from "../lib/timesheetStandard";
import { qualityIssues, reviewSummary } from "../lib/timesheetQuality";
import { useFinanceAccess } from "../lib/financeAccess";
import { TIMESHEET_ENTRY_SAFE_SELECT, withEntryPay } from "../lib/timesheetPay";
import PersonAvatar from "./PersonAvatar";
import {
  previewAdminSheets,
  previewEntries,
  previewFeedback,
  previewFiles,
  previewObjectives,
  previewQualityEntries,
  previewQualityTimesheet,
  previewTasks,
} from "../lib/timesheetPreview";
import TimesheetProof from "./TimesheetProof";

export default function TimesheetReview({
  periodId,
  preview,
  onEditDraft,
}: {
  periodId: string;
  preview?: boolean;
  onEditDraft: (sheet: any) => void;
}) {
  const qc = useQueryClient();
  const { hasFinance } = useFinanceAccess();
  const showPay = !!preview || hasFinance;
  const [openId, setOpenId] = useState<string | null>(preview ? "preview-sheet-alex" : null);
  const [note, setNote] = useState("");
  const [carry, setCarry] = useState(true);

  const { data: liveSheets } = useQuery({
    queryKey: ["admin_timesheets", periodId],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("timesheets").select("*").eq("period_id", periodId).order("submitted_at", { ascending: false, nullsFirst: false });
      const rows = data ?? [];
      const userIds = Array.from(new Set(rows.map((r: any) => r.user_id)));
      const sheetIds = rows.map((r: any) => r.id);
      const [{ data: profs }, { data: ents }] = await Promise.all([
        userIds.length ? supabase.from("profiles").select("id, display_name, alias, email, avatar_url").in("id", userIds) : Promise.resolve({ data: [] }) as any,
        sheetIds.length ? supabase.from("timesheet_entries").select(TIMESHEET_ENTRY_SAFE_SELECT).in("timesheet_id", sheetIds) : Promise.resolve({ data: [] }) as any,
      ]);
      const pmap = new Map((profs ?? []).map((p: any) => [p.id, p]));
      const emap = new Map<string, any[]>();
      const paid = await withEntryPay(sheetIds, ents ?? []);
      paid.forEach((e: any) => { const a = emap.get(e.timesheet_id) ?? []; a.push(e); emap.set(e.timesheet_id, a); });
      return rows.map((r: any) => {
        const es = emap.get(r.id) ?? [];
        const totals = payrollTotals(es);
        return { ...r, profile: pmap.get(r.user_id), entries: es, entry_count: es.length, total_hours: totals.hours, total_expenses: totals.expenses, total_payroll: totals.payroll };
      });
    },
  });

  const qualityPreview = preview && typeof window !== "undefined" && /(?:\?|&)quality=1(?:&|$)/.test(window.location.hash);
  const sheets = preview
    ? previewAdminSheets.map((s) => {
        if (s.id !== "preview-sheet-alex") return s;
        const entries = qualityPreview ? previewQualityEntries : previewEntries;
        const totals = payrollTotals(entries);
        const wrap = qualityPreview ? previewQualityTimesheet : s;
        return { ...s, ...wrap, status: s.status, submitted_at: s.submitted_at, entries, entry_count: entries.length, total_hours: totals.hours, total_expenses: totals.expenses, total_payroll: totals.payroll };
      })
    : (liveSheets ?? []);

  const open = sheets.find((s: any) => s.id === openId) || null;

  const { data: liveFiles } = useQuery({
    queryKey: ["review_files", open?.id],
    enabled: !preview && !!open?.id,
    queryFn: async () => {
      const { data } = await (supabase as any).from("timesheet_entry_files").select("*").eq("timesheet_id", open!.id);
      return data ?? [];
    },
  });
  const { data: liveFeedback } = useQuery({
    queryKey: ["timesheet_feedback", open?.id],
    enabled: !preview && !!open?.id,
    queryFn: async () => {
      const { data } = await (supabase as any).from("timesheet_feedback").select("*").eq("timesheet_id", open!.id).order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const files = preview ? previewFiles : (liveFiles ?? []);
  const feedback = preview ? previewFeedback : (liveFeedback ?? []);
  const filesByEntry = Object.fromEntries(files.map((f: any) => [f.entry_id, 1]));
  const issues = useMemo(() => qualityIssues(open?.entries ?? [], open ?? {}, filesByEntry), [open, files]);
  const { data: history } = useQuery({
    queryKey: ["timesheet_history", open?.user_id, open?.id],
    enabled: !preview && !!open?.user_id,
    queryFn: async () => {
      // Recent approved hours only. Pay stays on the finance path.
      const { data: sheets } = await supabase.from("timesheets").select("id").eq("user_id", open!.user_id).in("status", ["approved", "paid"]).neq("id", open!.id).order("approved_at", { ascending: false }).limit(4);
      const ids = (sheets ?? []).map((row: any) => row.id);
      if (!ids.length) return [];
      const { data: ents } = await supabase.from("timesheet_entries").select("timesheet_id, hours, expense_cents").in("timesheet_id", ids);
      return ids.map((id: string) => {
        const rows = (ents ?? []).filter((row: any) => row.timesheet_id === id);
        return { hours: rows.reduce((sum: number, row: any) => sum + (Number(row.hours) || 0), 0), blocks: rows.length };
      });
    },
  });
  const summary = useMemo(() => reviewSummary({
    name: open?.profile?.display_name || open?.profile?.alias || "This teammate",
    wrap: open ?? {},
    entries: open?.entries ?? [],
    issues,
    history: preview ? [{ hours: 11, blocks: 5 }, { hours: 9.5, blocks: 4 }] : (history ?? []),
  }), [open, issues, history, preview]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "draft" }) => {
      if (preview) return; // Preview does not write. The toast still confirms the click.
      const patch: any = { status, approved_at: status === "approved" ? new Date().toISOString() : null };
      if (status === "draft") patch.submitted_at = null;
      const { error } = await supabase.from("timesheets").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => { toast({ title: vars.status === "approved" ? "Approved" : "Sent back", description: preview ? "Sample preview does not save this change." : undefined }); qc.invalidateQueries({ queryKey: ["admin_timesheets", periodId] }); },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const sendFeedback = async () => {
    if (!open || !note.trim()) return;
    if (preview) { toast({ title: "Feedback saved in preview only" }); setNote(""); return; }
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await (supabase as any).from("timesheet_feedback").insert({
      timesheet_id: open.id,
      author_id: auth.user?.id,
      body: note.trim(),
      carry_to_huddle: carry,
    });
    if (error) toast({ title: "Couldn't save feedback", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Feedback sent" });
      setNote("");
      qc.invalidateQueries({ queryKey: ["timesheet_feedback", open.id] });
    }
  };

  const submitted = sheets.filter((s: any) => s.status === "submitted");
  const approved = sheets.filter((s: any) => s.status === "approved");
  const drafts = sheets.filter((s: any) => s.status === "draft");

  return (
    <div className="space-y-6">
      <Queue title="Awaiting approval" rows={submitted} openId={openId} onOpen={setOpenId} />
      <Queue title="Approved" rows={approved} openId={openId} onOpen={setOpenId} />
      <Queue title="In progress (drafts)" rows={drafts} openId={openId} onOpen={setOpenId} muted />

      {open && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-4">
          <div className="timesheet-review-head flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <PersonAvatar name={open.profile?.display_name || open.profile?.alias} src={open.profile?.avatar_url} size={36} />
              <div>
              <h2 className="text-lg font-semibold">{open.profile?.display_name || open.profile?.alias || "Team member"}</h2>
              <p className="text-xs text-muted-foreground">
                {Number(open.total_hours).toFixed(2)} hrs
                {open.submitted_at && ` · submitted ${formatDate(open.submitted_at)}`}
              </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => onEditDraft(open)}>Edit hours</Button>
              {open.status === "submitted" && (
                <>
                  <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: open.id, status: "draft" })}><X size={14} /> Send back</Button>
                  <Button size="sm" onClick={() => setStatus.mutate({ id: open.id, status: "approved" })}><Check size={14} /> Approve</Button>
                </>
              )}
            </div>
          </div>

          {showPay && (
            <div className="grid grid-cols-3 gap-2">
              {/* Wages, reimbursements, and total sit apart so a phone review can scan the cheque. */}
              <div className="rounded-xl border border-border bg-muted/40 px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Wages</div>
                <div className="text-sm font-semibold">{formatCents((open.total_payroll || 0) - (open.total_expenses || 0))}</div>
              </div>
              <div className="rounded-xl border border-border bg-muted/40 px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Reimbursements</div>
                <div className="text-sm font-semibold">{formatCents(open.total_expenses || 0)}</div>
              </div>
              <div className="rounded-xl bg-[#FAE704] px-3 py-2 text-[#231F20]">
                <div className="text-[11px]">Total</div>
                <div className="text-sm font-semibold">{formatCents(open.total_payroll || 0)}</div>
              </div>
            </div>
          )}

          <section className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
            <h3 className="text-sm font-semibold">Review summary</h3>
            <p className="text-sm">{summary.headline}</p>
            <p className="text-sm text-muted-foreground">{summary.done || "No wrap-up yet."}</p>
            {summary.flags.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-medium">Quality notes</div>
                <ul className="text-xs space-y-1">
                  {summary.flags.slice(0, 6).map((flag, i) => <li key={i}>{flag}</li>)}
                </ul>
              </div>
            )}
            {summary.unusual.map((note) => <p key={note} className="text-xs text-muted-foreground">{note}</p>)}
          </section>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold">Wrap-up</h3>
            <p className="text-sm"><span className="text-muted-foreground">Highlights: </span>{open.work_summary || "None"}</p>
            <p className="text-sm"><span className="text-muted-foreground">Huddle: </span>{open.huddle_progress || "None"}</p>
            <p className="text-sm"><span className="text-muted-foreground">KPIs: </span>{open.kpi_progress || "None"}</p>
            <p className="text-sm"><span className="text-muted-foreground">Blockers: </span>{open.blockers || "None"}</p>
            <p className="text-sm"><span className="text-muted-foreground">Next: </span>{open.next_period_goals || "None"}</p>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">What was delivered</h3>
            {(open.entries ?? []).map((entry: any) => {
              const objective = (preview ? previewObjectives : []).find((o) => o.id === entry.huddle_objective_id);
              const task = (preview ? previewTasks : []).find((t) => t.id === entry.task_id);
              return (
                <div key={entry.id} className="rounded-md border border-border p-3 space-y-2">
                  <div className="text-sm font-medium">{entry.deliverable || "Untitled block"}</div>
                  <div className="text-xs text-muted-foreground">
                    {Number(entry.hours || 0).toFixed(2)} hrs
                    {entry.internal_area && ` · ${entry.internal_area}`}
                    {objective && ` · ${objective.title}`}
                    {task && ` · ${task.title}`}
                    {entry.entry_kind === "deliverable" ? " · deliverable" : " · routine"}
                    {entry.work_type === "reimbursement" ? " · reimbursement" : ""}
                    {showPay && Number(entry.expense_cents) > 0 ? ` · expense ${formatCents(entry.expense_cents)}` : ""}
                    {/* Flat-fee project blocks store the fee itself, so use the same wage math as payrollTotals. */}
                    {showPay && entry.work_type !== "reimbursement" ? ` · wage ${formatCents(entryWageCents(entry))}` : ""}
                  </div>
                  <TimesheetProof
                    proofUrl={entry.proof_url || ""}
                    driveUrl={entry.drive_url || ""}
                    files={files.filter((f: any) => f.entry_id === entry.id)}
                    locked
                    onProofUrl={() => {}}
                    onDriveUrl={() => {}}
                  />
                </div>
              );
            })}
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Feedback</h3>
            {feedback.map((item: any) => (
              <p key={item.id} className="text-sm text-muted-foreground">{item.body}{item.carry_to_huddle ? " · carries to huddle" : ""}</p>
            ))}
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What should they keep or fix next period?" rows={3} />
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} />
              Carry this into the next huddle
            </label>
            <Button size="sm" onClick={sendFeedback} disabled={!note.trim()}>Send feedback</Button>
          </section>
        </div>
      )}
    </div>
  );
}

function Queue({ title, rows, openId, onOpen, muted }: { title: string; rows: any[]; openId: string | null; onOpen: (id: string) => void; muted?: boolean }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <h2 className={cn("text-sm font-semibold", muted && "text-muted-foreground")}>{title}</h2>
        <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{rows.length}</span>
      </div>
      <div className="space-y-2">
        {rows.length === 0 && <div className="text-xs text-muted-foreground italic border border-dashed border-border rounded-lg p-4">None.</div>}
        {rows.map((sheet) => (
          <button
            key={sheet.id}
            type="button"
            onClick={() => onOpen(sheet.id)}
            className={cn("w-full text-left border rounded-lg bg-card p-3", openId === sheet.id ? "border-[#231F20]" : "border-border")}
          >
            <div className="font-medium text-sm">{sheet.profile?.display_name || sheet.profile?.alias || "Team member"}</div>
            <div className="text-xs text-muted-foreground">{sheet.entry_count} {sheet.entry_count === 1 ? "block" : "blocks"} · {Number(sheet.total_hours).toFixed(2)} hrs</div>
          </button>
        ))}
      </div>
    </div>
  );
}
