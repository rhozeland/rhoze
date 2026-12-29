// Today is the team home. It shows a short list of what needs this person, then links out.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, CheckSquare, Clock, Receipt, Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { belongsTo, firstName, onCoreBoard, type MatrixTask, type TeamObjective } from "../lib/priorityMatrix";
import { PREVIEW_ME, previewObjectives, previewTasks } from "../lib/matrixPreview";
import { previewPeriod } from "../lib/timesheetPreview";
import { formatCents } from "../lib/format";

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
      const { data, error } = await supabase.from("pay_stubs").select("id, net_cents, created_at, paid_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data;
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
  const goals = (preview ? previewObjectives : (objectives ?? [])).filter((goal) => !goal.owner_id || goal.owner_id === me).slice(0, 2);
  const sheetStatus = preview ? "draft" : (sheet?.status || (period ? "not started" : "none"));
  const timesheetLabel = preview
    ? previewPeriod.label
    : period?.label || "No pay period is open yet.";
  const stubLabel = preview
    ? "Sample stub is ready."
    : stub
      ? `Net ${formatCents(stub.net_cents)}`
      : "No paystub yet.";
  const updates = preview
    ? ["Timesheet feedback is ready for the next huddle."]
    : (notes ?? []).filter((note: any) => !note.read_at).slice(0, 2).map((note: any) => note.body);
  const todayLabel = new Date().toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  const taskProgress = taskTotal ? Math.round((doneCount / taskTotal) * 100) : 0;

  return (
    <div className="today-home">
      <header className="today-home__head">
        <p className="today-home__kicker">{todayLabel}</p>
        <h1>Today</h1>
        <p>{name ? `Good to see you, ${name}. A few things are enough for today.` : "A few things are enough for today."}</p>
      </header>
      {preview && <p className="today-home__note">Sample home. Nothing here is saved.</p>}

      <div className="today-home__grid">
        <section>
          <div className="today-home__row">
            <h2><CheckSquare size={16} aria-hidden /> Your tasks</h2>
            <span className="today-pill">{openTasks.length} open</span>
          </div>
          <div className="today-meter" aria-hidden><span style={{ width: `${taskProgress}%` }} /></div>
          {openTasks.length === 0 ? <p>No open tasks on your board.</p> : (
            <ul>{openTasks.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
          )}
          <Link to={to("/huddle")}>Open huddle</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><Target size={16} aria-hidden /> Huddle goals</h2>
            <span className="today-pill">{goals.length} goals</span>
          </div>
          {goals.length === 0 ? <p>No huddle goals posted yet.</p> : (
            <ul>{goals.map((goal) => <li key={goal.id}>{goal.title}</li>)}</ul>
          )}
          <Link to={to("/huddle")}>See goals</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><Clock size={16} aria-hidden /> Timesheet</h2>
            <span className="today-pill">{sheetStatus}</span>
          </div>
          <p>{timesheetLabel}</p>
          <Link to={to("/time")}>Open Time and Pay</Link>
        </section>
        <section>
          <div className="today-home__row">
            <h2><Receipt size={16} aria-hidden /> Latest paystub</h2>
            <span className="today-pill">{preview || stub ? "Ready" : "None"}</span>
          </div>
          <p>{stubLabel}</p>
          <Link to={to("/time?view=stubs")}>View paystubs</Link>
        </section>
        <section className="today-home__wide">
          <div className="today-home__row">
            <h2><Bell size={16} aria-hidden /> Updates</h2>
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
