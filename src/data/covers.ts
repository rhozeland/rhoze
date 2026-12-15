/** One list of public posters and loops. Swap a path here when a curated final is ready.
 *  The static homepage reads the same object from public/covers.json. A test keeps the two in step.
 *  Every cover card uses the same frame, --rz-cover-ratio (16 / 9), and crops with object-fit: cover.
 *  Dropping a new file into covers.json does not change that frame. */
export const COVER_RATIO = "16 / 9";
export type CoverFit = "cover" | "contain";
export type CoverEntry = { poster?: string; loop?: string; fit?: CoverFit };

export const COVERS: Record<string, CoverEntry> = {
  "just-call-me-ess-b": { poster: "/hero/ess-b.jpg", loop: "/hero/ess-b.mp4" },
  "we-the-ones-monee-fingaz-1cuzzmn": { poster: "/hero/we-the-ones.jpg", loop: "/hero/we-the-ones.mp4" },
  "sefra-cozal": { poster: "/hero/sefra.jpg", loop: "/hero/sefra.mp4" },
  "jsal-rising-phoenix": { poster: "/hero/jsal.jpg", loop: "/hero/jsal.mp4" },
  "palapa-tours": { poster: "/hero/palapa.jpg", loop: "/hero/palapa.mp4" },
  "runners-club": { poster: "/hero/runners-club.jpg", loop: "/hero/runners-club.mp4" },
  // The cover is the butcher at the block. Packshots stay in their own grid.
  "toronto-wholesale-meats": { poster: "/covers/toronto-wholesale-meats.jpg" },
  "house-of-horror-2026": { poster: "/covers/house-of-horror-2026.jpg" },
  "cafe-drambuie": { poster: "/media/cases/cafe-drambuie/poster.jpg", loop: "/media/cases/cafe-drambuie/hover.mp4" },
  "ebay-live": { poster: "/media/cases/ebay-live/poster.jpg", loop: "/media/cases/ebay-live/reel.mp4" },
  "vibrant-media-night": { poster: "/media/cases/vibrant-media-night/poster.jpg", loop: "/media/cases/vibrant-media-night/reel.mp4" },
  "solstalgia-mall": { poster: "/projects/solstalgia-mall/poster.jpg", loop: "/projects/solstalgia-mall/loop.mp4" },
  "server-incognito": { poster: "/projects/server-incognito/poster.jpg", loop: "/projects/server-incognito/loop.mp4" },
  "recess": { poster: "/projects/recess/poster.jpg" },
};
