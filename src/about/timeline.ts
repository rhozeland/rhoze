// Public About story: seven chapters in year order, with hosted Bunny loops and local stills.
// Dates, titles, and captions stay inside the published record. Nothing here is invented.

export type TlStill = {
  kind: "still";
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  fit: "cover" | "contain";
};

export type TlLoop = {
  kind: "loop";
  src: string;
  hls: string;
  poster: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  holdPoster?: boolean;
  cropFilm?: boolean;
};

export type TlFilm = {
  kind: "film";
  src: string;
  hls: string;
  poster: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
};

export type TlMedia = TlStill | TlLoop | TlFilm;

export type TlLayout = "bleed" | "albums" | "layers" | "night" | "ink" | "worlds" | "close";

export type TlChapter = {
  id: string;
  code: string;
  years: string;
  yearMark: string;
  title: string;
  copy: string;
  rail: string;
  layout: TlLayout;
  stage: TlMedia;
  media: TlMedia[];
};

const bunny = "https://vz-4c4059c7-b21.b-cdn.net";

// Three short lines for the opening. The joined string stays available for tests and metadata.
export const INTRO_LINES = [
  "Rhozeland started in Toronto in 2016 as a circle of friends.",
  "Hip-hop, basketball, and late-night sessions came first.",
  "Ten years later, that same spirit drives a Toronto content house for artists, brands, and original worlds.",
] as const;

export const TIMELINE_INTRO = INTRO_LINES.join(" ");

export const ORIGIN_FILM: TlFilm = {
  kind: "film",
  src: `${bunny}/14588438-9575-4a14-873b-e18efb34a682/play_1080p.mp4`,
  hls: `${bunny}/14588438-9575-4a14-873b-e18efb34a682/playlist.m3u8`,
  poster: "/about/how-rhozeland-started-poster.webp",
  alt: "Founding friends walking and laughing on a Toronto street in natural daylight.",
  caption: "How Rhozeland started: friends, freestyles, and ten years of building together in Toronto.",
  width: 1920,
  height: 1080,
};

