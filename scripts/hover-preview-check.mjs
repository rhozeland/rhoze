// Hover the first six Work cards and every Selected work card.
// A card that has a clip must show it and keep it playing. A still must stay visible.
// Run with the site already up: node scripts/hover-preview-check.mjs
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const OUT = '/opt/cursor/artifacts';
const BASE = process.env.HOVER_BASE || 'http://127.0.0.1:5173';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
// A few Work clips live on the published site and are not in this checkout.
// Hand the player a real local mp4 so this check can still see the clip start.
const standIn = readFileSync(new URL('../public/videos/ess-b-just-call-me.mp4', import.meta.url));
await page.route('**/__l5e/**/*.mp4', (route) => route.fulfill({
  status: 200,
  contentType: 'video/mp4',
  body: standIn,
}));

async function readCard(selector, index) {
  return page.evaluate(({ sel, i }) => {
    const el = document.querySelectorAll(sel)[i];
    const video = el.querySelector('video');
    const img = el.querySelector('img');
    const box = (img || el).getBoundingClientRect();
    return {
      title: (el.querySelector('h3, b')?.textContent || '').trim(),
      href: el.getAttribute('href') || '',
      hasClip: !!video,
      preview: el.classList.contains('is-hover-preview'),
      paused: video ? video.paused : null,
      videoOpacity: video ? getComputedStyle(video).opacity : null,
      imgOpacity: img ? getComputedStyle(img).opacity : null,
      imgScale: img ? (() => { const t = getComputedStyle(img).transform; const m = /matrix\(([^)]+)\)/.exec(t); return m ? Math.abs(parseFloat(m[1])) : 1; })() : null,
      hot: el.matches(':hover'),
      x: box.x + box.width / 2,
      y: box.y + Math.min(36, box.height / 3),
    };
  }, { sel: selector, i: index });
}

async function hoverAt(selector, index, shot) {
  const clipOf = async () => page.evaluate(({ sel, i }) => {
    const el = document.querySelectorAll(sel)[i];
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const b = el.getBoundingClientRect();
    return { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.max(1, Math.min(b.width, 1400)), height: Math.max(1, Math.min(b.height, 800)) };
  }, { sel: selector, i: index });
  if (shot) await page.screenshot({ path: `${OUT}/${shot}-before.png`, clip: await clipOf() });
  await page.mouse.move(8, 8);
  const aim = await page.evaluate(({ sel, i }) => {
    const img = document.querySelectorAll(sel)[i].querySelector('img');
    img.scrollIntoView({ block: 'center', behavior: 'instant' });
    const b = img.getBoundingClientRect();
    return { x: Math.max(8, b.width / 2), y: Math.max(8, Math.min(80, b.height / 2)) };
  }, { sel: selector, i: index });
  await page.locator(selector).nth(index).locator('img').first().hover({ position: aim, force: true, timeout: 8000 });
  let after = await readCard(selector, index);
  if (!after.preview && !(after.hasClip && !after.paused && Number(after.videoOpacity) >= 0.9)) {
    await page.locator(selector).nth(index).locator('img').first().hover({ position: aim, force: true, timeout: 8000 });
    after = await readCard(selector, index);
  }
  // Opacity eases in, so the first frame can still read as hidden while the clip has started.
  for (let t = 0; t < 12 && after.hasClip && after.hot && (after.paused || Number(after.videoOpacity) < 0.9); t++) {
    await page.waitForTimeout(200);
    after = await readCard(selector, index);
  }
  if (shot) {
    const box = await page.evaluate(({ sel, i }) => {
      const b = document.querySelectorAll(sel)[i].getBoundingClientRect();
      return { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.max(1, Math.min(b.width, 1400)), height: Math.max(1, Math.min(b.height, 800)) };
    }, { sel: selector, i: index });
    await page.screenshot({ path: `${OUT}/${shot}-after.png`, clip: box });
  }
  if (after.hasClip) {
    const playing = !after.paused && Number(after.videoOpacity) >= 0.9;
    if (!playing) throw new Error(`Hover clip did not play: ${after.title} ${JSON.stringify(after)}`);
  } else {
    // The still hover takes about a second to finish growing.
    for (let t = 0; t < 6 && Number(after.imgScale) < 1.03; t++) {
      await page.waitForTimeout(250);
      after = await readCard(selector, index);
    }
    if (!after.hot) throw new Error(`Pointer missed the still: ${after.title}`);
    if (Number(after.imgOpacity) < 0.9) throw new Error(`Hover hid a still that has no clip: ${after.title}`);
    if (Number(after.imgScale) < 1.03) throw new Error(`Still did not grow on hover: ${after.title} ${JSON.stringify(after)}`);
  }
  return after;
}

