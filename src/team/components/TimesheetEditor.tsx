// Member timesheet: fast work blocks, optional proof, wrap-up, and AI suggestions.
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Clock, DollarSign, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { formatCents, toCents, torontoToday } from "../lib/format";
import { beginSave, createDraftClock, finishSave, noteLocalEdit, shouldAcceptServer, useFlushOnLeave } from "../lib/timesheetDraft";
import { cn } from "@/lib/utils";
import TimesheetProof, { type ProofFile } from "./TimesheetProof";
import logoColor from "@/assets/logo-color.png";
import { requestTimesheetAssist } from "../lib/timesheetAi";
import { useFinanceAccess } from "../lib/financeAccess";
import { downloadTimesheet } from "../lib/timesheetPdf";
import {
  INTERNAL_AREAS,
  SPECIALIST_RATE_CENTS,
  SUBMIT_STANDARD_VERSION,
  blockTimes,
  dayInsidePeriod,
  hoursBetweenDT,
  localAssistDraft,
  payrollTotals,
  toLocalDT,
  typedDecimal,
  type TimesheetEntryLike,
} from "../lib/timesheetStandard";
import {
  blockingIssues,
  improveEntryLocal,
  qualityIssues,
  qualitySubmitProblems,
  readinessLabel,
} from "../lib/timesheetQuality";
import { TIMESHEET_ENTRY_SAFE_SELECT, withEntryPay } from "../lib/timesheetPay";
import {
  previewDeliverables,
  previewEntries,
  previewFeedback,
  previewFiles,
  previewObjectives,
  previewProjects,
  previewQualityEntries,
  previewQualityFeedback,
  previewQualityTimesheet,
  previewTasks,
  previewTimesheet,
} from "../lib/timesheetPreview";

type Option = { id: string; title: string };

// Notes about optional details stay with the reviewer, so the person filling the sheet is not nagged.
const OPTIONAL_NOTES = new Set(["missing_outcome", "unlinked", "no_goal", "duplicate", "wrap", "missing_proof"]);

const WORK_TYPES = [
  { value: "project", label: "Project" },
  { value: "specialist", label: "Specialist" },
  { value: "standard", label: "Hourly" },
  { value: "reimbursement", label: "Reimburse" },
];

