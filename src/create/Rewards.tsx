// Rhoze points card: balance, recent activity, and how-to-earn for public accounts.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import "./rewards.css";
import "./pass.css";

const db = supabase as any;

export const REWARD_AMOUNTS = {
  release_published: 500,
  project_like: 25,
  role_application: 100,
} as const;

export type RewardEntry = {
  id: string;
  kind: string;
  amount: number;
  ref_id: string | null;
  reason: string | null;
  created_at: string;
};

export function formatRhoze(amount: number | null | undefined): string {
  const n = Number(amount ?? 0);
  // Rewards are Rhoze points. $RHOZE is only the on-chain token.
  return `${n.toLocaleString("en-US")} points`;
}

const KIND_LABEL: Record<string, string> = {
  release_published: "Release published",
  project_like: "Liked a project",
  role_application: "Role application",
  project_payment: "Paid toward a project",
  complete_project: "Completed a project",
  send_request: "Send request recorded",
  send_refund: "Send request closed. Points returned",
};

export function rewardEntryLabel(entry: Pick<RewardEntry, "kind" | "reason">): string {
  return entry.reason || KIND_LABEL[entry.kind] || entry.kind;
}

export function RewardsCard({ userId, hideEmpty = false }: { userId: string; hideEmpty?: boolean }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [entries, setEntries] = useState<RewardEntry[]>([]);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let off = false;
    db.rpc("my_rewards").then(({ data, error }: any) => {
      if (off) return;
      if (error || !data) { setErr(true); return; }
      const row = Array.isArray(data) ? data[0] : data;
      setBalance(Number(row?.balance ?? 0));
      setEntries((row?.entries ?? []) as RewardEntry[]);
    });
    return () => { off = true; };
  }, [userId]);

  if (hideEmpty && (balance === null || (balance === 0 && !entries.length))) return null;
  return (
    <section className="rz-pf-sec rz-rewards-card" aria-label="Rhoze points">
      <h2>Rhoze points</h2>
      <div className="rz-rewards-balance">
        <span className="rz-rewards-balance-label">Your balance</span>
        <strong>{err ? "..." : formatRhoze(balance)}</strong>
      </div>

      {(!hideEmpty || entries.length > 0) && <div className="rz-sup-block">
        <h3>Recent activity</h3>
        {err ? (
          <p className="rz-pf-empty">Couldn't load your rewards right now.</p>
        ) : balance === null ? (
          <p className="rz-pf-empty">Loading…</p>
        ) : !entries.length ? (
          <p className="rz-pf-empty">No activity yet. Start earning Rhoze points below.</p>
        ) : (
          <ul className="rz-rewards-list">
            {entries.map((e) => (
              <li key={e.id}>
                <span>{rewardEntryLabel(e)}</span>
                <b>{e.amount < 0 ? "−" : "+"}{formatRhoze(Math.abs(e.amount))}</b>
              </li>
            ))}
          </ul>
        )}
      </div>}

      <div className="rz-sup-block">
        <h3>How to earn</h3>
        <ul className="rz-rewards-list rz-rewards-earn">
          <li><span>Publish a project</span><b>+{formatRhoze(REWARD_AMOUNTS.release_published)}</b></li>
          <li><span>Like a project</span><b>+{formatRhoze(REWARD_AMOUNTS.project_like)}</b></li>
          <li><span>Apply to collaborate on a project</span><b>+{formatRhoze(REWARD_AMOUNTS.role_application)}</b></li>
          <li><span>Refer people</span><b>Coming soon</b></li>
        </ul>
        <p className="rz-pf-empty">Rhoze points have no cash value and cannot be withdrawn.</p>
      </div>
    </section>
  );
}
