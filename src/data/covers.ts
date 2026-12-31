/** Public posters and loops. The homepage reads the same object from public/covers.json.
 *  poster is the 16:10 still. hero is the 16:9 still. Work cards use the hero, because the Discover frame is 16:9.
 *  A weak still stays on Work and off the homepage hero row. Saunoa is not in this list.
 *  Swapping a file here does not change the card frame. */
export const COVER_RATIO = "16 / 9";
export const WORK_RATIO = "16 / 10";
export type CoverEntry = { cover?: string; focal?: string; poster: string; hero: string; loop?: string; loop16x9?: string; weak?: true; focus?: string; fit?: "contain" };

export const COVERS: Record<string, CoverEntry> = {
  "angels-in-the-snow-cozal": {
    // Official still, cropped above the title so both faces stay whole.
    // The night-drive clip is Sefra footage, so cards keep this still until Angels has its own loop.
    "poster": "/covers/angels-in-the-snow-cozal.webp",
    "hero": "/covers/angels-in-the-snow-cozal-16x9.webp",
    "focal": "50% 42%"
  },
  "perfection-monee-fingaz-1cuzzmn": {
    // Official still. The full film plays on the project page.
    "poster": "/covers/perfection-monee-fingaz-1cuzzmn.webp",
    "hero": "/covers/perfection-monee-fingaz-1cuzzmn-16x9.webp",
    "focal": "42% 40%"
  },
  "runners-club": {
    // Sprint toward camera. The poster is the 4:5 card crop so both faces stay in the homepage tile.
    "poster": "/covers/runners-club.webp",
    "hero": "/covers/runners-club-16x9.webp",
    "focal": "50% 42%",
    "loop": "/covers/runners-club.mp4",
    "loop16x9": "/covers/runners-club-16x9.mp4"
  },
  "sefra-cozal": {
    // Shelter frame of Cozal, face fully in the card. The megaphone close-up cut the profile and hid the eyes.
    "poster": "/covers/sefra-cozal.webp",
    "hero": "/covers/sefra-cozal-16x9.webp",
    "focal": "50% 32%",
    // Project header keeps the full Sefra film. The homepage hero plays the shorter shelter loop.
    "loop": "/covers/sefra-cozal-16x9.mp4",
    "loop16x9": "/covers/sefra-cozal-16x9.mp4"
  },
  "just-call-me-ess-b": {
    "poster": "/covers/just-call-me-ess-b.webp",
    "hero": "/covers/just-call-me-ess-b-16x9.webp",
    "focal": "48% 36%",
    "loop": "/covers/just-call-me-ess-b.mp4",
    "loop16x9": "/covers/just-call-me-ess-b-16x9.mp4"
  },
  "mansa-musa-monee-fingaz": {
    "poster": "/covers/mansa-musa-monee-fingaz.webp",
    "hero": "/covers/mansa-musa-monee-fingaz-16x9.webp"
  },
  "who-runs-the-world-runner-s-club": {
    "poster": "/covers/who-runs-the-world-runner-s-club.webp",
    "hero": "/covers/who-runs-the-world-runner-s-club-16x9.webp",
    "weak": true
  },
  "solstalgia-mall": {
    "poster": "/covers/solstalgia-mall.webp",
    "hero": "/covers/solstalgia-mall-16x9.webp",
    "loop": "/covers/solstalgia-mall.mp4",
    "loop16x9": "/covers/solstalgia-mall-16x9.mp4"
  },
  "house-of-horror-2026": {
    "poster": "/covers/house-of-horror-2026.webp",
    "hero": "/covers/house-of-horror-2026-16x9.webp"
  },
  "semiah-after-the-night-ends": {
    "poster": "/covers/semiah-after-the-night-ends.webp",
    "hero": "/covers/semiah-after-the-night-ends-16x9.webp",
    "focal": "38% 36%",
    "loop": "/videos/after-the-night-ends.mp4",
    "loop16x9": "/videos/after-the-night-ends.mp4"
  },
  "recess": {
    // Full album art, balloon, both figures and the label, fitted inside the card.
    "poster": "/covers/recess.webp",
    "hero": "/covers/recess-16x9.webp",
    "focal": "50% 50%"
  },
  "fus": {
    "poster": "/covers/fus.webp",
    "hero": "/covers/fus-16x9.webp"
  },
  "feel-like-a-superhero-monee-fingaz": {
    "poster": "/covers/feel-like-a-superhero-monee-fingaz.webp",
    "hero": "/covers/feel-like-a-superhero-monee-fingaz-16x9.webp"
  },
  "gotta-go-straightdizzy-marv": {
    "poster": "/covers/gotta-go-straightdizzy-marv.webp",
    "hero": "/covers/gotta-go-straightdizzy-marv-16x9.webp",
    "weak": true
  },
  "2027-vampurp": {
    "poster": "/covers/2027-vampurp.webp",
    "hero": "/covers/2027-vampurp-16x9.webp",
    "weak": true
  },
  "holy-water-cozal": {
    "poster": "/covers/holy-water-cozal.webp",
    "hero": "/covers/holy-water-cozal-16x9.webp",
    // Liquid-wall portrait. The full head stays in the card, face in the centre.
    "focal": "50% 34%",
    "loop": "/covers/holy-water-cozal-16x9.mp4",
    "loop16x9": "/covers/holy-water-cozal-16x9.mp4"
  },
  "fate-dubzy33": {
    "poster": "/covers/fate-dubzy33.webp",
    "hero": "/covers/fate-dubzy33-16x9.webp"
  },
  "lucky-charm-carina": {
    "poster": "/covers/lucky-charm-carina.webp",
    "hero": "/covers/lucky-charm-carina-16x9.webp",
    "weak": true
  },
  "bombaaa-monee-fingaz-1cuzzmn": {
    "poster": "/covers/bombaaa-monee-fingaz-1cuzzmn.webp",
    "hero": "/covers/bombaaa-monee-fingaz-1cuzzmn-16x9.webp",
    "weak": true
  },
  "we-the-ones-monee-fingaz-1cuzzmn": {
    "poster": "/covers/we-the-ones-monee-fingaz-1cuzzmn.webp",
    "hero": "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.webp",
    "loop": "/covers/we-the-ones-monee-fingaz-1cuzzmn.mp4",
    "loop16x9": "/covers/we-the-ones-monee-fingaz-1cuzzmn-16x9.mp4"
  },
  "in-2-deep-monee-fingaz-1cuzzmn": {
    "poster": "/covers/in-2-deep-monee-fingaz-1cuzzmn.webp",
    "hero": "/covers/in-2-deep-monee-fingaz-1cuzzmn-16x9.webp"
  },
  "nothing-at-all-semiah": {
    "poster": "/covers/nothing-at-all-semiah.webp",
    "hero": "/covers/nothing-at-all-semiah-16x9.webp",
    "weak": true
  },
  "united-mma-sponsorship-bk-whiskey": {
    "poster": "/covers/united-mma-sponsorship-bk-whiskey.webp",
    "hero": "/covers/united-mma-sponsorship-bk-whiskey-16x9.webp",
    "weak": true
  },
  "milad-zareian-bk-whiskey": {
    "poster": "/covers/milad-zareian-bk-whiskey.webp",
    "hero": "/covers/milad-zareian-bk-whiskey-16x9.webp",
    "weak": true
  },
  "salar-gholami-bk-whiskey": {
    "poster": "/covers/salar-gholami-bk-whiskey.webp",
    "hero": "/covers/salar-gholami-bk-whiskey-16x9.webp",
    "weak": true
  },
  "the-greatest-gift-cozal": {
    "poster": "/covers/the-greatest-gift-cozal.webp",
    "hero": "/covers/the-greatest-gift-cozal-16x9.webp"
  },
  "lisa-cozal": {
    "poster": "/covers/lisa-cozal.webp",
    "hero": "/covers/lisa-cozal-16x9.webp"
  },
  "show-me-something-marv": {
    "poster": "/covers/show-me-something-marv.webp",
    "hero": "/covers/show-me-something-marv-16x9.webp",
    // Local film so the project header is never a black frame.
    "loop": "/videos/marv-show-me-something.mp4",
    "loop16x9": "/videos/marv-show-me-something.mp4"
  },
  "withdrawals-semiah": {
    "poster": "/covers/withdrawals-semiah.webp",
    "hero": "/covers/withdrawals-semiah-16x9.webp"
  },
  "no-one-to-love-gaeln": {
    "poster": "/covers/no-one-to-love-gaeln.webp",
    "hero": "/covers/no-one-to-love-gaeln-16x9.webp",
    "weak": true
  },
  "surfin-straightdizzy": {
    "poster": "/covers/surfin-straightdizzy.webp",
    "hero": "/covers/surfin-straightdizzy-16x9.webp"
  },
  "figure-it-out-mee-ch": {
    "poster": "/covers/figure-it-out-mee-ch.webp",
    "hero": "/covers/figure-it-out-mee-ch-16x9.webp"
  },
  "blast-processing-julzmadethisone": {
    "poster": "/covers/blast-processing-julzmadethisone.webp",
    "hero": "/covers/blast-processing-julzmadethisone-16x9.webp"
  },
  "sensimelia-julzmadethisone": {
    "poster": "/covers/sensimelia-julzmadethisone.webp",
    "hero": "/covers/sensimelia-julzmadethisone-16x9.webp"
  },
  "1998-julzmadethisone": {
    "poster": "/covers/1998-julzmadethisone.webp",
    "hero": "/covers/1998-julzmadethisone-16x9.webp"
  },
  "baby-blue-godfrey-noir": {
    "poster": "/covers/baby-blue-godfrey-noir.webp",
    "hero": "/covers/baby-blue-godfrey-noir-16x9.webp"
  },
  "3561-luckz": {
    "poster": "/covers/3561-luckz.webp",
    "hero": "/covers/3561-luckz-16x9.webp",
    "weak": true
  },
  "bank-marv": {
    "poster": "/covers/bank-marv.webp",
    "hero": "/covers/bank-marv-16x9.webp"
  },
  "60-seconds-luckz": {
    "poster": "/covers/60-seconds-luckz.webp",
    "hero": "/covers/60-seconds-luckz-16x9.webp"
  },
  "envy-luckz": {
    "poster": "/covers/envy-luckz.webp",
    "hero": "/covers/envy-luckz-16x9.webp",
    "weak": true
  },
  "bet-the-house-lex-carter": {
    "poster": "/covers/bet-the-house-lex-carter.webp",
    "hero": "/covers/bet-the-house-lex-carter-16x9.webp"
  },
  "night-come-luckz": {
    "poster": "/covers/night-come-luckz.webp",
    "hero": "/covers/night-come-luckz-16x9.webp"
  },
  "on-my-own-luckz": {
    "poster": "/covers/on-my-own-luckz.webp",
    "hero": "/covers/on-my-own-luckz-16x9.webp",
    "weak": true
  },
  "for-the-dot-luckz": {
    "poster": "/covers/for-the-dot-luckz.webp",
    "hero": "/covers/for-the-dot-luckz-16x9.webp",
    "weak": true
  },
  "dead-2-me-maizy-f": {
    "poster": "/covers/dead-2-me-maizy-f.webp",
    "hero": "/covers/dead-2-me-maizy-f-16x9.webp"
  },
  "indigo-son-indigo-son": {
    "poster": "/covers/indigo-son-indigo-son.webp",
    "hero": "/covers/indigo-son-indigo-son-16x9.webp"
  },
  "be-someone-indigo-son": {
    "poster": "/covers/be-someone-indigo-son.webp",
    "hero": "/covers/be-someone-indigo-son-16x9.webp"
  },
  "sonic-boy-sonicrealm": {
    "poster": "/covers/sonic-boy-sonicrealm.webp",
    "hero": "/covers/sonic-boy-sonicrealm-16x9.webp",
    "weak": true
  },
  "ella-quiere-baila-p-j-c": {
    "poster": "/covers/ella-quiere-baila-p-j-c.webp",
    "hero": "/covers/ella-quiere-baila-p-j-c-16x9.webp"
  },
  "m-c-marv": {
    "poster": "/covers/m-c-marv.webp",
    "hero": "/covers/m-c-marv-16x9.webp",
    "weak": true
  },
  "privilege-jevy": {
    "poster": "/covers/privilege-jevy.webp",
    "hero": "/covers/privilege-jevy-16x9.webp",
    "weak": true
  },
  "swish-straightdizzy": {
    "poster": "/covers/swish-straightdizzy.webp",
    "hero": "/covers/swish-straightdizzy-16x9.webp",
    "weak": true
  },
  "lost-straightdizzy": {
    "poster": "/covers/lost-straightdizzy.webp",
    "hero": "/covers/lost-straightdizzy-16x9.webp",
    "weak": true
  },
  "on-your-own-straightdizzy": {
    "poster": "/covers/on-your-own-straightdizzy.webp",
    "hero": "/covers/on-your-own-straightdizzy-16x9.webp",
    "weak": true
  },
  "sonicboy-2-sonicrealm-gk-marv": {
    "poster": "/covers/sonicboy-2-sonicrealm-gk-marv.webp",
    "hero": "/covers/sonicboy-2-sonicrealm-gk-marv-16x9.webp",
    "weak": true
  },
  "home-for-the-holidays-3-lex-carter-marv": {
    "poster": "/covers/home-for-the-holidays-3-lex-carter-marv.webp",
    "hero": "/covers/home-for-the-holidays-3-lex-carter-marv-16x9.webp",
    "weak": true
  },
  "on-my-mind-marv-julz": {
    "poster": "/covers/on-my-mind-marv-julz.webp",
    "hero": "/covers/on-my-mind-marv-julz-16x9.webp"
  },
  "7pm-on-college-st-lex-carter-marv": {
    "poster": "/covers/7pm-on-college-st-lex-carter-marv.webp",
    "hero": "/covers/7pm-on-college-st-lex-carter-marv-16x9.webp"
  },
  "iceland-pickups": {
    "poster": "/covers/iceland-pickups.webp",
    "hero": "/covers/iceland-pickups-16x9.webp"
  },
  "server-incognito": {
    "poster": "/covers/server-incognito.webp",
    "hero": "/covers/server-incognito-16x9.webp",
    "loop": "/covers/server-incognito.mp4",
    "loop16x9": "/covers/server-incognito-16x9.mp4"
  },
  "jsal-rising-phoenix": {
    // Studio portrait. The event hover clip cuts faces, so cards keep this still.
    "cover": "/covers/jsal-rising-phoenix-16x9.webp",
    "focal": "50% 22%",
    "poster": "/covers/jsal-rising-phoenix-16x9.webp",
    "hero": "/covers/jsal-rising-phoenix-16x9.webp"
  },
  "vibrant-media-night": {
    "poster": "/covers/vibrant-media-night.webp",
    "hero": "/covers/vibrant-media-night-16x9.webp",
    "loop": "/covers/vibrant-media-night.mp4",
    "loop16x9": "/covers/vibrant-media-night-16x9.mp4"
  },
  "cafe-drambuie": {
    // Gallery still of the guest with the full face in frame. The hover reel is recipe title cards, so the card stays on this picture.
    "poster": "/covers/cafe-drambuie.webp",
    "hero": "/covers/cafe-drambuie-16x9.webp",
    "focal": "72% 40%"
  },
  "ebay-live": {
    // Sharp Pikachu holo still, cropped past the grey wall strips so the card and sleeve fill the tile. The hover loop stays on the card-pull clip, so the poster does not have to match frame one.
    "poster": "/covers/ebay-live.webp",
    "hero": "/covers/ebay-live-16x9.webp",
    "focal": "50% 50%",
    "loop": "/covers/ebay-live.mp4",
    "loop16x9": "/covers/ebay-live-16x9.mp4"
  },
  "next-stop-japan": {
    "poster": "/covers/next-stop-japan.webp",
    "hero": "/covers/next-stop-japan-16x9.webp"
  },
  "vero-media-mixer": {
    "poster": "/covers/vero-media-mixer.webp",
    "hero": "/covers/vero-media-mixer-16x9.webp"
  },
  "emote-temple-2": {
    "poster": "/covers/emote-temple-2.webp",
    "hero": "/covers/emote-temple-2-16x9.webp"
  },
  "flvmeland": {
    "poster": "/covers/flvmeland.webp",
    "hero": "/covers/flvmeland-16x9.webp"
  },
  "capital-conquest": {
    "poster": "/covers/capital-conquest.webp",
    "hero": "/covers/capital-conquest-16x9.webp"
  },
  "haunted-harbour": {
    "poster": "/covers/haunted-harbour.webp",
    "hero": "/covers/haunted-harbour-16x9.webp"
  },
  "toronto-blockchain-week": {
    "poster": "/covers/toronto-blockchain-week.webp",
    "hero": "/covers/toronto-blockchain-week-16x9.webp",
    "focal": "50% 42%"
  },
  "ooak": {
    // Cover is the studio frame of Ooak, face fully in view. The bagel-shop shoot stays in the gallery.
    "poster": "/covers/ooak-cover.webp",
    "hero": "/covers/ooak-cover.webp",
    "focal": "54% 42%"
  }
};
