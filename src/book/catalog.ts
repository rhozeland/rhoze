import { STARTER_CATALOG, type Catalog, type Creator, type Extra, type Hours, type Pack, type Spot } from "./content-day";
import { sessionDb } from "./session-db";

export async function displayCatalog(catalog: Catalog): Promise<Catalog> {
  const { signMediaUrl, signMediaUrls } = await import("./media");
  return {
    ...catalog,
    spots: await Promise.all(catalog.spots.map(async (spot) => ({
      ...spot,
      photos: (await signMediaUrls(spot.photos || [])).filter(Boolean),
    }))),
    creators: await Promise.all(catalog.creators.map(async (creator) => ({
      ...creator,
      photo_url: creator.photo_url ? await signMediaUrl(creator.photo_url) : creator.photo_url,
    }))),
  };
}

export async function loadCatalog(team = false): Promise<Catalog> {
  const [spots, creators, packages, extras, hours, settings] = await Promise.all([
    sessionDb.from("content_day_spots").select("*").order("sort_order"),
    sessionDb.from("content_day_creators").select("*").order("sort_order"),
    sessionDb.from("content_day_packages").select("*").order("sort_order"),
    sessionDb.from("content_day_extras").select("*").order("sort_order"),
    sessionDb.from("content_day_hours").select("owner_kind,owner_id,weekday,start_time,end_time,example"),
    sessionDb.from("content_day_settings").select("deposit_percent,deposit_note,hst_percent").eq("id", 1).maybeSingle(),
  ]);
  const spotRows = (spots.data || []) as Spot[];
  if (spots.error || !spotRows.length) return STARTER_CATALOG;
  const active = <T extends { active?: boolean }>(rows: T[]) => team ? rows : rows.filter((row) => row.active !== false);
  const setting = settings.data as { deposit_percent?: number; deposit_note?: string; hst_percent?: number } | null;
  return {
    source: "live",
    spots: active(spotRows),
    creators: active((creators.data || []) as Creator[]),
    packages: active((packages.data || []) as Pack[]).map((row) => ({ ...row, hours: Number(row.hours), deliverables: row.deliverables || [], room_included: Boolean(row.room_included) })),
    extras: active((extras.data || []) as Extra[]),
    hours: ((hours.data || []) as Hours[]).map((row) => ({
      ...row,
      start_time: String(row.start_time).slice(0, 5),
      end_time: String(row.end_time).slice(0, 5),
    })),
    deposit_percent: Number(setting?.deposit_percent || 50),
    hst_percent: Number(setting?.hst_percent ?? 13),
    deposit_note: String(setting?.deposit_note || STARTER_CATALOG.deposit_note),
  };
}
