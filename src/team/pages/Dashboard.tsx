// Each huddle teammate gets a priority board. The address bar still remembers ?person=.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { useSearchParam } from "../lib/searchTab";
import { toast } from "@/hooks/use-toast";
import { MoreHorizontal, Plus } from "lucide-react";
import HuddleRecap from "../components/HuddleRecap";
import HuddleRosterEditor from "../components/HuddleRosterEditor";
import HuddleInsights from "../components/HuddleInsights";
import TimesheetHuddleNotes from "../components/TimesheetHuddleNotes";
import TodayBoard from "../components/TodayBoard";
import PersonAvatar from "../components/PersonAvatar";
import "../components/priority-matrix.css";
import {
  QUADRANTS,
  belongsTo,
  byDue,
  dueLabel,
  firstName,
  flagsFor,
  onCoreBoard,
  originLabel,
  personName,
  quadrantOf,
  type MatrixPerson,
  type MatrixTask,
  type QuadKey,
} from "../lib/priorityMatrix";
import { PREVIEW_ME, previewHistory, previewHuddle, previewObjectives, previewPeople, previewTasks } from "../lib/matrixPreview";
import type { TeamObjective } from "../lib/priorityMatrix";

type ReleaseOpt = { id: string; title: string | null };
type HuddleHead = {
  id: string;
  title: string;
  held_at: string;
  decisions: string | null;
  decision_items?: unknown;
  notes: string | null;
  notes_url: string | null;
  summary?: string | null;
  analysis?: unknown;
  group_key?: string | null;
  rqa_standard?: number | null;
};

