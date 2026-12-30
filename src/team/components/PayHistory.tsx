// Paystub history grouped by year. Imported QuickBooks rows use the same branded
// statement as portal-generated stubs, with a quiet carried-over mark.
import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCents, formatDate, isEmptyPayStub, stubGrossCents, stubNetCents, withStubAmounts } from "../lib/format";
import { downloadPayStub } from "../lib/payStubPdf";
import { resolveStubPeriod } from "../lib/stubPeriod";
import { groupStubsByYear, isImportedStub } from "../lib/importedStub";
import PayStubPreview from "./PayStubPreview";

type Person = { name: string; email?: string | null; job_title?: string | null; hourly_rate_cents?: number | null; employment_status?: string | null };
type Employer = { legal_name: string; operating_name?: string | null; cra_payroll_account?: string | null; address?: string | null };

export default function PayHistory({
  stubs,
  periods,
  person,
  employer,
  openingVacationCents = 0,
}: {
  stubs: any[];
  periods: any[];
  person: Person;
  employer: Employer;
  openingVacationCents?: number;
}) {
  const periodMap = useMemo(() => new Map(periods.map((period: any) => [period.id, period])), [periods]);
  const realStubs = useMemo(() => stubs.filter((stub) => !isEmptyPayStub(stub)).map((stub) => withStubAmounts(stub)), [stubs]);
  const years = useMemo(() => groupStubsByYear(realStubs), [realStubs]);
  const [year, setYear] = useState(years[0]?.[0] || "all");
  const [openStubId, setOpenStubId] = useState<string | null>(realStubs[0]?.id ?? null);
  const visible = year === "all" ? realStubs : (years.find(([label]) => label === year)?.[1] ?? []);
  const skipFirstScroll = useRef(true);

  useEffect(() => {
    // The first stub is already open. Only scroll after someone taps View.
    if (skipFirstScroll.current) {
      skipFirstScroll.current = false;
      return;
    }
    if (!openStubId) return;
    document.getElementById("paystub-statement")?.scrollIntoView({ block: "start" });
  }, [openStubId]);

  if (!realStubs.length) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <Receipt size={24} className="mx-auto mb-2 text-muted-foreground" />
        <p className="text-sm font-medium">No pay stubs yet</p>
        <p className="mt-1 text-xs text-muted-foreground">Your statements will appear here after payroll is processed.</p>
      </div>
    );
  }

  const yearRows = year === "all" ? realStubs : visible;
  const totals = yearRows.reduce((acc, stub) => ({
    gross: acc.gross + stubGrossCents(stub),
    cpp: acc.cpp + (stub.cpp_cents || 0) + (stub.cpp2_cents || 0),
    ei: acc.ei + (stub.ei_cents || 0),
    tax: acc.tax + (stub.fed_tax_cents || 0) + (stub.prov_tax_cents || 0),
    net: acc.net + stubNetCents(stub),
  }), { gross: 0, cpp: 0, ei: 0, tax: 0, net: 0 });

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">My pay stubs</h2>
        <p className="text-xs text-muted-foreground">Browse by year, open any statement, and download the PDF. Older QuickBooks stubs use the same layout.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={year === "all" ? "secondary" : "outline"} onClick={() => setYear("all")}>All years</Button>
        {years.map(([label]) => (
          <Button key={label} size="sm" variant={year === label ? "secondary" : "outline"} onClick={() => setYear(label)}>
            {label}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-5">
        <Amount label={`Gross ${year === "all" ? "" : year}`} value={totals.gross} />
        <Amount label="CPP" value={totals.cpp} />
        <Amount label="EI" value={totals.ei} />
        <Amount label="Income tax" value={totals.tax} />
        <Amount label="Net pay" value={totals.net} strong />
      </div>
      {years.filter(([label]) => year === "all" || year === label).map(([label, rows]) => (
        <section key={label} className="overflow-hidden rounded-lg border border-border bg-card">
          <h3 className="border-b border-border px-4 py-2 text-sm font-semibold">{label}</h3>
          {rows.map((stub) => {
            const stubPeriod = resolveStubPeriod(stub, periodMap);
            const imported = isImportedStub(stub);
            return (
              <div key={stub.id} className="border-b border-border last:border-b-0">
              <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex min-w-[180px] flex-1 items-center gap-3">
                  <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"><FileText size={16} /></div>
                  <div>
                    <div className="text-sm font-medium">{stubPeriod.label}</div>
                    <div className="text-xs text-muted-foreground">Pay date {formatDate(stubPeriod.pay_date)}</div>
                    {imported && <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Carried over from QuickBooks</div>}
                  </div>
                </div>
                <div className="grid w-full grid-cols-3 gap-3 text-left sm:min-w-[260px] sm:flex-1 sm:text-right">
                  <Amount label="Gross" value={stubGrossCents(stub)} />
                  <Amount label="Deductions" value={stub.deductions_cents} />
                  <Amount label="Net pay" value={stubNetCents(stub)} strong />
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
                    stub: withOpening(stub, openingVacationCents),
                    person,
                    period: stubPeriod,
                    employer,
                  })}
                >
                  <FileText size={14} /> PDF
                </Button>
              </div>
              {openStubId === stub.id && (
                <div className="px-4 pb-4">
                  {/* Keep the statement under the stub that was opened. */}
                  <PayStubPreview
                    stub={withOpening(stub, openingVacationCents)}
                    person={person}
                    period={stubPeriod}
                    employer={employer}
                  />
                </div>
              )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function withOpening(stub: any, openingVacationCents: number) {
  if (!openingVacationCents) return stub;
  return {
    ...stub,
    source: stub.source,
    timesheet_period_id: stub.timesheet_period_id,
    breakdown: {
      ...(stub.breakdown || {}),
      source: stub.source || stub.breakdown?.source,
      opening_vacation_balance_cents: stub.breakdown?.opening_vacation_balance_cents ?? openingVacationCents,
    },
  };
}

function Amount({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("text-sm tabular-nums", strong && "font-semibold")}>{formatCents(value ?? 0)}</div>
    </div>
  );
}
