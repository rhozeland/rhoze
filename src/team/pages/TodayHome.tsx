// Today is the team home. It shows this person's work and links out to the pages that own it.
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "../lib/auth";
import { belongsTo, firstName, onCoreBoard, type MatrixTask, type TeamObjective } from "../lib/priorityMatrix";
import { PREVIEW_ME, previewObjectives, previewPeople, previewTasks } from "../lib/matrixPreview";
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
  const openTasks = (preview ? previewTasks : (tasks ?? [])).filter(onCoreBoard).filter((task) => belongsTo(task, me) && !task.done).slice(0, 5);
  const goals = (preview ? previewObjectives : (objectives ?? [])).filter((goal) => !goal.owner_id || goal.owner_id === me).slice(0, 4);
  const timesheetLabel = preview
    ? `${previewPeriod.label}: draft`
    : sheet?.status
      ? `${period?.label || "This period"}: ${sheet.status}`
      : period?.label
        ? `${period.label}: not started`
        : "No pay period is open yet.";
  const stubLabel = preview
    ? "Sample stub is ready in Time and Pay."
    : stub
      ? `Latest stub, net ${formatCents(stub.net_cents)}`
      : "No paystub yet. They show up in Time and Pay.";
  const updates = preview
    ? ["Timesheet feedback is ready for the next huddle."]
    : (notes ?? []).filter((note: any) => !note.read_at).slice(0, 3).map((note: any) => note.body);

  return (
    <div className="today-home">
      <header className="today-home__head">
        <p className="today-home__kicker">Rhozeland team</p>
        <h1>Today</h1>
        <p>{name ? `${name}, here is what needs you.` : "Here is what needs you."}</p>
      </header>
      {preview && <p className="text-sm text-muted-foreground">Sample home. Nothing here is saved.</p>}

      <div className="today-home__grid">
        <section>
          <div className="today-home__row">
            <h2>Your tasks</h2>
            <Link to={to("/huddle")}>Open huddle</Link>
          </div>
          {openTasks.length === 0 ? <p>No open tasks on your board.</p> : (
            <ul>{openTasks.map((task) => <li key={task.id}>{task.title}</li>)}</ul>
          )}
        </section>
        <section>
          <div className="today-home__row">
            <h2>Huddle goals</h2>
            <Link to={to("/huddle")}>See goals</Link>
          </div>
          {goals.length === 0 ? <p>No huddle goals posted yet.</p> : (
            <ul>{goals.map((goal) => <li key={goal.id}>{goal.title}</li>)}</ul>
          )}
        </section>
        <section>
          <div className="today-home__row">
            <h2>Timesheet</h2>
            <Link to={to("/time")}>Open Time and Pay</Link>
          </div>
          <p>{timesheetLabel}</p>
        </section>
        <section>
          <div className="today-home__row">
            <h2>Latest paystub</h2>
            <Link to={to("/time?view=stubs")}>View paystubs</Link>
          </div>
          <p>{stubLabel}</p>
        </section>
        <section className="today-home__wide">
          <div className="today-home__row">
            <h2>Updates</h2>
            <Link to={to("/docs")}>Docs guide</Link>
          </div>
          {updates.length === 0 ? <p>No new updates.</p> : (
            <ul>{updates.map((note) => <li key={note}>{note}</li>)}</ul>
          )}
        </section>
      </div>
    </div>
  );
}