export default function Dashboard({ home = false }: { home?: boolean }) {
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [personParam, setPersonParam] = useSearchParam("person", "");
  const [previewParam] = useSearchParam("preview", "");
  // Preview fixtures stay in the browser. They never write to the database.
  const preview = import.meta.env.DEV && previewParam === "1";
  const [previewBoard, setPreviewBoard] = useState(previewTasks);
  const [huddleOpen, setHuddleOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // Long quadrants stay short until someone asks for the rest.
  const [openQuads, setOpenQuads] = useState<Partial<Record<QuadKey, boolean>>>({});
  const [draft, setDraft] = useState({ title: "", detail: "", quadrant: "do" as QuadKey, due: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [overQuad, setOverQuad] = useState<QuadKey | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; title: string } | null>(null);
  const drag = useRef<{ id: string; title: string; startX: number; startY: number; active: boolean } | null>(null);

  const { data: rosterRows } = useQuery({
    queryKey: ["huddle-roster"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("huddle_roster").select("user_id, sort_order, active, group_key").eq("active", true).eq("group_key", "team").order("sort_order");
      if (error) throw error;
      return data ?? [];
    },
  });

  const rosterIds = (rosterRows ?? []).map((row) => row.user_id);

  const { data: developerRoster } = useQuery({
    queryKey: ["huddle-roster-developers"],
    enabled: !preview && isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("huddle_roster").select("user_id, group_key").eq("active", true).eq("group_key", "developers");
      if (error) throw error;
      // Filter again in case a mock or older query ignores group_key.
      return (data ?? []).filter((row) => row.group_key === "developers");
    },
  });

  const { data: people } = useQuery({
    queryKey: ["huddle-roster-people", rosterIds.join(",")],
    enabled: !preview && rosterIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name, email, department, avatar_url").in("id", rosterIds);
      if (error) throw error;
      return (data ?? []) as MatrixPerson[];
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["priority-tasks"],
    enabled: !preview,
    queryFn: async () => {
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
        .select("id, title, held_at, decisions, decision_items, notes, notes_url, summary, analysis, group_key, rqa_standard")
        .eq("group_key", "team")
        .order("held_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as HuddleHead | null;
    },
  });

  const { data: historyRows } = useQuery({
    queryKey: ["huddle-history"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("huddles")
        .select("id, title, held_at, decisions, decision_items, notes, notes_url, summary, analysis, group_key, rqa_standard")
        .eq("group_key", "team")
        .order("held_at", { ascending: false })
        .limit(12);
      if (error) throw error;
      return (data ?? []) as HuddleHead[];
    },
  });

  const { data: objectiveRows } = useQuery({
    queryKey: ["huddle-objectives"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("huddle_objectives").select("id, key, title, detail, owner_id, sort_order, is_leading, active").eq("active", true).eq("group_key", "team").order("sort_order");
      if (error) throw error;
      return (data ?? []) as TeamObjective[];
    },
  });

  const roster = preview ? previewPeople : (people ?? []).slice().sort((a, b) => rosterIds.indexOf(a.id) - rosterIds.indexOf(b.id));
  const objectives = preview ? previewObjectives : (objectiveRows ?? []);
  const allTasks = (preview ? previewBoard : (tasks ?? [])).filter(onCoreBoard);
  const history = preview ? previewHistory : (historyRows ?? []);
  const huddle = preview
    ? (previewHistory.find((row) => row.id === historyId) ?? previewHuddle)
    : (history.find((row) => row.id === historyId) ?? latestHuddle);
  const developerItems = (preview ? previewBoard : (tasks ?? [])).filter((task) => task.huddle_group === "developers").length;
  const developerMembers = preview ? 0 : (developerRoster ?? []).length;
  const me = preview ? PREVIEW_ME : (user?.id ?? "");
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
  const totalForBoard = visible.length;
  const doneCount = doneTasks.length;

  const countFor = (id: string) => allTasks.filter((task) => belongsTo(task, id) && !task.done).length;
  const nameOf = (id: string) => personName(roster.find((person) => person.id === id));
  const tabPeople = roster.some((person) => person.id === me) ? roster : [{ id: me, display_name: "You", email: null, department: null }, ...roster];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["priority-tasks"] });
    qc.invalidateQueries({ queryKey: ["latest-huddle"] });
    qc.invalidateQueries({ queryKey: ["huddle-roster"] });
  };

  const save = async (id: string, patch: Partial<MatrixTask>, notify = false) => {
    if (preview) {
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

  const moveTask = (id: string, key: QuadKey) => save(id, { ...flagsFor(key), quadrant_manual: true });

  const addTask = async () => {
    if (!draft.title.trim() || !me || activeId === "") return;
    const quad = flagsFor(draft.quadrant);
    if (preview) {
      setPreviewBoard((list) => [...list, {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        detail: draft.detail.trim() || null,
        urgent: quad.urgent,
        important: quad.important,
        done: false,
        due_date: draft.due || null,
        assigned_to: activeId === "shared" ? null : activeId,
        assigned_by: null,
        scope: activeId === "shared" ? "team" : "personal",
        department: null,
        release_id: null,
        owner_id: activeId === "shared" ? me : activeId,
        created_at: new Date().toISOString(),
      }]);
      setDraft({ title: "", detail: "", quadrant: draft.quadrant, due: "" });
      setAddOpen(false);
      return;
    }
    const shared = activeId === "shared";
    const owner = shared ? me : activeId;
    const { error } = await supabase.from("tasks").insert({
      title: draft.title.trim(),
      detail: draft.detail.trim() || null,
      urgent: quad.urgent,
      important: quad.important,
      due_date: draft.due || null,
      scope: shared ? "team" : "personal",
      owner_id: owner,
      department: shared ? (roster.find((person) => person.id === me)?.department ?? null) : null,
      assigned_to: shared ? null : owner,
      assigned_by: !shared && owner !== me ? me : null,
    });
    if (error) {
      toast({ title: "Couldn't add that task", description: error.message, variant: "destructive" });
      return;
    }
    setDraft({ title: "", detail: "", quadrant: draft.quadrant, due: "" });
    setAddOpen(false);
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

  useEffect(() => {
    setOpenQuads({});
  }, [activeId]);

  return (
    <div className="pm">
      <header className="pm-head">
        <div>
          <p className="pm-kicker">Rhozeland team</p>
          <h1 className="pm-title">{home ? "Today" : "Team Huddle"}</h1>
          <p className="pm-lead pm-lead-pointer">{home ? "Your tasks, goals, and timesheet for today." : "One board per person. Grab a card to move it, or press 1 to 4."}</p>
          <p className="pm-lead pm-lead-touch">{home ? "Your tasks, goals, and timesheet for today." : "One board per person. Grab a card to move it."}</p>
        </div>
        <div className="pm-actions">
          {isAdmin && !preview && (
            <button type="button" className="pm-btn pm-btn-ghost" onClick={() => setRosterOpen(true)}>Edit roster</button>
          )}
          {!home && <button type="button" className="pm-btn" onClick={() => setRecapOpen((open) => !open)}>
            {recapOpen ? "Hide recap" : "Huddle recap"}
          </button>}
          {isAdmin && !preview && (
            <button type="button" className="pm-btn pm-btn-ghost" onClick={() => setHuddleOpen(true)}>Save huddle</button>
          )}
        </div>
      </header>

      {preview && <p className="pm-preview-note">Preview board with sample tasks. Nothing here is saved.</p>}
      <TodayBoard
        name={preview ? "Alex" : firstName(roster.find((person) => person.id === me))}
        tasks={allTasks.filter((task) => belongsTo(task, me))}
        goals={objectives}
        timesheetLabel={preview ? "Sample timesheet is still a draft." : "Open Time to see this period."}
        updates={preview ? ["Timesheet feedback is ready for the next huddle."] : []}
        preview={preview}
      />
      {home && (
        <p className="text-sm text-muted-foreground">
          The huddle board lives on its own page. <a className="underline" href={preview ? "#/huddle?preview=1" : "#/huddle"}>Open the huddle board</a>
        </p>
      )}
      {!home && <>
      {/* Last timesheet review can ride into this huddle without copying the whole sheet. */}
      <TimesheetHuddleNotes preview={preview} userId={activeId === "shared" ? me : activeId} />

      <HuddleInsights
        part="top"
        huddle={huddle ?? null}
        history={history}
        roster={roster}
        tasks={allTasks}
        activeId={activeId === "shared" ? me : activeId}
        isAdmin={preview || isAdmin}
        recapOpen={recapOpen}
        onOpenHistory={setHistoryId}
        onCloseRecap={() => setRecapOpen(false)}
        objectives={objectives}
      />

      <div className="pm-tabs" role="tablist" aria-label="Huddle boards">
        {tabPeople.map((person) => (
          <button key={person.id} type="button" role="tab" aria-selected={activeId === person.id} className="pm-tab" onClick={() => setPersonParam(person.id)}>
            <PersonAvatar name={person.display_name} src={person.avatar_url} size={18} />
            {firstName(person)} <span className="pm-count">{countFor(person.id)}</span>
          </button>
        ))}
        {(sharedCount > 0 || activeId === "shared") && (
          <button type="button" role="tab" aria-selected={activeId === "shared"} className="pm-tab" onClick={() => setPersonParam("shared")}>
            Shared <span className="pm-count">{sharedCount}</span>
          </button>
        )}
      </div>

      <HuddleInsights
        part="board"
        huddle={huddle ?? null}
        history={history}
        roster={roster}
        tasks={allTasks}
        activeId={activeId === "shared" ? me : activeId}
        isAdmin={preview || isAdmin}
        recapOpen={recapOpen}
        onOpenHistory={setHistoryId}
        objectives={objectives}
      />

      <div className="pm-boardbar">
        <p className="pm-board-label">{activeId === "shared" ? "Shared board" : `${nameOf(activeId)}`}</p>
        <div className="pm-progress" aria-label={`${doneCount} of ${totalForBoard} done`}>
          <span>{doneCount} of {totalForBoard} done</span>
          <div className="pm-progress-track">
            <div className="pm-progress-fill" style={{ width: `${totalForBoard ? Math.round((doneCount / totalForBoard) * 100) : 0}%` }} />
          </div>
        </div>
        {canEdit && !addOpen && (
          <button type="button" className="pm-btn pm-add-toggle" onClick={() => setAddOpen(true)}>
            <Plus size={14} /> Add task
          </button>
        )}
      </div>

      {canEdit && addOpen && (
        <form className="pm-add" onSubmit={(e) => { e.preventDefault(); addTask(); }}>
          <input
            className="pm-add-title"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder={activeId === me || activeId === "shared" ? "What needs doing" : `Task for ${firstName(roster.find((person) => person.id === activeId))}`}
            aria-label="Task title"
            autoFocus
          />
          <input
            value={draft.detail}
            onChange={(e) => setDraft({ ...draft, detail: e.target.value })}
            placeholder="Optional detail"
            aria-label="Task detail"
          />
          <select aria-label="Quadrant" value={draft.quadrant} onChange={(e) => setDraft({ ...draft, quadrant: e.target.value as QuadKey })}>
            {QUADRANTS.map((quad) => <option key={quad.key} value={quad.key}>{quad.label}</option>)}
          </select>
          <input aria-label="Due date" type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          <div className="pm-actions">
            <button type="submit" className="pm-btn">Save task</button>
            <button type="button" className="pm-btn pm-btn-ghost" onClick={() => setAddOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="pm-grid">
        {/* Desktop reads as a 2x2: Do with Schedule on the first row, Delegate with Backlog below. */}
        {QUADRANTS.map((quad) => {
          const cards = openTasks.filter((task) => quadrantOf(task) === quad.key);
          const expanded = !!openQuads[quad.key];
          const shown = expanded ? cards : cards.slice(0, 6);
          return (
            <section
              key={quad.key}
              data-quad={quad.key}
              className={`pm-quad${overQuad === quad.key ? " is-over" : ""}${cards.length === 0 ? " is-empty" : ""}`}
            >
              <div className="pm-quad-head">
                <div>
                  <h2>{quad.label}</h2>
                  <p>{quad.subtitle}</p>
                </div>
                <span>{cards.length}</span>
              </div>
              {cards.length === 0 ? (
                <p className="pm-empty">Drop a card here</p>
              ) : (
                <div className="pm-stack">
                  {shown.map((task) => (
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
                      <span className="pm-grip" aria-hidden="true"><i /><i /><i /></span>
                      <button
                        type="button"
                        className="pm-check"
                        aria-label={`Complete ${task.title}`}
                        onClick={() => save(task.id, { done: true, completed_at: new Date().toISOString() }, !!task.assigned_by)}
                      />
                      <div>
                        <p className="pm-card-title">{task.title}</p>
                        {task.detail && <p className="pm-card-detail">{task.detail}</p>}
                        <div className="pm-meta">
                          {dueLabel(task.due_date) && <span className="pm-mark">Due {dueLabel(task.due_date)}</span>}
                          {task.huddle_origin !== "new" && originLabel(task.huddle_origin, task.carried_from) && (
                            <span className="pm-mark">{originLabel(task.huddle_origin, task.carried_from)}</span>
                          )}
                          {objectives.find((objective) => objective.id === task.objective_id) && (
                            <span className="pm-mark pm-objective-link">{objectives.find((objective) => objective.id === task.objective_id)?.title}</span>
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
                            aria-label="Edit detail"
                            defaultValue={task.detail ?? ""}
                            onBlur={(e) => save(task.id, { detail: e.target.value.trim() || null })}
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
                  {cards.length > 6 && (
                    <button type="button" className="pm-btn pm-btn-ghost pm-more" onClick={() => setOpenQuads((open) => ({ ...open, [quad.key]: !expanded }))}>
                      {expanded ? "Show fewer" : `Show ${cards.length - 6} more`}
                    </button>
                  )}
                </div>
              )}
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

      <HuddleInsights
        part="after"
        huddle={huddle ?? null}
        history={history}
        roster={roster}
        tasks={allTasks}
        activeId={activeId === "shared" ? me : activeId}
        isAdmin={preview || isAdmin}
        recapOpen={recapOpen}
        onOpenHistory={setHistoryId}
        objectives={objectives}
        developerMembers={developerMembers}
        developerItems={developerItems}
      />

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
      </>}
    </div>
  );
}
