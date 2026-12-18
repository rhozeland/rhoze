// The team bell. New project requests and huddle actions show up here without a refresh.
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "../lib/auth";

type Note = {
  id: string;
  body: string;
  kind: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
};

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: notes } = useQuery({
    queryKey: ["rz-notifications", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rz_notifications")
        .select("id, body, kind, link, read_at, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as Note[];
    },
  });

  // Live updates: the database pushes a new row and the badge counts it.
  useEffect(() => {
    if (!user?.id) return;
    // The phone header and the desktop bar each mount a bell. Supabase keeps one
    // channel per name and throws if a second bell adds a listener after the
    // first has subscribed. That throw is what blanked the whole portal.
    const channel = supabase.channel(`rz-notifications-${user.id}-${crypto.randomUUID()}`);
    try {
      channel
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "rz_notifications", filter: `user_id=eq.${user.id}` },
          () => qc.invalidateQueries({ queryKey: ["rz-notifications", user.id] }),
        )
        .subscribe();
    } catch (error) {
      // A reused channel must not take the page down. The list still loads from the query.
      console.error("team portal notifications", error);
      return;
    }
    return () => { supabase.removeChannel(channel); };
  }, [user?.id, qc]);

  const unread = (notes ?? []).filter((n) => !n.read_at);
  const mark = async (ids: string[]) => {
    if (!ids.length) return;
    await supabase.rpc("rz_mark_notifications_read", { ids });
    qc.invalidateQueries({ queryKey: ["rz-notifications", user?.id] });
  };

  const open = async (note: Note) => {
    await mark([note.id]);
    if (!note.link) return;
    const path = note.link.startsWith("#") ? note.link.slice(1) : note.link;
    if (path.startsWith("/")) navigate(path);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="relative h-11 w-11 text-[#231F20] dark:text-[#F4F6F7]"
          aria-label={unread.length ? `${unread.length} unread notifications` : "Notifications"}
        >
          <Bell size={18} />
          {unread.length > 0 && (
            <span className="rhoze-gradient absolute right-1.5 top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-[#231F20]">
              {unread.length > 9 ? "9+" : unread.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-[#F4F6F7] p-0 text-[#231F20] dark:bg-[#231F20] dark:text-[#F4F6F7]">
        <div className="flex items-center justify-between border-b border-[#231F20]/15 px-3 py-2 dark:border-[#F4F6F7]/20">
          <span className="text-sm font-semibold">Notifications</span>
          <button
            type="button"
            className="text-xs underline disabled:no-underline disabled:opacity-40"
            disabled={!unread.length}
            onClick={() => mark(unread.map((n) => n.id))}
          >
            Mark all read
          </button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {(notes ?? []).length === 0 && <p className="px-3 py-6 text-sm opacity-70">You're caught up.</p>}
          {(notes ?? []).map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => open(note)}
              className={`block w-full border-b border-[#231F20]/10 px-3 py-2.5 text-left text-sm last:border-0 dark:border-[#F4F6F7]/10 ${note.read_at ? "opacity-60" : "rhoze-gradient-wash"}`}
            >
              <span className="block">{note.body}</span>
              <span className="mt-1 block text-[10px] uppercase tracking-wide opacity-70">
                {new Date(note.created_at).toLocaleString()}
              </span>
            </button>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
