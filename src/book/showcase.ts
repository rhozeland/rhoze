// Content-session examples already published on rhozeland.com. Covers and hover clips are the site files.
// Labels stay "short-form" or "content". Never "music video".

export type ShowcaseItem = {
  slug: string;
  title: string;
  client: string;
  cover: string;
  href: string;
  tags: string[];
  line: string;
  preview?: string;
  film?: string;
};

export const SHOWCASE: ShowcaseItem[] = [
  { slug: "vibrant-media-night", title: "Collectors Vault", client: "VIBRANT for EB Trends", cover: "/media/cases/vibrant-media-night/poster.jpg", href: "/project/vibrant-media-night", tags: ["event", "content", "short-form"], line: "Event coverage, a sizzle, and short-form reels.", preview: "/media/cases/vibrant-media-night/hover.mp4", film: "/media/cases/vibrant-media-night/reel.mp4" },
  { slug: "cafe-drambuie", title: "Café Drambuie", client: "VIBRANT for Drambuie", cover: "/media/cases/cafe-drambuie/poster.jpg", href: "/project/cafe-drambuie", tags: ["event", "content", "short-form"], line: "A brand activation captured as a reel and short cuts.", preview: "/media/cases/cafe-drambuie/hover.mp4", film: "/media/cases/cafe-drambuie/reel.mp4" },
  { slug: "ebay-live", title: "eBay Live", client: "VIBRANT for eBay Live", cover: "/media/cases/ebay-live/poster.jpg", href: "/project/ebay-live", tags: ["event", "content", "short-form"], line: "Activation coverage cut into a short recap.", preview: "/media/cases/ebay-live/hover.mp4", film: "/media/cases/ebay-live/reel.mp4" },
  { slug: "next-stop-japan", title: "Next Stop Japan", client: "VIBRANT", cover: "/media/cases/next-stop-japan/poster.jpg", href: "/project/next-stop-japan", tags: ["event", "content", "short-form"], line: "Media night and consumer days, cut as a short recap.", preview: "/media/cases/next-stop-japan/hover.mp4", film: "/media/cases/next-stop-japan/reel.mp4" },
  { slug: "jsal-rising-phoenix", title: "Rising Phoenix", client: "JSAL", cover: "/covers/jsal-rising-phoenix-16x9.webp", href: "/project/jsal-rising-phoenix", tags: ["event", "content", "short-form"], line: "Concert coverage with highlight cuts and photos.", preview: "/videos/hover/jsal-rising-phoenix.mp4", film: "/covers/jsal-rising-phoenix-16x9.mp4" },
  { slug: "lucky-charm-carina", title: "Lucky Charm", client: "Carina", cover: "/covers/lucky-charm-carina-16x9.webp", href: "/project/lucky-charm-carina", tags: ["content", "short-form", "video"], line: "A short-form promo reel from one shoot.", preview: "/videos/carina-lucky-charm.mp4", film: "/videos/carina-lucky-charm.mp4" },
  { slug: "fate-dubzy33", title: "FATE", client: "DUBZY33", cover: "/covers/fate-dubzy33-16x9.webp", href: "/project/fate-dubzy33", tags: ["content", "short-form", "video"], line: "A short-form piece from the Rhozeland archive.", preview: "/videos/dubzy-fate.mp4", film: "/videos/dubzy-fate.mp4" },
  { slug: "sefra-cozal", title: "Sefra", client: "Cozal", cover: "/covers/sefra-cozal-16x9.webp", href: "/project/sefra-cozal", tags: ["full", "video"], line: "Direction and edit on a full Rhozeland project.", preview: "/covers/sefra-cozal-16x9.mp4", film: "/covers/sefra-cozal-16x9.mp4" },
  { slug: "holy-water-cozal", title: "Holy Water", client: "Cozal", cover: "/covers/holy-water-cozal-16x9.webp", href: "/project/holy-water-cozal", tags: ["full", "audio", "video"], line: "A full project with picture and mastered audio.", preview: "/covers/holy-water-cozal-16x9.mp4", film: "/covers/holy-water-cozal-16x9.mp4" },
  { slug: "server-incognito", title: "Server Incognito", client: "Michael Lé", cover: "/projects/server-incognito/poster.jpg", href: "/project/server-incognito", tags: ["event", "full"], line: "An installation presented with LIFT at InterAccess.", preview: "/projects/server-incognito/loop.mp4", film: "/projects/server-incognito/loop.mp4" },
];

export function showcaseFor(opts: { event?: boolean; audio?: boolean; full?: boolean }) {
  const wanted = opts.audio ? "audio" : opts.event ? "event" : opts.full ? "full" : "content";
  const matched = SHOWCASE.filter((item) => item.tags.includes(wanted));
  return matched.length ? matched : SHOWCASE;
}

export const SPOT_SOCIAL: Record<string, { instagram: string; site: string }> = {
  "3xsr": { instagram: "3xsr_studio", site: "https://www.3xsr.ca/" },
  networth: { instagram: "netwrth.wrld", site: "https://www.netwrthstudio.com/" },
};
