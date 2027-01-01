// Content-day examples already published on rhozeland.com. Covers are the site covers.
// Labels stay "short-form" or "content". Never "music video".

export type ShowcaseItem = {
  slug: string;
  title: string;
  client: string;
  cover: string;
  href: string;
  tags: string[];
  line: string;
};

export const SHOWCASE: ShowcaseItem[] = [
  { slug: "vibrant-media-night", title: "Collectors Vault", client: "VIBRANT for EB Trends", cover: "/covers/vibrant-media-night-16x9.webp", href: "/project/vibrant-media-night", tags: ["event", "content", "short-form"], line: "Event coverage, a sizzle, and short-form reels." },
  { slug: "cafe-drambuie", title: "Café Drambuie", client: "VIBRANT for Drambuie", cover: "/covers/cafe-drambuie-16x9.webp", href: "/project/cafe-drambuie", tags: ["event", "content", "short-form"], line: "A brand activation captured as a reel and short cuts." },
  { slug: "ebay-live", title: "eBay Live", client: "VIBRANT for eBay Live", cover: "/covers/ebay-live-16x9.webp", href: "/project/ebay-live", tags: ["event", "content", "short-form"], line: "Activation coverage cut into a short recap." },
  { slug: "next-stop-japan", title: "Next Stop Japan", client: "VIBRANT", cover: "/covers/next-stop-japan-16x9.webp", href: "/project/next-stop-japan", tags: ["event", "content", "short-form"], line: "Media night and consumer days, cut as a short recap." },
  { slug: "jsal-rising-phoenix", title: "Rising Phoenix", client: "JSAL", cover: "/covers/jsal-rising-phoenix-16x9.webp", href: "/project/jsal-rising-phoenix", tags: ["event", "content", "short-form"], line: "Concert coverage with highlight cuts and photos." },
  { slug: "lucky-charm-carina", title: "Lucky Charm", client: "Carina", cover: "/covers/lucky-charm-carina-16x9.webp", href: "/project/lucky-charm-carina", tags: ["content", "short-form", "video"], line: "A short-form promo reel from one shoot." },
  { slug: "fate-dubzy33", title: "FATE", client: "DUBZY33", cover: "/covers/fate-dubzy33-16x9.webp", href: "/project/fate-dubzy33", tags: ["content", "short-form", "video"], line: "A short-form piece from the Rhozeland archive." },
  { slug: "sefra-cozal", title: "Sefra", client: "Cozal", cover: "/covers/sefra-cozal-16x9.webp", href: "/project/sefra-cozal", tags: ["full", "video"], line: "Direction and edit on a full Rhozeland project." },
  { slug: "holy-water-cozal", title: "Holy Water", client: "Cozal", cover: "/covers/holy-water-cozal-16x9.webp", href: "/project/holy-water-cozal", tags: ["full", "audio", "video"], line: "A full project with picture and mastered audio." },
  { slug: "server-incognito", title: "Server Incognito", client: "Michael Lé", cover: "/projects/server-incognito/poster.jpg", href: "/project/server-incognito", tags: ["event", "full"], line: "An installation presented with LIFT at InterAccess." },
];

export function showcaseFor(opts: { event?: boolean; audio?: boolean; full?: boolean }) {
  const wanted = opts.audio ? "audio" : opts.event ? "event" : opts.full ? "full" : "content";
  const matched = SHOWCASE.filter((item) => item.tags.includes(wanted));
  return matched.length ? matched : SHOWCASE;
}
