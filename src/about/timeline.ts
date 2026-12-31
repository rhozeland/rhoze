// Public About story: the company journey only. Project names stay on /work.
// Dates stay inside the published record. Nothing here is invented.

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

export type TlLayout = "bleed" | "space" | "night" | "ink" | "platform" | "close";

export type TlChapter = {
  id: string;
  code: string;
  years: string;
  yearMark: string;
  title: string;
  copy: string;
  rail: string;
  layout: TlLayout;
  flip?: boolean;
  stage: TlMedia;
  media: TlMedia[];
};

const bunny = "https://vz-4c4059c7-b21.b-cdn.net";

// Combined chapter label, such as "02 / 2021". The years stay in this small line.
export function chapterLabel(era: Pick<TlChapter, "code" | "years">) {
  return `${era.code} / ${era.years}`;
}

// Three short lines for the opening. 2016 is the sourced start year. "Ten years" is not in the repo.
export const INTRO_LINES = [
  "Rhozeland started in Toronto in 2016 as a circle of friends.",
  "Hip-hop, basketball, and late-night sessions came first.",
  "That same circle grew into a Toronto content house and an online platform.",
] as const;

export const TIMELINE_INTRO = INTRO_LINES.join(" ");

export const ORIGIN_FILM: TlFilm = {
  kind: "film",
  src: `${bunny}/14588438-9575-4a14-873b-e18efb34a682/play_1080p.mp4`,
  hls: `${bunny}/14588438-9575-4a14-873b-e18efb34a682/playlist.m3u8`,
  poster: "/about/how-rhozeland-started-poster.webp",
  alt: "Three friends from the early crew smiling on a Toronto sidewalk.",
  caption: "How Rhozeland started: friends and freestyles in Toronto.",
  width: 1920,
  height: 1080,
};

// The chapter 01 loop moves from the sidewalk to the park, so the caption covers both frames.
const CH01_LOOP_CAPTION = "Friends making things together in Toronto.";

// Six chapters follow the company journey. The podcast sits under the community chapter.
export const ERAS: TlChapter[] = [
  {
    id: "chapter-01",
    code: "01",
    years: "2016",
    yearMark: "01",
    title: "A circle of friends",
    rail: "Friends",
    layout: "bleed",
    copy: "A circle of friends in Toronto, making things together. Hip-hop, basketball, and freestyle sessions held the group.",
    stage: {
      kind: "loop",
      src: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/play_1080p.mp4`,
      hls: `${bunny}/0c686880-5d8a-4b79-be48-12c2ca383339/playlist.m3u8`,
      poster: "/about/ch01-sidewalk-crew.webp",
      alt: CH01_LOOP_CAPTION,
      caption: CH01_LOOP_CAPTION,
      width: 1920,
      height: 1080,
    },
    // One picture for this chapter. The loop already visits the park, so a second park still would repeat it.
    media: [],
  },
  {
    id: "chapter-02",
    code: "02",
    years: "2021",
    yearMark: "02",
    title: "Opening a space on College St",
    rail: "College St",
    layout: "space",
    flip: true,
    copy: "In 2021 the crew opened its first space on College St, a room where the work could happen in one place.",
    stage: {
      kind: "loop",
      src: `${bunny}/409f5811-dda9-4e19-b02c-2447bbbd2580/play_720p.mp4`,
      hls: `${bunny}/409f5811-dda9-4e19-b02c-2447bbbd2580/playlist.m3u8`,
      poster: "/about/ch03-first-home-college.webp",
      alt: "Inside the College St space, with acoustic panels, speakers, a desk, and cloud lights.",
      caption: "The College St space.",
      width: 1920,
      height: 1079,
    },
    media: [],
  },
  {
    id: "chapter-03",
    code: "03",
    years: "2023 to 2026",
    yearMark: "03",
    title: "Growing a community",
    rail: "Community",
    layout: "night",
    copy: "Open sessions brought Toronto artists, engineers, and founders together. The Rhoze Podcast grew out of that community.",
    stage: {
      kind: "still",
      src: "/about/ch05-community-room.webp",
      alt: "Guests and crew talking in a pink-lit room during a community night.",
      caption: "A community night in Toronto.",
      width: 1920,
      height: 1080,
      fit: "cover",
    },
    media: [
      {
        kind: "still",
        src: "/about/ch05-community-night-guests.webp",
        alt: "Guests seated and standing together under red light at a community night.",
        caption: "Guests at a community night in Toronto.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch05-community-night-entrance.webp",
        alt: "A laptop station looking into a community night, with people in the room beyond.",
        caption: "Behind the scenes at a community night.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-04",
    code: "04",
    years: "2023 to 2026",
    yearMark: "04",
    title: "Becoming a content house",
    rail: "Content house",
    layout: "ink",
    copy: "The work grew into a Toronto content house, making campaigns, events, and podcasts for brands, artists, and culture.",
    stage: {
      kind: "still",
      src: "/about/ch04-on-set.webp",
      alt: "Two people working together on a green-screen set, with lights and a camera beside them.",
      caption: "Behind the scenes on set in Toronto.",
      width: 1280,
      height: 720,
      fit: "cover",
    },
    media: [
      {
        kind: "still",
        src: "/about/ch04-on-set.webp",
        alt: "Two people working together on a green-screen set, with lights and a camera beside them.",
        caption: "Behind the scenes on set in Toronto.",
        width: 1280,
        height: 720,
        fit: "cover",
      },
      {
        kind: "still",
        src: "/about/ch04-on-set-toronto.webp",
        alt: "A person standing in a Toronto streetcar shelter during a shoot.",
        caption: "On set in Toronto.",
        width: 1920,
        height: 1080,
        fit: "cover",
      },
    ],
  },
  {
    id: "chapter-05",
    code: "05",
    years: "2021 to now",
    yearMark: "05",
    title: "Becoming an online platform",
    rail: "Platform",
    layout: "platform",
    flip: true,
    copy: "The Rhoze app and the site are where clients start and manage projects, and where fans back artists.",
    stage: {
      kind: "still",
      src: "/about/ch05-start-project.webp",
      alt: "The Rhoze site asking a visitor to start a project and tell us the name.",
      caption: "Starting a project on the Rhoze site.",
      width: 1440,
      height: 900,
      fit: "cover",
    },
    media: [],
  },
  {
    id: "chapter-06",
    code: "06",
    years: "Today",
    yearMark: "06",
    title: "Where Rhozeland is now",
    rail: "Now",
    layout: "close",
    copy: "Since 2016, Rhozeland still shoots, cuts, and gathers its community in Toronto.",
    stage: {
      kind: "still",
      src: "/about/ch06-podcast-table.webp",
      alt: "Two people seated with microphones, recording The Rhoze Podcast.",
      caption: "Recording The Rhoze Podcast.",
      width: 1920,
      height: 1080,
      fit: "cover",
    },
    media: [],
  },
];