export default function TimesheetEditor({
  periodId,
  userId,
  preview,
  periodClosed,
  editorName,
  adminEdit,
  onExitEdit,
}: {
  periodId: string;
  userId: string;
  preview?: boolean;
  periodClosed?: boolean;
  editorName?: string;
  adminEdit?: boolean;
  onExitEdit?: () => void;
}) {
  const qc = useQueryClient();
  const { hasFinance } = useFinanceAccess();
  const qualityPreview = preview && typeof window !== "undefined" && /(?:\?|&)quality=1(?:&|$)/.test(window.location.hash);
  const [wrapOpen, setWrapOpen] = useState(!!preview);
  const [assistNote, setAssistNote] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [localEntries, setLocalEntries] = useState(qualityPreview ? previewQualityEntries : previewEntries);
  const [localSheet, setLocalSheet] = useState(qualityPreview ? previewQualityTimesheet : previewTimesheet);
  const [localFiles, setLocalFiles] = useState(previewFiles);
  useEffect(() => {
    if (!preview) return;
    // Preview hash switches should reload the matching sample sheet.
    setLocalEntries(qualityPreview ? previewQualityEntries : previewEntries);
    setLocalSheet(qualityPreview ? previewQualityTimesheet : previewTimesheet);
    setAssistNote("");
  }, [preview, qualityPreview]);

  const { data: profile } = useQuery({
    queryKey: ["my_rate", userId],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("profile_pay", { p_user: userId });
      const row = Array.isArray(data) ? data[0] : data;
      return row ?? null;
    },
  });
  const myHourlyCents = preview ? 2500 : ((profile as any)?.hourly_rate_cents ?? 0);

  const { data: liveSheet } = useQuery({
    queryKey: ["timesheet", periodId, userId],
    enabled: !preview && !!periodId && !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("timesheets").select("*").eq("period_id", periodId).eq("user_id", userId).maybeSingle();
      if (data) return data;
      const { data: created, error } = await supabase.from("timesheets").insert({ period_id: periodId, user_id: userId, status: "draft" }).select().single();
      if (error) throw error;
      return created;
    },
  });
  const timesheet = preview ? localSheet : liveSheet;

  const { data: liveEntries } = useQuery({
    queryKey: ["timesheet_entries", timesheet?.id],
    enabled: !preview && !!timesheet?.id,
    queryFn: async () => {
      const { data } = await supabase.from("timesheet_entries").select(TIMESHEET_ENTRY_SAFE_SELECT).eq("timesheet_id", timesheet!.id).order("day", { ascending: true, nullsFirst: false }).order("created_at", { ascending: true });
      return withEntryPay([timesheet!.id], data ?? []);
    },
  });
  const entries = (preview ? localEntries : (liveEntries ?? [])) as TimesheetEntryLike[];

  const { data: liveFiles } = useQuery({
    queryKey: ["timesheet_files", timesheet?.id],
    enabled: !preview && !!timesheet?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("timesheet_entry_files").select("*").eq("timesheet_id", timesheet!.id);
      if (error) return [];
      const rows = data ?? [];
      const withUrls = await Promise.all(rows.map(async (row: any) => {
        const { data: signed } = await supabase.storage.from("timesheet-proofs").createSignedUrl(row.storage_path, 3600);
        return { ...row, preview_url: signed?.signedUrl ?? null };
      }));
      return withUrls;
    },
  });
  const files = (preview ? localFiles : (liveFiles ?? [])) as ProofFile[] & { entry_id?: string }[];

  const { data: liveFeedback } = useQuery({
    queryKey: ["timesheet_feedback", timesheet?.id],
    enabled: !preview && !!timesheet?.id,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("timesheet_feedback").select("*").eq("timesheet_id", timesheet!.id).order("created_at", { ascending: false });
      if (error) return [];
      return data ?? [];
    },
  });
  const feedback = preview ? (qualityPreview ? previewQualityFeedback : previewFeedback) : (liveFeedback ?? []);

  const { data: releases } = useQuery({
    queryKey: ["timesheet_releases"],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("releases").select("id, title").order("updated_at", { ascending: false }).limit(80);
      return (data ?? []) as Option[];
    },
  });
  const { data: projects } = useQuery({
    queryKey: ["timesheet_projects"],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("projects").select("id, title").order("updated_at", { ascending: false }).limit(80);
      return (data ?? []) as Option[];
    },
  });
  const { data: objectives } = useQuery({
    queryKey: ["timesheet_objectives"],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await (supabase as any).from("huddle_objectives").select("id, title").eq("active", true).order("sort_order");
      return data ?? [];
    },
  });
  const { data: tasks } = useQuery({
    queryKey: ["timesheet_tasks", userId],
    enabled: !preview && !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("tasks").select("id, title, done, owner_id, objective_id, release_id").eq("owner_id", userId).order("created_at", { ascending: false }).limit(40);
      return data ?? [];
    },
  });
  const { data: deliverables } = useQuery({
    queryKey: ["timesheet_deliverables"],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("rz_deliverables").select("id, title, release_id, status").limit(40);
      return data ?? [];
    },
  });

  const projectOpts = preview ? previewProjects : (releases ?? []);
  const legacyOpts = preview ? [] : (projects ?? []);
  const objectiveOpts = preview ? previewObjectives : (objectives ?? []);
  const taskOpts = preview ? previewTasks : (tasks ?? []);
  const deliverableOpts = preview ? previewDeliverables : (deliverables ?? []);

  const filesByEntry = useMemo(() => {
    const map: Record<string, number> = {};
    (files as any[]).forEach((f) => { map[f.entry_id] = (map[f.entry_id] || 0) + 1; });
    return map;
  }, [files]);

  // Live local draft overlays so totals, quality checks, and Submit always see
  // the latest typed text without waiting for the 400 ms debounce + refetch.
  const [entryDrafts, setEntryDrafts] = useState<Record<string, Record<string, unknown>>>({});
  const entryDraftsRef = useRef<Record<string, Record<string, unknown>>>({});
  const [wrapDraft, setWrapDraft] = useState<Record<string, string>>({});
  const wrapDraftRef = useRef<Record<string, string>>({});
  const flushersRef = useRef<Set<() => Promise<void>>>(new Set());
  const registerFlusher = (fn: () => Promise<void>) => {
    flushersRef.current.add(fn);
    return () => { flushersRef.current.delete(fn); };
  };
  const noteEntryDraft = (id: string, patch: Record<string, unknown>) => {
    const next = { ...entryDraftsRef.current, [id]: { ...(entryDraftsRef.current[id] ?? {}), ...patch } };
    entryDraftsRef.current = next;
    setEntryDrafts(next);
  };
  const clearEntryDraft = (id: string) => {
    if (!(id in entryDraftsRef.current)) return;
    const next = { ...entryDraftsRef.current };
    delete next[id];
    entryDraftsRef.current = next;
    setEntryDrafts(next);
  };
  const noteWrapDraft = (key: string, value: string) => {
    const next = { ...wrapDraftRef.current, [key]: value };
    wrapDraftRef.current = next;
    setWrapDraft(next);
  };
  const clearWrapDraft = (key: string) => {
    if (!(key in wrapDraftRef.current)) return;
    const next = { ...wrapDraftRef.current };
    delete next[key];
    wrapDraftRef.current = next;
    setWrapDraft(next);
  };

  const effectiveEntries = useMemo(
    () => entries.map((e) => (e.id && entryDrafts[e.id] ? { ...e, ...entryDrafts[e.id] } as TimesheetEntryLike : e)),
    [entries, entryDrafts],
  );
  const totals = useMemo(() => payrollTotals(effectiveEntries), [effectiveEntries]);
  const wrap = useMemo(() => ({
    work_summary: wrapDraft.work_summary ?? timesheet?.work_summary,
    huddle_progress: wrapDraft.huddle_progress ?? (timesheet as any)?.huddle_progress,
    kpi_progress: wrapDraft.kpi_progress ?? (timesheet as any)?.kpi_progress,
    blockers: wrapDraft.blockers ?? (timesheet as any)?.blockers,
    next_period_goals: wrapDraft.next_period_goals ?? timesheet?.next_period_goals,
  }), [timesheet, wrapDraft]);

  const approved = timesheet?.status === "approved" || timesheet?.status === "paid";
  const isLocked = preview
    ? timesheet?.status !== "draft" && !adminEdit
    : (timesheet?.status !== "draft" && !adminEdit) || (!!periodClosed && !adminEdit);

  // Serialize writes per entry and for the sheet so overlapping saves never commit
  // out of order in the database, and keep "Saving draft…" until all saves finish.
  const sheetSaveSeq = useRef(0);
  const entrySaveSeq = useRef<Record<string, number>>({});
  const inFlightRef = useRef(0);
  const sheetQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const entryQueueRef = useRef<Record<string, Promise<unknown>>>({});

  const trackSave = <T,>(run: () => Promise<T>): Promise<T> => {
    inFlightRef.current += 1;
    setSaveState("saving");
    return run().finally(() => {
      inFlightRef.current = Math.max(0, inFlightRef.current - 1);
      if (inFlightRef.current === 0) setSaveState("saved");
    });
  };

  const saveSheet = (patch: Record<string, unknown>, seq = 0): Promise<boolean> => {
    if (!timesheet?.id) return Promise.resolve(false);
    if (seq) sheetSaveSeq.current = Math.max(sheetSaveSeq.current, seq);
    const task = sheetQueueRef.current.then(() =>
      trackSave(async () => {
        if (preview) { setLocalSheet((s) => ({ ...s, ...patch })); return true; }
        const { error } = await supabase.from("timesheets").update(patch as any).eq("id", timesheet.id);
        if (error) {
          toast({ title: "Couldn't save", description: error.message, variant: "destructive" });
          return false;
        }
        if (!seq || seq === sheetSaveSeq.current) {
          qc.invalidateQueries({ queryKey: ["timesheet", periodId, userId] });
        }
        return true;
      }),
    );
    sheetQueueRef.current = task.catch(() => false);
    return task;
  };

  const saveEntry = (id: string, patch: Record<string, unknown>, seq = 0): Promise<boolean> => {
    if (seq) entrySaveSeq.current[id] = Math.max(entrySaveSeq.current[id] ?? 0, seq);
    const prev = entryQueueRef.current[id] ?? Promise.resolve();
    const task = prev.then(() =>
      trackSave(async () => {
        if (preview) {
          setLocalEntries((rows) => rows.map((row) => row.id === id ? { ...row, ...patch } as any : row));
          return true;
        }
        const payPatch: Record<string, unknown> = {};
        const entryPatch: Record<string, unknown> = { ...patch };
        if ("rate_amount_cents" in entryPatch) { payPatch.rate_amount_cents = entryPatch.rate_amount_cents; delete entryPatch.rate_amount_cents; }
        if ("expense_cents" in entryPatch) { payPatch.expense_cents = entryPatch.expense_cents; delete entryPatch.expense_cents; }
        const { error } = Object.keys(entryPatch).length
          ? await supabase.from("timesheet_entries").update(entryPatch as any).eq("id", id)
          : { error: null };
        if (!error && Object.keys(payPatch).length) {
          const paySave = await (supabase as any).from("timesheet_entry_pay").upsert({ entry_id: id, ...payPatch }, { onConflict: "entry_id" });
          if (paySave.error) {
            toast({ title: "Couldn't save", description: paySave.error.message, variant: "destructive" });
            return false;
          }
        }
        if (error) {
          toast({ title: "Couldn't save", description: error.message, variant: "destructive" });
          return false;
        }
        // Skip the reload when a newer edit has already started its own save.
        if (!seq || seq === entrySaveSeq.current[id]) {
          qc.invalidateQueries({ queryKey: ["timesheet_entries", timesheet?.id] });
        }
        return true;
      }),
    );
    entryQueueRef.current[id] = task.catch(() => false);
    return task;
  };

  const addEntry = useMutation({
    mutationFn: async () => {
      if (preview) {
        setLocalEntries((rows) => [...rows, {
          ...previewEntries[1],
          id: `preview-entry-${rows.length + 1}-${Date.now()}`,
          deliverable: "",
          hours: 0,
          proof_url: "",
          drive_url: "",
        }]);
        return;
      }
      if (!timesheet?.id) throw new Error("No timesheet");
      const today = torontoToday();
      // Read the period at click time so a block added the morning after payday still lands inside it.
      const { data: period } = await supabase.from("timesheet_periods").select("start_date, end_date").eq("id", periodId).maybeSingle();
      const day = dayInsidePeriod(today, period?.start_date, period?.end_date);
      const { error } = await supabase.from("timesheet_entries").insert({
        timesheet_id: timesheet.id, deliverable: "", work_type: "standard", hours: 0, day,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => { if (!preview) qc.invalidateQueries({ queryKey: ["timesheet_entries", timesheet?.id] }); },
    onError: (e: any) => toast({ title: "Couldn't add row", description: e.message, variant: "destructive" }),
  });

  const removeEntry = async (id: string) => {
    clearEntryDraft(id);
    if (preview) { setLocalEntries((rows) => rows.filter((r) => r.id !== id)); return; }
    const { error } = await supabase.from("timesheet_entries").delete().eq("id", id);
    if (error) toast({ title: "Couldn't delete", description: error.message, variant: "destructive" });
    else qc.invalidateQueries({ queryKey: ["timesheet_entries", timesheet?.id] });
  };

  const uploadProof = async (entryId: string, file: File) => {
    if (!timesheet?.id) return;
    if (preview) {
      setLocalFiles((rows) => [...rows, {
        id: `preview-file-${Date.now()}`,
        entry_id: entryId,
        timesheet_id: timesheet.id,
        user_id: userId,
        file_name: file.name,
        mime: file.type,
        size_bytes: file.size,
        storage_path: `preview/${file.name}`,
        preview_url: URL.createObjectURL(file),
      }]);
      return;
    }
    const path = `${userId}/${timesheet.id}/${entryId}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("timesheet-proofs").upload(path, file, { upsert: false });
    if (upErr) throw upErr;
    const { error } = await (supabase as any).from("timesheet_entry_files").insert({
      entry_id: entryId, timesheet_id: timesheet.id, user_id: userId,
      file_name: file.name, mime: file.type, size_bytes: file.size, storage_path: path,
    });
    if (error) throw error;
    qc.invalidateQueries({ queryKey: ["timesheet_files", timesheet.id] });
  };

  const removeFile = async (file: ProofFile & { storage_path?: string }) => {
    if (preview) { setLocalFiles((rows) => rows.filter((r) => r.id !== file.id)); return; }
    if (file.storage_path) await supabase.storage.from("timesheet-proofs").remove([file.storage_path]);
    await (supabase as any).from("timesheet_entry_files").delete().eq("id", file.id);
    qc.invalidateQueries({ queryKey: ["timesheet_files", timesheet?.id] });
  };

  const issues = useMemo(
    () => qualityIssues(effectiveEntries, wrap, filesByEntry).filter((issue) => !OPTIONAL_NOTES.has(issue.code)),
    [effectiveEntries, wrap, filesByEntry],
  );
  const ready = readinessLabel(issues);

  const jumpTo = (target: string) => {
    if (target === "timesheet-wrap") setWrapOpen(true);
    window.setTimeout(() => {
      const node = document.getElementById(target);
      node?.scrollIntoView({ behavior: "smooth", block: "center" });
      const field = node?.querySelector("textarea, input, select") as HTMLElement | null;
      field?.focus();
    }, 50);
  };

  const flushAllPending = async () => {
    await Promise.all(Array.from(flushersRef.current).map((fn) => fn()));
    await Promise.all([sheetQueueRef.current, ...Object.values(entryQueueRef.current)]);
  };

  const submit = async () => {
    // Save any pending block or wrap-up typing before validating and submitting.
    await flushAllPending();
    const latestEntries = entries.map((e) => (e.id && entryDraftsRef.current[e.id] ? { ...e, ...entryDraftsRef.current[e.id] } as TimesheetEntryLike : e));
    const latestWrap = {
      work_summary: wrapDraftRef.current.work_summary ?? timesheet?.work_summary,
      huddle_progress: wrapDraftRef.current.huddle_progress ?? (timesheet as any)?.huddle_progress,
      kpi_progress: wrapDraftRef.current.kpi_progress ?? (timesheet as any)?.kpi_progress,
      blockers: wrapDraftRef.current.blockers ?? (timesheet as any)?.blockers,
      next_period_goals: wrapDraftRef.current.next_period_goals ?? timesheet?.next_period_goals,
    };
    const latestIssues = qualityIssues(latestEntries, latestWrap, filesByEntry);
    const problems = approved ? [] : qualitySubmitProblems(latestEntries, latestWrap, filesByEntry, false);
    if (problems.length) {
      setWrapOpen(true);
      const first = blockingIssues(latestIssues)[0];
      if (first) jumpTo(first.target);
      toast({ title: "A few things before you submit", description: problems[0], variant: "destructive" });
      return;
    }
    if (preview) {
      setLocalSheet((s) => ({ ...s, status: "submitted", submitted_at: new Date().toISOString() }));
      toast({ title: "Submitted for approval" });
      return;
    }
    const ok = await saveSheet({
      status: "submitted",
      submitted_at: new Date().toISOString(),
      standard_version: SUBMIT_STANDARD_VERSION,
      work_summary: latestWrap.work_summary,
      huddle_progress: latestWrap.huddle_progress,
      kpi_progress: latestWrap.kpi_progress,
      blockers: latestWrap.blockers,
      next_period_goals: latestWrap.next_period_goals,
    });
    if (ok) toast({ title: "Submitted for approval" });
  };

  const recall = async () => {
    if (preview) { setLocalSheet((s) => ({ ...s, status: "draft", submitted_at: null })); return; }
    await saveSheet({ status: "draft", submitted_at: null });
  };

  const runAssist = async (mode: "draft_entries" | "wrap_up" | "flags") => {
    // Preview stays in the browser. It never calls the live AI function.
    const result = preview
      ? { source: "local" as const, ...localAssistDraft({
          tasks: taskOpts.map((t: any) => ({ title: t.title, done: t.done })),
          objectives: objectiveOpts.map((o: any) => ({ title: o.title })),
          deliverables: deliverableOpts.map((d: any) => ({ title: d.title })),
          entries,
        }) }
      : await requestTimesheetAssist({
      mode,
      entries,
      wrap,
      tasks: taskOpts.map((t: any) => ({ title: t.title, done: t.done })),
      objectives: objectiveOpts.map((o: any) => ({ title: o.title })),
      deliverables: deliverableOpts.map((d: any) => ({ title: d.title })),
    });
    if (mode === "wrap_up" && result.wrap) {
      Object.entries(result.wrap).forEach(([k, v]) => { if (typeof v === "string") noteWrapDraft(k, v); });
      await saveSheet(result.wrap as any);
      setWrapOpen(true);
    }
    if (mode === "draft_entries" && result.entries?.length && !isLocked) {
      const firstEmpty = entries.find((e) => !(e.deliverable || "").trim());
      if (firstEmpty?.id) await saveEntry(firstEmpty.id, { deliverable: result.entries[0] });
      else toast({ title: "Suggestion ready", description: result.entries[0] });
    }
    setAssistNote(result.source === "ai" ? "AI suggestion ready. Edit anything before you submit." : "AI is unavailable, so this draft used your huddle tasks and projects.");
  };

  const improveEntry = async (entry: TimesheetEntryLike) => {
    if (!entry.id || isLocked) return;
    const result = preview
      ? { source: "local" as const, wording: improveEntryLocal(entry.deliverable) }
      : await requestTimesheetAssist({
          mode: "improve_entry",
          text: entry.deliverable || "",
          entries: [entry],
          wrap,
          tasks: taskOpts.map((t: any) => ({ title: t.title, done: t.done })),
          objectives: objectiveOpts.map((o: any) => ({ title: o.title })),
          deliverables: deliverableOpts.map((d: any) => ({ title: d.title })),
        });
    const next = improveEntryLocal(result.wording || entry.deliverable);
    // Keep the person's facts. If assist drifted, fall back to a tidy of their own words.
    const safe = next && (entry.deliverable || "").trim() && next.toLowerCase().includes((entry.deliverable || "").trim().slice(0, 8).toLowerCase())
      ? next
      : improveEntryLocal(entry.deliverable);
    await saveEntry(entry.id, { deliverable: safe });
    setAssistNote(result.source === "ai" ? "Rewrote that line from your words. Check it before you submit." : "Tidied that line from your words. AI was unavailable.");
  };

  if (!timesheet) return <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 size={15} className="animate-spin" /> Loading timesheet…</div>;

  return (
    <div className="timesheet-print space-y-4">
      {/* Printed timesheets carry the Rhozeland logo. Profile photos stay in the portal UI. */}
      <div className="hidden print:flex items-center gap-3 pb-3 border-b border-[#231F20]">
        <img src={logoColor} alt="" className="h-10 w-10 object-contain" />
        <div>
          <div className="text-sm font-semibold">Rhozeland timesheet</div>
          <div className="text-xs">{editorName || "Team member"}</div>
        </div>
      </div>
      {editorName && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
          <div>
            <div className="text-sm font-medium">{adminEdit ? "Admin edit mode" : "Editing saved draft"}</div>
            <div className="text-xs text-muted-foreground">{editorName}&rsquo;s timesheet for this pay period</div>
          </div>
          {onExitEdit && <Button size="sm" variant="outline" onClick={onExitEdit}>Done</Button>}
        </div>
      )}

      {periodClosed && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          This pay period is closed. History stays here; new edits wait for an open period.
        </div>
      )}

      {feedback.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-4 space-y-2">
          <h2 className="text-sm font-semibold">Reviewer feedback</h2>
          {feedback.map((note: any) => (
            <p key={note.id} className="text-sm text-muted-foreground">{note.body}</p>
          ))}
        </div>
      )}

      <div className="rounded-lg overflow-hidden border border-border bg-card">
        <div className="bg-[#231F20] text-white px-5 py-4 flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] opacity-80">Rhozeland</div>
            <div className="text-xl md:text-2xl font-bold tracking-tight">Biweekly Timesheet</div>
            {preview && <div className="text-sm opacity-90 mt-1">Alex Rivera · sample sheet</div>}
          </div>
          <span className="text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full font-semibold bg-white/20">{timesheet.status}</span>
        </div>
        {/* Dark mode turns portal type light. This strip stayed paper-white, so the totals disappeared. */}
        <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-border border-t border-border bg-[#F4F6F7] text-[#231F20] dark:bg-[#231F20] dark:text-[#F4F6F7]">
          <Summary label="Hours" value={totals.hours.toFixed(2)} icon={<Clock size={13} />} />
          <Summary label="Hourly hrs" value={totals.standard.toFixed(2)} icon={<Clock size={13} />} />
          <Summary label="Expenses" value={formatCents(totals.expenses)} />
          {(preview || hasFinance) && <Summary label="Payroll total" value={formatCents(totals.payroll)} icon={<DollarSign size={13} />} highlight />}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!isLocked && (
          <Button size="sm" variant="outline" onClick={() => runAssist("draft_entries")}>
            <Sparkles size={14} /> Suggest from huddle
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => { setWrapOpen(true); runAssist("wrap_up"); }}>
          <Sparkles size={14} /> Draft wrap-up
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setWrapOpen((v) => !v)}>
          {wrapOpen ? "Hide wrap-up" : "Period wrap-up"}
        </Button>
      </div>
      {assistNote && <p className="text-xs text-muted-foreground">{assistNote}</p>}
      <p className="text-xs text-muted-foreground">{saveState === "saving" ? "Saving draft…" : "Draft saved"}</p>

      <div id="timesheet-ready" className={cn("rounded-lg border p-3 space-y-2", ready.state === "ready" ? "border-emerald-500/30 bg-emerald-500/10" : ready.state === "notes" ? "border-amber-500/30 bg-amber-500/10" : "border-destructive/30 bg-destructive/10")}>
        <div className="text-sm font-semibold">{ready.title}</div>
        <div className="text-xs text-muted-foreground">{ready.detail.replace(/\.$/, "")}. Checks run on this device, even if AI is slow.</div>
        {issues.length > 0 && (
          <ul className="space-y-1">
            {issues.map((issue) => (
              <li key={issue.id}>
                <button type="button" className="text-left text-xs underline-offset-2 hover:underline" onClick={() => jumpTo(issue.target)}>
                  {issue.blocks ? "Fix: " : "Note: "}{issue.message}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        {entries.length === 0 && (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No entries yet. Add a block for each chunk of work.
          </div>
        )}
        {entries.map((entry) => (
          <EntryCard
            key={entry.id}
            entry={entry}
            locked={!!isLocked}
            myHourlyCents={myHourlyCents}
            showRate={preview || hasFinance}
            projects={projectOpts}
            legacy={legacyOpts}
            objectives={objectiveOpts}
            tasks={taskOpts}
            files={(files as any[]).filter((f) => f.entry_id === entry.id)}
            issues={issues.filter((issue) => issue.entryId === entry.id)}
            onImprove={() => improveEntry(effectiveEntries.find((e) => e.id === entry.id) ?? entry)}
            onLocalPatch={(patch: Record<string, unknown>) => entry.id && noteEntryDraft(entry.id, patch)}
            registerFlusher={registerFlusher}
            onChange={(patch, seq) => entry.id ? saveEntry(entry.id, patch, seq) : Promise.resolve(false)}
            onDelete={() => entry.id && removeEntry(entry.id)}
            onUpload={(file) => entry.id ? uploadProof(entry.id, file) : Promise.resolve()}
            onRemoveFile={removeFile}
          />
        ))}
        {!isLocked && (
          <button onClick={() => addEntry.mutate()} className="w-full text-sm text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-lg border border-dashed border-border py-3 flex items-center justify-center gap-1.5">
            <Plus size={14} /> Add work block
          </button>
        )}
      </div>

      {wrapOpen && (
        <div id="timesheet-wrap" className="rounded-lg border border-border bg-card p-4 space-y-3">
          <h2 className="text-sm font-semibold">Period wrap-up</h2>
          <p className="text-xs text-muted-foreground">Optional: add a short recap of the period. Proof on every short admin block is not required.</p>
          <Field label="Highlights / accomplishments" value={wrap.work_summary || ""} locked={!!isLocked} registerFlusher={registerFlusher} onLocalPatch={(v) => noteWrapDraft("work_summary", v)} onChange={(v, seq) => saveSheet({ work_summary: v }, seq)} />
          <Field label="Progress on huddle goals" value={wrap.huddle_progress || ""} locked={!!isLocked} registerFlusher={registerFlusher} onLocalPatch={(v) => noteWrapDraft("huddle_progress", v)} onChange={(v, seq) => saveSheet({ huddle_progress: v }, seq)} />
          <Field label="2–3 KPIs" value={wrap.kpi_progress || ""} locked={!!isLocked} registerFlusher={registerFlusher} onLocalPatch={(v) => noteWrapDraft("kpi_progress", v)} onChange={(v, seq) => saveSheet({ kpi_progress: v }, seq)} />
          <Field label="Blockers" value={wrap.blockers || ""} locked={!!isLocked} registerFlusher={registerFlusher} onLocalPatch={(v) => noteWrapDraft("blockers", v)} onChange={(v, seq) => saveSheet({ blockers: v }, seq)} />
          <Field label="Goals for next period" value={wrap.next_period_goals || ""} locked={!!isLocked} registerFlusher={registerFlusher} onLocalPatch={(v) => noteWrapDraft("next_period_goals", v)} onChange={(v, seq) => saveSheet({ next_period_goals: v }, seq)} />
        </div>
      )}

      {/* Phone CSS puts this bar in normal flow so the site tab bar cannot cover Submit. */}
      <div className="timesheet-actions sticky bottom-2 z-10 flex items-center justify-end flex-wrap gap-2 rounded-lg border border-border bg-card/95 p-2 backdrop-blur">
        {isLocked && timesheet.status === "submitted" && !periodClosed && (
          <Button size="sm" variant="ghost" onClick={recall}>Recall</Button>
        )}
        <Button size="sm" variant="outline" onClick={() => window.print()}>Print timesheet</Button>
        <Button size="sm" variant="outline" onClick={() => downloadTimesheet({ entries, status: timesheet.status })}>Download timesheet</Button>
        {!isLocked && (
          <Button size="sm" onClick={submit} disabled={entries.length === 0}>Submit for approval</Button>
        )}
      </div>
    </div>
  );
}

function Summary({ label, value, icon, highlight }: { label: string; value: string; icon?: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={cn("px-4 py-3", highlight && "bg-[#FAE704] text-[#231F20]")}>
      <div className={cn("text-[10px] uppercase tracking-wider flex items-center gap-1", highlight ? "text-[#231F20]/70" : "text-muted-foreground")}>{icon}{label}</div>
      <div className="text-base md:text-lg font-bold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}

function Field({ label, value, locked, onChange, onLocalPatch, registerFlusher }: { label: string; value: string; locked: boolean; onChange: (v: string, seq: number) => Promise<boolean | void> | boolean | void; onLocalPatch?: (v: string) => void; registerFlusher?: (fn: () => Promise<void>) => () => void }) {
  const [draft, setDraft] = useState(value);
  const timer = useRef<number | null>(null);
  const clock = useRef(createDraftClock());
  const pending = useRef<string | null>(null);
  // Accept the saved wrap-up only when this box has no newer unsaved typing.
  useEffect(() => { if (shouldAcceptServer(clock.current)) setDraft(value); }, [value]);
  const flush = (): Promise<void> => {
    if (timer.current) window.clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (next == null) return Promise.resolve();
    const seq = beginSave(clock.current);
    return Promise.resolve(onChange(next, seq)).then((ok) => {
      if (ok !== false) finishSave(clock.current, seq);
    });
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => registerFlusher ? registerFlusher(() => flushRef.current()) : undefined, []);
  useFlushOnLeave(() => { void flush(); });
  const commit = (next: string) => {
    noteLocalEdit(clock.current);
    pending.current = next;
    setDraft(next);
    onLocalPatch?.(next);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 400);
  };
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Textarea disabled={locked} value={draft} onChange={(e) => commit(e.target.value)} onBlur={flush} rows={3} />
    </div>
  );
}

function EntryCard({
  entry, locked, myHourlyCents, showRate, projects, legacy, objectives, tasks, files, issues, onImprove, onLocalPatch, registerFlusher, onChange, onDelete, onUpload, onRemoveFile,
}: any) {
  // Keep typing local so a slow save on a phone cannot wipe the line.
  const [draft, setDraft] = useState(entry);
  const timer = useRef<number | null>(null);
  const pending = useRef<Record<string, unknown>>({});
  const clock = useRef(createDraftClock());
  // A reload may refresh this block only when no newer local edit is waiting.
  useEffect(() => { if (shouldAcceptServer(clock.current)) setDraft(entry); }, [entry]);
  const flush = (): Promise<void> => {
    if (timer.current) window.clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return Promise.resolve();
    const seq = beginSave(clock.current);
    return Promise.resolve(onChange(patch, seq)).then((ok) => {
      // Clear dirty only when this save still carries the latest local edit.
      if (ok !== false) finishSave(clock.current, seq);
    });
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => registerFlusher ? registerFlusher(() => flushRef.current()) : undefined, []);
  useFlushOnLeave(() => { void flush(); });
  const patchDraft = (patch: Record<string, unknown>) => {
    noteLocalEdit(clock.current);
    setDraft((current: any) => ({ ...current, ...patch }));
    onLocalPatch?.(patch);
    pending.current = { ...pending.current, ...patch };
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 400);
  };
  const start = draft.start_time ? toLocalDT(draft.start_time) : "";
  const end = draft.end_time ? toLocalDT(draft.end_time) : "";
  // Hours and expenses stay as typed text so clearing the field does not snap back to 0.
  const [hoursText, setHoursText] = useState(String(Number(entry.hours) || 0));
  const [expenseText, setExpenseText] = useState(((entry.expense_cents ?? 0) / 100).toString());
  useEffect(() => {
    if (!shouldAcceptServer(clock.current)) return;
    setHoursText(String(Number(entry.hours) || 0));
    setExpenseText(((entry.expense_cents ?? 0) / 100).toString());
  }, [entry]);
  const rate = ((draft.rate_amount_cents ?? 0) / 100).toString();
  const homeValue = draft.release_id ? `release:${draft.release_id}` : draft.project_id ? `project:${draft.project_id}` : draft.internal_area ? `area:${draft.internal_area}` : "";

  const setHome = (value: string) => {
    if (value.startsWith("release:")) patchDraft({ release_id: value.slice(8), project_id: null, internal_area: null });
    else if (value.startsWith("project:")) patchDraft({ project_id: value.slice(8), release_id: null, internal_area: null });
    else if (value.startsWith("area:")) patchDraft({ internal_area: value.slice(5), release_id: null, project_id: null });
    else patchDraft({ release_id: null, project_id: null, internal_area: null });
  };

  const [moreOpen, setMoreOpen] = useState(() => !!entry.expense_cents || (!!entry.work_type && entry.work_type !== "standard"));
  const date = draft.day || start.slice(0, 10);
  const startTime = start.slice(11, 16);
  const endTime = end.slice(11, 16);
  const endsNextDay = !!start && !!end && end.slice(0, 10) > start.slice(0, 10);

  const setWhen = (nextDate: string, from: string, to: string) => {
    // A half-typed year would move the saved times to the wrong century.
    if (!/^20\d\d-/.test(nextDate)) { if (nextDate) patchDraft({ day: nextDate }); return; }
    const times = blockTimes(nextDate, from, to);
    recalc(nextDate, times.start, times.end);
  };

  const recalc = (nextDay: string, nextStart: string, nextEnd: string) => {
    const h = hoursBetweenDT(nextStart, nextEnd);
    // Keep the typed Hours input in sync right away when Start/End computes a duration.
    if (h > 0) setHoursText(String(h));
    patchDraft({
      start_time: nextStart ? new Date(nextStart).toISOString() : null,
      end_time: nextEnd ? new Date(nextEnd).toISOString() : null,
      day: nextDay,
      ...(h > 0 ? { hours: h } : {}),
    });
  };

  return (
    <article id={`entry-${entry.id}`} className="rounded-lg border border-border bg-card p-3 space-y-3">
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-start">
        <label className="grid flex-1 gap-1 text-xs text-muted-foreground">Title
          <Textarea
            disabled={locked}
            value={draft.deliverable || ""}
            placeholder="What did you work on?"
            onChange={(e) => patchDraft({ deliverable: e.target.value })}
            onBlur={flush}
            rows={2}
            className="text-sm text-foreground"
          />
        </label>
        {!locked && (
          <div className="flex gap-1">
            <button type="button" onClick={onImprove} className="text-xs text-muted-foreground hover:text-foreground px-2 py-1">Improve</button>
            <button type="button" onClick={onDelete} className="text-muted-foreground hover:text-destructive p-1" aria-label="Delete block">
              <Trash2 size={14} />
            </button>
          </div>
        )}
      </div>
      {issues?.length > 0 && (
        <ul className="space-y-1 text-xs text-muted-foreground">
          {issues.map((issue: any) => <li key={issue.id}>{issue.message}</li>)}
        </ul>
      )}
      <div className="grid">
        <label className="grid gap-1 text-xs text-muted-foreground">Task
        <select disabled={locked} value={draft.task_id || ""} onChange={(e) => patchDraft({ task_id: e.target.value || null })} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground">
          <option value="">Choose a task</option>
          {tasks.map((t: Option) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        </label>
      </div>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1 text-xs text-muted-foreground">Date
          <Input disabled={locked} type="date" className="min-w-0" value={date} onChange={(e) => setWhen(e.target.value, startTime, endTime)} onBlur={flush} />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">Start time
          <Input disabled={locked} type="time" className="min-w-0" value={startTime} onChange={(e) => setWhen(date || torontoToday(), e.target.value, endTime)} onBlur={flush} />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">End time{endsNextDay ? " (next day)" : ""}
          <Input disabled={locked} type="time" className="min-w-0" value={endTime} onChange={(e) => setWhen(date || torontoToday(), startTime, e.target.value)} onBlur={flush} />
        </label>
        <label className="grid gap-1 text-xs text-muted-foreground">Hours
          <Input disabled={locked} type="text" inputMode="decimal" value={hoursText} onChange={(e) => {
            const next = typedDecimal(e.target.value);
            if (next == null) return;
            setHoursText(next);
            patchDraft({ hours: next === "" || next === "." ? 0 : parseFloat(next) || 0 });
          }} onBlur={() => { setHoursText(String(parseFloat(hoursText) || 0)); flush(); }} />
        </label>
      </div>
      <button type="button" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)} className="print:hidden min-h-11 text-left text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground">
        {moreOpen ? "Hide details" : "More details (optional)"}
      </button>
      {/* Closed details still print, so a printed sheet keeps project, pay and proof. */}
      <div className={cn("space-y-3", !moreOpen && "hidden print:block")}>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs text-muted-foreground">Project / area
        <select disabled={locked} value={homeValue} onChange={(e) => setHome(e.target.value)} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground">
          <option value="">Project or area</option>
          {projects.map((p: Option) => <option key={p.id} value={`release:${p.id}`}>{p.title || "Untitled project"}</option>)}
          {legacy.map((p: Option) => <option key={p.id} value={`project:${p.id}`}>{p.title}</option>)}
          {INTERNAL_AREAS.map((a) => <option key={a.value} value={`area:${a.value}`}>{a.label}</option>)}
        </select>
        </label>
          <label className="grid gap-1 text-xs text-muted-foreground">Huddle goal
        <select disabled={locked} value={draft.huddle_objective_id || ""} onChange={(e) => patchDraft({ huddle_objective_id: e.target.value || null })} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground">
          <option value="">Optional</option>
          {objectives.map((o: Option) => <option key={o.id} value={o.id}>{o.title}</option>)}
        </select>
        </label>
          <label className="grid gap-1 text-xs text-muted-foreground">Type
        <select disabled={locked} value={draft.entry_kind || "routine"} onChange={(e) => patchDraft({ entry_kind: e.target.value })} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground">
          <option value="routine">Routine / admin</option>
          <option value="deliverable">Deliverable</option>
        </select>
        </label>
        </div>
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
          <label className="grid gap-1 text-xs text-muted-foreground">Pay type
        <select disabled={locked} value={draft.work_type || "standard"} onChange={(e) => {
          const next = e.target.value;
          const patch: any = { work_type: next };
          if (next === "specialist") patch.rate_amount_cents = SPECIALIST_RATE_CENTS;
          if (next === "standard") patch.rate_amount_cents = myHourlyCents || 0;
          if (next === "reimbursement") patch.rate_amount_cents = 0;
          patchDraft(patch);
        }} className="h-11 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground">
          {WORK_TYPES.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
        </select>
        </label>
          {showRate && (
          <label className="grid gap-1 text-xs text-muted-foreground">Rate
            <Input disabled={locked || !showRate || draft.work_type === "standard" || draft.work_type === "specialist" || draft.work_type === "reimbursement"} type="number" step="0.01" min="0" value={draft.work_type === "specialist" ? "30.00" : rate} onChange={(e) => patchDraft({ rate_amount_cents: toCents(e.target.value || "0") })} onBlur={flush} />
          </label>
        )}
          <label className="grid gap-1 text-xs text-muted-foreground">Expense
          <Input disabled={locked} type="text" inputMode="decimal" value={expenseText} onChange={(e) => {
            const next = typedDecimal(e.target.value);
            if (next == null) return;
            setExpenseText(next);
            patchDraft({ expense_cents: toCents(next || "0") });
          }} onBlur={() => { setExpenseText(((toCents(expenseText || "0")) / 100).toString()); flush(); }} />
        </label>
        </div>
        <TimesheetProof
        proofUrl={draft.proof_url || ""}
        driveUrl={draft.drive_url || ""}
        files={files}
        locked={locked}
        onProofUrl={(v) => patchDraft({ proof_url: v })}
        onDriveUrl={(v) => patchDraft({ drive_url: v })}
        onBlur={() => { void flush(); }}
        onUpload={onUpload}
        onRemoveFile={onRemoveFile}
      />
      </div>
    </article>
  );
}
