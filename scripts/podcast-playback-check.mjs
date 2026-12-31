// Visit every podcast episode page and every About card. Each player must load the matching Bunny guid.
// Run with the site already up: node scripts/podcast-playback-check.mjs
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../src/podcast/catalog.json", import.meta.url), "utf8"));
const BASE = process.env.PODCAST_BASE || "http://127.0.0.1:8080";
const OUT = process.env.PODCAST_CHECK_OUT || "/cursor/stores/bot/podcast/ep6-restore";
mkdirSync(OUT, { recursive: true });

const results = { base: BASE, episodes: [], about: { featured: [], all: [] }, order: [], neighbors: [], ok: true };

function fail(bucket, row) {
  results.ok = false;
  bucket.push({ ...row, ok: false });
}

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function checkEpisode(episode, from) {
  const url = `${BASE}/podcast/${episode.slug}`;
  const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  const status = response?.status() ?? 0;
  const missing = await page.locator("text=That episode is not on the show.").count();
  const heading = (await page.locator("h1").first().textContent().catch(() => "")) || "";
  const numberLine = (await page.locator(".rz-pod-episode .rz-mono").first().textContent().catch(() => "")) || "";
  const iframe = page.locator(".rz-pod-player iframe");
  await iframe.waitFor({ state: "attached", timeout: 20000 }).catch(() => {});
  const src = (await iframe.getAttribute("src").catch(() => "")) || "";
  const iframeCount = await iframe.count();
  let frameTitle = "";
  let frameHasPlayer = false;
  let frame403 = false;
  // The iframe tag appears before Bunny's document does. Wait for that child frame.
  let frame = page.frames().find((item) => item.url().includes(episode.guid));
  const frameDeadline = Date.now() + 20000;
  while (!frame && Date.now() < frameDeadline) {
    await page.waitForTimeout(200);
    frame = page.frames().find((item) => item.url().includes(episode.guid));
  }
  if (frame) {
    await frame.waitForLoadState("domcontentloaded").catch(() => {});
    // Bunny leaves the embed title empty, so the player controls are the proof it loaded.
    await frame.locator("video, .plyr, button, [class*='play']").first().waitFor({ state: "attached", timeout: 15000 }).catch(() => {});
    frameTitle = await frame.title().catch(() => "");
    const body = (await frame.locator("body").innerText().catch(() => "")) || "";
    frame403 = /^\s*403\s*$/.test(frameTitle) || /\b403\b/.test(body.slice(0, 200));
    frameHasPlayer = (await frame.locator("video, .plyr, button, [class*='play']").count().catch(() => 0)) > 0;
  }
  const prevHref = (await page.locator(".rz-pod-turn a").filter({ hasText: "Previous" }).getAttribute("href").catch(() => null));
  const nextHref = (await page.locator(".rz-pod-turn a").filter({ hasText: "Next" }).getAttribute("href").catch(() => null));
  const row = {
    from,
    number: episode.number,
    slug: episode.slug,
    guid: episode.guid,
    http: status,
    heading: heading.trim(),
    numberLine: numberLine.trim(),
    iframeCount,
    src,
    frameTitle,
    frameHasPlayer,
    frame403,
    prevHref,
    nextHref,
  };
  const guidOk = src.includes(episode.guid) && src.includes("iframe.mediadelivery.net/embed/843596/");
  const pageOk = status === 200 && missing === 0 && heading.trim() === episode.title && numberLine.includes(`Episode ${episode.number}`);
  const playerOk = iframeCount === 1 && guidOk && !frame403 && (frameHasPlayer || frameTitle.length > 0);
  row.ok = pageOk && playerOk;
  if (!row.ok) results.ok = false;
  results.episodes.push(row);
  return row;
}

// Episode order 1 to 20, then each player.
results.order = catalog.episodes.map((episode) => episode.number);
if (results.order.join(",") !== "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20") results.ok = false;

for (const episode of catalog.episodes) {
  await checkEpisode(episode, "direct");
}

