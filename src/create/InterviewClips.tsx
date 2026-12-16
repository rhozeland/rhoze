import { useState } from "react";

type Clip = { title: string; bunnyId: string; orientation?: "landscape" | "portrait"; poster?: string; line?: string; focus?: string };

// The poster stays up until the visitor asks for the film. The player is not loaded before that click.
// Bunny stills reject some hosts. A request with no referrer is allowed, so the poster can show before play.
function InterviewCard({ item }: { item: Clip }) {
  const [open, setOpen] = useState(false);
  const src = `https://iframe.mediadelivery.net/embed/843596/${item.bunnyId}?autoplay=false&preload=true&responsive=true`;
  const tall = item.orientation !== "landscape";
  return <figure className={`rz-iv-card${tall ? " is-tall" : ""}`}>
    {open ? <div className="rz-iv-stage"><iframe src={src} title={item.title} allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
      : <button type="button" className="rz-iv-play" onClick={() => setOpen(true)} aria-label={`Play ${item.title}`}>
          {item.poster && <img src={item.poster} alt="" referrerPolicy="no-referrer" style={item.focus ? { objectPosition: item.focus } : undefined} />}
          <span className="rz-iv-mark" aria-hidden>Play</span>
        </button>}
    <figcaption><b>{item.title}</b>{item.line && <span>{item.line}</span>}</figcaption>
  </figure>;
}

export default function InterviewClips({ items }: { items: Clip[] }) {
  if (!items.length) return null;
  return <div className="rz-iv-row">{items.map((item) => <InterviewCard key={item.bunnyId} item={item} />)}</div>;
}
