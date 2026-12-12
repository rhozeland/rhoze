// A card gets an On-chain pill only when its own record carries a mint. Never by name, and never a ticker.
export function indexCoinPairs(rows) {
  const pairs = Object.create(null);
  for (const row of rows || []) {
    if (!row || !row.slug) continue;
    const mint = (row.coin_mint || '').trim();
    if (!mint) continue;
    const slug = String(row.slug).normalize('NFC').trim().toLowerCase();
    if (!slug) continue;
    const ticker = (row.coin_ticker || '').trim();
    if (!pairs[slug] || !pairs[slug].ticker) pairs[slug] = { mint, ticker };
  }
  return pairs;
}

export function coinBadgeLabel() {
  return 'On-chain';
}

export function matchesCoinFilter(card, connectedOnly) {
  return !connectedOnly || Boolean(card?.dataset.coinMint?.trim());
}

function slugFromHref(href) {
  const m = (href || '').match(/^\/(?:project|release)\/([^/?#]+)/);
  if (!m) return '';
  try {
    return decodeURIComponent(m[1]).normalize('NFC').trim().toLowerCase();
  } catch (err) {
    return '';
  }
}

export function applyCoinBadges(grid, pairs, appBase) {
  if (!grid || !pairs) return 0;
  const base = String(appBase || 'https://app.rhozeland.com').replace(/\/+$/, '');
  let added = 0;
  for (const card of grid.querySelectorAll('a.work-card[href], a.rz-case[href]')) {
    if (card.querySelector('.work-onchain')) continue;
    const slug = slugFromHref(card.getAttribute('href'));
    if (!slug) continue;
    const pair = pairs[slug];
    if (!pair) continue;
    card.dataset.coinMint = pair.mint;
    const badge = document.createElement('span');
    badge.className = 'work-onchain work-coin-badge';
    badge.title = 'Tokenized on RhozeOS';
    badge.setAttribute('role', 'link');
    badge.tabIndex = 0;
    badge.setAttribute('aria-label', 'Tokenized on RhozeOS');
    badge.textContent = coinBadgeLabel();
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = ' ↗';
    badge.appendChild(arrow);
    const href = base + '/project/' + encodeURIComponent(slug);
    const open = (event) => {
      event.preventDefault();
      event.stopPropagation();
      window.open(href, '_blank', 'noopener');
    };
    badge.addEventListener('click', open);
    badge.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') open(event); });
    card.appendChild(badge);
    added++;
  }
  return added;
}
