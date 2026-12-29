// Team desk for client work. Move the status, and write the proposal the client reviews.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PIPELINE } from "@/create/portal-model";

const STEPS = PIPELINE.map(([id]) => id);

export default function ClientProjects() {
  const [scope, setScope] = useState("");
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const { data, refetch } = useQuery({
    queryKey: ["rz-client-projects"],
    queryFn: async () => {
      const db = supabase as any;
      const { data: rows } = await db.from("releases").select("id,title,client_status,kind,creator_email,updated_at").eq("kind", "client").order("updated_at", { ascending: false });
      return { rows: rows || [] };
    },
  });

  const move = async (id: string, status: string) => {
    setNote("");
    const { error } = await supabase.rpc("rz_set_client_status" as never, { p_release: id, p_status: status } as never);
    setNote(error ? "That status did not save." : "Status updated.");
    refetch();
  };

  const propose = async (id: string) => {
    setNote("");
    const cents = Math.round(Number(price) * 100);
    const { error } = await supabase.rpc("rz_send_proposal" as never, { p_release: id, p_scope: scope, p_roadmap: [], p_price_cents: Number.isFinite(cents) ? cents : 0 } as never);
    if (!error) await supabase.functions.invoke("square-create-invoice", { body: { release_id: id, amount_cents: Number.isFinite(cents) ? cents : 0, title: scope || "Project invoice" } });
    setNote(error ? "The proposal did not send." : "Proposal sent.");
    refetch();
  };

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="text-2xl font-medium mb-2">Client projects</h1>
      <p className="text-muted-foreground mb-4">Write the scope, the roadmap, and the full price in Canadian dollars. The client accepts it, then pays in full in Square.</p>
      <div className="flex flex-wrap gap-2 mb-4">
        <Input placeholder="Scope" value={scope} onChange={(e) => setScope(e.target.value)} />
        <Input placeholder="Full price in CAD" value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      {note && <p>{note}</p>}
      <ul className="divide-y">
        {(data?.rows || []).map((r: any) => (
          <li key={r.id} className="py-3 grid gap-2">
            <div>
              <b>{r.title || "Untitled"}</b>
              <div className="text-sm text-muted-foreground">{r.client_status}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              {STEPS.map((step) => (
                <Button key={step} variant={r.client_status === step ? "default" : "outline"} onClick={() => move(r.id, step)}>{step.replace(/_/g, " ")}</Button>
              ))}
              <Button onClick={() => propose(r.id)}>Send proposal</Button>
            </div>
          </li>
        ))}
      </ul>
      {!(data?.rows || []).length && <p>No client projects yet.</p>}
    </div>
  );
}
