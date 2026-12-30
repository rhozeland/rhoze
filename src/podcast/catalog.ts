// Public episode list for The Rhoze Podcast. Built from Bunny Stream plus the series notes.
// Every published episode, including Ep 6, lives in this file so the pages can render the full run.
import catalog from "./catalog.json";

export type Episode = {
  number: number;
  season: number;
  slug: string;
  title: string;
  guest: string;
  guests: string[];
  duration: string;
  duration_seconds: number;
  guid: string;
  embed_url: string;
  thumbnail: string;
  /** YouTube id for the public episode still. Playback stays on Bunny. */
  youtube?: string;
  description: string;
  published: string | null;
  status: string;
};

export type PodcastCatalog = {
  series: string;
  library_id: number;
  embed_base: string;
  host: string;
  blurb: string;
  hero: string;
  episodes: Episode[];
};

export const PODCAST = catalog as PodcastCatalog;

export function episodeBySlug(slug: string) {
  return PODCAST.episodes.find((episode) => episode.slug === slug) ?? null;
}

/** The episode before and after this one, in publish order. */
export function episodeNeighbors(slug: string) {
  const index = PODCAST.episodes.findIndex((episode) => episode.slug === slug);
  if (index < 0) return { prev: null, next: null };
  return {
    prev: index > 0 ? PODCAST.episodes[index - 1] : null,
    next: index < PODCAST.episodes.length - 1 ? PODCAST.episodes[index + 1] : null,
  };
}

export function episodesInSeason(season: number) {
  const list = PODCAST.episodes.filter((episode) => episode.season === season);
  // Season 2 reads newest first, so the latest guest is at the top of the row.
  if (season === 2) return [...list].sort((a, b) => (b.published || "").localeCompare(a.published || "") || b.number - a.number);
  return list;
}
