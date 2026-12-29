import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { Plus, FileText, Receipt, Pencil, Loader2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { formatCents, formatDate } from "../lib/format";
import { cn } from "@/lib/utils";
import PayrollRun from "../components/PayrollRun";
import PayrollSetup from "../components/PayrollSetup";
import RemittanceReport from "../components/RemittanceReport";
import MyPayrollSetup from "../components/MyPayrollSetup";
import TimesheetEditor from "../components/TimesheetEditor";
import TimesheetReview from "../components/TimesheetReview";
import { downloadPayStub } from "../lib/payStubPdf";
import { usePayrollSettings } from "../lib/payrollSettings";
import { nextBiweeklyAfter, periodLooksPast } from "../lib/timesheetStandard";
import { PREVIEW_MEMBER_ID, previewPastPeriod, previewPeriod } from "../lib/timesheetPreview";
import { useFinanceAccess } from "../lib/financeAccess";
import { resolveStubPeriod } from "../lib/stubPeriod";
import PayStubPreview from "../components/PayStubPreview";
import { calcPayroll, DEFAULT_PROFILE, EMPTY_YTD } from "../lib/payroll";
import { TAX_YEARS } from "../lib/taxYears";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const PAY_VIEWS = ["mine", "stubs", "admin", "setup", "payroll", "taxes"] as const;
type PayView = (typeof PAY_VIEWS)[number];

export default function TimeAndPay() {
  const qc = useQueryClient();
  const { user, isAdmin } = useAuth();
  // view, period, and user stay in the URL so a tab switch does not reset payroll.
  const [params, setParams] = useSearchParams();
  const preview = import.meta.env.DEV && params.get("preview") === "1";
  const admin = preview || isAdmin;
  const { hasFinance } = useFinanceAccess();
  // Hour approval stays with admins. Pay setup, stubs for others, and remittances need finance access.
  const finance = preview || hasFinance;
  const patchParams = (patch: Record<string, string | null>) => {
    const copy = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (!value) copy.delete(key);
      else copy.set(key, value);
    }
    setParams(copy, { replace: true });
  };
  const requested = params.get("view");
  const view: PayView = (PAY_VIEWS as readonly string[]).includes(requested || "") ? requested as PayView : "mine";
  const safeView: PayView = (!admin && view !== "mine" && view !== "stubs") || (!finance && (view === "setup" || view === "payroll" || view === "taxes")) ? "mine" : view;
  const setView = (next: PayView) => patchParams({ view: next === "mine" ? null : next });
  const activePeriodId = params.get("period") ?? "";
  const setActivePeriodId = (id: string) => patchParams({ period: id || null });
  const editingUserId = params.get("user");
  const [editingUserName, setEditingUserName] = useState<string>("");
  const [periodForm, setPeriodForm] = useState(() => defaultBiweeklyPeriod());
  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const { data: livePeriods } = useQuery({
    queryKey: ["timesheet_periods"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("timesheet_periods").select("*").order("start_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const periods = preview ? [previewPeriod, previewPastPeriod] : livePeriods;

  // Realtime: when any team member (typically an admin) creates, edits, or
  // closes a pay period, every other open session sees it without a refresh.
  useEffect(() => {
    if (preview) return;
    const channel = supabase
      .channel("timesheet_periods_sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "timesheet_periods" },
        () => qc.invalidateQueries({ queryKey: ["timesheet_periods"] }),
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc, preview]);

  const periodId = activePeriodId || periods?.[0]?.id || "";
  const activePeriod = periods?.find((p: any) => p.id === periodId);

  const today = new Date().toISOString().slice(0, 10);
  const pastOpenPeriods = (periods ?? []).filter((p: any) => periodLooksPast(p, today) && p.is_open !== false);

  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [selectedPeriodIds, setSelectedPeriodIds] = useState<Set<string>>(new Set());

  const openCloseDialog = () => {
    setSelectedPeriodIds(new Set(pastOpenPeriods.map((p: any) => p.id)));
    setShowCloseDialog(true);
  };

  const togglePeriodSelection = (id: string) => {
    setSelectedPeriodIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Close finished periods and keep every timesheet. Nothing is deleted.
  const closeSelectedPeriods = async () => {
    setClosing(true);
    try {
      const ids = Array.from(selectedPeriodIds);
      if (ids.length === 0) {
        toast({ title: "Nothing selected", description: "Select at least one past period to close." });
        return;
      }
      if (preview) {
        toast({ title: `Closed ${ids.length} period${ids.length === 1 ? "" : "s"} in preview` });
        setShowCloseDialog(false);
        return;
      }
      const { error } = await (supabase as any).rpc("timesheet_close_periods", { p_ids: ids });
      if (error) {
        const fallback = await supabase.from("timesheet_periods").update({ is_open: false } as any).in("id", ids);
        if (fallback.error) throw fallback.error;
      }
      toast({ title: `Closed ${ids.length} period${ids.length === 1 ? "" : "s"}` });
      setShowCloseDialog(false);
      qc.invalidateQueries({ queryKey: ["timesheet_periods"] });
    } catch (e: any) {
      toast({ title: "Failed to close periods", description: e.message, variant: "destructive" });
    } finally {
      setClosing(false);
    }
  };

  const createNextPeriod = async () => {
    const latest = [...(periods ?? [])].sort((a: any, b: any) => String(b.end_date).localeCompare(String(a.end_date)))[0];
    const next = latest?.end_date ? nextBiweeklyAfter(latest.end_date) : defaultBiweeklyPeriod();
    if (preview) {
      toast({ title: "Next period ready in preview", description: next.label });
      return;
    }
    const { error } = await supabase.from("timesheet_periods").insert(next as any);
    if (error) toast({ title: "Couldn't create the next period", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Next period created", description: next.label });
      qc.invalidateQueries({ queryKey: ["timesheet_periods"] });
    }
  };

  const remindDue = async () => {
    if (!periodId) return;
    if (preview) {
      toast({ title: "Due reminder stays in preview", description: "No notification was sent." });
      return;
    }
    const { data, error } = await (supabase as any).rpc("timesheet_remind_due", { p_period: periodId });
    if (error) toast({ title: "Couldn't send reminders", description: error.message, variant: "destructive" });
    else toast({ title: data ? `Reminded ${data} teammate${data === 1 ? "" : "s"}` : "Everyone due was already reminded" });
  };

  const memberId = preview ? PREVIEW_MEMBER_ID : (editingUserId || user?.id || "");

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Time &amp; Pay</h1>
          <p className="text-sm text-muted-foreground">Log the work, wrap the period, then submit. Admin still approves hours for payroll.</p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted/30 p-1">
          <Button size="sm" variant={safeView === "mine" ? "secondary" : "ghost"} onClick={() => setView("mine")} className="h-8 shrink-0 text-xs">My timesheet</Button>
          <Button size="sm" variant={safeView === "stubs" ? "secondary" : "ghost"} onClick={() => setView("stubs")} className="h-8 shrink-0 text-xs">My pay stubs</Button>
          {admin && <Button size="sm" variant={safeView === "admin" ? "secondary" : "ghost"} onClick={() => setView("admin")} className="h-8 shrink-0 text-xs">Approval queue</Button>}
          {finance && <Button size="sm" variant={safeView === "setup" ? "secondary" : "ghost"} onClick={() => setView("setup")} className="h-8 shrink-0 text-xs">Payroll setup</Button>}
          {finance && <Button size="sm" variant={safeView === "payroll" ? "secondary" : "ghost"} onClick={() => setView("payroll")} className="h-8 shrink-0 text-xs">Run payroll</Button>}
          {finance && <Button size="sm" variant={safeView === "taxes" ? "secondary" : "ghost"} onClick={() => setView("taxes")} className="h-8 shrink-0 text-xs">Taxes and remittances</Button>}
        </div>
      </div>

      {preview && (
        <p className="text-sm rounded-md border border-border bg-card px-3 py-2">
          Preview timesheet with sample names and projects. Nothing here is saved.
        </p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <Select value={periodId} onValueChange={setActivePeriodId}>
          {/* Wide enough for the full period label and pay date. */}
          <SelectTrigger className="w-full sm:min-w-[22rem] sm:w-auto"><SelectValue placeholder="Pick a pay period" /></SelectTrigger>
          <SelectContent>
            {(periods ?? []).map((p: any) => (
              <SelectItem key={p.id} value={p.id}>
                {p.label} · pay {formatDate(p.pay_date)}{p.is_open === false ? " · closed" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {admin && (
          <details className="w-full sm:w-auto">
            <summary className="min-h-11 cursor-pointer text-sm">Period tools</summary>
            <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowPeriodForm((s) => !s)}>
            <Plus size={14} /> Period
          </Button>
          <Button size="sm" variant="outline" onClick={createNextPeriod}>Create next period</Button>
        {admin && activePeriod && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingPeriodId(activePeriod.id);
              setPeriodForm({
                label: activePeriod.label,
                start_date: activePeriod.start_date,
                end_date: activePeriod.end_date,
                pay_date: activePeriod.pay_date,
              });
              setShowPeriodForm(true);
            }}
          >
            <Pencil size={14} /> Edit period
          </Button>
        )}
        {admin && pastOpenPeriods.length > 0 && (
          <Dialog open={showCloseDialog} onOpenChange={setShowCloseDialog}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline" onClick={openCloseDialog}>Close past periods</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Close past pay periods</DialogTitle>
                <DialogDescription>
                  Closing keeps every timesheet and pay stub. People can still read history. They cannot add hours to a closed period.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {pastOpenPeriods.map((p: any) => (
                  <label key={p.id} className={cn("flex items-center gap-3 rounded-md border px-3 py-2 text-sm cursor-pointer", selectedPeriodIds.has(p.id) && "bg-muted/40")}>
                    <Checkbox checked={selectedPeriodIds.has(p.id)} onCheckedChange={() => togglePeriodSelection(p.id)} />
                    <div>
                      <div className="font-medium">{p.label}</div>
                      <div className="text-xs text-muted-foreground">{formatDate(p.start_date)} → {formatDate(p.end_date)}</div>
                    </div>
                  </label>
                ))}
              </div>
              <DialogFooter>
                <Button variant="ghost" size="sm" onClick={() => setShowCloseDialog(false)}>Cancel</Button>
                <Button size="sm" disabled={closing || selectedPeriodIds.size === 0} onClick={closeSelectedPeriods}>
                  {closing ? <Loader2 size={14} className="animate-spin" /> : null}
                  Close {selectedPeriodIds.size} selected
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
        {admin && activePeriod?.is_open !== false && (
          <Button size="sm" variant="ghost" onClick={remindDue}>Remind drafts</Button>
        )}
            </div>
          </details>
        )}
        {activePeriod && (
          <span className="text-xs text-muted-foreground ml-1">
            {formatDate(activePeriod.start_date)} → {formatDate(activePeriod.end_date)}
            {activePeriod.is_open === false ? " · closed" : ""}
          </span>
        )}
      </div>

      {showPeriodForm && admin && (
        <PeriodForm
          form={periodForm}
          setForm={setPeriodForm}
          editingId={editingPeriodId}
          preview={preview}
          onCancel={() => { setShowPeriodForm(false); setEditingPeriodId(null); setPeriodForm(defaultBiweeklyPeriod()); }}
          onCreated={() => {
            setShowPeriodForm(false);
            setEditingPeriodId(null);
            setPeriodForm(defaultBiweeklyPeriod());
            qc.invalidateQueries({ queryKey: ["timesheet_periods"] });
          }}
        />
      )}

      {!periodId ? (
        admin ? (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-4 text-center">
              No pay periods yet — we pre-filled the current biweekly window. Edit if needed and click <strong>Create period</strong> to open the timesheet.
            </div>
            <PeriodForm form={periodForm} setForm={setPeriodForm} preview={preview} onCreated={() => { setPeriodForm(defaultBiweeklyPeriod()); qc.invalidateQueries({ queryKey: ["timesheet_periods"] }); }} />
          </div>
        ) : (
          <div className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-8 text-center">
            No pay periods yet. Ask an admin to create the first period.
          </div>
        )
      ) : safeView === "stubs" ? (
        preview ? (
          <PreviewPayHistory />
        ) : (
          <div className="space-y-4"><MyPayrollSetup userId={user?.id ?? ""} /><MyPayStubs userId={user?.id ?? ""} periods={periods ?? []} /></div>
        )
      ) : safeView === "admin" && admin ? (
        <TimesheetReview
          periodId={periodId}
          preview={preview}
          onEditDraft={(sheet) => {
            setEditingUserName(sheet.profile?.display_name || sheet.profile?.alias || sheet.profile?.email || "Team member");
            patchParams({ view: null, user: sheet.user_id });
          }}
        />
      ) : safeView === "taxes" && finance ? (
        <RemittanceReport />
      ) : safeView === "setup" && finance ? (
        <PayrollSetup />
      ) : safeView === "payroll" && finance && activePeriod ? (
        <PayrollRun period={activePeriod} />
      ) : (
        <TimesheetEditor
          periodId={periodId}
          userId={memberId}
          preview={preview}
          periodClosed={activePeriod?.is_open === false}
          editorName={editingUserId ? editingUserName : undefined}
          adminEdit={!!editingUserId && admin}
          onExitEdit={editingUserId ? () => {
            patchParams({ user: null });
            setEditingUserName("");
          } : undefined}
        />
      )}
    </div>
  );
}

function MyPayStubs({ userId, periods }: { userId: string; periods: any[] }) {
  const { user } = useAuth();
  const { settings: employer } = usePayrollSettings();
  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ["my_pay_stub_profile", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name, alias, email, job_title, employment_status")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      const pay = await (supabase as any).rpc("profile_pay", { p_user: userId });
      const rate = Array.isArray(pay.data) ? pay.data[0]?.hourly_rate_cents : pay.data?.hourly_rate_cents;
      return { ...data, hourly_rate_cents: rate ?? null };
    },
  });
  const { data: stubs, isLoading } = useQuery({
    queryKey: ["my_pay_stubs", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pay_stubs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const periodMap = useMemo(() => new Map(periods.map((period: any) => [period.id, period])), [periods]);
  const personName = profile?.display_name || profile?.alias || profile?.email || user?.email || "Team member";
  const [periodFilter, setPeriodFilter] = useState("all");
  const [openStubId, setOpenStubId] = useState<string | null>(null);

  if (isLoading || loadingProfile) {
    return <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2 size={15} className="animate-spin" /> Loading pay stubs…</div>;
  }

  if (!stubs?.length) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <Receipt size={24} className="mx-auto mb-2 text-muted-foreground" />
        <p className="text-sm font-medium">No pay stubs yet</p>
        <p className="mt-1 text-xs text-muted-foreground">Your generated statements will appear here after payroll is processed.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">My pay stubs</h2>
        <p className="text-xs text-muted-foreground">Look back through every statement, filter by period, and download any of them.</p>
        <Select value={periodFilter} onValueChange={setPeriodFilter}>
          <SelectTrigger className="mt-2 w-full sm:w-64"><SelectValue placeholder="Filter by period" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All periods</SelectItem>
            {periods.map((period: any) => <SelectItem key={period.id} value={period.id}>{period.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {(() => { const yr = String(new Date().getFullYear()); const ys = stubs.filter((s: any) => String(s.paid_at || s.created_at).startsWith(yr)); if (!ys.length) return null; const t = (f: (s: any) => number) => ys.reduce((a: number, s: any) => a + (f(s) || 0), 0); return (
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-5">
          <StubAmount label={`Gross ${yr}`} value={t((s) => s.gross_cents)} />
          <StubAmount label="CPP" value={t((s) => s.cpp_cents + s.cpp2_cents)} />
          <StubAmount label="EI" value={t((s) => s.ei_cents)} />
          <StubAmount label="Income tax" value={t((s) => s.fed_tax_cents + s.prov_tax_cents)} />
          <StubAmount label="Net pay" value={t((s) => s.net_cents)} strong />
        </div>); })()}
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        {stubs.filter((stub: any) => {
          if (periodFilter === "all") return true;
          if (stub.timesheet_period_id === periodFilter) return true;
          const period = periodMap.get(periodFilter);
          if (!period || stub.timesheet_period_id) return false;
          const resolved = resolveStubPeriod(stub, periodMap);
          return resolved.pay_date?.slice(0, 10) === String(period.pay_date).slice(0, 10)
            || (resolved.start_date?.slice(0, 10) === String(period.start_date).slice(0, 10) && resolved.end_date?.slice(0, 10) === String(period.end_date).slice(0, 10));
        }).map((stub: any) => {
          const stubPeriod = resolveStubPeriod(stub, periodMap);
          return (
            <div key={stub.id} className="flex flex-col gap-3 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex min-w-[180px] flex-1 items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"><FileText size={16} /></div>
                <div>
                  <div className="text-sm font-medium">{stubPeriod.label}</div>
                  <div className="text-xs text-muted-foreground">Pay date {formatDate(stubPeriod.pay_date)}</div>
                </div>
              </div>
              <div className="grid w-full grid-cols-3 gap-3 text-left sm:min-w-[260px] sm:flex-1 sm:text-right">
                <StubAmount label="Gross" value={stub.gross_cents} />
                <StubAmount label="Deductions" value={stub.deductions_cents} />
                <StubAmount label="Net pay" value={stub.net_cents} strong />
              </div>
              <span className={cn("text-[10px] font-semibold uppercase tracking-wider", stub.paid_at ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
                {stub.paid_at ? `Paid ${formatDate(stub.paid_at)}` : "Prepared"}
              </span>
              <Button size="sm" variant="ghost" onClick={() => setOpenStubId(openStubId === stub.id ? null : stub.id)}>
                {openStubId === stub.id ? "Hide" : "View"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => downloadPayStub({
                  stub,
                  person: { name: personName, email: profile?.email || user?.email, job_title: (profile as any)?.job_title, hourly_rate_cents: (profile as any)?.hourly_rate_cents, employment_status: (profile as any)?.employment_status },
                  period: stubPeriod,
                  employer,
                })}
              >
                <FileText size={14} /> PDF
              </Button>
            </div>
          );
        })}
      </div>
      {(() => {
        const stub = stubs.find((row: any) => row.id === openStubId);
        if (!stub) return null;
        const stubPeriod = resolveStubPeriod(stub, periodMap);
        return <PayStubPreview stub={stub} person={{ name: personName, job_title: (profile as any)?.job_title, hourly_rate_cents: (profile as any)?.hourly_rate_cents }} period={stubPeriod} employer={employer} />;
      })()}
    </div>
  );
}

function PreviewPayHistory() {
  const { settings: employer } = usePayrollSettings();
  const [periodFilter, setPeriodFilter] = useState("all");
  const calc = calcPayroll({
    earnings_cents: 26_875,
    expense_cents: 4_200,
    profile: { ...DEFAULT_PROFILE, province: "ON", vacation_pay_pct: 4, vacation_pay_mode: "paid_each_pay" },
    ytd: EMPTY_YTD,
    config: TAX_YEARS[2027],
  });
  const stub = {
    ...calc,
    hourly_cents: 21_875,
    flat_cents: 5_000,
    revshare_cents: 0,
    worker_type: "employee",
    province: "ON",
    pay_frequency: 26,
    paid_at: "2026-12-30",
    paid_method: "e-transfer",
    paid_reference: "PAY-2027-01",
    ytd: { gross_cents: calc.gross_cents, vacation_cents: calc.vacation_cents, cpp_cents: calc.cpp_cents, cpp2_cents: calc.cpp2_cents, ei_cents: calc.ei_cents, fed_tax_cents: calc.fed_tax_cents, prov_tax_cents: calc.prov_tax_cents, deductions_cents: calc.deductions_cents, expense_cents: calc.expense_cents, employer_cpp_cents: calc.employer_cpp_cents, employer_ei_cents: calc.employer_ei_cents, net_cents: calc.net_cents },
    breakdown: { hourly_lines: [{ deliverable: "Regular pay", type: "hourly", hours: 8.75, rate_cents: 2500, amount_cents: 21875 }], flat_lines: [{ deliverable: "Harbor Lights title card", amount_cents: 5000 }], vacation_pay_pct: 4, hourly_rate_cents: 2500, job_title: "Sample role" },
  };
  const period = { label: "Dec 14 to Dec 27, 2026", start_date: "2026-12-14", end_date: "2026-12-27", pay_date: "2026-12-30" };
  const older = { label: "Nov 30 to Dec 13, 2026", start_date: "2026-11-30", end_date: "2026-12-13", pay_date: "2026-12-16" };
  const rows = [
    { id: "preview-stub-1", period, stub },
    { id: "preview-stub-0", period: older, stub: { ...stub, paid_at: "2026-12-16", paid_reference: "PAY-2026-25" } },
  ].filter((row) => periodFilter === "all" || row.period.pay_date === periodFilter);
  const [openId, setOpenId] = useState(rows[0]?.id ?? "");
  const open = rows.find((row) => row.id === openId) ?? rows[0];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">My pay stubs</h2>
          <p className="text-xs text-muted-foreground">Sample history for Alex Rivera. Nothing here is a real payment.</p>
        </div>
        <Select value={periodFilter} onValueChange={setPeriodFilter}>
          <SelectTrigger className="w-56"><SelectValue placeholder="Filter by period" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All periods</SelectItem>
            <SelectItem value="2026-12-30">Dec 14 to Dec 27, 2026</SelectItem>
            <SelectItem value="2026-12-16">Nov 30 to Dec 13, 2026</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-wrap gap-2">
        {rows.map((row) => (
          <Button key={row.id} size="sm" variant={open?.id === row.id ? "secondary" : "outline"} onClick={() => setOpenId(row.id)}>
            {row.period.label}
          </Button>
        ))}
      </div>
      {open && (
        <>
          <PayStubPreview stub={open.stub} person={{ name: "Alex Rivera", job_title: "Sample role", hourly_rate_cents: 2500 }} period={open.period} employer={employer} />
          <Button size="sm" onClick={() => downloadPayStub({ stub: open.stub, person: { name: "Alex Rivera", job_title: "Sample role", hourly_rate_cents: 2500, employment_status: "active" }, period: open.period, employer })}>
            Download PDF
          </Button>
        </>
      )}
    </div>
  );
}

function StubAmount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("text-sm tabular-nums", strong && "font-semibold")}>{formatCents(value ?? 0)}</div>
    </div>
  );
}

// Biweekly schedule anchored on Apr 22 – May 5, 2026 (payday May 8).
const ANCHOR_START = new Date("2026-04-22T00:00:00");
const PAYDAY_OFFSET_DAYS = 3;

function defaultBiweeklyPeriod() {
  const today = new Date();
  const msPerDay = 86400000;
  const daysSinceAnchor = Math.floor((today.getTime() - ANCHOR_START.getTime()) / msPerDay);
  const cyclesAhead = Math.floor(daysSinceAnchor / 14);
  const start = new Date(ANCHOR_START);
  start.setDate(ANCHOR_START.getDate() + cyclesAhead * 14);
  const end = new Date(start); end.setDate(start.getDate() + 13);
  const pay = new Date(end); pay.setDate(end.getDate() + PAYDAY_OFFSET_DAYS);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  return {
    label: `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`,
    start_date: iso(start),
    end_date: iso(end),
    pay_date: iso(pay),
  };
}

function PeriodForm({ form, setForm, onCreated, editingId, onCancel, preview }: any) {
  const save = useMutation({
    mutationFn: async () => {
      if (!form.label || !form.start_date || !form.end_date || !form.pay_date) throw new Error("All fields required");
      if (preview) return;
      if (editingId) {
        const { error } = await supabase
          .from("timesheet_periods")
          .update({
            label: form.label,
            start_date: form.start_date,
            end_date: form.end_date,
            pay_date: form.pay_date,
          })
          .eq("id", editingId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("timesheet_periods").insert(form);
        if (error) throw error;
      }
    },
    onSuccess: () => { toast({ title: editingId ? "Period updated" : "Period added" }); onCreated(); },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });
  return (
    <div className="border border-border rounded-lg bg-card p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
      <div className="space-y-1.5 md:col-span-2"><Label>Label</Label><Input placeholder="e.g. May 1–14, 2026" value={form.label} onChange={(e: any) => setForm({ ...form, label: e.target.value })} /></div>
      <div className="space-y-1.5"><Label>Start</Label><Input type="date" value={form.start_date} onChange={(e: any) => setForm({ ...form, start_date: e.target.value })} /></div>
      <div className="space-y-1.5"><Label>End</Label><Input type="date" value={form.end_date} onChange={(e: any) => setForm({ ...form, end_date: e.target.value })} /></div>
      <div className="space-y-1.5"><Label>Pay date</Label><Input type="date" value={form.pay_date} onChange={(e: any) => setForm({ ...form, pay_date: e.target.value })} /></div>
      <div className="md:col-span-5 flex justify-end gap-2">
        {onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
          {editingId ? "Save changes" : "Create period"}
        </Button>
      </div>
    </div>
  );
}
