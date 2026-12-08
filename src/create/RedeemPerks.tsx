// Redeem: perk cards, a confirm sheet and a success state. Reads the real rewards balance; the perks themselves are
// labelled samples until redemption is live for public accounts, and confirming never takes points.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Gift, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SAMPLE_PERKS, canRedeem, redeemBlocker, type Perk } from "./redeem";

const pts = (n: number) => n.toLocaleString("en-US");

export default function RedeemPerks({ userId }: { userId: string | null | undefined }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [perk, setPerk] = useState<Perk | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!userId) { setBalance(null); return; }
    let on = true;
    (supabase as any).rpc("my_rewards").then(({ data }: any) => { const row = Array.isArray(data) ? data[0] : data; if (on) setBalance(Number(row?.balance ?? 0)); });
    return () => { on = false; };
  }, [userId]);
  const close = () => { setPerk(null); setDone(false); };

  return (
    <section className="rz-rw-block" aria-labelledby="rz-rw-redeem">
      <div className="rz-rw-redeem-head">
        <h2 id="rz-rw-redeem" className="rz-rw-h"><Gift size={20} aria-hidden /> Redeem</h2>
        {userId && <span className="rz-stat"><strong>{balance === null ? "…" : pts(balance)}</strong><small>your points</small></span>}
      </div>
      <p className="rz-rw-sample"><b>Sample perks.</b> Redeeming isn't live yet. These show how it will work, and trying one takes no points.</p>
      <ul className="rz-rw-cards">
        {SAMPLE_PERKS.map((p) => {
          const why = redeemBlocker(balance, p, !!userId);
          return (
            <li key={p.id} className="rz-rw-item rz-rw-perk">
              <span className="rz-rw-tag">Sample</span>
              <b>{p.name}</b>
              <p>{p.description}</p>
              <span className="rz-stat"><strong>{pts(p.cost)}</strong><small>points</small></span>
              <span className="rz-rw-redeem-btn" data-tip={why || undefined} tabIndex={why ? 0 : undefined} aria-label={why ? `Redeem ${p.name}. ${why}` : undefined}>
                <Button className="rz-btn pri" disabled={!canRedeem(balance, p)} onClick={() => setPerk(p)}>Redeem</Button>
              </span>
            </li>
          );
        })}
      </ul>

      {perk && createPortal(
        <div className="rz-modal rz-dist-modal" onClick={close}>
          <div className="rz-dist-sheet rz-rw-sheet" role="dialog" aria-modal="true" aria-label={done ? "Perk redeemed" : `Redeem ${perk.name}`} onClick={(e) => e.stopPropagation()}>
            <i className="rz-dist-handle" aria-hidden="true" />
            <header><span className="rz-rw-tag">Sample</span><Button variant="ghost" size="icon" aria-label="Close" onClick={close}><X size={20} /></Button></header>
            {!done ? <div className="rz-dist-step" key="confirm">
              <h3>Redeem {perk.name}?</h3>
              <p className="rz-rw-sheet-copy">{perk.description}</p>
              <dl className="rz-rw-sum">
                <div><dt>Cost</dt><dd>{pts(perk.cost)} points</dd></div>
                <div><dt>Your points</dt><dd>{pts(balance ?? 0)}</dd></div>
                <div><dt>After redeeming</dt><dd>{pts((balance ?? 0) - perk.cost)}</dd></div>
              </dl>
            </div> : <div className="rz-dist-step" key="done" role="status">
              <div className="rz-tile rz-dist-done"><Check size={24} /></div>
              <h3>{perk.name} is yours</h3>
              <p className="rz-rw-sheet-copy">This was a sample run, so no points were taken and nothing was booked. When redeeming goes live, the Rhozeland team will confirm each perk by message.</p>
            </div>}
            <footer>
              {!done ? <><Button variant="outline" className="rz-btn" onClick={close}>Cancel</Button><Button className="rz-btn pri" onClick={() => setDone(true)}>Confirm</Button></>
                : <Button className="rz-btn pri" onClick={close}>Done</Button>}
            </footer>
          </div>
        </div>,
        document.querySelector(".rz-flow") || document.body
      )}
    </section>
  );
}
