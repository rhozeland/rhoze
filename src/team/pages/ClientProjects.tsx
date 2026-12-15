// Team view of client projects: estimate link, deposit status, and the Square invoice button.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ClientProjects() {
  const [ref, setRef] = useState("");
  const [cents, setCents] = useState("");
  const [summary, setSummary] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const { data, refetch } = useQuery({
    queryKey: ["rz-client-projects"],
    queryFn: async () => {
      const db = supabase as any;
      const { data: rows } = await db.from("releases").select("id,title,client_status,kind,creator_email,updated_at").eq("kind", "client").order("updated_at", { ascending: false });
      const ids = (rows || []).map((r) => r.id);
      const { data: invoices } = ids.length ? await db.from("rz_invoices").select("id,release_id,kind,status,amount_cents,public_url").in("release_id", ids) : { data: [] };
      return { rows: rows || [], invoices: (invoices || []) as { id: string; release_id: string; kind: string; status: string; amount_cents: number; public_url: string | null }[] };
    },
  });

  const paste = async (id: string) => {
    setNote("");
    const { error } = await supabase.rpc("rz_paste_estimate" as never, { p_release: id, p_ref: ref, p_total_cents: Math.round(Number(cents) || 0), p_summary: summary } as never);
    setNote(error ? "The estimate did not save." : "Estimate saved.");
    refetch();
  };

  const invoice = async (id: string, email: string | null) => {
    setNote("");
    const { data: res, error } = await supabase.functions.invoke("square-create-invoice", { body: { release_id: id, kind: "deposit", amount_cents: Math.round(Number(cents) || 0), title: "Project deposit", email } });
    setNote(error || !res?.public_url ? "Square did not create the invoice. Check the location and the amount." : "Invoice sent.");
    refetch();
  };

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="text-2xl font-medium mb-2">Client projects</h1>
      <p className="text-muted-foreground mb-4">Paste the Square estimate link, then send the deposit invoice. Estimates are created in Square. This page only records them.</p>
      <div className="flex flex-wrap gap-2 mb-4">
        <Input placeholder="Square estimate link" value={ref} onChange={(e) => setRef(e.target.value)} />
        <Input placeholder="Amount in cents" value={cents} onChange={(e) => setCents(e.target.value)} />
        <Input placeholder="Scope summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      {note && <p>{note}</p>}
      <ul className="divide-y">
        {(data?.rows || []).map((r) => (
          <li key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <b>{r.title || "Untitled"}</b>
              <div className="text-sm text-muted-foreground">{r.client_status} · {(data?.invoices || []).filter((i) => i.release_id === r.id).map((i) => `${i.kind} ${i.status}`).join(", ") || "no invoice"}</div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setActive(r.id); paste(r.id); }}>Save estimate</Button>
              <Button onClick={() => invoice(r.id, r.creator_email)}>Send deposit invoice</Button>
            </div>
          </li>
        ))}
      </ul>
      {active === null && !(data?.rows || []).length && <p>No client projects yet.</p>}
    </div>
  );
}
