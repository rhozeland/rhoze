// Rewards tab: Rhoze points from the member ledger. $RHOZE is not shown here.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import WalletSlot from "./WalletSlot";
import RewardsIntro from "@/create/RewardsIntro";

type Entry = { id: string; amount: number; kind: string; reason: string | null; created_at: string };

export default function TokensPanel({ session }: { session: Session }) {
  const [balance, setBalance] = useState(0);
  const [entries, setEntries] = useState<Entry[]>([]);

  useEffect(() => {
    (async () => {
      // One source of Rhoze points: the same ledger the Rewards page reads.
      const db = supabase as any;
      const { data } = await db.rpc("my_rewards");
      const row = Array.isArray(data) ? data[0] : data;
      setBalance(Number(row?.balance ?? 0));
      setEntries(((row?.entries ?? []) as Entry[]).slice(0, 25));
    })();
  }, [session.user.id]);

  const since = Date.now() - 30 * 864e5;
  const earnedMonth = entries.filter((e) => e.amount > 0 && new Date(e.created_at).getTime() > since)
    .reduce((a, e) => a + e.amount, 0);
  const earnedAll = entries.filter((e) => e.amount > 0).reduce((a, e) => a + e.amount, 0);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="text-[11px] tracking-[0.25em] uppercase text-muted-foreground">Rhoze points</div>
        <p className="mt-1.5 text-sm text-muted-foreground max-w-xl">
          Points for taking part. They have no cash value and cannot be withdrawn.
        </p>
      </section>

      <div className="grid lg:grid-cols-[340px_1fr] gap-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-[11px] tracking-[0.25em] uppercase text-muted-foreground">Current balance</div>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-4xl tabular-nums">{balance.toLocaleString()}</span>
            <span className="text-sm text-muted-foreground mb-1">points</span>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Stat label="Earned this month" value={`+${earnedMonth.toLocaleString()}`} />
          <Stat
            label="Recent earned"
            value={earnedAll.toLocaleString()}
            hint="Earn Rhoze points by publishing, liking, and applying. Paying does not add points."
            link={{ label: "See the leaderboard →", href: "/leaderboard.html" }}
          />
        </div>
      </div>

      <WalletSlot session={session} />

      <RewardsIntro />
    </div>
  );
}

function Stat({ label, value, hint, link }: {
  label: string; value: string; hint?: string; link?: { label: string; href: string };
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 text-2xl tabular-nums">{value}</div>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      {link && (
        <a href={link.href} target="_top" className="mt-1 inline-block text-[11px] text-foreground underline underline-offset-4">
          {link.label}
        </a>
      )}
    </div>
  );
}
