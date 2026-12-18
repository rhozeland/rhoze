// Each person gets their own priority matrix. The address bar remembers who you're looking at.
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { useSearchParam } from "../lib/searchTab";
import { toast } from "@/hooks/use-toast";
import { Check, Plus } from "lucide-react";
import HuddleRecap from "../components/HuddleRecap";

type Task = {
  id: string;
  owner_id: string;
  title: string;
  urgent: boolean;
  important: boolean;
  done: boolean;
  due_date: string | null;
  assigned_to: string | null;
  assigned_by: string | null;
  scope: string;
  department: "marketing" | "hr" | "development" | "sales" | "operations" | null;
  release_id: string | null;
  created_at: string;
};

type Person = { id: string; display_name: string | null; email: string | null; department: "marketing" | "hr" | "development" | "sales" | "operations" | null };
type ReleaseOpt = { id: string; title: string | null };

const QUADRANTS = [
  { key: "do", label: "Do", subtitle: "Urgent and important", urgent: true, important: true },
  { key: "schedule", label: "Schedule", subtitle: "Important, not urgent", urgent: false, important: true },
  { key: "delegate", label: "Delegate", subtitle: "Urgent, not important", urgent: true, important: false },
  { key: "backlog", label: "Backlog", subtitle: "Neither — park it", urgent: false, important: false },
] as const;

function byDue(a: Task, b: Task) {
  if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date < b.due_date ? -1 : 1;
  if (a.due_date && !b.due_date) return -1;
  if (!a.due_date && b.due_date) return 1;
  return a.created_at < b.created_at ? -1 : 1;
}

