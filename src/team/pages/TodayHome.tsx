// Today is the team home. It shows a short list of what needs this person, then links out.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, CheckSquare, Clock, Receipt, Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { belongsTo, firstName, onCoreBoard, type MatrixTask, type TeamObjective } from "../lib/priorityMatrix";
import { PREVIEW_ME, previewObjectives, previewTasks } from "../lib/matrixPreview";
import { previewPeriod } from "../lib/timesheetPreview";
import { formatCents, latestRealPayStub, stubNetCents } from "../lib/format";

export default function TodayHome() {
  const { user } = useAuth();
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");
  const to = (path: string) => (preview ? `${path}${path.includes("?") ? "&" : "?"}preview=1` : path);
  const me = preview ? PREVIEW_ME : (user?.id ?? "");

  const { data: profile } = useQuery({
    queryKey: ["today-profile", user?.id],
    enabled: !!user?.id && !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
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

  const { data: objectives } = useQuery({
    queryKey: ["huddle-objectives"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("huddle_objectives").select("id, key, title, detail, owner_id, sort_order, is_leading, active").eq("active", true).eq("group_key", "team").order("sort_order");
      if (error) throw error;
      return (data ?? []) as TeamObjective[];
    },
  });

  const { data: period } = useQuery({
    queryKey: ["today-period"],
    enabled: !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("timesheet_periods").select("id, label, is_open").order("start_date", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: sheet } = useQuery({
    queryKey: ["today-timesheet", user?.id, period?.id],
    enabled: !!user?.id && !!period?.id && !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("timesheets").select("id, status").eq("period_id", period!.id).eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: stub } = useQuery({
    queryKey: ["today-stub", user?.id],
    enabled: !!user?.id && !preview,
    queryFn: async () => {
      // Read recent stubs and skip empty leftovers that have no pay and no period.
      const { data, error } = await supabase.from("pay_stubs").select("id, net_cents, net_amount, gross_cents, gross_amount, timesheet_period_id, period_start, statement_pay_date, created_at, paid_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return latestRealPayStub(data ?? []);
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["rz-notifications", user?.id],
    enabled: !!user?.id && !preview,
    queryFn: async () => {
      const { data, error } = await supabase.from("rz_notifications").select("id, body, kind, link, read_at, created_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  const name = preview ? "Alex" : firstName({ id: me, display_name: profile?.display_name || "", email: user?.email || "", department: null });
  const mine = (preview ? previewTasks : (tasks ?? [])).filter(onCoreBoard).filter((task) => belongsTo(task, me));
  const openTasks = mine.filter((task) => !task.done).slice(0, 3);
  const doneCount = mine.filter((task) => task.done).length;
  const taskTotal = mine.length;
  // Same active team goals the huddle board lists, including goals owned by other members.
  const boardGoals = preview ? previewObjectives : (objectives ?? []);
  const goals = boardGoals.slice(0, 2);
  const sheetStatus = preview ? "draft" : (sheet?.status || (period ? "not started" : "none"));
  const timesheetLabel = preview
    ? previewPeriod.label
    : period?.label || "No pay period is open yet.";
  const stubLabel = preview
    ? "Sample stub is ready."
    : stub
      ? `Net ${formatCents(stubNetCents(stub))}`
      : "No paystub yet.";
  const updates = preview
    ? ["Timesheet feedback is ready for the next huddle."]
    : (notes ?? []).filter((note: any) => !note.read_at).slice(0, 2).map((note: any) => note.body);
  const todayLabel = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const taskProgress = taskTotal ? Math.round((doneCount / taskTotal) * 100) : 0;

  return (
    <div className="today-home">
      {/* Greeting is the page header: date, title, then one calm line. */}
      <header className="today-home__head">
        <p className="today-home__kicker">{todayLabel}</p>
        <h1>Today</h1>
        <p>{name ? `Good to see you, ${name}. A few things are enough for today.` : "A few things are enough for today."}</p>
      </header>
      {preview && <p className="today-home__note">Sample home. Nothing here is saved.</p>}

      <div className="today-home__grid">
        <section>
          <div className="today-home__row">
            <h2><span className="today-icon"><CheckSquare size={15} aria-hidden /></span> Your tasks</h2>
            {/* Open count is every unfinished task. The list below only shows the first three. */}
            <span className="today-pill">{mine.filter((task) => !task.done).length} open · {doneCount} of {taskTotal} done</span>
          </div>
          {/* Show the meter only after some tasks are done, so an empty bar never sits under the title. */}
          {taskTotal > 0 && <div className="today-meter" aria-label={`${doneCount} of ${taskTotal} tasks done`}><span style={{ width: `${taskProgress}%` }} /></div>}
          {openTasks.length === 0 ? <p>No open tasks on your board.</p> : (
            <ul>{openTasks.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
          )}
          <Link to={to("/huddle")}>Open huddle</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><span className="today-icon"><Target size={15} aria-hidden /></span> Huddle goals</h2>
            <span className="today-pill">{boardGoals.length} {boardGoals.length === 1 ? "goal" : "goals"}</span>
          </div>
          {boardGoals.length === 0 ? <p>No huddle goals posted yet.</p> : (
            <ul>{goals.map((goal) => <li key={goal.id}>{goal.title}</li>)}</ul>
          )}
          <Link to={to("/huddle")}>See goals</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><span className="today-icon"><Clock size={15} aria-hidden /></span> Timesheet</h2>
            <span className="today-pill">{sheetStatus === "not started" ? "Not started" : sheetStatus.charAt(0).toUpperCase() + sheetStatus.slice(1)}</span>
          </div>
          <p>{timesheetLabel}</p>
          <Link to={to("/time")}>Open Time and Pay</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><span className="today-icon"><Receipt size={15} aria-hidden /></span> Latest paystub</h2>
            <span className="today-pill">{preview || stub ? "Ready" : "None"}</span>
          </div>
          <p>{stubLabel}</p>
          {(preview || stub) ? <Link to={to("/time?view=stubs")}>View paystubs</Link> : null}
        </section>
        <section className="today-home__wide">
          <div className="today-home__row">
            <h2><span className="today-icon"><Bell size={15} aria-hidden /></span> Updates</h2>
            <span className="today-pill">{updates.length} new</span>
          </div>
          {updates.length === 0 ? <p>No new updates.</p> : (
            <ul>{updates.map((note) => <li key={note}>{note}</li>)}</ul>
          )}
          <Link to={to("/docs")}>Docs guide</Link>
        </section>
      </div>
    </div>
  );
}