// Chapters render in this array order: community (start 2023) sits before the content house chapter.
export const ERAS: TlChapter[] = [
  {
    id: "chapter-01",
    code: "01",
    years: "2016 to 2017",
    yearMark: "2016",
    title: "A circle of friends",
    rail: "Friends",
    layout: "bleed",
    copy: "Before there was a company or a lease, there was a neighbourhood group in Toronto. Hip-hop, basketball, and freestyle sessions held them together. Making things side by side became the routine.",
    stage: {
      kind: "loop",
      src: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/play_1080p.mp4`,
      hls: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/playlist.m3u8`,
      poster: "/about/ch01-park-friends.webp",
      alt: "Friends from the early crew sitting together at a Toronto park.",
      caption: "Friends from the early crew sitting together at a Toronto park.",
      width: 1920,
      height: 1080,
    },
    media: [
      {
        kind: "loop",
        src: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/play_1080p.mp4`,
        hls: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/playlist.m3u8`,
        poster: "/about/ch01-park-friends.webp",
        alt: "Friends from the early crew sitting together at a Toronto park.",
        caption: "Friends from the early crew sitting together at a Toronto park.",
        width: 1920,
        height: 1080,
      },
      {
        kind: "still",
        src: "/about/ch01-circle-of-friends.webp",
        alt: "Three friends from the early Rhozeland crew smiling on a sunlit Toronto sidewalk.",
        caption: "Three friends from the early crew on a Toronto sidewalk.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch01-park-friends.webp",
        alt: "Friends from the early crew sitting together at a Toronto park.",
        caption: "Friends from the early crew sitting together at a Toronto park.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch01-sidewalk-crew.webp",
        alt: "The early crew walking along a Toronto sidewalk.",
        caption: "The early crew walking along a Toronto sidewalk.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-02",
    code: "02",
    years: "2018 to 2020",
    yearMark: "2018",
    title: "The first releases",
    rail: "Releases",
    layout: "albums",
    copy: "Sessions turned into finished records. In 2018, JulzMadeThisOne released Blast Processing and Sensimelia with the crew. On July 9, 2020, the group incorporated as Rhozeland Manifesto Design Inc. That October, Straightdizzy released Gotta Go featuring MARV.",
    stage: {
      kind: "still",
      src: "/about/ch02-blast-processing.webp",
      alt: "Official cover artwork for Blast Processing by JulzMadeThisOne.",
      caption: "Blast Processing, full-length album by JulzMadeThisOne (March 2018).",
      width: 1600,
      height: 1600,
      fit: "contain",
    },
    media: [
      {
        kind: "still",
        src: "/about/ch02-blast-processing.webp",
        alt: "Official cover artwork for Blast Processing by JulzMadeThisOne.",
        caption: "Blast Processing, full-length album by JulzMadeThisOne (March 2018).",
        width: 1600,
        height: 1600,
        fit: "contain",
      },
      {
        kind: "still",
        src: "/about/ch02-sensimelia.webp",
        alt: "Official cover artwork for Sensimelia by JulzMadeThisOne.",
        caption: "Sensimelia, full-length album by JulzMadeThisOne (2018).",
        width: 1600,
        height: 1600,
        fit: "contain",
      },
      {
        kind: "still",
        src: "/about/ch02-gotta-go.webp",
        alt: "Official widescreen title artwork for Gotta Go by Straightdizzy featuring MARV.",
        caption: "Gotta Go by Straightdizzy featuring MARV, Track 1 on Collection, Vol. 2 (October 2020).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-03",
    code: "03",
    years: "2021",
    yearMark: "2021",
    title: "First creative home",
    rail: "First home",
    layout: "layers",
    copy: "In 2021 the crew opened its first dedicated space on College St. Acoustic panels, monitors, and cloud lights made one room a shared home. That same year JulzMadeThisOne released 1998, with a yellow cassette run.",
    stage: {
      kind: "loop",
      src: `${bunny}/409f5811-dda9-4e19-b02c-2447bbbd2580/play_720p.mp4`,
      hls: `${bunny}/409f5811-dda9-4e19-b02c-2447bbbd2580/playlist.m3u8`,
      poster: "/about/ch03-first-home-college.webp",
      alt: "Inside the 2021 College St. space with acoustic wall panels, white reference monitors, desk, and glowing cloud lights.",
      caption: "The first dedicated Rhozeland space on College St., Toronto (2021).",
      width: 1920,
      height: 1079,
    },
    media: [
      {
        kind: "still",
        src: "/about/ch03-first-home-college.webp",
        alt: "Inside the 2021 College St. space with acoustic wall panels, white reference monitors, desk, and glowing cloud lights.",
        caption: "The first dedicated Rhozeland space on College St., Toronto (2021).",
        width: 1920,
        height: 1079,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch03-julz-1998.webp",
        alt: "Official cover artwork for 1998 by JulzMadeThisOne.",
        caption: "1998, full-length album by JulzMadeThisOne (2021).",
        width: 1600,
        height: 1595,
        fit: "contain",
      },
      {
        kind: "still",
        src: "/about/ch03-julz-1998-cassette.webp",
        alt: "Yellow 90-minute cassette tape inside a clear case for JulzMadeThisOne's 1998 release.",
        caption: "Physical 90-minute cassette edition for 1998 (2021).",
        width: 1600,
        height: 1600,
        fit: "contain",
      },
    ],
  },
  {
    id: "chapter-04",
    code: "04",
    years: "2023 to 2026",
    yearMark: "2023",
    title: "Building the community",
    rail: "Community",
    layout: "night",
    copy: "From 2023, open sessions and live rooms brought Toronto artists, engineers, and founders together. In May 2026 that community took a weekly shape with The Rhoze Podcast.",
    stage: {
      kind: "loop",
      src: `${bunny}/74fa2e61-8caf-4daa-bfeb-10588f55d4b4/play_1080p.mp4`,
      hls: `${bunny}/74fa2e61-8caf-4daa-bfeb-10588f55d4b4/playlist.m3u8`,
      poster: "/about/ch05-community-loop.webp",
      alt: "A live performance from the early Rhozeland years, with a performer on stage under red lights.",
      caption: "A live performance from the early Rhozeland years.",
      width: 1920,
      height: 1080,
      cropFilm: true,
    },
    media: [
      {
        kind: "still",
        src: "/about/ch05-community-room.webp",
        alt: "Guests and crew inside a pink-lit Rhozeland community night, with a RHOZE backdrop in the room.",
        caption: "Inside a Rhozeland community night (2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch05-community-night-entrance.webp",
        alt: "The entrance area of a Rhozeland community night under pink lighting.",
        caption: "Guests arriving at a Rhozeland community night (2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch05-community-night-guests.webp",
        alt: "Guests seated and standing together under red lighting at a Rhozeland community night.",
        caption: "Artists and guests hanging out at a Rhozeland community night (2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-05",
    code: "05",
    years: "2023 to 2026",
    yearMark: "2023",
    title: "Becoming a content house",
    rail: "Content house",
    layout: "ink",
    copy: "The in-house records grew into a Toronto content house. Runner's Club has four years of seasonal campaigns. Sefra for Cozal was shot in one day and passed 101,000 views. JSAL's concert used more than one camera. Toronto Blockchain Week had 17 live stage sessions, delivered the same day.",
    stage: {
      kind: "loop",
      src: `${bunny}/b8001745-d0c3-4a36-8d45-e9af7d101ba4/play_720p.mp4`,
      hls: `${bunny}/b8001745-d0c3-4a36-8d45-e9af7d101ba4/playlist.m3u8`,
      poster: "/about/ch04-runners-club.webp",
      alt: "Sunlit portrait from a Rhozeland campaign shoot for Toronto apparel brand Runner's Club.",
      caption: "Runner's Club: four consecutive years of Toronto apparel campaigns (2023 to 2026).",
      width: 1600,
      height: 900,
      holdPoster: true,
    },
    media: [
      {
        kind: "still",
        src: "/about/ch04-runners-club.webp",
        alt: "Sunlit portrait from a Rhozeland campaign shoot for Toronto apparel brand Runner's Club.",
        caption: "Runner's Club: four consecutive years of Toronto apparel campaigns (2023 to 2026).",
        width: 1600,
        height: 900,
        fit: "cover",
      },
      {
        kind: "loop",
        src: `${bunny}/99898bac-409b-4fa8-a03e-24c5d543693b/play_720p.mp4`,
        hls: `${bunny}/99898bac-409b-4fa8-a03e-24c5d543693b/playlist.m3u8`,
        poster: "/about/ch04-sefra-cozal.webp",
        alt: "Night drive frame from the Sefra narrative film shot in Toronto for Cozal.",
        caption: "Sefra for Cozal: narrative film shot across Toronto in one day, past 101,000 views (February 2026).",
        width: 1920,
        height: 1080,
      },
      {
        kind: "still",
        src: "/about/ch04-sefra-cozal.webp",
        alt: "Cinematic frame from the Sefra narrative film shot in Toronto for Cozal.",
        caption: "Sefra for Cozal: narrative film shot across Toronto in one day, past 101,000 views (February 2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "loop",
        src: `${bunny}/de0f7460-cb8f-40df-b4a7-9b87427615da/play_720p.mp4`,
        hls: `${bunny}/de0f7460-cb8f-40df-b4a7-9b87427615da/playlist.m3u8`,
        poster: "/about/ch04-rising-phoenix.webp",
        alt: "Stage performance from the Rising Phoenix concert coverage for JSAL.",
        caption: "Rising Phoenix: multi-camera debut album concert coverage for JSAL at The Rec Room Square One (May 2026).",
        width: 1600,
        height: 893,
      },
      {
        kind: "still",
        src: "/about/ch04-rising-phoenix.webp",
        alt: "Lit stage portrait of JSAL from the Rising Phoenix concert coverage.",
        caption: "Rising Phoenix: multi-camera debut album concert coverage for JSAL at The Rec Room Square One (May 2026).",
        width: 1600,
        height: 893,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch04-toronto-blockchain-week.webp",
        alt: "Four panelists seated during Toronto Blockchain Week as a Rhozeland camera operator films from the side.",
        caption: "Toronto Blockchain Week: two days, 17 stage sessions, and same-day social delivery for Web3 TO (November 2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-06",
    code: "06",
    years: "2025 to 2026",
    yearMark: "2025",
    title: "In-house worlds",
    rail: "Worlds",
    layout: "worlds",
    copy: "Rhozeland also builds original worlds it owns. In July 2025, Michael Lé showed Server Incognito at Inter/Access for Vector Festival. In 2026 the team built Solstalgia Mall, a playable liminal horror game set in a 1990s department-store mall.",
    stage: {
      kind: "loop",
      src: `${bunny}/ccebb470-cf86-4034-a49a-40a0f3fae0ab/play_720p.mp4`,
      hls: `${bunny}/ccebb470-cf86-4034-a49a-40a0f3fae0ab/playlist.m3u8`,
      poster: "/about/ch06-solstalgia-mall.webp",
      alt: "Inside Solstalgia Mall showing checkered tile floors, a small robot, and the glowing pink Solstalgia sign.",
      caption: "Solstalgia Mall: playable 1990s liminal horror game made in Toronto, with trailers and a shop collection (2026).",
      width: 1920,
      height: 1080,
    },
    media: [
      {
        kind: "still",
        src: "/about/ch06-server-incognito.webp",
        alt: "Street-facing gallery window installation for Server Incognito with printed artwork and a wall screen.",
        caption: "Server Incognito: temporal web installation at Inter/Access for Vector Festival (July 2025).",
        width: 1600,
        height: 900,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch06-solstalgia-mall.webp",
        alt: "Inside Solstalgia Mall showing checkered tile floors, a small robot, and the glowing pink Solstalgia sign.",
        caption: "Solstalgia Mall: playable 1990s liminal horror game made in Toronto, with trailers and a shop collection (2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-07",
    code: "07",
    years: "Today",
    yearMark: "Now",
    title: "Where Rhozeland is now",
    rail: "Today",
    layout: "close",
    copy: "Ten years in, Rhozeland is a mobile Toronto content house. The team shoots, cuts, and delivers across the city, and still builds its own community and original worlds.",
    stage: {
      kind: "still",
      src: "/about/ch07-michael-vanshika-podcast.webp",
      alt: "Michael Lé and Vanshika Khanna seated with microphones at The Rhoze Podcast table.",
      caption: "Michael Lé and Vanshika Khanna recording The Rhoze Podcast (2026).",
      width: 1920,
      height: 1080,
      fit: "cover",
    },
    media: [
      {
        kind: "still",
        src: "/about/ch07-michael-vanshika-podcast.webp",
        alt: "Michael Lé and Vanshika Khanna seated with microphones at The Rhoze Podcast table.",
        caption: "Michael Lé and Vanshika Khanna recording The Rhoze Podcast (2026).",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
];

export const PODCAST_FEATURED = [
  {
    slug: "ep01-michael-vanshika",
    src: "/about/pod-ep01-michael-vanshika.webp",
    caption: "Ep. 01: From a content house to a tech ecosystem, with Michael Lé and Vanshika Khanna (May 17, 2026).",
    alt: "Podcast thumbnail showing Vanshika Khanna and Michael Lé during the premiere episode of The Rhoze Podcast.",
    width: 1600,
    height: 900,
  },
  {
    slug: "ep17-meesch",
    src: "/about/pod-ep17-meesch.webp",
    caption: "Ep. 17: Community building, authenticity, and creative evolution, with Meesch (October 11, 2026).",
    alt: "Podcast thumbnail showing Meesch and Michael Lé for Episode 17 of The Rhoze Podcast.",
    width: 1600,
    height: 900,
  },
  {
    slug: "ep20-carina",
    src: "/about/pod-ep20-carina.webp",
    caption: "Ep. 20: Independent artist advice and brand building, with Carina (December 14, 2026).",
    alt: "Podcast thumbnail showing Michael Lé and Carina for Episode 20 of The Rhoze Podcast.",
    width: 1600,
    height: 900,
  },
] as const;
