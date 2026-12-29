import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { FileText, Download, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCents, formatDate, toCents } from "../lib/format";
import { remittanceTotals, monthKey, remittanceDueDate, remittanceStatus, type RemitStub, type RemitTotals, type RemittanceRecord } from "../lib/remittance";
import { buildT4, t4Csv, type T4Person } from "../lib/t4";
import { resolveTaxConfig } from "../lib/taxYears";
import { usePayrollSettings } from "../lib/payrollSettings";
import type { TaxConfig } from "../lib/payroll";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`;
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const csvCell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const saveCsv = (name: string, text: string) => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click();
};

const STATUS = {
  remitted: { label: "Remitted", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  overdue: { label: "Overdue", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" },
  unremitted: { label: "Unremitted", cls: "bg-muted text-muted-foreground border-border" },
} as const;

/** Admin payroll reports: monthly CRA remittance (PD7A) with payment tracking, and T4 / T4 Summary export. Employees only. */
export default function RemittanceReport() {
  const qc = useQueryClient();
  const { settings: employer } = usePayrollSettings();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [marking, setMarking] = useState<{ month: string; totals: RemitTotals; record?: RemittanceRecord } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["remittance_report", year],
    queryFn: async () => {
      const [{ data: stubs, error }, { data: periods }, { data: taxRow }] = await Promise.all([
        supabase.from("pay_stubs").select("user_id, worker_type, province, gross_cents, cpp_cents, cpp2_cents, ei_cents, fed_tax_cents, prov_tax_cents, employer_cpp_cents, employer_ei_cents, net_cents, paid_at, created_at, timesheet_period_id"),
        supabase.from("timesheet_periods").select("id, pay_date"),
        supabase.from("payroll_tax_years").select("config").eq("year", Number(year)).maybeSingle(),
      ]);
      if (error) throw error;
      const payDate = new Map((periods ?? []).map((p: any) => [p.id, p.pay_date]));
      // Contractors are never part of CRA source-deduction reporting.
      const rows = (stubs ?? []).filter((s: any) => s.worker_type === "employee")
        .map((s: any) => ({ ...s, pay_date: String(s.paid_at || payDate.get(s.timesheet_period_id) || s.created_at).slice(0, 10) }))
        .filter((s: any) => s.pay_date.startsWith(year));
      const ids = [...new Set(rows.map((r: any) => r.user_id))] as string[];
      const [{ data: profs }, { data: payroll }] = ids.length
        ? await Promise.all([
          supabase.from("profiles").select("id, display_name, alias, email").in("id", ids),
          supabase.from("payroll_profiles").select("user_id, sin_last4, cpp_exempt, ei_exempt").in("user_id", ids),
        ])
        : [{ data: [] as any[] }, { data: [] as any[] }];
      const pay = new Map((payroll ?? []).map((p: any) => [p.user_id, p]));
      const people = new Map<string, T4Person>((profs ?? []).map((p: any) => [p.id, {
        name: p.display_name || p.alias || p.email || "Team member",
        sin_last4: pay.get(p.id)?.sin_last4 ?? null, cpp_exempt: !!pay.get(p.id)?.cpp_exempt, ei_exempt: !!pay.get(p.id)?.ei_exempt,
      }]));
      return { rows: rows as (RemitStub & { net_cents: number; province: string })[], people, taxConfig: resolveTaxConfig(Number(year), (taxRow?.config ?? null) as unknown as TaxConfig | null) };
    },
  });

  const { data: records } = useQuery({
    queryKey: ["payroll_remittances", year],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("payroll_remittances").select("month, remitted_on, amount_cents, confirmation_number, note").like("month", `${year}-%`);
      if (error) throw error;
      return new Map<string, RemittanceRecord>((data ?? []).map((r: RemittanceRecord) => [r.month, r]));
    },
  });

  const undo = useMutation({
    mutationFn: async (month: string) => {
      const { error } = await (supabase as any).from("payroll_remittances").delete().eq("month", month);
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: "Remittance record removed" }); qc.invalidateQueries({ queryKey: ["payroll_remittances"] }); },
    onError: (e: any) => toast({ title: "Couldn't undo", description: e.message, variant: "destructive" }),
  });

  const today = todayIso();
  const months = useMemo(() => {
    const g = new Map<string, RemitStub[]>();
    for (const r of data?.rows ?? []) { const k = monthKey(r.pay_date); g.set(k, [...(g.get(k) ?? []), r]); }
    return [...g.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => ({ month: k, totals: remittanceTotals(v) }));
  }, [data]);
  const yearTotals = useMemo(() => remittanceTotals(data?.rows ?? []), [data]);
  const t4 = useMemo(() => buildT4(data?.rows ?? [], data?.people ?? new Map(), data?.taxConfig), [data]);
  const overdue = months.filter((m) => remittanceStatus(m.month, records?.get(m.month), today) === "overdue");

  const downloadCsv = () => {
    const head = ["Month", "Due date", "Employees", "Gross pay", "CPP employee", "CPP employer", "EI employee", "EI employer", "Income tax", "Remittance due", "Status", "Remitted on", "Amount paid", "CRA confirmation number", "Note"];
    const d = (c: number) => (c / 100).toFixed(2);
    const lines = months.map(({ month, totals: t }) => {
      const rec = records?.get(month);
      return [monthName(month), remittanceDueDate(month), t.employees, d(t.gross_cents), d(t.cpp_employee_cents), d(t.cpp_employer_cents), d(t.ei_employee_cents), d(t.ei_employer_cents), d(t.tax_cents), d(t.remittance_cents),
        STATUS[remittanceStatus(month, rec, today)].label, rec?.remitted_on ?? "", rec ? d(rec.amount_cents) : "", rec?.confirmation_number ?? "", rec?.note ?? ""];
    });
    const top = [[employer.legal_name, `CRA payroll account ${employer.cra_payroll_account}`, `Source deductions remittances ${year}`]];
    saveCsv(`remittances-${year}.csv`, [...top, head, ...lines].map((l) => l.map(csvCell).join(",")).join("\n"));
  };

  const downloadT4 = () => saveCsv(`t4-and-summary-${year}.csv`, t4Csv(year, employer, t4.slips, t4.summary));

  const downloadPdf = (month: string, t: RemitTotals) => {
    const rec = records?.get(month);
    const doc = new jsPDF({ unit: "pt", format: "letter" }); const W = doc.internal.pageSize.getWidth(); const M = 48; let y = M;
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(employer.legal_name, M, y, { maxWidth: W - M * 2 - 230 });
    doc.setFontSize(11); doc.text("SOURCE DEDUCTIONS REMITTANCE", W - M, y, { align: "right" }); y += 16;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(110);
    doc.text(`CRA payroll account ${employer.cra_payroll_account}${employer.address ? ` · ${employer.address}` : ""}`, M, y); y += 13;
    doc.text(`Remuneration paid in ${monthName(month)} · Due ${formatDate(remittanceDueDate(month))}`, M, y); y += 26; doc.setTextColor(20);
    const rows: [string, number, boolean?][] = [["Gross payroll", t.gross_cents], ["CPP — employee", t.cpp_employee_cents], ["CPP — employer", t.cpp_employer_cents], ["EI — employee", t.ei_employee_cents], ["EI — employer", t.ei_employer_cents], ["Income tax (federal + provincial)", t.tax_cents], ["Total remittance due", t.remittance_cents, true]];
    for (const [l, v, b] of rows) { doc.setFont("helvetica", b ? "bold" : "normal"); doc.setFontSize(10); if (b) { doc.setDrawColor(200); doc.line(M, y - 11, W - M, y - 11); } doc.text(l, M, y); doc.text(formatCents(v), W - M, y, { align: "right" }); y += 18; }
    y += 6; doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(`Number of employees paid: ${t.employees}`, M, y); y += 16;
    doc.text(rec
      ? `Recorded as remitted ${formatDate(rec.remitted_on)} · ${formatCents(rec.amount_cents)}${rec.confirmation_number ? ` · CRA confirmation ${rec.confirmation_number}` : ""}`
      : "Not yet recorded as remitted.", M, y);
    doc.setFont("helvetica", "italic"); doc.setFontSize(7.5); doc.setTextColor(150);
    doc.text(`Use these amounts for the payment in CRA My Business Account under payroll account ${employer.cra_payroll_account}. Contractors are not included.`, M, doc.internal.pageSize.getHeight() - 40, { maxWidth: W - M * 2 });
    doc.save(`remittance-${month}.pdf`);
  };

  // Include next year so 2027 remittances and T4s can be opened before January.
  const years = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() + 1 - i));
  const cell = "px-3 py-2 text-right tabular-nums";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Payroll taxes &amp; remittances</h2>
          <p className="text-xs text-muted-foreground">CPP, EI and income tax to send to the CRA each month, plus each employee's yearly totals for T4s. Employees only — contractors are never included.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={year} onValueChange={setYear}><SelectTrigger className="w-28" aria-label="Year"><SelectValue /></SelectTrigger><SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent></Select>
          <Button size="sm" variant="outline" onClick={downloadCsv} disabled={!months.length}><Download size={14} /> Remittances CSV</Button>
          <Button size="sm" variant="outline" onClick={downloadT4} disabled={!t4.slips.length}><Download size={14} /> T4 &amp; T4 Summary CSV</Button>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
        <Info size={14} className="mt-0.5 shrink-0" />
        <div>Payment is made in CRA My Business Account under payroll account {employer.cra_payroll_account} — this only records it. Each month is due the 15th of the following month.</div>
      </div>
      {overdue.length > 0 && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-800 dark:text-red-200">
          {overdue.length === 1 ? `${monthName(overdue[0].month)} is` : `${overdue.length} months are`} past the CRA due date with no remittance recorded.
        </div>
      )}

      {isLoading ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 size={15} className="animate-spin" /> Loading…</div> : !months.length ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No employee pay stubs for {year} yet.</div>
      ) : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Gross payroll", yearTotals.gross_cents], ["CPP (both shares)", yearTotals.cpp_employee_cents + yearTotals.cpp_employer_cents], ["EI (both shares)", yearTotals.ei_employee_cents + yearTotals.ei_employer_cents], ["Income tax", yearTotals.tax_cents]].map(([l, v]) => (
            <div key={l as string} className="rounded-lg border border-border bg-card p-3"><div className="text-[10px] uppercase tracking-wider text-muted-foreground">{l} · {year}</div><div className="text-base font-semibold tabular-nums">{formatCents(v as number)}</div></div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-3 py-2 text-left">Month paid</th><th className={cell}>CPP</th><th className={cell}>EI</th><th className={cell}>Income tax</th><th className={cell}>Remit</th><th className="px-3 py-2 text-left">Due</th><th className="px-3 py-2 text-left">Status</th><th /></tr></thead>
            <tbody>{months.map(({ month, totals: t }) => {
              const rec = records?.get(month); const st = remittanceStatus(month, rec, today);
              return (
                <tr key={month} className="border-t border-border align-top" data-testid={`remit-${month}`}>
                  <td className="px-3 py-2 font-medium">{monthName(month)}</td>
                  <td className={cell}>{formatCents(t.cpp_employee_cents + t.cpp_employer_cents)}</td>
                  <td className={cell}>{formatCents(t.ei_employee_cents + t.ei_employer_cents)}</td>
                  <td className={cell}>{formatCents(t.tax_cents)}</td>
                  <td className={`${cell} font-semibold`}>{formatCents(t.remittance_cents)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{formatDate(`${remittanceDueDate(month)}T12:00:00`)}</td>
                  <td className="px-3 py-2">
                    <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider", STATUS[st].cls)}>{STATUS[st].label}</span>
                    {rec && (
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {formatDate(`${rec.remitted_on}T12:00:00`)} · {formatCents(rec.amount_cents)}{rec.confirmation_number ? ` · #${rec.confirmation_number}` : ""}
                        {rec.amount_cents !== t.remittance_cents && <span className="text-amber-700 dark:text-amber-300"> · differs from amount due by {formatCents(Math.abs(rec.amount_cents - t.remittance_cents))}</span>}
                        {rec.note ? <div>{rec.note}</div> : null}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {rec ? (<>
                      <Button size="sm" variant="ghost" onClick={() => setMarking({ month, totals: t, record: rec })}>Edit</Button>
                      <Button size="sm" variant="ghost" onClick={() => undo.mutate(month)} disabled={undo.isPending}>Undo</Button>
                    </>) : <Button size="sm" variant="outline" onClick={() => setMarking({ month, totals: t })}>Mark remitted to CRA</Button>}
                    <Button size="sm" variant="ghost" onClick={() => downloadPdf(month, t)}><FileText size={14} /> PDF</Button>
                  </td>
                </tr>);
            })}</tbody>
          </table>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Employee totals for T4 · {year}</h3>
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-3 py-2 text-left">Employee</th><th className={cell}>Box 14 income</th><th className={cell}>Box 16 CPP</th><th className={cell}>Box 16A CPP2</th><th className={cell}>Box 18 EI</th><th className={cell}>Box 22 tax</th><th className={cell}>Box 24 EI earnings</th><th className={cell}>Box 26 CPP earnings</th></tr></thead>
              <tbody>
                {t4.slips.map((e) => (
                  <tr key={e.user_id} className="border-t border-border"><td className="px-3 py-2 font-medium">{e.name}</td><td className={cell}>{formatCents(e.box14_income_cents)}</td><td className={cell}>{formatCents(e.box16_cpp_cents)}</td><td className={cell}>{formatCents(e.box16a_cpp2_cents)}</td><td className={cell}>{formatCents(e.box18_ei_cents)}</td><td className={cell}>{formatCents(e.box22_tax_cents)}</td><td className={cell}>{formatCents(e.box24_ei_insurable_cents)}</td><td className={cell}>{formatCents(e.box26_cpp_pensionable_cents)}</td></tr>))}
                <tr className="border-t border-border bg-muted/30 font-semibold"><td className="px-3 py-2">T4 Summary · {t4.summary.slips} {t4.summary.slips === 1 ? "slip" : "slips"}</td><td className={cell}>{formatCents(t4.summary.income_cents)}</td><td className={cell}>{formatCents(t4.summary.cpp_cents)}</td><td className={cell}>{formatCents(t4.summary.cpp2_cents)}</td><td className={cell}>{formatCents(t4.summary.ei_cents)}</td><td className={cell}>{formatCents(t4.summary.tax_cents)}</td><td className={cell}>{formatCents(t4.summary.ei_insurable_cents)}</td><td className={cell}>{formatCents(t4.summary.cpp_pensionable_cents)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Employer CPP {formatCents(t4.summary.employer_cpp_cents)} · Employer EI {formatCents(t4.summary.employer_ei_cents)}. The export lists only the last 4 SIN digits on file; add full SINs when filing with the CRA.</p>
        </div>
      </>}

      {marking && <RemitDialog key={marking.month} marking={marking} account={employer.cra_payroll_account} onClose={() => setMarking(null)} onSaved={() => { setMarking(null); qc.invalidateQueries({ queryKey: ["payroll_remittances"] }); }} />}
    </div>
  );
}

