import { describe, it, expect, beforeEach } from 'vitest';
import { indexCoinPairs, coinBadgeLabel, applyCoinBadges, matchesCoinFilter } from './coin-badges.js';

describe('Discover coin badges', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="grid">' +
      '<a class="work-card" href="/release/rhozeland"></a>' +
      '<a class="work-card" href="/project/sefra-cozal"></a>' +
      '<a class="work-card" href="/project/unpaired"></a>' +
      '</div>';
  });

  it('marks only the cards whose own record carries a mint', () => {
    const pairs = indexCoinPairs([
      { slug: 'rhozeland', coin_mint: '2bf8UbibdRF8wsi8pAeHHEgUnrsYXcAT4GBvzA5Cpump', coin_ticker: 'RHOZE' },
      { slug: 'sefra-cozal', coin_mint: '', coin_ticker: 'FAKE' },
    ]);
    const grid = document.getElementById('grid');
    expect(applyCoinBadges(grid, pairs)).toBe(1);
    expect(grid.querySelectorAll('.work-coin-badge')).toHaveLength(1);
    const badge = grid.querySelector('a[href="/release/rhozeland"] .work-onchain');
    expect(badge.textContent).toBe('On-chain ↗');
    expect(badge.getAttribute('aria-label')).toBe('Tokenized on RhozeOS');
    expect(badge.textContent).not.toMatch(/\$/);
  });

  it('badges archive cards from portfolio details too', () => {
    const pairs = indexCoinPairs([{ slug: 'sefra-cozal', coin_mint: '7khGn21aGKKAPi1LZF5EsdECdtyDcnYHtMKELrZDpump', coin_ticker: 'rhoze' }]);
    expect(applyCoinBadges(document.getElementById('grid'), pairs)).toBe(1);
    expect(document.querySelector('a[href="/project/sefra-cozal"] .work-onchain').textContent).toBe('On-chain ↗');
  });

  it('never badges a card twice', () => {
    const pairs = indexCoinPairs([{ slug: 'rhozeland', coin_mint: 'abc', coin_ticker: 'RHOZE' }]);
    const grid = document.getElementById('grid');
    applyCoinBadges(grid, pairs);
    applyCoinBadges(grid, pairs);
    expect(grid.querySelectorAll('.work-coin-badge')).toHaveLength(1);
  });

  it('never puts a ticker on the badge', () => {
    expect(coinBadgeLabel('')).toBe('On-chain');
    expect(coinBadgeLabel('$RHOZE')).toBe('On-chain');
  });
  it('filters to connected coins, excluding ticker-only and launch-requested projects', () => {
    applyCoinBadges(document.getElementById('grid'), indexCoinPairs([
      { slug: 'rhozeland', coin_mint: '7khGn21aGKKAPi1LZF5EsdECdtyDcnYHtMKELrZDpump' },
      { slug: 'sefra-cozal', coin_ticker: 'RHOZE', coin_launch_requested: true },
    ]));
    const cards = Array.from(document.querySelectorAll('.work-card'));
    expect(cards.filter(card => matchesCoinFilter(card, true)).map(card => card.getAttribute('href'))).toEqual(['/release/rhozeland']);
    expect(cards.filter(card => matchesCoinFilter(card, false))).toHaveLength(3);
  });
});
