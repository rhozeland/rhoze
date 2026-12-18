// Public milestones already published on the site: the pitch story, case studies, and the archive.
// Dates, titles and pictures come from those records. Nothing here is invented.

export type TlMedia = { src: string; alt: string };
export type TlLink = { href: string; label: string };

export type TlEntry = {
  id: string;
  year: string;
  title: string;
  copy: string;
  meta?: string;
  links?: TlLink[];
  media: TlMedia[];
};

export type TlEra = {
  id: string;
  code: string;
  years: string;
  title: string;
  copy: string;
  media: TlMedia[];
  entries: TlEntry[];
};

export const TIMELINE_INTRO =
  "Rhozeland is a Toronto content house. The record starts in 2016, with a circle of friends making music and visuals, and runs through the rooms, releases and client work since.";

export const ERAS: TlEra[] = [
  {
    id: "era-01",
    code: "ERA 01",
    years: "2016–2021",
    title: "A circle of friends",
    copy: "Music and visuals with independent artists in Toronto. A circle of friends sharing music, art, and culture. In 2021 the circle had a first home: a co-working space on College St. for visual and sound creatives.",
    media: [
      { src: "/images/timeline-2016.webp", alt: "Rhozeland in 2016" },
      { src: "/images/julz-blast-processing.webp", alt: "Blast Processing by JulzMadeThisOne, March 2018" },
      { src: "/images/straightdizzy-gotta-go-thumb.webp", alt: "Gotta Go by Straightdizzy and MARV, September 2020" },
      { src: "/images/timeline-2021.webp", alt: "Rhozeland in 2021" },
    ],
    entries: [
      {
        id: "y-2016",
        year: "2016",
        title: "Rhozeland begins",
        copy: "Music and visuals with independent artists in Toronto. A circle of friends sharing music, art, and culture.",
        meta: "Toronto",
        links: [{ href: "https://www.youtube.com/watch?v=9rxMdl_mQws", label: "How Rhozeland started" }],
        media: [{ src: "/images/timeline-2016.webp", alt: "Rhozeland in 2016" }],
      },
      {
        id: "y-2018",
        year: "2018",
        title: "Blast Processing and Sensimelia",
        copy: "Full releases with JulzMadeThisOne. Blast Processing in March 2018. Sensimelia in December 2018.",
        meta: "JulzMadeThisOne",
        links: [
          { href: "/project/blast-processing-julzmadethisone", label: "Blast Processing" },
          { href: "/project/sensimelia-julzmadethisone", label: "Sensimelia" },
        ],
        media: [
          { src: "/images/julz-blast-processing.webp", alt: "Blast Processing artwork" },
          { src: "/images/julz-sensimelia.webp", alt: "Sensimelia artwork" },
        ],
      },
      {
        id: "y-2020",
        year: "2020",
        title: "Gotta Go",
        copy: "September 2020. Gotta Go, with Straightdizzy and MARV.",
        meta: "Straightdizzy, MARV",
        links: [{ href: "/project/gotta-go-straightdizzy-marv", label: "Gotta Go" }],
        media: [{ src: "/images/straightdizzy-gotta-go-thumb.webp", alt: "Gotta Go" }],
      },
      {
        id: "y-2021",
        year: "2021",
        title: "First creative home",
        copy: "A co-working space on College St. for visual and sound creatives. That September, 1998 with JulzMadeThisOne.",
        meta: "College St., Toronto",
        links: [{ href: "/project/1998-julzmadethisone", label: "1998" }],
        media: [
          { src: "/images/timeline-2021.webp", alt: "Rhozeland in 2021" },
          { src: "/images/julz-1998.webp", alt: "1998 by JulzMadeThisOne" },
        ],
      },
    ],
  },
  {
    id: "era-02",
    code: "ERA 02",
    years: "2022–2024",
    title: "In the room",
    copy: "Rhozeland and Vero Media wanted engineers, producers, artists and videographers in one room. The mixers were free. The same years hold the shows and the first campaigns.",
    media: [
      { src: "/galleries/vero-media/01.jpg", alt: "Vero Media Mixer" },
      { src: "/covers/semiah-after-the-night-ends-16x9.webp", alt: "After The Night Ends, Semiah Smith, June 30, 2023" },
      { src: "/galleries/flvmeland-2/01.jpg", alt: "FLVMELAND at the Drake Hotel, December 8, 2023" },
      { src: "/galleries/runners-club/01.webp", alt: "Runner's Club" },
    ],
    entries: [
      {
        id: "y-vero",
        year: "2022–2023",
        title: "Vero Media Mixers",
        copy: "A free mixer series for Toronto musicians and artists, co-produced with Vero Media. Meet N Greet in December 2022, a marketing event on March 10, 2023, and Mixer 003 on June 23, 2023.",
        meta: "Toronto · Co-produced with Vero Media",
        links: [{ href: "/project/vero-media-mixer", label: "Vero Media Mixer" }],
        media: [
          { src: "/galleries/vero-media/01.jpg", alt: "Vero Media Mixer" },
          { src: "/galleries/vero-media/02.jpg", alt: "Vero Media Mixer" },
          { src: "/galleries/vero-media/03.jpg", alt: "Vero Media Mixer" },
          { src: "/images/timeline-2023.webp", alt: "Vero Media Mixers, 2023" },
        ],
      },
      {
        id: "y-semiah",
        year: "2023",
        title: "After The Night Ends",
        copy: "June 30, 2023. Coverage of Semiah Smith's show: an event film, three cuts and 54 edited photos.",
        meta: "Semiah Smith",
        links: [{ href: "/project/semiah-after-the-night-ends", label: "After The Night Ends" }],
        media: [
          { src: "/covers/semiah-after-the-night-ends-16x9.webp", alt: "After The Night Ends" },
          { src: "/galleries/semiah-after-the-night-ends/01.webp", alt: "After The Night Ends" },
        ],
      },
      {
        id: "y-flvme",
        year: "2023",
        title: "FLVMELAND at the Drake",
        copy: "December 8, 2023. Product shots, rehearsal and event coverage for Maison Flvme at the Drake Hotel.",
        meta: "Maison Flvme · Drake Hotel",
        links: [{ href: "/project/flvmeland", label: "FLVMELAND" }],
        media: [
          { src: "/galleries/flvmeland-2/01.jpg", alt: "FLVMELAND at the Drake Hotel" },
          { src: "/galleries/flvmeland-2/02.jpg", alt: "FLVMELAND at the Drake Hotel" },
          { src: "/galleries/flvmeland-2/03.jpg", alt: "FLVMELAND at the Drake Hotel" },
        ],
      },
      {
        id: "y-runners",
        year: "2023–2026",
        title: "Runner's Club",
        copy: "Campaign work every year from 2023 to 2026. Runner's Club is a Toronto apparel brand. Each drop is its own shoot: talent, wardrobe, a film and stills.",
        meta: "Toronto apparel",
        links: [{ href: "/project/runners-club", label: "Runner's Club" }],
        media: [
          { src: "/galleries/runners-club/01.webp", alt: "Runner's Club" },
          { src: "/galleries/runners-club/02.webp", alt: "Runner's Club" },
          { src: "/galleries/runners-club/03.webp", alt: "Runner's Club" },
          { src: "/galleries/runners-club/04.webp", alt: "Runner's Club" },
        ],
      },
    ],
  },
  {
    id: "era-03",
    code: "ERA 03",
    years: "2025–2026",
    title: "A content house",
    copy: "Video and content, events and releases, with no fixed walls. Campaigns, live nights and long-form conversations from the Toronto content house.",
    media: [
      { src: "/hero/we-the-ones.jpg", alt: "We The Ones, MONEE FINGAZ and 1CUZZMN, 2025" },
      { src: "/galleries/cozal-sefra/01.jpg", alt: "Sefra, Cozal, 2026" },
      { src: "/hero/ess-b.jpg", alt: "Just Call Me, Ess B, 2026" },
      { src: "/galleries/jsal-rising-phoenix/01.jpg", alt: "Rising Phoenix, JSAL, May 2, 2026" },
    ],
    entries: [
      {
        id: "y-flvme-2025",
        year: "2025",
        title: "FLVMELAND night",
        copy: "May 30, 2025. Coverage of the FLVMELAND night for Maison Flvme, and 95 edited photos.",
        meta: "Maison Flvme",
        links: [{ href: "/project/flvmeland", label: "FLVMELAND" }],
        media: [
          { src: "/galleries/flvmeland-3/01.jpg", alt: "FLVMELAND night, May 30, 2025" },
          { src: "/galleries/flvmeland-3/02.jpg", alt: "FLVMELAND night, May 30, 2025" },
          { src: "/galleries/flvmeland-3/03.jpg", alt: "FLVMELAND night, May 30, 2025" },
        ],
      },
      {
        id: "y-harbour",
        year: "2025",
        title: "Haunted Harbour",
        copy: "August 22, 2025. A content day for The Haunted Walk at 585 Queens Quay W. The final was delivered September 10, 2025.",
        meta: "The Haunted Walk · Queens Quay",
        links: [{ href: "/project/haunted-harbour", label: "Haunted Harbour" }],
        media: [
          { src: "/galleries/haunted-harbour/01.jpg", alt: "Haunted Harbour" },
          { src: "/galleries/haunted-harbour/02.jpg", alt: "Haunted Harbour" },
          { src: "/galleries/haunted-harbour/03.jpg", alt: "Haunted Harbour" },
        ],
      },
      {
        id: "y-ones",
        year: "2025",
        title: "We The Ones",
        copy: "Released on October 4, 2025. Creative direction and production for MONEE FINGAZ and 1CUZZMN.",
        meta: "MONEE FINGAZ x 1CUZZMN · XCLIZEE MUSIC",
        links: [{ href: "/project/we-the-ones-monee-fingaz-1cuzzmn", label: "We The Ones" }],
        media: [
          { src: "/hero/we-the-ones.jpg", alt: "We The Ones" },
        ],
      },
      {
        id: "y-sefra",
        year: "2026",
        title: "Sefra",
        copy: "Shot on February 2, 2026, across Toronto in one day. A narrative film for Cozal, past 101,000 views.",
        meta: "Cozal",
        links: [{ href: "/project/sefra-cozal", label: "Sefra" }],
        media: [
          { src: "/galleries/cozal-sefra/01.jpg", alt: "Sefra" },
          { src: "/covers/rz-cover-cozal-sefra.jpg", alt: "Sefra" },
        ],
      },
      {
        id: "y-essb",
        year: "2026",
        title: "Just Call Me",
        copy: "Live performance shoot on April 1, 2026. The release edit was published on April 17, 2026. In July, Ess B booked Rhozeland again for two days of live coverage at Worldfest, July 11 and 12.",
        meta: "Ess B",
        links: [{ href: "/project/just-call-me-ess-b", label: "Just Call Me" }],
        media: [
          { src: "/hero/ess-b.jpg", alt: "Just Call Me, Ess B" },
          { src: "/galleries/just-call-me-ess-b/01.webp", alt: "Ess B at Worldfest, July 2026" },
          { src: "/galleries/just-call-me-ess-b/03.webp", alt: "Ess B at Worldfest, July 2026" },
        ],
      },
      {
        id: "y-phoenix",
        year: "2026",
        title: "Rising Phoenix",
        copy: "May 2, 2026. JSAL's debut album concert at The Rec Room Square One in Mississauga. Multi-camera coverage, interviews and a photo set.",
        meta: "JSAL · Mississauga",
        links: [{ href: "/project/jsal-rising-phoenix", label: "Rising Phoenix" }],
        media: [
          { src: "/galleries/jsal-rising-phoenix/01.jpg", alt: "Rising Phoenix" },
          { src: "/galleries/jsal-rising-phoenix/02.jpg", alt: "Rising Phoenix" },
          { src: "/galleries/jsal-rising-phoenix/03.jpg", alt: "Rising Phoenix" },
        ],
      },
      {
        id: "y-podcast",
        year: "2026",
        title: "The Rhoze Podcast",
        copy: "May 17, 2026. The premiere episode. Michael Lé and Vanshika Khanna. The show is open to everyone.",
        meta: "Hosted by Michael Lé",
        links: [{ href: "#podcast", label: "Hear the show" }],
        media: [
          { src: "/podcast/thumbs/ep01-michael-vanshika.webp", alt: "The Rhoze Podcast, episode 1, Michael Lé and Vanshika Khanna" },
          { src: "/podcast/thumbs/ep02-ezra.webp", alt: "The Rhoze Podcast, episode 2, Ezra Dey" },
        ],
      },
      {
        id: "y-tbw",
        year: "2026",
        title: "Toronto Blockchain Week",
        copy: "November 24 and 25, 2026. Two days and 17 sessions of stage coverage for Web3 TO, plus a same-day social edit.",
        meta: "Web3 TO",
        links: [{ href: "/project/toronto-blockchain-week", label: "Toronto Blockchain Week" }],
        media: [
          { src: "/galleries/toronto-blockchain-week/01.jpg", alt: "Toronto Blockchain Week" },
          { src: "/galleries/toronto-blockchain-week/02.jpg", alt: "Toronto Blockchain Week" },
          { src: "/galleries/toronto-blockchain-week/03.jpg", alt: "Toronto Blockchain Week" },
        ],
      },
    ],
  },
];