function RemitDialog({ marking, account, onClose, onSaved }: { marking: { month: string; totals: RemitTotals; record?: RemittanceRecord }; account: string; onClose: () => void; onSaved: () => void }) {
  const { month, totals, record } = marking;
  const [form, setForm] = useState({
    remitted_on: record?.remitted_on ?? todayIso(),
    amount: ((record?.amount_cents ?? totals.remittance_cents) / 100).toFixed(2),
    confirmation: record?.confirmation_number ?? "",
    note: record?.note ?? "",
  });
  const save = useMutation({
    mutationFn: async () => {
      const amount = toCents(form.amount);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.remitted_on)) throw new Error("Pick the date the payment was made.");
      if (!(amount > 0)) throw new Error("Enter the amount paid.");
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await (supabase as any).from("payroll_remittances").upsert({
        month, remitted_on: form.remitted_on, amount_cents: amount,
        confirmation_number: form.confirmation.trim() || null, note: form.note.trim() || null, recorded_by: userData.user?.id ?? null,
      }, { onConflict: "month" });
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: `${monthName(month)} recorded as remitted` }); onSaved(); },
    onError: (e: any) => toast({ title: "Couldn't save", description: e.message, variant: "destructive" }),
  });
  const lbl = "text-[10px] uppercase tracking-wider text-muted-foreground";
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{record ? "Edit remittance" : "Mark remitted to CRA"} · {monthName(month)}</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Amount due {formatCents(totals.remittance_cents)}, due {formatDate(`${remittanceDueDate(month)}T12:00:00`)}. Payment is made in CRA My Business Account under payroll account {account} — this only records it.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1"><div className={lbl}>Date remitted</div><Input type="date" aria-label="Date remitted" className="h-9 text-xs" value={form.remitted_on} onChange={(e) => setForm({ ...form, remitted_on: e.target.value })} /></label>
          <label className="space-y-1"><div className={lbl}>Amount paid ($)</div><Input inputMode="decimal" aria-label="Amount paid" className="h-9 text-xs" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="space-y-1 sm:col-span-2"><div className={lbl}>CRA confirmation number</div><Input aria-label="CRA confirmation number" className="h-9 text-xs" value={form.confirmation} onChange={(e) => setForm({ ...form, confirmation: e.target.value })} /></label>
          <label className="space-y-1 sm:col-span-2"><div className={lbl}>Note (optional)</div><Input aria-label="Note" className="h-9 text-xs" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        </div>
        <DialogFooter>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}>{save.isPending ? <Loader2 size={14} className="animate-spin" /> : null} Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
