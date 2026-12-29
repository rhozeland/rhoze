// Each huddle teammate gets a calm priority board. The address bar still remembers ?person=.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { useSearchParam } from "../lib/searchTab";
import { toast } from "@/hooks/use-toast";
import { Check, MoreHorizontal, Plus } from "lucide-react";
import HuddleRecap from "../components/HuddleRecap";
import HuddleRosterEditor from "../components/HuddleRosterEditor";
import "../components/priority-matrix.css";
import {
  QUADRANTS,
  belongsTo,
  byDue,
  dueLabel,
  flagsFor,
  huddleDateLabel,
  originLabel,
  personName,
  quadrantOf,
  type MatrixPerson,
  type MatrixTask,
  type QuadKey,
} from "../lib/priorityMatrix";
import { PREVIEW_ME, previewHuddle, previewPeople, previewTasks } from "../lib/matrixPreview";

type ReleaseOpt = { id: string; title: string | null };
type HuddleHead = { id: string; title: string; held_at: string; decisions: string | null; notes: string | null; notes_url: string | null };

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [personParam, setPersonParam] = useSearchParam("person", "");
  const [previewParam] = useSearchParam("preview", "");
  // Preview fixtures stay in the browser. They never write to the database.
  const preview = import.meta.env.DEV && previewParam === "1";
  const [previewBoard, setPreviewBoard] = useState(previewTasks);
  const [huddleOpen, setHuddleOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [draft, setDraft] = useState({ title: "", quadrant: "do" as QuadKey, due: "", releaseId: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [overQuad, setOverQuad] = useState<QuadKey | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; title: string } | null>(null);
  const drag = useRef<{ id: string; title: string; startX: number; startY: number; active: boolean } | null>(null);

  const { data: rosterRows } = useQuery({
    queryKey: ["huddle-roster"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("huddle_roster").select("user_id, sort_order, active").eq("active", true).order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
  });

  const rosterIds = (rosterRows ?? []).map((row) => row.user_id);

  const { data: people } = useQuery({
    queryKey: ["huddle-roster-people", rosterIds.join(",")],
    enabled: !preview && rosterIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, email, department").in("id", rosterIds);
      if (error) throw error;
      return (data ?? []) as MatrixPerson[];
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["priority-tasks"],
    enabled: !preview,
    queryFn: async () => {
      // Load finished cards too, so completed work stays on the board.
      const { data, error } = await supabase.from("tasks").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MatrixTask[];
    },
  });

  const { data: releases } = useQuery({
    queryKey: ["priority-releases"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("releases").select("id, title").eq("kind", "client").order("updated_at", { ascending: false }).limit(80);
      if (error) throw error;
      return (data ?? []) as ReleaseOpt[];
    },
  });

  const { data: latestHuddle } = useQuery({
    queryKey: ["latest-huddle"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("huddles")
        .select("id, title, held_at, decisions, notes, notes_url")
        .order("held_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as HuddleHead | null;
    },
  });

  const roster = preview ? previewPeople : (people ?? []).slice().sort((a, b) => rosterIds.indexOf(a.id) - rosterIds.indexOf(b.id));
  const allTasks = preview ? previewBoard : (tasks ?? []);
  const huddle = preview ? previewHuddle : latestHuddle;
  const me = preview ? PREVIEW_ME : (user?.id ?? "");
  const others = roster.filter((person) => person.id !== me);
  const sharedCount = allTasks.filter((task) => task.scope === "team" && !task.done).length;
  const selected = personParam === "shared" ? "shared" : (personParam || me);
  const known = selected === "shared" || selected === me || roster.some((person) => person.id === selected);
  const activeId = known ? selected : me;
  const canEdit = preview || isAdmin || activeId === me || activeId === "shared";

  const visible = useMemo(() => {
    const mine = activeId === "shared" ? allTasks.filter((task) => task.scope === "team") : allTasks.filter((task) => belongsTo(task, activeId));
    return mine.sort(byDue);
  }, [allTasks, activeId]);
  const openTasks = visible.filter((task) => !task.done);
  const doneTasks = visible.filter((task) => task.done);

  const countFor = (id: string) => allTasks.filter((task) => belongsTo(task, id) && !task.done).length;
  const nameOf = (id: string) => personName(roster.find((person) => person.id === id));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["priority-tasks"] });
    qc.invalidateQueries({ queryKey: ["latest-huddle"] });
    qc.invalidateQueries({ queryKey: ["huddle-roster"] });
  };

  const save = async (id: string, patch: Partial<MatrixTask>, notify = false) => {
    if (preview) {
      // Keep sample cards movable in the browser. Nothing is written to the database.
      setPreviewBoard((list) => list.map((task) => (task.id === id ? { ...task, ...patch } : task)));
      return;
    }
    const { error } = await supabase.from("tasks").update(patch).eq("id", id);
    if (error) {
      toast({ title: "Couldn't save", description: error.message, variant: "destructive" });
      return;
    }
    if (notify) {
      try { await supabase.functions.invoke("notify-task-completed", { body: { taskId: id } }); } catch { /* the task is still done */ }
    }
    refresh();
  };

  const moveTask = (id: string, key: QuadKey) => {
    const next = flagsFor(key);
    save(id, next);
  };

  const addTask = async () => {
    if (!draft.title.trim() || !me || activeId === "") return;
    if (preview) {
      const quad = flagsFor(draft.quadrant);
      setPreviewBoard((list) => [...list, {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        urgent: quad.urgent,
        important: quad.important,
        done: false,
        due_date: draft.due || null,
        assigned_to: activeId === "shared" ? null : activeId,
        assigned_by: null,
        scope: activeId === "shared" ? "team" : "personal",
        department: null,
        release_id: draft.releaseId || null,
        owner_id: activeId === "shared" ? me : activeId,
        created_at: new Date().toISOString(),
      }]);
      setDraft({ title: "", quadrant: draft.quadrant, due: "", releaseId: "" });
      return;
    }
    const quad = flagsFor(draft.quadrant);
    const shared = activeId === "shared";
    const owner = shared ? me : activeId;
    const row = {
      title: draft.title.trim(),
      urgent: quad.urgent,
      important: quad.important,
      due_date: draft.due || null,
      release_id: draft.releaseId || null,
      scope: shared ? "team" : "personal",
      owner_id: owner,
      department: shared ? (roster.find((person) => person.id === me)?.department ?? null) : null,
      assigned_to: shared ? null : owner,
      assigned_by: !shared && owner !== me ? me : null,
    };
    const { error } = await supabase.from("tasks").insert(row);
    if (error) {
      toast({ title: "Couldn't add that task", description: error.message, variant: "destructive" });
      return;
    }
    setDraft({ title: "", quadrant: draft.quadrant, due: "", releaseId: "" });
    refresh();
  };

  const quadFromPoint = (x: number, y: number): QuadKey | null => {
    const node = document.elementFromPoint(x, y)?.closest("[data-quad]") as HTMLElement | null;
    const key = node?.dataset.quad;
    return key === "do" || key === "schedule" || key === "delegate" || key === "backlog" ? key : null;
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>, task: MatrixTask) => {
    if (!canEdit || task.done) return;
    if ((event.target as HTMLElement).closest("button, input, select, a")) return;
    drag.current = { id: task.id, title: task.title, startX: event.clientX, startY: event.clientY, active: false };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    const dist = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
    if (!state.active && dist < 8) return;
    state.active = true;
    event.preventDefault();
    setDraggingId(state.id);
    setGhost({ x: event.clientX, y: event.clientY, title: state.title });
    setOverQuad(quadFromPoint(event.clientX, event.clientY));
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    drag.current = null;
    setGhost(null);
    setDraggingId(null);
    const target = quadFromPoint(event.clientX, event.clientY);
    setOverQuad(null);
    if (state?.active && target) moveTask(state.id, target);
  };

  const onCardKey = (event: KeyboardEvent<HTMLElement>, task: MatrixTask) => {
    if (!canEdit) return;
    const map: Record<string, QuadKey> = { "1": "do", "2": "schedule", "3": "delegate", "4": "backlog" };
    if (map[event.key]) {
      event.preventDefault();
      moveTask(task.id, map[event.key]);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setEditing((id) => (id === task.id ? null : task.id));
    }
  };

  useEffect(() => {
    const stop = () => {
      drag.current = null;
      setGhost(null);
      setDraggingId(null);
      setOverQuad(null);
    };
    window.addEventListener("pointercancel", stop);
    return () => window.removeEventListener("pointercancel", stop);
  }, []);

  return (
    <div className="pm">
      <header className="pm-head">
        <div>
          <p className="pm-kicker">Rhozeland team</p>
          <h1 className="pm-title">Priority matrix</h1>
          <p className="pm-lead">One board per person. Drag a card, or press 1 to 4 while it is focused.</p>
        </div>
        <div className="pm-actions">
          {isAdmin && !preview && (
            <button type="button" className="pm-btn pm-btn-ghost" onClick={() => setRosterOpen(true)}>Edit roster</button>
          )}
          {(isAdmin || preview) && (
            <button type="button" className="pm-btn" onClick={() => setHuddleOpen(true)}>Huddle recap</button>
          )}
        </div>
      </header>

      {preview && <p className="pm-preview-note">Preview board with sample items. Nothing here is saved.</p>}

      {huddle && (
        <section className="pm-huddle" aria-label="Latest huddle">
          <p className="pm-kicker">Latest huddle</p>
          <h2>{huddleDateLabel(huddle.held_at)}</h2>
          <p>{huddle.decisions || huddle.notes || "No decisions recorded yet."}</p>
          {huddle.notes_url && (
            <p><a href={huddle.notes_url} target="_blank" rel="noreferrer">Open the huddle notes</a></p>
          )}
        </section>
      )}

      <div className="pm-tabs" role="tablist" aria-label="Huddle boards">
        <button type="button" role="tab" aria-selected={activeId === me} className="pm-tab" onClick={() => setPersonParam(me)}>
          Me {countFor(me) ? <span className="pm-count">{countFor(me)}</span> : null}
        </button>
        {others.map((person) => (
          <button key={person.id} type="button" role="tab" aria-selected={activeId === person.id} className="pm-tab" onClick={() => setPersonParam(person.id)}>
            {personName(person)} {countFor(person.id) ? <span className="pm-count">{countFor(person.id)}</span> : null}
          </button>
        ))}
        {(sharedCount > 0 || activeId === "shared") && (
          <button type="button" role="tab" aria-selected={activeId === "shared"} className="pm-tab" onClick={() => setPersonParam("shared")}>
            Shared {sharedCount ? <span className="pm-count">{sharedCount}</span> : null}
          </button>
        )}
      </div>

      <p className="pm-board-label">{activeId === "shared" ? "Shared board" : activeId === me ? "Your board" : `${nameOf(activeId)}'s board`}</p>

      {canEdit && (
        <form
          className="pm-add"
          onSubmit={(e) => { e.preventDefault(); addTask(); }}
        >
          <input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder={activeId === me || activeId === "shared" ? "Add a task" : `Add a task for ${nameOf(activeId)}`}
            aria-label="Task title"
          />
          <select aria-label="Quadrant" value={draft.quadrant} onChange={(e) => setDraft({ ...draft, quadrant: e.target.value as QuadKey })}>
            {QUADRANTS.map((quad) => <option key={quad.key} value={quad.key}>{quad.label}</option>)}
          </select>
          <input aria-label="Due date" type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          <button type="submit" className="pm-btn"><Plus size={14} /> Add</button>
        </form>
      )}

      <div className="pm-grid">
        {QUADRANTS.map((quad) => {
          const cards = openTasks.filter((task) => quadrantOf(task) === quad.key);
          return (
            <section
              key={quad.key}
              data-quad={quad.key}
              className={`pm-quad${overQuad === quad.key ? " is-over" : ""}`}
            >
              <div className="pm-quad-head">
                <div>
                  <h2>{quad.label}</h2>
                  <p>{quad.subtitle}</p>
                </div>
                <span>{cards.length}</span>
              </div>
              <div className="pm-stack">
                {cards.length === 0 && <p className="pm-empty">Nothing here yet.</p>}
                {cards.map((task) => (
                  <article
                    key={task.id}
                    className={`pm-card${draggingId === task.id ? " is-dragging" : ""}`}
                    tabIndex={0}
                    aria-label={`${task.title}. Press 1 for Do, 2 for Schedule, 3 for Delegate, 4 for Backlog.`}
                    onPointerDown={(event) => onPointerDown(event, task)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onKeyDown={(event) => onCardKey(event, task)}
                  >
                    <button
                      type="button"
                      className="pm-check"
                      aria-label={`Complete ${task.title}`}
                      onClick={() => save(task.id, { done: true, completed_at: new Date().toISOString() }, !!task.assigned_by)}
                    >
                      <Check size={14} />
                    </button>
                    <div>
                      <p className="pm-card-title">{task.title}</p>
                      <div className="pm-meta">
                        {dueLabel(task.due_date) && <span className="pm-pill">Due {dueLabel(task.due_date)}</span>}
                        {originLabel(task.huddle_origin) && (
                          <span className={`pm-pill${task.huddle_origin === "new" ? " pm-pill-new" : ""}`}>{originLabel(task.huddle_origin)}</span>
                        )}
                      </div>
                    </div>
                    {canEdit && (
                      <button type="button" className="pm-icon" aria-label={`Edit ${task.title}`} onClick={() => setEditing((id) => (id === task.id ? null : task.id))}>
                        <MoreHorizontal size={14} />
                      </button>
                    )}
                    {editing === task.id && canEdit && (
                      <div className="pm-edit">
                        <input
                          aria-label="Edit title"
                          defaultValue={task.title}
                          onBlur={(e) => {
                            const title = e.target.value.trim();
                            if (title && title !== task.title) save(task.id, { title });
                          }}
                        />
                        <input
                          aria-label="Edit due date"
                          type="date"
                          value={task.due_date ?? ""}
                          onChange={(e) => save(task.id, { due_date: e.target.value || null })}
                        />
                        <select
                          aria-label="Move to quadrant"
                          value={quadrantOf(task)}
                          onChange={(e) => moveTask(task.id, e.target.value as QuadKey)}
                        >
                          {QUADRANTS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                        </select>
                        <select
                          aria-label="Project"
                          value={task.release_id ?? ""}
                          onChange={(e) => save(task.id, { release_id: e.target.value || null })}
                        >
                          <option value="">No project</option>
                          {(preview ? [] : (releases ?? [])).map((release) => <option key={release.id} value={release.id}>{release.title || "Untitled"}</option>)}
                        </select>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="pm-done" aria-label="Completed">
        <h2>Completed</h2>
        {doneTasks.length === 0 && <p className="pm-empty">Finished work will stay here, with undo.</p>}
        {doneTasks.map((task) => (
          <div key={task.id} className="pm-done-row">
            <p>{task.title}</p>
            {canEdit && (
              <button type="button" className="pm-btn pm-btn-ghost" onClick={() => save(task.id, { done: false, completed_at: null })}>
                Undo
              </button>
            )}
          </div>
        ))}
      </section>

      {ghost && <div className="pm-ghost" style={{ left: ghost.x + 12, top: ghost.y + 12 }}>{ghost.title}</div>}

      <HuddleRecap
        open={huddleOpen}
        onOpenChange={setHuddleOpen}
        people={roster}
        releases={preview ? [] : (releases ?? [])}
        preview={preview}
        latestHuddleId={huddle?.id ?? null}
      />
      {isAdmin && !preview && (
        <HuddleRosterEditor open={rosterOpen} onOpenChange={setRosterOpen} roster={roster} />
      )}
    </div>
  );
}