async function scrollPage() {
  await page.evaluate(async () => {
    const step = 600;
    const height = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
}

await page.goto(`${BASE}/discover.html?hover=1`, { waitUntil: 'domcontentloaded', timeout: 40000 });
await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
await page.waitForSelector('#projectsGrid .work-card');
await page.waitForFunction(() => {
  const card = document.querySelector('a.work-card[href="/project/jsal-rising-phoenix"] video');
  return card && card.getAttribute('src');
}, { timeout: 15000 });
await scrollPage();
await page.screenshot({ path: `${OUT}/discover-full-d.png`, fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
await page.waitForSelector('#projectsGrid .work-card');
await scrollPage();
await page.screenshot({ path: `${OUT}/discover-full-m.png`, fullPage: true });
await page.setViewportSize({ width: 1440, height: 900 });
await page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
await page.waitForFunction(() => document.querySelector('a.work-card[href="/project/runners-club"] video'), { timeout: 15000 });
await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
// Curated order shuffles itself. Newest keeps every card still while the pointer moves.
await page.evaluate(() => document.querySelector('button[data-filter="newest"]').click());
await page.waitForFunction(() => {
  const y = window.scrollY;
  window.__rzLastY = window.__rzLastY ?? -1;
  const settled = window.__rzLastY === y;
  window.__rzLastY = y;
  return settled;
}, { timeout: 8000, polling: 150 });

const discoverSel = '#projectsGrid .work-card:not(.filtered-out)';
const discoverCount = await page.locator(discoverSel).count();
const discover = [];
for (let i = 0; i < discoverCount; i++) {
  const peek = await readCard(discoverSel, i);
  const shot = peek.href.endsWith('/jsal-rising-phoenix') ? 'hover-new-loop' : peek.href.endsWith('/recess') ? 'hover-still' : '';
  discover.push(await hoverAt(discoverSel, i, shot));
}
const noClip = discover.filter((row) => !row.hasClip).map((row) => ({ title: row.title, href: row.href }));
const withClip = discover.filter((row) => row.hasClip).map((row) => row.title);

await page.goto(`${BASE}/?hover=2`, { waitUntil: 'domcontentloaded', timeout: 40000 });
await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
await page.waitForSelector('.rz-picks-grid a');
await page.waitForFunction(() => document.querySelector('.rz-picks-grid a[href="/project/runners-club"] video'), { timeout: 15000 });
await page.evaluate(() => window.scrollTo(0, 0));
await page.screenshot({ path: `${OUT}/homepage.png` });
await page.evaluate(() => document.querySelector('.rz-picks').scrollIntoView({ block: 'start', behavior: 'instant' }));
await page.screenshot({ path: `${OUT}/selected-work.png`, clip: await page.evaluate(() => {
  const b = document.querySelector('.rz-picks').getBoundingClientRect();
  return { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.min(b.width, 1400), height: Math.min(b.height, 860) };
}) });
const pickSel = '.rz-picks-grid a';
const pickCount = await page.locator(pickSel).count();
const selected = [];
let shotPick = false;
for (let i = 0; i < pickCount; i++) {
  const peek = await readCard(pickSel, i);
  const shot = !shotPick && peek.hasClip ? 'hover-selected' : '';
  if (shot) shotPick = true;
  selected.push(await hoverAt(pickSel, i, shot));
}

async function shotFrame(slug, file) {
  await page.goto(`${BASE}/project/${slug}`, { waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.waitForTimeout(1600);
  const box = await page.evaluate(() => {
    const el = document.querySelector('.rz-cs-frame') || document.querySelector('.rz-cs-head');
    if (!el) return null;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const b = el.getBoundingClientRect();
    return { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.max(1, Math.min(b.width, 1400)), height: Math.max(1, Math.min(b.height, 820)) };
  });
  if (box) await page.screenshot({ path: `${OUT}/${file}`, clip: box });
  else await page.screenshot({ path: `${OUT}/${file}` });
}
await shotFrame('jsal-rising-phoenix', 'phoenix-hero-d.png');
await shotFrame('runners-club', 'runners-club-hero.png');
await shotFrame('toronto-wholesale-meats', 'twm-hero.png');

if (!shotPick) throw new Error('Could not photograph a Selected work clip.');
console.log(JSON.stringify({
  discoverCount: discover.length,
  playing: withClip.length,
  stillHover: noClip.length,
  withClip,
  noClip,
  selected: selected.map((row) => ({ title: row.title, hasClip: row.hasClip, paused: row.paused, imgScale: row.imgScale })),
}, null, 2));
await browser.close();