// Prev/next across Ep 5 to 6 to 7, and the season cut from 14 to 15.
const neighborCases = [
  { slug: "ep05-sina", prev: "ep04-seunga-kaan", next: "ep06-ooak" },
  { slug: "ep06-ooak", prev: "ep05-sina", next: "ep07-lex-carter" },
  { slug: "ep07-lex-carter", prev: "ep06-ooak", next: "ep08-dubzy" },
  { slug: "ep14-marv", prev: "ep13-navreet-pabla", next: "ep15-ezra-dey" },
  { slug: "ep15-ezra-dey", prev: "ep14-marv", next: "ep16-chose2" },
];
for (const item of neighborCases) {
  const episode = catalog.episodes.find((row) => row.slug === item.slug);
  const row = results.episodes.find((entry) => entry.slug === item.slug);
  const prevOk = (row?.prevHref || "").endsWith(`/podcast/${item.prev}`);
  const nextOk = (row?.nextHref || "").endsWith(`/podcast/${item.next}`);
  const neighbor = { slug: item.slug, prevHref: row?.prevHref, nextHref: row?.nextHref, prevOk, nextOk, ok: prevOk && nextOk };
  if (!neighbor.ok) results.ok = false;
  results.neighbors.push(neighbor);
  if (!episode) results.ok = false;
}

// The About rail holds all 20 episodes. Newest first is the default, and each card opens its player.
await page.goto(`${BASE}/about#podcast`, { waitUntil: "domcontentloaded", timeout: 45000 });
await page.locator("#podcast .ab-pod-rail").waitFor({ timeout: 20000 });
const newest = await page.locator("#podcast .ab-pod-card").evaluateAll((nodes) =>
  nodes.map((node) => ({ href: node.getAttribute("href") || "", label: (node.textContent || "").replace(/\s+/g, " ").trim() })),
);
if (newest.length !== 20) results.ok = false;
const newestOrder = [...catalog.episodes].reverse();
for (const [index, card] of newest.entries()) {
  const slug = card.href.replace(/^\/podcast\//, "");
  const episode = newestOrder[index];
  const numbered = card.label.includes(`Ep. ${String(episode?.number ?? 0).padStart(2, "0")}`);
  if (!episode || episode.slug !== slug || !numbered) {
    fail(results.about.featured, { ...card, expected: episode?.slug, numbered, reason: "newest order or slug mismatch" });
    continue;
  }
  results.about.featured.push({ ...card, slug, numbered, ok: true, guid: episode.guid });
}

await page.getByRole("button", { name: "Oldest first" }).click();
await page.waitForTimeout(200);
const oldest = await page.locator("#podcast .ab-pod-card").evaluateAll((nodes) =>
  nodes.map((node) => ({ href: node.getAttribute("href") || "", label: (node.textContent || "").replace(/\s+/g, " ").trim() })),
);
if (oldest.length !== 20) results.ok = false;
for (const [index, card] of oldest.entries()) {
  const slug = card.href.replace(/^\/podcast\//, "");
  const episode = catalog.episodes[index];
  const numbered = card.label.includes(`Ep. ${String(index + 1).padStart(2, "0")}`);
  if (!episode || episode.slug !== slug || !numbered) {
    fail(results.about.all, { ...card, expected: episode?.slug, numbered, reason: "oldest order or slug mismatch" });
    continue;
  }
  const played = results.episodes.find((row) => row.slug === slug && row.from === "direct");
  results.about.all.push({ ...card, slug, numbered, ok: !!played?.ok, guid: episode.guid });
  if (!played?.ok) results.ok = false;
}

// A card click has to land on the matching on-site player.
const firstOldest = oldest[0];
if (firstOldest?.href) {
  await page.locator("#podcast .ab-pod-card").first().click();
  await page.waitForURL(/\/podcast\/ep01-michael-vanshika/, { timeout: 15000 }).catch(() => {});
  const opened = await checkEpisode(catalog.episodes[0], "about-rail");
  if (!opened.ok || !page.url().includes("/podcast/ep01-michael-vanshika")) results.ok = false;
} else {
  results.ok = false;
}

await browser.close();
writeFileSync(`${OUT}/playback-check.json`, JSON.stringify(results, null, 2));
const failedEpisodes = results.episodes.filter((row) => !row.ok);
console.log(JSON.stringify({
  ok: results.ok,
  episodePages: results.episodes.length,
  failedEpisodes: failedEpisodes.map((row) => ({ slug: row.slug, http: row.http, src: row.src, frameTitle: row.frameTitle, frame403: row.frame403 })),
  newest: results.about.featured.length,
  oldest: results.about.all.length,
  neighbors: results.neighbors,
}, null, 2));
if (!results.ok) process.exit(1);
