// $RHOZE rewards card: balance, recent activity, and how-to-earn for public accounts.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import "./rewards.css";
import { Button } from "@/components/ui/button";
import "./pass.css";

const db = supabase as any;

export const REWARD_AMOUNTS = {
  release_published: 500,
  project_like: 25,
  role_application: 100,
  project_payment_per_dollar: 1,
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
  return `${n.toLocaleString("en-US")} $RHOZE`;
}

const KIND_LABEL: Record<string, string> = {
  release_published: "Release published",
  project_like: "Liked a project",
  role_application: "Role application",
  pledge_debit: "Used on a RhozeOS pledge",
};

export function AccountPoints({ userId }: { userId: string }) {
  const [balance, setBalance] = useState<number | null>(null);
  useEffect(() => {
    let off = false;
    db.rpc("my_rewards").then(({ data }: any) => {
      if (off) return;
      const row = Array.isArray(data) ? data[0] : data;
      setBalance(Number(row?.balance ?? 0));
    });
    return () => { off = true; };
  }, [userId]);
  const label = balance === null ? "…" : balance.toLocaleString("en-CA");
  return <p className="rz-pf-meta"><a href="/rewards?tab=balance">{label} points</a>. The same email is your RhozeOS account.</p>;
}

export function rewardEntryLabel(entry: Pick<RewardEntry, "kind" | "reason">): string {
  return entry.reason || KIND_LABEL[entry.kind] || entry.kind;
}

export function RewardsCard({ userId, hideEmpty = false }: { userId: string; hideEmpty?: boolean }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [entries, setEntries] = useState<RewardEntry[]>([]);
  const [err, setErr] = useState(false);
  const [sends, setSends] = useState<{ id: string; amount: number; status: string; tx_signature: string | null; created_at: string }[]>([]);
  const [amt, setAmt] = useState("");
  const [wallet, setWallet] = useState("");
  const [sendMsg, setSendMsg] = useState("");
  const [tick, setTick] = useState(0);
  const [sending,setSending] = useState(false);

  useEffect(() => {
    db.from("rhoze_send_requests").select("id,amount,status,tx_signature,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(10).then(({ data }: any) => setSends(data || []));
  }, [userId, tick]);

  const requestSend = async () => {
    setSendMsg("");
    const n = Number(amt);
    if (!Number.isSafeInteger(n) || n < 1) { setSendMsg("Enter a whole number of $RHOZE to send."); return; }
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet.trim())) { setSendMsg("Enter a valid Solana wallet address."); return; }
    setSending(true);
    const { error } = await db.rpc("request_rhoze_send", { p_amount: n, p_wallet: wallet.trim() });
    setSending(false);
    if (error) { setSendMsg(error.message.includes("insufficient") ? "That's more than your balance." : "Couldn't send the request. Try again."); return; }
    setAmt(""); setSendMsg("Request sent. The team will send your $RHOZE and post the transaction here."); setTick((t) => t + 1);
  };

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
  }, [userId, tick]);

  if (hideEmpty && (balance === null || (balance === 0 && !entries.length && !sends.length))) return null;
  return (
    <section className="rz-pf-sec rz-rewards-card" aria-label="$RHOZE rewards">
      <h2>Rewards balance</h2>
      <div className="rz-rewards-balance">
        <span className="rz-rewards-balance-label">Your balance</span>
        <strong>{err ? "—" : formatRhoze(balance)}</strong>
      </div>

      {(!hideEmpty || entries.length > 0) && <div className="rz-sup-block">
        <h3>Recent activity</h3>
        {err ? (
          <p className="rz-pf-empty">Couldn't load your rewards right now.</p>
        ) : balance === null ? (
          <p className="rz-pf-empty">Loading…</p>
        ) : !entries.length ? (
          <p className="rz-pf-empty">No activity yet. Start earning $RHOZE below.</p>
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
          <li><span>Pay toward your project (per $1)</span><b>+{formatRhoze(REWARD_AMOUNTS.project_payment_per_dollar)}</b></li>
          <li><span>Refer people</span><b>Coming soon</b></li>
        </ul>
      </div>

      <div className="rz-sup-block">
        <h3>Send to my wallet</h3>
        <div className="rz-rewards-wallet-row">
          <input className="rz-in" type="number" min={1} placeholder="Amount" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount of $RHOZE" />
          <input className="rz-in" placeholder="Solana wallet address" value={wallet} onChange={(e) => setWallet(e.target.value)} aria-label="Solana wallet address" />
          <Button type="button" variant="outline" className="rz-btn pri" disabled={sending} onClick={requestSend}>{sending ? "Requesting…" : "Request"}</Button>
        </div>
        {sendMsg && <p className="rz-pf-empty">{sendMsg}</p>}
        {sends.length > 0 && (
          <ul className="rz-rewards-list">
            {sends.map((s) => (
              <li key={s.id}>
                <span>{formatRhoze(s.amount)} · {s.status === "pending" ? "Waiting for team" : s.status === "sent" ? "Sent" : "Declined, returned"}</span>
                {s.tx_signature && <a href={`https://solscan.io/tx/${s.tx_signature}`} target="_blank" rel="noreferrer">View transaction</a>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="rz-rewards-note">Real $RHOZE is sent on Solana by the Rhozeland team after review.</p>
    </section>
  );
}
