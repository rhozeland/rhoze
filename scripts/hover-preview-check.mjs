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
      x: box.x + box.width / 2,
      y: box.y + Math.min(36, box.height / 3),
    };
  }, { sel: selector, i: index });
}

async function hoverAt(selector, index, shot) {
  await page.evaluate(({ sel, i }) => {
    const el = document.querySelectorAll(sel)[i];
    (el.querySelector('img') || el).scrollIntoView({ block: 'center' });
  }, { sel: selector, i: index });
  await page.waitForTimeout(200);
  const card = page.locator(selector).nth(index);
  if (shot) await card.screenshot({ path: `${OUT}/${shot}-before.png`, animations: 'disabled' });
  // Read the picture after the shot, because the shot can nudge the scroll.
  const box = await page.evaluate(({ sel, i }) => {
    const img = document.querySelectorAll(sel)[i].querySelector('img');
    const b = img.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + Math.min(48, b.height / 3) };
  }, { sel: selector, i: index });
  await page.mouse.move(0, 0);
  await page.mouse.move(box.x, box.y);
  let after = await readCard(selector, index);
  for (let t = 0; t < 8 && after.hasClip && (after.paused || Number(after.videoOpacity) < 0.9); t++) {
    await page.waitForTimeout(400);
    after = await readCard(selector, index);
  }
  if (shot) await card.screenshot({ path: `${OUT}/${shot}-after.png`, animations: 'disabled' });
  if (after.hasClip) {
    const playing = !after.paused && Number(after.videoOpacity) >= 0.9;
    if (!playing) throw new Error(`Hover clip did not play: ${after.title} ${JSON.stringify(after)}`);
  } else if (Number(after.imgOpacity) < 0.9) {
    throw new Error(`Hover hid a still that has no clip: ${after.title}`);
  }
  return after;
}

await page.goto(`${BASE}/discover.html?hover=1`, { waitUntil: 'networkidle', timeout: 40000 });
await page.waitForSelector('#projectsGrid .work-card');
const discoverSel = '#projectsGrid .work-card:not(.filtered-out)';
const discoverCount = await page.locator(discoverSel).count();
const discover = [];
let shotDiscover = false;
for (let i = 0; i < Math.min(6, discoverCount); i++) {
  const peek = await readCard(discoverSel, i);
  const shot = !shotDiscover && peek.hasClip ? 'hover-discover' : '';
  if (shot) shotDiscover = true;
  discover.push(await hoverAt(discoverSel, i, shot));
}
const noClip = await page.$$eval(discoverSel, (cards) => cards.filter((el) => !el.querySelector('video')).map((el) => ({
  title: (el.querySelector('h3')?.textContent || '').trim(),
  href: el.getAttribute('href') || '',
})));

await page.goto(`${BASE}/?hover=2`, { waitUntil: 'networkidle', timeout: 40000 });
await page.waitForSelector('.rz-picks-grid a');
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

if (!shotDiscover || !shotPick) throw new Error('Could not photograph a card that has a hover clip.');
console.log(JSON.stringify({ discover, selected, noClip }, null, 2));
await browser.close();
