import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { AlertTriangle, Check, DollarSign, Download, Loader2, RefreshCw, Wallet } from "lucide-react";
import { formatCents, formatDate } from "../lib/format";
import { cn } from "@/lib/utils";
import { calcPayroll, DEFAULT_PROFILE, EMPTY_YTD, type TaxConfig, type PayrollProfile, type YTD } from "../lib/payroll";
import { downloadPayStub } from "../lib/payStubPdf";
import { resolveTaxConfig, isProvinceSupported, QC_WARNING } from "../lib/taxYears";
import { usePayrollSettings } from "../lib/payrollSettings";
import { toCents } from "../lib/format";
import { isVacationOnlyStub, vacationOnlyAmountCents } from "../lib/vacationOnlyPay";
import { TIMESHEET_ENTRY_SAFE_SELECT, withEntryPay } from "../lib/timesheetPay";
import { parseCalendarDate } from "../lib/format";
import { filterPayrollRunPeople, isPayableFormerEmployee, loadCurrentTeamMemberIds } from "../lib/teamPayroll";
import { previewPeople } from "../lib/timesheetPreview";

const SPECIALIST_RATE_CENTS = 3000;

/**
 * Admin payroll runner. For the chosen pay period:
 *  1. Aggregates *approved* timesheet rows into hourly / flat / expense totals per user.
 *  2. Aggregates revenue share from project_payments paid inside the window
 *     × each project_allocations.share_pct.
 *  3. Runs the CRA deduction calculator (CPP / CPP2 / EI / federal + provincial tax)
 *     using each person's payroll profile and their year-to-date totals.
 *  4. Generates pay_stubs rows, lets admin mark them paid, and exports a PDF stub.
 */
