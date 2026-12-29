import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Sparkles, Save } from "lucide-react";
import { useAuth } from "../lib/auth";
import { previewRewardBalances, previewRewardSettings } from "../lib/rewardsPreview";

const fmt = (n: number) => Number(n).toLocaleString();

export default function Rewards() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  // Sample points stay in the browser. Preview never writes balances or settings.
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");

  const { data: settings } = useQuery({
    queryKey: ["rhoze_settings", preview],
    queryFn: async () => {
      if (preview) return previewRewardSettings;
      const { data, error } = await supabase.from("rhoze_settings").select("*").eq("id", 1).single();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState<any>(null);
  useEffect(() => { if (settings && !form) setForm(settings); }, [settings, form]);

  const saveSettings = useMutation({
    mutationFn: async () => {
      if (preview) return;
      // Same settings row and columns as before. Only the labels on this page changed.
      const { error } = await supabase
        .from("rhoze_settings")
        .update({
          earn_per_dollar: Number(form.earn_per_dollar),
          bonus_first_project: Number(form.bonus_first_project),
          reward_event_attended: Number(form.reward_event_attended),
          reward_referral: Number(form.reward_referral),
          credit_cost_rhoze: Number(form.credit_cost_rhoze),
          max_discount_pct: Number(form.max_discount_pct),
        })
        .eq("id", 1);
      if (error) throw error;
    },
    onSuccess: () => { toast({ title: preview ? "Preview only" : "Settings saved" }); qc.invalidateQueries({ queryKey: ["rhoze_settings"] }); },
    onError: (e: any) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  const { data: leaderboard, isLoading: balancesLoading } = useQuery({
    queryKey: ["rhoze_leaderboard", preview],
    queryFn: async () => {
      if (preview) return previewRewardBalances;
      const { data } = await supabase
        .from("rhoze_balances")
        .select("project_id,balance,lifetime_earned,lifetime_spent")
        .order("lifetime_earned", { ascending: false })
        .limit(20);
      const ids = (data ?? []).map((r: any) => r.project_id);
      if (ids.length === 0) return [];
      const { data: projects } = await supabase
        .from("projects").select("id,title,client_name").in("id", ids);
      const byId = Object.fromEntries((projects ?? []).map((p: any) => [p.id, p]));
      return (data ?? []).map((r: any) => ({ ...r, project: byId[r.project_id] }));
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-2">
        <Sparkles size={18} className="text-fuchsia-500 dark:text-fuchsia-400" />
        <div>
          {/* In-product rewards are Rhoze points. They have no cash value. */}
          <h1 className="text-2xl font-semibold">Rhoze points</h1>
          <p className="text-sm text-muted-foreground">Earning rules and current point balances. Payroll and finance stay on their own screens.</p>
        </div>
      </div>

      {preview && (
        <p className="text-sm rounded-md border border-border bg-card px-3 py-2">
          Sample Rhoze points. Nothing here is saved.
        </p>
      )}

      {/* Settings */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Earning rules</div>
            <div className="text-xs text-muted-foreground">These amounts apply to new earnings and redemptions. They do not change payroll.</div>
          </div>
          {isAdmin && (
            <Button size="sm" onClick={() => saveSettings.mutate()} disabled={!form || saveSettings.isPending}>
              <Save size={14} /> Save
            </Button>
          )}
        </div>
        {form && (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Points earned per $1 spent" value={form.earn_per_dollar} onChange={(v) => setForm({ ...form, earn_per_dollar: v })} disabled={!isAdmin} hint="Default 10. Added when an invoice is paid." />
            <Field label="First-project bonus" value={form.bonus_first_project} onChange={(v) => setForm({ ...form, bonus_first_project: v })} disabled={!isAdmin} hint="One-time, on first paid payment per project." />
            <Field label="Event attended reward" value={form.reward_event_attended} onChange={(v) => setForm({ ...form, reward_event_attended: v })} disabled={!isAdmin} hint="Awarded from a project page." />
            <Field label="Referral reward" value={form.reward_referral} onChange={(v) => setForm({ ...form, reward_referral: v })} disabled={!isAdmin} hint="When a client brings in a new paying client." />
            <Field label="Points per 1 credit" value={form.credit_cost_rhoze} onChange={(v) => setForm({ ...form, credit_cost_rhoze: v })} disabled={!isAdmin} hint="How many points convert to one session credit." />
            <Field label="Max discount %" value={form.max_discount_pct} onChange={(v) => setForm({ ...form, max_discount_pct: v })} disabled={!isAdmin} hint="Cap on how much of an invoice points can cover." />
          </div>
        )}
      </section>

      {/* Leaderboard */}
      <section className="space-y-3">
        <div className="text-sm font-semibold">Top balances</div>
        <div className="rounded-lg border border-border bg-card divide-y divide-border">
          {balancesLoading ? (
            // Do not flash "No balances yet" while the leaderboard is still loading.
            <div className="p-4 text-sm text-muted-foreground">Loading balances…</div>
          ) : (leaderboard ?? []).length === 0 && (
            <div className="p-4 text-sm text-muted-foreground">No balances yet. They will show up after the first paid project.</div>
          )}
          {(leaderboard ?? []).map((r: any) => (
            <Link key={r.project_id} to={preview ? `/projects/${r.project_id}?preview=1` : `/projects/${r.project_id}`} className="flex items-center justify-between gap-3 p-3 text-sm hover:bg-accent/40">
              <div className="min-w-0">
                <div className="font-medium truncate">{r.project?.title ?? "Project"}</div>
                <div className="text-xs text-muted-foreground truncate">
                  {r.project?.client_name ?? "No client name"}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-medium tabular-nums">{fmt(r.balance)} <span className="text-xs text-muted-foreground">Rhoze points</span></div>
                <div className="text-[11px] text-muted-foreground tabular-nums">earned {fmt(r.lifetime_earned)} · spent {fmt(r.lifetime_spent)}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange, hint, disabled }: { label: string; value: any; onChange: (v: string) => void; hint?: string; disabled?: boolean }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input type="number" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}
