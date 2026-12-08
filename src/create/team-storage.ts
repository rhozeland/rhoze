import { supabase } from "@/integrations/supabase/client";
import type { TeamPerson } from "./project-flow";

/** Saves the private team list. Writes the current people first and only then removes the ones taken off,
 *  so an interrupted save can never leave the project with an empty team. Ids stay stable because the
 *  roster in the release answers is keyed by them. */
export async function saveTeam(releaseId: string, people: TeamPerson[]) {
  const rows = people.map(({ id, creator_id, display_name, email }) => ({ id: id || crypto.randomUUID(), creator_id, display_name, email, release_id: releaseId }));
  if (rows.length) {
    const { error } = await supabase.from("release_team_members").upsert(rows, { onConflict: "id" });
    if (error) throw error;
  }
  let removal = supabase.from("release_team_members").delete().eq("release_id", releaseId);
  if (rows.length) removal = removal.not("id", "in", `(${rows.map((r) => r.id).join(",")})`);
  const { error: removalError } = await removal;
  if (removalError) throw removalError;
}