export default function PayrollRun({ period }: { period: any }) {
  const qc = useQueryClient();
  const periodId: string = period.id;
  // Pay dates are calendar days. Parsing them as UTC made Jan 1 fall in the previous tax year.
  const taxYear = (parseCalendarDate(period.pay_date) ?? new Date(period.pay_date)).getFullYear();
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");

  // Tax tables for the year of the pay date
  // Tax tables for the year of the pay date: the code tables (taxYears.ts) win, the database row is the fallback.
  const { data: dbTaxConfig, isLoading: loadingTax } = useQuery({
    queryKey: ["payroll_tax_year", taxYear],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("payroll_tax_years").select("config").eq("year", taxYear).maybeSingle();
      return (data?.config ?? null) as unknown as TaxConfig | null;
    },
  });
  const taxConfig = useMemo(() => resolveTaxConfig(taxYear, dbTaxConfig), [taxYear, dbTaxConfig]);
  const { settings: employer } = usePayrollSettings();

  // Accrued vacation paid out in this run, typed by the admin per person (dollars).
  const [payouts, setPayouts] = useState<Record<string, string>>({});
  // Vacation-pay-only instalments for former employees, typed in dollars. No hours are added.
  const [vacationOnly, setVacationOnly] = useState<Record<string, string>>({});
  const [vacationOnlyPick, setVacationOnlyPick] = useState("");

  // Approved timesheets in this period
  const { data: timesheets } = useQuery({
    queryKey: ["payroll_run_timesheets", periodId],
    enabled: !preview,
    queryFn: async () => {
      const { data: sheets } = await supabase
        .from("timesheets")
        .select("id, user_id, status, approved_at")
        .eq("period_id", periodId)
        .eq("status", "approved");
      const ids = (sheets ?? []).map((s: any) => s.id);
      const { data: entries } = ids.length
        ? await supabase.from("timesheet_entries").select(TIMESHEET_ENTRY_SAFE_SELECT).in("timesheet_id", ids)
        : { data: [] as any[] };
      return { sheets: sheets ?? [], entries: await withEntryPay(ids, entries ?? []) };
    },
  });

  // Project payments collected inside the window → drives revenue share
  const { data: collectedByProject } = useQuery({
    queryKey: ["payroll_run_payments", periodId, period.start_date, period.end_date],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase
        .from("project_payments")
        .select("project_id, amount_cents, paid_date")
        .gte("paid_date", period.start_date)
        .lte("paid_date", period.end_date);
      const by: Record<string, number> = {};
      (data ?? []).forEach((p: any) => {
        if (!p.paid_date) return;
        by[p.project_id] = (by[p.project_id] ?? 0) + (p.amount_cents ?? 0);
      });
      return by;
    },
  });

  const projectIdsWithRevenue = Object.keys(collectedByProject ?? {});
  const { data: allocations } = useQuery({
    queryKey: ["payroll_run_allocations", projectIdsWithRevenue.join(",")],
    enabled: projectIdsWithRevenue.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("project_allocations")
        .select("project_id, user_id, share_pct, role_label")
        .in("project_id", projectIdsWithRevenue);
      return data ?? [];
    },
  });

  // Existing pay stubs for this period
  const { data: stubs } = useQuery({
    queryKey: ["pay_stubs_for_period", periodId],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase.from("pay_stubs").select("*").eq("timesheet_period_id", periodId);
      return data ?? [];
    },
  });

  // Prior stubs this calendar year → year-to-date totals for CPP/EI ceilings
  const { data: priorStubs } = useQuery({
    queryKey: ["pay_stubs_ytd", taxYear, periodId],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await supabase
        .from("pay_stubs")
        .select("user_id, gross_cents, vacation_cents, vacation_payout_cents, cpp_cents, cpp2_cents, ei_cents, fed_tax_cents, prov_tax_cents, net_cents, timesheet_period_id, created_at, breakdown")
        .gte("created_at", `${taxYear}-01-01`)
        .lte("created_at", `${taxYear}-12-31T23:59:59`);
      return (data ?? []).filter((s: any) => s.timesheet_period_id !== periodId);
    },
  });

  // Accrued vacation carried in from every earlier pay (balances carry across years).
  const { data: vacationBalances } = useQuery({
    queryKey: ["pay_stubs_vacation_balance", periodId],
    enabled: !preview,
    queryFn: async () => {
      const { data } = await (supabase as any).from("pay_stubs")
        .select("user_id, vacation_accrued_cents, vacation_payout_cents, timesheet_period_id")
        .or("vacation_accrued_cents.gt.0,vacation_payout_cents.gt.0");
      const m = new Map<string, number>();
      (data ?? []).forEach((s: any) => {
        if (s.timesheet_period_id === periodId) return;
        m.set(s.user_id, (m.get(s.user_id) ?? 0) + (s.vacation_accrued_cents ?? 0) - (s.vacation_payout_cents ?? 0));
      });
      return m;
    },
  });

  // Start the payout boxes from what the saved stubs already hold.
  useEffect(() => {
    if (!stubs) return;
    setPayouts((cur) => {
      const next = { ...cur };
      stubs.forEach((s: any) => { if (next[s.user_id] == null && s.vacation_payout_cents > 0) next[s.user_id] = String(s.vacation_payout_cents / 100); });
      return next;
    });
    // Restore vacation-only instalments already saved on this period's stubs.
    setVacationOnly((cur) => {
      const next = { ...cur };
      stubs.forEach((s: any) => {
        if (isVacationOnlyStub(s) && next[s.user_id] == null) next[s.user_id] = String(vacationOnlyAmountCents(s) / 100);
      });
      return next;
    });
  }, [stubs]);

  // Former employees can still be paid leftover vacation after employment ended.
  const { data: formerEmployees } = useQuery({
    queryKey: ["payroll_former_employees"],
    enabled: !preview,
    queryFn: async () => {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, display_name, alias, email, employment_status, ended_at, job_title")
        .eq("employment_status", "former");
      const ids = (profs ?? []).map((p: any) => p.id);
      if (!ids.length) return [];
      const { data: payroll } = await supabase.from("payroll_profiles").select("*").in("user_id", ids);
      const pay = new Map((payroll ?? []).map((p: any) => [p.user_id, p]));
      // Former employees can lose the team role and still be owed vacation as employees.
      return (profs ?? [])
        .filter((p: any) => isPayableFormerEmployee(p, pay.get(p.id)))
        .map((p: any) => ({ ...p, payroll: pay.get(p.id) }));
    },
  });

  // Current team roles only. Community contractor payroll rows stay in the database unused.
  const { data: teamMemberIds } = useQuery({
    queryKey: ["payroll_team_member_ids"],
    enabled: !preview,
    queryFn: loadCurrentTeamMemberIds,
  });

  const { data: projectMap } = useQuery({
    queryKey: ["payroll_project_names", projectIdsWithRevenue.join(",")],
    enabled: projectIdsWithRevenue.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("projects").select("id, title, client_name").in("id", projectIdsWithRevenue);
      const m = new Map<string, any>();
      (data ?? []).forEach((p: any) => m.set(p.id, p));
      return m;
    },
  });

  // ---- Aggregate raw earnings per user -----------------------------------
  const rawRows = useMemo(() => {
    type Row = {
      user_id: string;
      hourly_cents: number; flat_cents: number; expense_cents: number; revshare_cents: number;
      earnings_cents: number; specialist_hours: number; hourly_hours: number; flat_hours: number; breakdown: any;
    };
    const rows: Record<string, Row> = {};
    const ensure = (uid: string): Row => {
      if (!rows[uid]) {
        rows[uid] = { user_id: uid, hourly_cents: 0, flat_cents: 0, expense_cents: 0, revshare_cents: 0,
          earnings_cents: 0, specialist_hours: 0, hourly_hours: 0, flat_hours: 0,
          breakdown: { hourly_lines: [], flat_lines: [], expense_lines: [], revshare_lines: [] } };
      }
      return rows[uid];
    };

    const sheetById = new Map<string, any>();
    (timesheets?.sheets ?? []).forEach((s: any) => sheetById.set(s.id, s));
    (timesheets?.entries ?? []).forEach((e: any) => {
      const s = sheetById.get(e.timesheet_id);
      if (!s) return;
      const r = ensure(s.user_id);
      const h = Number(e.hours) || 0;
      const exp = e.expense_cents || 0;
      if (e.work_type === "specialist") {
        const amt = Math.round(h * SPECIALIST_RATE_CENTS);
        r.hourly_cents += amt; r.specialist_hours += h;
        r.breakdown.hourly_lines.push({ deliverable: e.deliverable, type: "specialist", hours: h, rate_cents: SPECIALIST_RATE_CENTS, amount_cents: amt });
      } else if (e.work_type === "project") {
        const amt = e.rate_amount_cents || 0;
        r.flat_cents += amt; r.flat_hours += h;
        r.breakdown.flat_lines.push({ deliverable: e.deliverable, amount_cents: amt });
      } else if (e.work_type === "reimbursement") {
        // expense-only
      } else {
        const amt = Math.round(h * (e.rate_amount_cents || 0));
        r.hourly_cents += amt; r.hourly_hours += h;
        r.breakdown.hourly_lines.push({ deliverable: e.deliverable, type: "hourly", hours: h, rate_cents: e.rate_amount_cents, amount_cents: amt });
      }
      if (exp > 0) {
        r.expense_cents += exp;
        r.breakdown.expense_lines.push({ deliverable: e.deliverable, amount_cents: exp });
      }
    });

    (allocations ?? []).forEach((a: any) => {
      const collected = (collectedByProject ?? {})[a.project_id] ?? 0;
      if (collected <= 0) return;
      const amt = Math.round((collected * Number(a.share_pct || 0)) / 100);
      if (amt === 0) return;
      const r = ensure(a.user_id);
      r.revshare_cents += amt;
      const proj = projectMap?.get(a.project_id);
      r.breakdown.revshare_lines.push({
        project_id: a.project_id, project_title: proj?.title || "Project",
        share_pct: Number(a.share_pct), collected_cents: collected, amount_cents: amt, role_label: a.role_label,
      });
    });

    Object.values(rows).forEach((r) => { r.earnings_cents = r.hourly_cents + r.flat_cents + r.revshare_cents; });

    // Add vacation-only rows for former employees who have no hours in this period.
    Object.keys(vacationOnly).forEach((uid) => {
      if (rows[uid]) return;
      rows[uid] = {
        user_id: uid, hourly_cents: 0, flat_cents: 0, expense_cents: 0, revshare_cents: 0,
        earnings_cents: 0, specialist_hours: 0, hourly_hours: 0, flat_hours: 0,
        breakdown: { hourly_lines: [], flat_lines: [], expense_lines: [], revshare_lines: [], vacation_only: true },
      };
    });
    const teamIds = preview ? previewPeople.map((person) => person.id) : (teamMemberIds ?? []);
    const formerIds = (formerEmployees ?? []).map((person: any) => person.id);
    // Community contractors stay hidden. Former employees on vacation instalments stay payable.
    return filterPayrollRunPeople(Object.values(rows), teamIds, formerIds);
  }, [timesheets, allocations, collectedByProject, projectMap, vacationOnly, teamMemberIds, formerEmployees, preview]);

  const userIds = rawRows.map((r) => r.user_id);

  const { data: payrollProfiles } = useQuery({
    queryKey: ["payroll_profiles_for_run", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("payroll_profiles").select("*").in("user_id", userIds);
      const m = new Map<string, any>();
      (data ?? []).forEach((p: any) => m.set(p.user_id, p));
      return m;
    },
  });

  const { data: profiles } = useQuery({
    queryKey: ["payroll_display_profiles", userIds.join(",")],
    enabled: userIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id, display_name, alias, email, job_title, employment_status, ended_at").in("id", userIds);
      const m = new Map<string, any>();
      for (const p of data ?? []) {
        const pay = await (supabase as any).rpc("profile_pay", { p_user: p.id });
        const row = Array.isArray(pay.data) ? pay.data[0] : pay.data;
        m.set(p.id, { ...p, hourly_rate_cents: row?.hourly_rate_cents ?? 0, payment_method: row?.payment_method ?? null });
      }
      return m;
    },
  });

  // ---- Apply deductions ---------------------------------------------------
  const computed = useMemo(() => {
    if (!taxConfig) return [];
    const ytdByUser = new Map<string, YTD & { fed_tax_cents: number; prov_tax_cents: number; net_cents: number; vacation_cents: number }>();
    const priorSorted = [...(priorStubs ?? [])].sort((a: any, b: any) => String(a.created_at).localeCompare(String(b.created_at)));
    priorSorted.forEach((s: any) => {
      const cur = ytdByUser.get(s.user_id) ?? { ...EMPTY_YTD, fed_tax_cents: 0, prov_tax_cents: 0, net_cents: 0, vacation_cents: 0 };
      const nonperiodic = s.breakdown?.vacation_only ? (s.vacation_cents ?? 0) : (s.vacation_payout_cents ?? 0);
      const periodicPay = Math.max(0, (s.gross_cents ?? 0) - nonperiodic);
      cur.gross_cents += s.gross_cents ?? 0;
      cur.vacation_cents += s.vacation_cents ?? 0;
      cur.cpp_cents += s.cpp_cents ?? 0;
      cur.cpp2_cents += s.cpp2_cents ?? 0;
      cur.ei_cents += s.ei_cents ?? 0;
      cur.pensionable_cents += s.gross_cents ?? 0;
      cur.fed_tax_cents += s.fed_tax_cents ?? 0;
      cur.prov_tax_cents += s.prov_tax_cents ?? 0;
      cur.net_cents += s.net_cents ?? 0;
      // Prior cheques carry their own reimbursement and employer amounts, even when older YTD blobs omitted them.
      (cur as any).expense_cents = ((cur as any).expense_cents || 0) + (s.expense_cents ?? 0);
      (cur as any).employer_cpp_cents = ((cur as any).employer_cpp_cents || 0) + (s.employer_cpp_cents ?? 0);
      (cur as any).employer_ei_cents = ((cur as any).employer_ei_cents || 0) + (s.employer_ei_cents ?? 0);
      // Track T4127 B1 and the most recent regular pay for later non-periodic tax.
      cur.b1_cents = (cur.b1_cents ?? 0) + nonperiodic;
      if (periodicPay > 0) cur.last_periodic_cents = periodicPay;
      if (nonperiodic > 0 && (s.gross_cents ?? 0) > 0) {
        const baseShare = (taxConfig.cpp.base_rate ?? 0.0495) / (taxConfig.cpp.rate || 1);
        const enhanced = (s.cpp_cents ?? 0) * (1 - Math.min(1, baseShare)) + (s.cpp2_cents ?? 0);
        cur.f5b_ytd_cents = (cur.f5b_ytd_cents ?? 0) + enhanced * (nonperiodic / s.gross_cents);
      }
      ytdByUser.set(s.user_id, cur);
    });

    return rawRows
      .map((r) => {
        const stored = payrollProfiles?.get(r.user_id);
        const profile: PayrollProfile = {
          ...DEFAULT_PROFILE,
          ...(stored ?? {}),
          vacation_pay_pct: Number(stored?.vacation_pay_pct ?? DEFAULT_PROFILE.vacation_pay_pct),
        };
        const ytd = ytdByUser.get(r.user_id) ?? { ...EMPTY_YTD, fed_tax_cents: 0, prov_tax_cents: 0, net_cents: 0, vacation_cents: 0 };
        const accruing = profile.worker_type === "employee" && profile.vacation_pay_mode === "accrued";
        const openingVacation = Math.max(0, Number(stored?.opening_vacation_balance_cents) || 0);
        const priorVacation = Math.max(0, (vacationBalances?.get(r.user_id) ?? 0) + openingVacation);
        const vacationOnlyPay = !!r.breakdown?.vacation_only;
        const vacationOnlyCents = vacationOnlyPay ? Math.max(0, toCents(vacationOnly[r.user_id] || "0")) : 0;
        const accruedNow = accruing && !vacationOnlyPay ? Math.round((r.earnings_cents * (Number(profile.vacation_pay_pct) || 0)) / 100) : 0;
        const available = priorVacation + accruedNow;
        // Vacation-only pays the entered instalment. If an accrued balance is on file, do not pay more than that balance.
        const payout = vacationOnlyPay
          ? (available > 0 ? Math.min(available, vacationOnlyCents) : vacationOnlyCents)
          : accruing ? Math.min(available, Math.max(0, toCents(payouts[r.user_id] || "0"))) : 0;
        const calc = calcPayroll({
          earnings_cents: r.earnings_cents,
          expense_cents: r.expense_cents,
          vacation_payout_cents: vacationOnlyPay ? 0 : payout,
          vacation_only_cents: vacationOnlyPay ? payout : 0,
          profile, ytd, config: taxConfig,
        });
        const balanceRecorded = priorVacation > 0 || accruedNow > 0;
        const ytdAfter = {
          vacation_balance_cents: balanceRecorded ? Math.max(0, available - (vacationOnlyPay || accruing ? payout : 0)) : undefined,
          vacation_balance_recorded: balanceRecorded,
          opening_vacation_balance_cents: openingVacation,
          b1_cents: (ytd.b1_cents ?? 0) + (vacationOnlyPay || accruing ? calc.vacation_cents : 0),
          last_periodic_cents: calc.earnings_cents > 0 ? calc.earnings_cents : (ytd.last_periodic_cents ?? 0),
          vacation_cents: ((ytd as any).vacation_cents || 0) + calc.vacation_cents,
          gross_cents: ytd.gross_cents + calc.gross_cents,
          cpp_cents: ytd.cpp_cents + calc.cpp_cents,
          cpp2_cents: ytd.cpp2_cents + calc.cpp2_cents,
          ei_cents: ytd.ei_cents + calc.ei_cents,
          fed_tax_cents: ytd.fed_tax_cents + calc.fed_tax_cents,
          prov_tax_cents: ytd.prov_tax_cents + calc.prov_tax_cents,
          net_cents: ytd.net_cents + calc.net_cents,
          // Keep reimbursements and employer costs on the stub so later YTD columns are not guessed from this cheque.
          expense_cents: (Number((ytd as any).expense_cents) || 0) + calc.expense_cents,
          employer_cpp_cents: (Number((ytd as any).employer_cpp_cents) || 0) + calc.employer_cpp_cents,
          employer_ei_cents: (Number((ytd as any).employer_ei_cents) || 0) + calc.employer_ei_cents,
        };
        return {
          ...r,
          ...calc,
          profile,
          configured: !!stored,
          ytd: ytdAfter,
          accruing,
          vacation_available_cents: available,
          vacation_payout_cents: payout,
          vacation_only: vacationOnlyPay,
          breakdown: {
            ...r.breakdown,
            vacation_only: vacationOnlyPay || undefined,
            vacation_pay_pct: Number(profile.vacation_pay_pct) || 0,
            nonperiodic_tax_cents: calc.nonperiodic_tax_cents,
            nonperiodic_tax_method: calc.nonperiodic_tax_method,
            vacation_balance_recorded: balanceRecorded,
            opening_vacation_balance_cents: openingVacation,
          },
        };
      })
      .sort((a, b) => b.net_cents - a.net_cents);
  }, [rawRows, payrollProfiles, priorStubs, taxConfig, vacationBalances, payouts, vacationOnly]);

  const stubByUser = new Map<string, any>();
  (stubs ?? []).forEach((s: any) => stubByUser.set(s.user_id, s));

  const generateStubs = useMutation({
    mutationFn: async () => {
      if (computed.length === 0) return;
      if (unconfigured.length > 0) {
        throw new Error("Complete Payroll setup for every person in this run before generating pay stubs.");
      }
      if (quebec.length > 0) throw new Error(QC_WARNING);
      const ids = computed.map((r) => r.user_id);
      await supabase.from("pay_stubs").delete().eq("timesheet_period_id", periodId).is("paid_at", null).in("user_id", ids);
      const inserts = computed
        .filter((r) => { const ex = stubByUser.get(r.user_id); return !ex || !ex.paid_at; })
        .map((r) => ({
          user_id: r.user_id,
          timesheet_period_id: periodId,
          hourly_cents: r.hourly_cents,
          flat_cents: r.flat_cents,
          revshare_cents: r.revshare_cents,
          expense_cents: r.expense_cents,
          gross_cents: r.gross_cents,
          vacation_cents: r.vacation_cents,
          vacation_accrued_cents: r.vacation_accrued_cents,
          vacation_payout_cents: r.vacation_payout_cents,
          cpp_cents: r.cpp_cents,
          cpp2_cents: r.cpp2_cents,
          ei_cents: r.ei_cents,
          fed_tax_cents: r.fed_tax_cents,
          prov_tax_cents: r.prov_tax_cents,
          deductions_cents: r.deductions_cents,
          net_cents: r.net_cents,
          employer_cpp_cents: r.employer_cpp_cents,
          employer_ei_cents: r.employer_ei_cents,
          worker_type: r.profile.worker_type,
          province: r.profile.province,
          pay_frequency: r.profile.pay_frequency,
          ytd: r.ytd,
          gross_amount: r.gross_cents / 100,
          net_amount: r.net_cents / 100,
          breakdown: {
            ...r.breakdown,
            vacation_only: r.vacation_only || undefined,
            vacation_pay_pct: Number(r.profile.vacation_pay_pct) || 0,
            nonperiodic_tax_cents: r.nonperiodic_tax_cents,
            nonperiodic_tax_method: r.nonperiodic_tax_method,
            vacation_balance_recorded: r.breakdown?.vacation_balance_recorded,
            hourly_rate_cents: profiles?.get(r.user_id)?.hourly_rate_cents ?? null,
            job_title: profiles?.get(r.user_id)?.job_title ?? null,
          },
        }));
      if (inserts.length === 0) return;
      const { error } = await (supabase as any).from("pay_stubs").insert(inserts);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Pay stubs generated" });
      qc.invalidateQueries({ queryKey: ["pay_stubs_for_period", periodId] });
      qc.invalidateQueries({ queryKey: ["pay_stubs_ytd", taxYear, periodId] });
      qc.invalidateQueries({ queryKey: ["remittance_report"] });
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const sum = (k: keyof (typeof computed)[number]) => computed.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const grandGross = sum("gross_cents");
  const grandNet = sum("net_cents");
  const grandDed = sum("deductions_cents");
  const employerCost = grandGross + sum("employer_cpp_cents") + sum("employer_ei_cents") + sum("expense_cents");
  const unconfigured = computed.filter((r) => !r.configured);
  const employees = computed.filter((r) => r.profile.worker_type === "employee");
  const quebec = employees.filter((r) => !isProvinceSupported(r.profile.province));
  const approximate = employees.filter((r) => taxConfig?.provincial[r.profile.province]?.approximate);

  if (!preview && (teamMemberIds === undefined || formerEmployees === undefined)) {
    return <p className="text-sm text-muted-foreground">Loading current team members.</p>;
  }

  if (preview) {
    // Sample run uses invented team members only. Community contractor rows stay hidden.
    return (
      <div className="space-y-3">
        <p className="text-sm rounded-md border border-border bg-card px-3 py-2">Sample payroll run. Community accounts with no team role are hidden. Nothing here is saved.</p>
        {previewPeople.map((person) => (
          <div key={person.id} className="border border-border rounded-lg bg-card px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium">{person.display_name}</div>
              <div className="text-xs text-muted-foreground">{person.email}</div>
            </div>
            <div className="text-sm font-semibold tabular-nums">{formatCents(person.hourly_rate_cents * 10)}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="bg-[#231F20] text-white px-5 py-4 flex items-end justify-between flex-wrap gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] opacity-80">Payroll run · {taxYear} tables</div>
            <div className="text-xl md:text-2xl font-bold tracking-tight">{period.label}</div>
            <div className="text-xs opacity-80 mt-0.5">Pay date {formatDate(period.pay_date)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wider opacity-80">Net payout</div>
            <div className="text-2xl font-bold tabular-nums">{formatCents(grandNet)}</div>
            <div className="text-[11px] opacity-80 mt-0.5 tabular-nums">
              Gross {formatCents(grandGross)} · Deductions {formatCents(grandDed)} · Employer cost {formatCents(employerCost)}
            </div>
          </div>
        </div>
        <div className="px-5 py-3 border-t border-border flex items-center justify-between flex-wrap gap-3 bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Includes <strong>approved</strong> timesheets + revenue share from payments collected {formatDate(period.start_date)} → {formatDate(period.end_date)}.
          </div>
          <Button size="sm" onClick={() => generateStubs.mutate()} disabled={generateStubs.isPending || computed.length === 0 || unconfigured.length > 0 || quebec.length > 0}>
            {generateStubs.isPending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Generate / refresh pay stubs
          </Button>
        </div>
      </div>

      {!loadingTax && !taxConfig && (
        <Notice tone="warn">No tax tables found for {taxYear}. Deductions cannot be calculated until the year's rates are added.</Notice>
      )}
      {unconfigured.length > 0 && (
        <Notice tone="warn">
           {unconfigured.length} {unconfigured.length === 1 ? "person needs" : "people need"} payroll setup before stubs can be generated.
           Set status, province and TD1 details in the <strong>Payroll setup</strong> tab.
        </Notice>
      )}

      {quebec.length > 0 && (
        <Notice tone="warn">{QC_WARNING} Change the province in <strong>Payroll setup</strong> or pay {quebec.length === 1 ? "this person" : "these people"} outside this run.</Notice>
      )}
      {approximate.length > 0 && (
        <Notice tone="warn">
          Alberta and British Columbia use the {taxYear} CRA brackets and basic amounts, but province-specific credits are not included. Check those amounts in the CRA payroll calculator before paying.
        </Notice>
      )}

      <VacationOnlyPanel
        people={formerEmployees ?? []}
        alreadyInRun={new Set(rawRows.filter((r) => !r.breakdown?.vacation_only).map((r) => r.user_id))}
        amounts={vacationOnly}
        pick={vacationOnlyPick}
        onPick={setVacationOnlyPick}
        onAdd={() => {
          if (!vacationOnlyPick) return;
          setVacationOnly((cur) => ({ ...cur, [vacationOnlyPick]: cur[vacationOnlyPick] || "150.00" }));
          setVacationOnlyPick("");
        }}
        onAmount={(id, value) => setVacationOnly((cur) => ({ ...cur, [id]: value }))}
        onRemove={async (id) => {
          setVacationOnly((cur) => { const next = { ...cur }; delete next[id]; return next; });
          const stub = stubByUser.get(id);
          if (stub && !stub.paid_at) await supabase.from("pay_stubs").delete().eq("id", stub.id);
          qc.invalidateQueries({ queryKey: ["pay_stubs_for_period", periodId] });
        }}
      />

      {computed.length === 0 ? (
        <div className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-8 text-center">
          {loadingTax ? "Loading tax tables…" : "Nothing to pay yet. Approve timesheets or record project payments inside this window to populate the run."}
        </div>
      ) : (
        <div className="space-y-3">
          {computed.map((r) => (
            <PayrollRow
              key={r.user_id}
              row={r}
              profile={profiles?.get(r.user_id)}
              stub={stubByUser.get(r.user_id)}
              period={period}
              employer={employer}
              payout={payouts[r.user_id] ?? ""}
              onPayout={(v: string) => setPayouts((cur) => ({ ...cur, [r.user_id]: v }))}
              onChanged={() => qc.invalidateQueries({ queryKey: ["pay_stubs_for_period", periodId] })}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Admin control: pay a former employee vacation only, with no hours and no change to the end date. */
function VacationOnlyPanel({ people, alreadyInRun, amounts, pick, onPick, onAdd, onAmount, onRemove }: {
  people: any[]; alreadyInRun: Set<string>; amounts: Record<string, string>; pick: string;
  onPick: (v: string) => void; onAdd: () => void; onAmount: (id: string, v: string) => void; onRemove: (id: string) => void;
}) {
  const available = people.filter((p) => !alreadyInRun.has(p.id) && amounts[p.id] == null);
  const selected = people.filter((p) => amounts[p.id] != null);
  const nameOf = (p: any) => p.display_name || p.alias || p.email || "Former employee";
  return (
    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
      <div>
        <div className="text-sm font-medium">Vacation pay only</div>
        <p className="text-xs text-muted-foreground mt-0.5">
          Pay a former employee a vacation instalment after employment ended. This records the payment and a pay stub. It does not add hours or change the termination date.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Select value={pick || undefined} onValueChange={onPick}>
          <SelectTrigger className="h-8 w-64 text-xs" aria-label="Former employee"><SelectValue placeholder="Choose a former employee" /></SelectTrigger>
          <SelectContent>
            {available.length === 0 ? <SelectItem value="none" disabled>No former employees ready</SelectItem> : available.map((p) => (
              <SelectItem key={p.id} value={p.id}>{nameOf(p)}{p.ended_at ? ` · ended ${formatDate(p.ended_at)}` : ""}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" onClick={onAdd} disabled={!pick}>Add vacation pay</Button>
      </div>
      {selected.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center gap-2 text-xs">
          <span className="min-w-[160px] font-medium">{nameOf(p)}</span>
          <Input aria-label={`Vacation pay for ${nameOf(p)}`} inputMode="decimal" className="h-8 w-28 text-right text-xs" value={amounts[p.id]} onChange={(e) => onAmount(p.id, e.target.value)} />
          <span className="text-muted-foreground">vacation pay this period</span>
          <Button size="sm" variant="ghost" onClick={() => onRemove(p.id)}>Remove</Button>
        </div>
      ))}
    </div>
  );
}

function Notice({ tone, children }: any) {
  return (
    <div className={cn("flex items-start gap-2 rounded-lg border px-4 py-3 text-xs",
      tone === "warn" ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200" : "border-border bg-muted/20 text-muted-foreground")}>
      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

function PayrollRow({ row, profile, stub, period, employer, payout, onPayout, onChanged }: any) {
  const [open, setOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payForm, setPayForm] = useState({
    method: profile?.payment_method || "e-transfer",
    reference: "",
    paid_at: new Date().toISOString().slice(0, 10),
  });

  const name = profile?.display_name || profile?.alias || profile?.email || "Team member";

  const markPaid = useMutation({
    mutationFn: async () => {
      if (!stub) throw new Error("Generate stubs first");
      const { error } = await supabase.from("pay_stubs").update({
        paid_at: new Date(payForm.paid_at).toISOString(),
        paid_method: payForm.method,
        paid_reference: payForm.reference || null,
      }).eq("id", stub.id);
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: "Marked as paid" }); setPaying(false); onChanged(); },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const unmarkPaid = useMutation({
    mutationFn: async () => {
      if (!stub) return;
      const { error } = await supabase.from("pay_stubs").update({ paid_at: null, paid_method: null, paid_reference: null }).eq("id", stub.id);
      if (error) throw error;
    },
    onSuccess: () => onChanged(),
  });

  const paid = !!stub?.paid_at;
  const stale = stub && (stub.gross_cents !== row.gross_cents || stub.net_cents !== row.net_cents || (stub.vacation_accrued_cents ?? 0) !== row.vacation_accrued_cents);
  const isEmployee = row.profile.worker_type === "employee";

  return (
    <div className={cn("border rounded-lg bg-card overflow-hidden", paid ? "border-emerald-500/40" : "border-border")}>
      <button onClick={() => setOpen((o) => !o)} className="w-full px-4 py-3 flex items-center gap-4 flex-wrap hover:bg-accent/20 text-left">
        <div className="flex-1 min-w-[180px]">
          <div className="font-medium text-sm flex items-center gap-2">
            {name}
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-border text-muted-foreground">
              {row.vacation_only ? "Vacation pay only" : isEmployee ? `Employee · ${row.profile.province}` : "Contractor"}
            </span>
          </div>
          <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>Gross {formatCents(row.gross_cents)}</span>
            <span>·</span><span>Deductions {formatCents(row.deductions_cents)}</span>
            {row.expense_cents > 0 && (<><span>·</span><span>Expenses {formatCents(row.expense_cents)}</span></>)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Net pay</div>
          <div className="font-bold tabular-nums">{formatCents(row.net_cents)}</div>
        </div>
        <div className="flex items-center gap-2">
          {paid ? (
            <span className="text-[11px] px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold uppercase tracking-wider">
              Paid {formatDate(stub.paid_at)}
            </span>
          ) : stub ? (
            <span className={cn("text-[11px] px-2 py-1 rounded-full border font-semibold uppercase tracking-wider",
              stale ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" : "bg-muted text-muted-foreground border-border")}>
              {stale ? "Stub stale" : "Stub ready"}
            </span>
          ) : (
            <span className="text-[11px] px-2 py-1 rounded-full bg-muted text-muted-foreground border border-border font-semibold uppercase tracking-wider">No stub</span>
          )}
        </div>
      </button>

      {open && (
        <div className="border-t border-border bg-muted/10 px-4 py-3 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              {row.breakdown.hourly_lines.length > 0 && (
                <Detail title="Hourly">
                  {row.breakdown.hourly_lines.map((l: any, i: number) => (
                    <Line key={i} left={<>{l.deliverable || "—"} <span className="text-muted-foreground">({l.type}, {l.hours}h × {formatCents(l.rate_cents)})</span></>} amount={l.amount_cents} />
                  ))}
                </Detail>
              )}
              {row.breakdown.flat_lines.length > 0 && (
                <Detail title="Flat fees">
                  {row.breakdown.flat_lines.map((l: any, i: number) => <Line key={i} left={l.deliverable || "—"} amount={l.amount_cents} />)}
                </Detail>
              )}
              {row.breakdown.revshare_lines.length > 0 && (
                <Detail title="Revenue share">
                  {row.breakdown.revshare_lines.map((l: any, i: number) => (
                    <Line key={i} amount={l.amount_cents} left={<>{l.project_title}<span className="text-muted-foreground"> — {l.share_pct}% of {formatCents(l.collected_cents)} collected{l.role_label ? ` · ${l.role_label}` : ""}</span></>} />
                  ))}
                </Detail>
              )}
              {row.breakdown.expense_lines.length > 0 && (
                <Detail title="Expense reimbursements (non-taxable)">
                  {row.breakdown.expense_lines.map((l: any, i: number) => <Line key={i} left={l.deliverable || "—"} amount={l.amount_cents} />)}
                </Detail>
              )}
            </div>

            <div className="space-y-3">
              <Detail title="Statement of earnings">
                <Line left="Earnings" amount={row.earnings_cents} />
                {row.vacation_cents > 0 && <Line left={row.vacation_only ? "Vacation pay (instalment, no hours)" : row.accruing ? "Vacation pay (accrued balance paid out)" : `Vacation pay (${row.profile.vacation_pay_pct}%)`} amount={row.vacation_cents} />}
                <Line left={<strong>Gross pay</strong>} amount={row.gross_cents} bold />
                {isEmployee ? (
                  <>
                    <Line left="CPP" amount={-row.cpp_cents} />
                    {row.cpp2_cents > 0 && <Line left="CPP2" amount={-row.cpp2_cents} />}
                    <Line left="Employment Insurance" amount={-row.ei_cents} />
                    <Line left="Federal tax" amount={-row.fed_tax_cents} />
                    <Line left="Provincial tax" amount={-row.prov_tax_cents} />
                  </>
                ) : (
                  <div className="text-xs text-muted-foreground italic py-1">Contractor — no source deductions.</div>
                )}
                {row.expense_cents > 0 && <Line left="Expense reimbursement" amount={row.expense_cents} />}
                <Line left={<strong>Net pay</strong>} amount={row.net_cents} bold />
              </Detail>
              {row.accruing && (
                <Detail title="Vacation (accrued — not paid or taxed until paid out)">
                  <Line left={`Accrued this period (${row.profile.vacation_pay_pct}%)`} amount={row.vacation_accrued_cents} />
                  <Line left="Accrued vacation balance after this pay" amount={row.ytd.vacation_balance_cents} bold />
                  {!paid && (
                    <label className="flex items-center justify-between gap-3 pt-2 text-xs">
                      <span>Pay out accrued vacation ($) <span className="text-muted-foreground">up to {formatCents(row.vacation_available_cents)}</span></span>
                      <Input aria-label="Pay out accrued vacation" inputMode="decimal" className="h-8 w-28 text-right text-xs" placeholder="0.00" value={payout} onChange={(e) => onPayout(e.target.value)} />
                    </label>
                  )}
                </Detail>
              )}
              {isEmployee && (
                <div className="text-[11px] text-muted-foreground">
                  Employer remittance: CPP {formatCents(row.employer_cpp_cents)} + EI {formatCents(row.employer_ei_cents)}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border flex-wrap">
            <Button
              size="sm" variant="outline"
              disabled={!stub}
              onClick={() => downloadPayStub({
                stub,
                person: {
                  name,
                  email: profile?.email,
                  job_title: profile?.job_title,
                  hourly_rate_cents: profile?.hourly_rate_cents,
                  employment_status: profile?.employment_status,
                },
                period,
                employer,
              })}
            >
              <Download size={14} /> {isEmployee ? "PDF stub" : "PDF payment statement"}
            </Button>
            {paid ? (
              <>
                <span className="text-xs text-muted-foreground">{stub.paid_method}{stub.paid_reference ? ` · ${stub.paid_reference}` : ""}</span>
                <Button size="sm" variant="ghost" onClick={() => unmarkPaid.mutate()}>Undo paid</Button>
              </>
            ) : !stub ? (
              <span className="text-xs text-muted-foreground italic">Click "Generate / refresh pay stubs" above to create this stub.</span>
            ) : !paying ? (
              <Button size="sm" onClick={() => setPaying(true)}><Wallet size={14} /> Mark paid</Button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <Select value={payForm.method} onValueChange={(v) => setPayForm({ ...payForm, method: v })}>
                  <SelectTrigger className="h-8 w-36 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="e-transfer">E-Transfer</SelectItem>
                    <SelectItem value="ach">ACH</SelectItem>
                    <SelectItem value="wire">Wire</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <Input type="date" className="h-8 w-36 text-xs" value={payForm.paid_at} onChange={(e) => setPayForm({ ...payForm, paid_at: e.target.value })} />
                <Input placeholder="Ref / confirmation #" className="h-8 w-44 text-xs" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} />
                <Button size="sm" variant="ghost" onClick={() => setPaying(false)}>Cancel</Button>
                <Button size="sm" onClick={() => markPaid.mutate()} disabled={markPaid.isPending}><Check size={14} /> Confirm</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Line({ left, amount, bold }: { left: React.ReactNode; amount: number; bold?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 text-xs", bold && "font-semibold border-t border-border pt-1 mt-1")}>
      <span className="truncate">{left}</span>
      <span className="tabular-nums">{amount < 0 ? `(${formatCents(Math.abs(amount))})` : formatCents(amount)}</span>
    </div>
  );
}

function Detail({ title, children }: any) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 flex items-center gap-1">
        <DollarSign size={10} />{title}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}
