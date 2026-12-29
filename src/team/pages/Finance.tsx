import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "../lib/auth";
import { useSearchParam } from "../lib/searchTab";
import { formatCents, formatDate } from "../lib/format";
import { remittanceDueDate } from "../lib/remittance";
import {
  booksPatchFromImport,
  categoryTotals,
  dollarsToCents,
  monthlySourceKey,
  monthlyTrend,
  transactionSourceKey,
  openReceivableTotal,
  parseFinanceImport,
  summarizeEntries,
  upcomingDueDates,
  type FinanceBill,
  type FinanceBooks,
  type FinanceEntry,
  type FinanceReceivable,
  type PayrollMonth,
  type ProjectReceivable,
} from "../lib/financeBooks";
import {
  PREVIEW_BILLS,
  PREVIEW_BOOKS,
  PREVIEW_ENTRIES,
  PREVIEW_PAYROLL,
  PREVIEW_PROJECT_PAYMENTS,
  PREVIEW_RECEIVABLES,
  SAMPLE_IMPORT_CSV,
} from "../lib/financePreview";
import "../components/finance.css";

type AccessInfo = { role: "owner" | "editor" | null; has_owner: boolean };
type AccessRow = { user_id: string; access_role: "owner" | "editor"; display_name?: string | null; email?: string | null };

