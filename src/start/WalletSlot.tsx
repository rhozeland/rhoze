// Shows a linked external wallet. Site-made custodial wallets stay hidden.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Coins, Copy, KeyRound, Loader2 } from "lucide-react";
import { linkWalletWithProof } from "@/lib/walletProof";
import type { Session } from "@supabase/supabase-js";

type Wallet = { pubkey: string; is_custodial: boolean };

export default function WalletSlot({ session }: { session: Session | null }) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) { setWallet(null); setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      // Read the public view only. Custodial rows stay off this screen.
      const { data: existing } = await supabase
        .from("user_wallet_pubkeys")
        .select("pubkey,is_custodial")
        .eq("user_id", session.user.id)
        .maybeSingle();
      if (cancelled) return;
      if (existing && !existing.is_custodial) {
        setWallet({ pubkey: existing.pubkey, is_custodial: false });
      } else {
        setWallet(null);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  const short = (w: string) => `${w.slice(0, 4)}…${w.slice(-4)}`;
  const copy = () => {
    if (!wallet) return;
    navigator.clipboard.writeText(wallet.pubkey);
    toast({ title: "Address copied" });
  };

  const submitExternal = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const pubkey = await linkWalletWithProof(session.user.id);
      setWallet({ pubkey, is_custodial: false }); setReplacing(false);
      toast({ title: "Wallet linked", description: "Ownership verified by signature." });
    } catch (e) {
      toast({ title: "Couldn't link wallet", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  if (!session) return null;
  if (loading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-2 text-xs text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking your wallet…
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <Coins className="w-3 h-3" />
            {wallet ? "External wallet" : "No wallet linked"}
          </div>
          <div className="mt-1 font-mono text-sm truncate">{wallet ? short(wallet.pubkey) : "Link your own wallet if you want holder access."}</div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            Rhoze points stay on your account. They are not stored in a wallet.
          </div>
        </div>
        <div className="flex flex-col gap-1 shrink-0">
          {wallet && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={copy}>
              <Copy className="w-3 h-3 mr-1" /> Copy
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setReplacing((r) => !r)}>
            <KeyRound className="w-3 h-3 mr-1" /> {replacing ? "Cancel" : wallet ? "Use my own" : "Link wallet"}
          </Button>
        </div>
      </div>
      {replacing && (
        <div className="mt-3 flex gap-2">
          <p className="text-[11px] text-muted-foreground flex-1">Sign a free message in Phantom or Solflare to prove it's yours.</p>
          <Button size="sm" onClick={submitExternal} disabled={busy}>
            {busy ? "…" : "Connect & sign"}
          </Button>
        </div>
      )}
    </div>
  );
}