function belongsTo(task: Task, personId: string) {
  if (task.scope === "team") return false;
  if (task.assigned_to) return task.assigned_to === personId;
  return task.owner_id === personId;
}

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [personParam, setPersonParam] = useSearchParam("person", "");
  const [huddleOpen, setHuddleOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", quadrant: "do", due: "", releaseId: "" });

  const { data: people } = useQuery({
    queryKey: ["priority-roster"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, email, department")
        .eq("employment_status", "active")
        .order("display_name");
      if (error) throw error;
      return (data ?? []) as Person[];
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["priority-tasks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tasks").select("*").eq("done", false);
      if (error) throw error;
      return (data ?? []) as Task[];
    },
  });

  const { data: releases } = useQuery({
    queryKey: ["priority-releases"],
    queryFn: async () => {
      const { data, error } = await supabase.from("releases").select("id, title").eq("kind", "client").order("updated_at", { ascending: false }).limit(80);
      if (error) throw error;
      return (data ?? []) as ReleaseOpt[];
    },
  });

  const roster = people ?? [];
  const me = user?.id ?? "";
  const others = roster.filter((person) => person.id !== me);
  const sharedCount = (tasks ?? []).filter((task) => task.scope === "team").length;
  const selected = personParam === "shared" ? "shared" : (personParam || me);
  const known = selected === "shared" || selected === me || roster.some((person) => person.id === selected);
  const activeId = known ? selected : me;
  const canEdit = isAdmin || activeId === me || activeId === "shared";

  const visible = useMemo(() => {
    const list = tasks ?? [];
    const mine = activeId === "shared" ? list.filter((task) => task.scope === "team") : list.filter((task) => belongsTo(task, activeId));
    return mine.sort(byDue);
  }, [tasks, activeId]);

  const countFor = (id: string) => (tasks ?? []).filter((task) => belongsTo(task, id)).length;
  const nameOf = (id: string) => roster.find((person) => person.id === id)?.display_name || roster.find((person) => person.id === id)?.email || "Teammate";

  const save = async (id: string, patch: Partial<Task>, notify = false) => {
    const { error } = await supabase.from("tasks").update(patch).eq("id", id);
    if (error) {
      toast({ title: "Couldn't save", description: error.message, variant: "destructive" });
      return;
    }
    if (notify) {
      try { await supabase.functions.invoke("notify-task-completed", { body: { taskId: id } }); } catch { /* the task is still done */ }
    }
    qc.invalidateQueries({ queryKey: ["priority-tasks"] });
  };

  const addTask = async () => {
    if (!draft.title.trim() || !user?.id || activeId === "") return;
    const quad = QUADRANTS.find((item) => item.key === draft.quadrant) ?? QUADRANTS[0];
    const shared = activeId === "shared";
    const owner = shared ? user.id : activeId;
    const row = {
      title: draft.title.trim(),
      urgent: quad.urgent,
      important: quad.important,
      due_date: draft.due || null,
      release_id: draft.releaseId || null,
      scope: shared ? "team" : "personal",
      owner_id: owner,
      department: shared ? (roster.find((person) => person.id === user.id)?.department ?? null) : null,
      assigned_to: shared ? null : owner,
      assigned_by: !shared && owner !== user.id ? user.id : null,
    };
    const { error } = await supabase.from("tasks").insert(row);
    if (error) {
      toast({ title: "Couldn't add that task", description: error.message, variant: "destructive" });
      return;
    }
    setDraft({ title: "", quadrant: draft.quadrant, due: "", releaseId: "" });
    qc.invalidateQueries({ queryKey: ["priority-tasks"] });
  };

  const tabClass = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#231F20] rhoze-gradient text-[#231F20]" : "border-[#231F20]/20 text-[#231F20] dark:border-[#F4F6F7]/25 dark:text-[#F4F6F7]"}`;

  return (
    <div className="space-y-5 text-[#231F20] dark:text-[#F4F6F7]">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Priority matrix</h1>
          <p className="mt-1 text-sm opacity-70">One board per person. The soonest due date sits at the top.</p>
        </div>
        {isAdmin && (
          <button type="button" className="rhoze-gradient rounded-full px-4 py-2 text-sm font-semibold text-[#231F20]" onClick={() => setHuddleOpen(true)}>
            Huddle recap
          </button>
        )}
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button type="button" className={tabClass(activeId === me)} onClick={() => setPersonParam(me)}>
          Me <Count n={countFor(me)} />
        </button>
        {others.map((person) => (
          <button key={person.id} type="button" className={tabClass(activeId === person.id)} onClick={() => setPersonParam(person.id)}>
            {person.display_name || person.email || "Teammate"} <Count n={countFor(person.id)} />
          </button>
        ))}
        {(sharedCount > 0 || activeId === "shared") && (
          <button type="button" className={tabClass(activeId === "shared")} onClick={() => setPersonParam("shared")}>
            Shared <Count n={sharedCount} />
          </button>
        )}
      </div>

      <p className="text-sm font-medium">{activeId === "shared" ? "Shared board" : activeId === me ? "Your board" : `${nameOf(activeId)}'s board`}</p>

      {canEdit && (
        <form
          className="grid gap-2 rounded-lg border border-[#231F20]/15 bg-[#F4F6F7] p-3 sm:grid-cols-[1fr_auto_auto_auto_auto] dark:border-[#F4F6F7]/20 dark:bg-[#231F20]"
          onSubmit={(e) => { e.preventDefault(); addTask(); }}
        >
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder={activeId === me || activeId === "shared" ? "Add a task" : `Add a task for ${nameOf(activeId)}`}
            className="rounded-md border border-[#231F20]/20 bg-white px-3 py-2 text-sm text-[#231F20] dark:border-[#F4F6F7]/25 dark:bg-transparent dark:text-[#F4F6F7]"
          />
          <select value={draft.quadrant} onChange={(e) => setDraft({ ...draft, quadrant: e.target.value })} className="rounded-md border border-[#231F20]/20 bg-white px-2 py-2 text-sm dark:border-[#F4F6F7]/25 dark:bg-[#231F20]">
            {QUADRANTS.map((quad) => <option key={quad.key} value={quad.key}>{quad.label}</option>)}
          </select>
          <input type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} className="rounded-md border border-[#231F20]/20 bg-white px-2 py-2 text-sm dark:border-[#F4F6F7]/25 dark:bg-[#231F20]" />
          <select value={draft.releaseId} onChange={(e) => setDraft({ ...draft, releaseId: e.target.value })} className="rounded-md border border-[#231F20]/20 bg-white px-2 py-2 text-sm dark:border-[#F4F6F7]/25 dark:bg-[#231F20]">
            <option value="">No project</option>
            {(releases ?? []).map((release) => <option key={release.id} value={release.id}>{release.title || "Untitled"}</option>)}
          </select>
          <button type="submit" className="rhoze-gradient inline-flex items-center justify-center gap-1 rounded-md px-3 py-2 text-sm font-semibold text-[#231F20]">
            <Plus size={14} /> Add
          </button>
        </form>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {QUADRANTS.map((quad) => (
          <section
            key={quad.key}
            onDragOver={(e) => { if (canEdit) e.preventDefault(); }}
            onDrop={(e) => {
              const id = e.dataTransfer.getData("text/plain");
              if (id && canEdit) save(id, { urgent: quad.urgent, important: quad.important });
            }}
            className={`min-h-[220px] rounded-lg border border-[#231F20]/15 bg-[#F4F6F7] p-4 dark:border-[#F4F6F7]/20 dark:bg-[#231F20] ${quad.key === "do" ? "rhoze-accent-edge" : ""}`}
          >
            <div className="mb-3 flex items-baseline justify-between">
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wide">{quad.label}</h2>
                <p className="text-xs opacity-70">{quad.subtitle}</p>
              </div>
              <span className="text-xs tabular-nums opacity-70">{visible.filter((task) => task.urgent === quad.urgent && task.important === quad.important).length}</span>
            </div>
            <div className="space-y-2">
              {visible.filter((task) => task.urgent === quad.urgent && task.important === quad.important).map((task) => (
                <article
                  key={task.id}
                  draggable={canEdit}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                  className="rounded-md border border-[#231F20]/15 bg-white p-2.5 text-sm text-[#231F20] dark:border-[#F4F6F7]/20 dark:bg-[#1a1818] dark:text-[#F4F6F7]"
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      aria-label={`Complete ${task.title}`}
                      className="mt-0.5 text-[#231F20] dark:text-white"
                      onClick={() => save(task.id, { done: true }, !!task.assigned_by)}
                    >
                      <Check size={16} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{task.title}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <input
                          type="date"
                          value={task.due_date ?? ""}
                          disabled={!canEdit}
                          onChange={(e) => save(task.id, { due_date: e.target.value || null })}
                          className="rounded border border-[#231F20]/20 bg-transparent px-1 py-0.5 text-xs dark:border-[#F4F6F7]/25"
                        />
                        <select
                          value={QUADRANTS.find((item) => item.urgent === task.urgent && item.important === task.important)?.key}
                          disabled={!canEdit}
                          onChange={(e) => {
                            const next = QUADRANTS.find((item) => item.key === e.target.value);
                            if (next) save(task.id, { urgent: next.urgent, important: next.important });
                          }}
                          className="rounded border border-[#231F20]/20 bg-transparent px-1 py-0.5 text-xs dark:border-[#F4F6F7]/25"
                        >
                          {QUADRANTS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                        </select>
                        <select
                          value={task.release_id ?? ""}
                          disabled={!canEdit}
                          onChange={(e) => save(task.id, { release_id: e.target.value || null })}
                          className="max-w-[10rem] rounded border border-[#231F20]/20 bg-transparent px-1 py-0.5 text-xs dark:border-[#F4F6F7]/25"
                        >
                          <option value="">No project</option>
                          {(releases ?? []).map((release) => <option key={release.id} value={release.id}>{release.title || "Untitled"}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      <HuddleRecap open={huddleOpen} onOpenChange={setHuddleOpen} people={roster} releases={releases ?? []} />
    </div>
  );
}

function Count({ n }: { n: number }) {
  if (!n) return null;
  return <span className="inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-[#231F20] px-1 text-[10px] font-bold"><span className="rhoze-gradient-text">{n}</span></span>;
}