const db = supabase as any;
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function Finance() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [previewParam] = useSearchParam("preview", "");
  // Sample books stay in the browser. Production builds never take this path.
  const preview = import.meta.env.DEV && previewParam === "1";
  const [month, setMonth] = useState("2026-12");
  const [importOpen, setImportOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [editing, setEditing] = useState<FinanceEntry | null>(null);
  const [importText, setImportText] = useState(SAMPLE_IMPORT_CSV);
  const [importName, setImportName] = useState("books.csv");
  const [grantId, setGrantId] = useState("");

  const accessQuery = useQuery({
    queryKey: ["finance-access", user?.id],
    enabled: !preview && !!user?.id,
    queryFn: async () => {
      const { data, error } = await db.rpc("finance_my_access");
      if (error) throw error;
      return data as AccessInfo;
    },
  });

  const canRead = preview || !!accessQuery.data?.role;
  const isOwner = preview || accessQuery.data?.role === "owner";

  const booksQuery = useQuery({
    queryKey: ["finance-books"],
    enabled: canRead && !preview,
    queryFn: async () => {
      const [{ data: books, error: booksError }, { data: entries, error: entriesError }, { data: receivables, error: recvError }, { data: bills, error: billsError }, { data: imports, error: importError }] = await Promise.all([
        db.from("finance_books").select("*").eq("id", true).maybeSingle(),
        db.from("finance_entries").select("*").order("period_month", { ascending: true }),
        db.from("finance_receivables").select("*").order("due_date", { ascending: true }),
        db.from("finance_bills").select("*").order("next_due_date", { ascending: true }),
        db.from("finance_imports").select("*").order("imported_at", { ascending: false }).limit(1),
      ]);
      if (booksError || entriesError || recvError || billsError || importError) {
        throw booksError || entriesError || recvError || billsError || importError;
      }
      const [{ data: payroll, error: payrollError }, { data: remits, error: remitError }, { data: projectPays, error: payError }] = await Promise.all([
        db.rpc("finance_payroll_months"),
        db.rpc("finance_payroll_remittances"),
        db.rpc("finance_open_project_payments"),
      ]);
      if (payrollError || remitError || payError) throw payrollError || remitError || payError;
      return {
        books: (books || {
          cash_on_hand_cents: 0,
          cash_on_hand_as_of: null,
          hst_set_aside_cents: 0,
          hst_set_aside_as_of: null,
          cra_corporate_balance_cents: 0,
          cra_corporate_as_of: null,
          cra_payroll_balance_cents: 0,
          cra_payroll_as_of: null,
          cra_hst_balance_cents: 0,
          cra_hst_as_of: null,
          books_as_of: null,
          last_source: "manual",
          last_updated_at: null,
        }) as FinanceBooks,
        entries: (entries || []) as FinanceEntry[],
        receivables: (receivables || []) as FinanceReceivable[],
        bills: (bills || []) as FinanceBill[],
        lastImport: imports?.[0] ?? null,
        payroll: (payroll || []) as PayrollMonth[],
        remittances: remits || [],
        projectPayments: (projectPays || []) as ProjectReceivable[],
      };
    },
  });

  const accessList = useQuery({
    queryKey: ["finance-access-list"],
    enabled: isOwner && !preview,
    queryFn: async () => {
      const { data, error } = await db.from("finance_access").select("user_id, access_role");
      if (error) throw error;
      const ids = (data || []).map((row: AccessRow) => row.user_id);
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("id, display_name, email").in("id", ids)
        : { data: [] };
      const names = new Map((profiles || []).map((p) => [p.id, p]));
      return (data || []).map((row: AccessRow) => ({ ...row, ...names.get(row.user_id) }));
    },
  });

  const teamPeople = useQuery({
    queryKey: ["finance-team-people"],
    enabled: isOwner && !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, email").order("display_name");
      if (error) throw error;
      return data || [];
    },
  });

  const snapshot = preview
    ? {
        books: PREVIEW_BOOKS,
        entries: PREVIEW_ENTRIES,
        receivables: PREVIEW_RECEIVABLES,
        bills: PREVIEW_BILLS,
        lastImport: { filename: "sample-books.json", source_label: "sample-quickbooks-export", imported_at: PREVIEW_BOOKS.last_updated_at, as_of: PREVIEW_BOOKS.books_as_of },
        payroll: PREVIEW_PAYROLL,
        remittances: [{ month: "2026-11", remitted_on: "2026-12-12", amount_cents: 48_250 }],
        projectPayments: PREVIEW_PROJECT_PAYMENTS,
      }
    : booksQuery.data;

  const months = useMemo(() => monthlyTrend(snapshot?.entries || []).map((point) => point.month), [snapshot]);
  const activeMonth = months.includes(month) ? month : months[months.length - 1] || month;
  const totals = summarizeEntries(snapshot?.entries || [], activeMonth);
  const trend = monthlyTrend(snapshot?.entries || []).map((point) => ({
    ...point,
    money_in: point.money_in / 100,
    money_out: point.money_out / 100,
    net: point.net / 100,
  }));
  const incomeCats = categoryTotals(snapshot?.entries || [], "in", activeMonth);
  const expenseCats = categoryTotals(snapshot?.entries || [], "out", activeMonth);
  const openImported = (snapshot?.receivables || []).filter((row) => row.status === "open");
  const receivableTotal = openReceivableTotal(openImported) + (snapshot?.projectPayments || []).reduce((sum, row) => sum + row.amount_cents, 0);
  const latestPayroll = snapshot?.payroll?.[snapshot.payroll.length - 1];
  const lastRemitMonth = snapshot?.remittances?.[snapshot.remittances.length - 1]?.month;
  const payrollDueMonth = latestPayroll?.month;
  const payrollAlreadyRemitted = payrollDueMonth && lastRemitMonth === payrollDueMonth;
  const upcoming = upcomingDueDates({
    bills: snapshot?.bills || [],
    receivables: snapshot?.receivables || [],
    projectPayments: snapshot?.projectPayments || [],
    payrollDue: payrollDueMonth && !payrollAlreadyRemitted
      ? { month: payrollDueMonth, due_date: remittanceDueDate(payrollDueMonth), amount_cents: latestPayroll?.employer_cost_cents || 0 }
      : null,
    today: preview ? "2026-12-29" : todayIso(),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["finance-books"] });
    qc.invalidateQueries({ queryKey: ["finance-access"] });
    qc.invalidateQueries({ queryKey: ["finance-access-list"] });
  };

  const saveEntry = useMutation({
    mutationFn: async (form: EntryForm) => {
      const amount_cents = dollarsToCents(form.amount);
      const payload = {
        entry_kind: form.date ? "transaction" : "monthly",
        period_month: form.month || (form.date ? form.date.slice(0, 7) : null),
        entry_date: form.date || null,
        direction: form.direction,
        category: form.category.trim(),
        amount_cents,
        counterparty: form.counterparty.trim() || null,
        memo: form.memo.trim() || null,
        source: "manual",
        created_by: user?.id ?? null,
      };
      if (editing) {
        const { error } = await db.from("finance_entries").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("finance_entries").insert(payload);
        if (error) throw error;
      }
      await db.from("finance_books").update({ last_source: "manual", last_updated_at: new Date().toISOString(), last_updated_by: user?.id ?? null }).eq("id", true);
    },
    onSuccess: () => { setEntryOpen(false); setEditing(null); toast({ title: "Books updated" }); refresh(); },
    onError: (error: Error) => toast({ title: "Could not save entry", description: error.message, variant: "destructive" }),
  });

  const runImport = useMutation({
    mutationFn: async () => {
      const parsed = parseFinanceImport(importText, importName);
      const { data: imported, error: importError } = await db.from("finance_imports").insert({
        filename: importName,
        format: importName.toLowerCase().endsWith(".json") || importText.trim().startsWith("{") ? "json" : "csv",
        source_label: parsed.source_label,
        row_count: parsed.entries.length + parsed.receivables.length + parsed.bills.length,
        imported_by: user?.id ?? null,
        as_of: parsed.as_of,
      }).select("id").single();
      if (importError) throw importError;
      for (const entry of parsed.entries) {
        // Monthly totals and dated rows both upsert, so a second import of the same file does not duplicate.
        const source_key = entry.entry_kind === "monthly" ? monthlySourceKey(entry) : transactionSourceKey(entry);
        const row = { ...entry, import_id: imported.id, source: parsed.source_label, source_key, created_by: user?.id ?? null };
        const { error } = await db.from("finance_entries").upsert(row, { onConflict: "source_key" });
        if (error) throw error;
      }
      for (const row of parsed.receivables) {
        const source_key = `recv:${row.counterparty}:${row.label}:${row.due_date || ""}`;
        const { error } = await db.from("finance_receivables").upsert({ ...row, import_id: imported.id, source: parsed.source_label, source_key, created_by: user?.id ?? null }, { onConflict: "source_key" });
        if (error) throw error;
      }
      for (const row of parsed.bills) {
        const source_key = `bill:${row.name}`;
        const { error } = await db.from("finance_bills").upsert({ ...row, import_id: imported.id, source: parsed.source_label, source_key, created_by: user?.id ?? null }, { onConflict: "source_key" });
        if (error) throw error;
      }
      const bookPatch = {
        ...booksPatchFromImport(parsed),
        last_source: parsed.source_label,
        last_updated_at: new Date().toISOString(),
        last_updated_by: user?.id ?? null,
      };
      const { error: bookError } = await db.from("finance_books").update(bookPatch).eq("id", true);
      if (bookError) throw bookError;
    },
    onSuccess: () => { setImportOpen(false); toast({ title: "Import saved" }); refresh(); },
    onError: (error: Error) => toast({ title: "Import failed", description: error.message, variant: "destructive" }),
  });

  if (!preview && accessQuery.isLoading) {
    return <p className="text-sm text-muted-foreground">Checking finance access…</p>;
  }

  if (!preview && !accessQuery.data?.role) {
    return (
      <div className="finance-locked mx-auto max-w-lg space-y-3 rounded-3xl border p-6">
        <h1 className="text-2xl font-semibold">Finance</h1>
        <p className="text-sm text-muted-foreground">
          Company books are limited to people on the finance allowlist. An admin role on its own does not open this page.
        </p>
        <p className="text-sm">
          {accessQuery.data?.has_owner
            ? "Ask the finance owner to grant you access."
            : "The database owner assigns the first finance owner. An admin cannot claim this page."}
        </p>
      </div>
    );
  }

  if (!preview && booksQuery.isError) {
    return <p className="text-sm text-destructive">Finance tables are not available yet. Apply the finance dashboard migration, then reload.</p>;
  }

  if (!snapshot) return <p className="text-sm text-muted-foreground">Loading the books…</p>;

  return (
    <div className="finance-page space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Company books</p>
          <h1 className="text-3xl font-semibold">Finance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Last updated {snapshot.books.last_updated_at ? formatDate(snapshot.books.last_updated_at) : "—"}
            {" · "}
            Books as of {formatDate(snapshot.lastImport?.as_of || snapshot.books.books_as_of)}
            {" · "}
            Source: {snapshot.lastImport?.source_label || snapshot.books.last_source}
            {snapshot.lastImport?.filename ? ` · ${snapshot.lastImport.filename}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={activeMonth} onValueChange={setMonth}>
            <SelectTrigger className="w-40" aria-label="Month"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(months.length ? months : [activeMonth]).map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setImportOpen(true)}>Import file</Button>
          <Button onClick={() => { setEditing(null); setEntryOpen(true); }}>Add entry</Button>
        </div>
      </header>

      {preview && (
        <p className="rounded-2xl border border-dashed px-4 py-2 text-sm text-muted-foreground">
          Sample preview with invented figures. Nothing here is written to the company books.
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Money in" value={formatCents(totals.money_in)} hint={activeMonth} />
        <Kpi label="Money out" value={formatCents(totals.money_out)} hint={activeMonth} />
        <Kpi label="Net" value={formatCents(totals.net)} hint={activeMonth} accent />
        <Kpi label="Cash on hand" value={formatCents(snapshot.books.cash_on_hand_cents)} hint={asOfHint(snapshot.books.cash_on_hand_as_of)} />
      </section>

      <section className="finance-card">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Monthly trend</h2>
          <p className="text-xs text-muted-foreground">Income and expenses from 2023 onward</p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer>
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value: number) => formatCents(Math.round(value * 100))} />
              <Legend />
              <Bar dataKey="money_in" name="Money in" fill="#231F20" radius={[6, 6, 0, 0]} />
              <Bar dataKey="money_out" name="Money out" fill="#F0B429" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <CategoryCard title="Income by category" rows={incomeCats} />
        <CategoryCard title="Expenses by category" rows={expenseCats} />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open receivables" value={formatCents(receivableTotal)} hint="Imported invoices plus unpaid project payments" />
        <Kpi label="HST set aside" value={formatCents(snapshot.books.hst_set_aside_cents)} hint={asOfHint(snapshot.books.hst_set_aside_as_of, "Held for the next return")} />
        <Kpi label="CRA corporate balance" value={formatCents(snapshot.books.cra_corporate_balance_cents)} hint={asOfHint(snapshot.books.cra_corporate_as_of, "Positive means owing")} />
        <Kpi label="CRA HST balance" value={formatCents(snapshot.books.cra_hst_balance_cents)} hint={asOfHint(snapshot.books.cra_hst_as_of, "Positive means owing")} />
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="finance-card">
          <h2 className="mb-3 text-lg font-semibold">Open receivables</h2>
          <ul className="space-y-2 text-sm">
            {openImported.map((row) => (
              <li key={row.id} className="flex justify-between gap-3 border-b border-border/60 py-2">
                <span>{row.counterparty} · {row.label}<span className="block text-xs text-muted-foreground">Due {formatDate(row.due_date)}</span></span>
                <span className="tabular-nums font-medium">{formatCents(row.amount_cents)}</span>
              </li>
            ))}
            {(snapshot.projectPayments || []).map((row) => (
              <li key={row.id} className="flex justify-between gap-3 border-b border-border/60 py-2">
                <span>{row.project_title || "Project"} · {row.label}<span className="block text-xs text-muted-foreground">Project payment · due {formatDate(row.due_date)}</span></span>
                <span className="tabular-nums font-medium">{formatCents(row.amount_cents)}</span>
              </li>
            ))}
            {!openImported.length && !snapshot.projectPayments.length && (
              <li className="rounded-2xl bg-muted/40 px-3 py-4 text-muted-foreground">Nothing is waiting to be collected. New invoices will land here.</li>
            )}
          </ul>
        </div>
        <div className="finance-card">
          <h2 className="mb-3 text-lg font-semibold">Upcoming due dates</h2>
          <ul className="space-y-2 text-sm">
            {upcoming.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 border-b border-border/60 py-2">
                <span>{item.label}<span className="block text-xs text-muted-foreground">{item.overdue ? "Overdue · " : ""}{item.kind} · {item.due_date ? formatDate(item.due_date) : "No due date"}</span></span>
                <span className="tabular-nums font-medium">{formatCents(item.amount_cents)}</span>
              </li>
            ))}
            {!upcoming.length && <li className="text-muted-foreground">Nothing due in the next 45 days.</li>}
          </ul>
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="finance-card">
          <h2 className="mb-3 text-lg font-semibold">Subscriptions and bills</h2>
          <ul className="space-y-2 text-sm">
            {snapshot.bills.filter((bill) => bill.active).map((bill) => (
              <li key={bill.id} className="flex justify-between gap-3 border-b border-border/60 py-2">
                <span>{bill.name}<span className="block text-xs text-muted-foreground">{bill.cadence} · {bill.next_due_date ? `next ${formatDate(bill.next_due_date)}` : "No due date"}</span></span>
                <span className="tabular-nums font-medium">{formatCents(bill.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="finance-card">
          <h2 className="mb-3 text-lg font-semibold">Payroll cost</h2>
          <p className="mb-3 text-sm text-muted-foreground">Totals from pay stubs. Names stay in Time & Pay.</p>
          <ul className="space-y-2 text-sm">
            {(snapshot.payroll || []).slice(-6).map((row) => (
              <li key={row.month} className="flex justify-between gap-3 border-b border-border/60 py-2">
                <span>{row.month}<span className="block text-xs text-muted-foreground">{row.stub_count} stubs · gross {formatCents(row.gross_cents)}</span></span>
                <span className="tabular-nums font-medium">{formatCents(row.employer_cost_cents)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">CRA payroll balance {formatCents(snapshot.books.cra_payroll_balance_cents)} · {asOfHint(snapshot.books.cra_payroll_as_of)}</p>
        </div>
      </section>

      <section className="finance-card overflow-x-auto">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ledger</h2>
          <p className="text-xs text-muted-foreground">{snapshot.entries.length} rows</p>
        </div>
        {/* Phone layout stacks each row so amount and Edit stay on screen. */}
        <ul className="space-y-2 md:hidden">
          {snapshot.entries.slice().reverse().slice(0, 20).map((entry) => (
            <li key={entry.id} className="flex items-start justify-between gap-3 border-b border-border/60 py-2 text-sm">
              <span>
                {entry.category}{entry.counterparty ? ` · ${entry.counterparty}` : ""}
                <span className="block text-xs text-muted-foreground">{entry.entry_date || entry.period_month} · {entry.direction === "in" ? "In" : "Out"}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums font-medium">{formatCents(entry.amount_cents)}</span>
                <Button size="sm" variant="ghost" onClick={() => { setEditing(entry); setEntryOpen(true); }}>Edit</Button>
              </span>
            </li>
          ))}
        </ul>
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="text-xs uppercase tracking-wide text-muted-foreground">
            <tr><th className="py-2">When</th><th>Category</th><th>Direction</th><th className="text-right">Amount</th><th></th></tr>
          </thead>
          <tbody>
            {snapshot.entries.slice().reverse().slice(0, 20).map((entry) => (
              <tr key={entry.id} className="border-t border-border/60">
                <td className="py-2">{entry.entry_date || entry.period_month}</td>
                <td>{entry.category}{entry.counterparty ? ` · ${entry.counterparty}` : ""}</td>
                <td>{entry.direction === "in" ? "In" : "Out"}</td>
                <td className="text-right tabular-nums">{formatCents(entry.amount_cents)}</td>
                <td className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => { setEditing(entry); setEntryOpen(true); }}>Edit</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isOwner && (
        <section className="finance-card space-y-3">
          <h2 className="text-lg font-semibold">Finance access</h2>
          <p className="text-sm text-muted-foreground">Only people on this list can read the books. Admin role is not enough.</p>
          {preview ? (
            <p className="text-sm">Sample owner · editor access can be granted after the migration is applied.</p>
          ) : (
            <>
              <ul className="space-y-2 text-sm">
                {(accessList.data || []).map((row) => (
                  <li key={row.user_id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>{row.display_name || row.email || row.user_id} · {row.access_role}</span>
                    {row.user_id !== user?.id && (
                      <Button size="sm" variant="outline" onClick={async () => {
                        const { error } = await db.rpc("finance_revoke_access", { p_user_id: row.user_id });
                        if (error) toast({ title: "Could not revoke", description: error.message, variant: "destructive" });
                        else refresh();
                      }}>Revoke</Button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Select value={grantId} onValueChange={setGrantId}>
                  <SelectTrigger className="w-64" aria-label="Team member"><SelectValue placeholder="Choose a team member" /></SelectTrigger>
                  <SelectContent>
                    {(teamPeople.data || []).map((person) => (
                      <SelectItem key={person.id} value={person.id}>{person.display_name || person.email || person.id}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button disabled={!grantId} onClick={async () => {
                  const { error } = await db.rpc("finance_grant_access", { p_user_id: grantId, p_role: "editor" });
                  if (error) toast({ title: "Could not grant access", description: error.message, variant: "destructive" });
                  else { setGrantId(""); refresh(); }
                }}>Grant access</Button>
              </div>
            </>
          )}
        </section>
      )}

      <ImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        text={importText}
        filename={importName}
        preview={preview}
        busy={runImport.isPending}
        onText={setImportText}
        onFile={async (file) => {
          setImportName(file.name);
          setImportText(await file.text());
        }}
        onSubmit={() => {
          if (preview) {
            try {
              parseFinanceImport(importText, importName);
              toast({ title: "Sample file parsed", description: "Preview does not write to the database." });
            } catch (error) {
              toast({ title: "Import failed", description: (error as Error).message, variant: "destructive" });
            }
            return;
          }
          runImport.mutate();
        }}
      />

      <EntryDialog
        open={entryOpen}
        onOpenChange={setEntryOpen}
        entry={editing}
        preview={preview}
        busy={saveEntry.isPending}
        onSave={(form) => {
          if (preview) {
            toast({ title: "Preview only", description: "Sample books are not saved." });
            setEntryOpen(false);
            return;
          }
          saveEntry.mutate(form);
        }}
      />
    </div>
  );
}

function asOfHint(asOf: string | null | undefined, extra?: string) {
  const date = asOf ? `As of ${formatDate(asOf)}` : "As-of date not set";
  return extra ? `${extra} · ${date}` : date;
}

function Kpi({ label, value, hint, accent }: { label: string; value: string; hint: string; accent?: boolean }) {
  return (
    <div className={`finance-card ${accent ? "finance-card-accent" : ""}`}>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function CategoryCard({ title, rows }: { title: string; rows: { category: string; amount_cents: number }[] }) {
  const max = Math.max(...rows.map((row) => Math.abs(row.amount_cents)), 1);
  return (
    <div className="finance-card">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.category}>
            <div className="mb-1 flex justify-between text-sm"><span>{row.category}</span><span className="tabular-nums">{formatCents(row.amount_cents)}</span></div>
            <div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-foreground" style={{ width: `${Math.max(8, (Math.abs(row.amount_cents) / max) * 100)}%` }} /></div>
          </li>
        ))}
        {!rows.length && <li className="text-sm text-muted-foreground">No rows for this month.</li>}
      </ul>
    </div>
  );
}

type EntryForm = { month: string; date: string; direction: "in" | "out"; category: string; amount: string; counterparty: string; memo: string };

function EntryDialog({ open, onOpenChange, entry, preview, busy, onSave }: {
  open: boolean; onOpenChange: (open: boolean) => void; entry: FinanceEntry | null; preview: boolean; busy: boolean; onSave: (form: EntryForm) => void;
}) {
  const [form, setForm] = useState<EntryForm>({ month: "", date: "", direction: "out", category: "", amount: "", counterparty: "", memo: "" });
  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) {
        setForm({
          month: entry?.period_month || "",
          date: entry?.entry_date || "",
          direction: entry?.direction || "out",
          category: entry?.category || "",
          amount: entry ? (entry.amount_cents / 100).toFixed(2) : "",
          counterparty: entry?.counterparty || "",
          memo: entry?.memo || "",
        });
      }
      onOpenChange(next);
    }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{entry ? "Edit entry" : "Add entry"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1"><Label>Month</Label><Input value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} placeholder="2026-12" /></div>
          <div className="grid gap-1"><Label>Date (optional)</Label><Input value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="2026-12-18" /></div>
          <div className="grid gap-1"><Label>Direction</Label>
            <Select value={form.direction} onValueChange={(value) => setForm({ ...form, direction: value as "in" | "out" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="in">Money in</SelectItem><SelectItem value="out">Money out</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="grid gap-1"><Label>Category</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          <div className="grid gap-1"><Label>Amount (CAD)</Label><Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
          <div className="grid gap-1"><Label>Counterparty</Label><Input value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} /></div>
          <div className="grid gap-1"><Label>Memo</Label><Input value={form.memo} onChange={(e) => setForm({ ...form, memo: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button disabled={busy || preview && false} onClick={() => onSave(form)}>{busy ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({ open, onOpenChange, text, filename, preview, busy, onText, onFile, onSubmit }: {
  open: boolean; onOpenChange: (open: boolean) => void; text: string; filename: string; preview: boolean; busy: boolean;
  onText: (value: string) => void; onFile: (file: File) => void; onSubmit: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Import books</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">CSV or JSON. Monthly QuickBooks totals use kind=entry with a month. {preview ? "Preview parses the file only." : ""}</p>
        <Input type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => { const file = e.target.files?.[0]; if (file) onFile(file); }} />
        <p className="text-xs text-muted-foreground">{filename}</p>
        <Textarea className="min-h-48 font-mono text-xs" value={text} onChange={(e) => onText(e.target.value)} />
        <DialogFooter><Button disabled={busy} onClick={onSubmit}>{busy ? "Importing…" : "Import"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
