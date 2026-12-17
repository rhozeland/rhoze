import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";

type Crop = { x: number; y: number; w: number; h: number; imgW: number; imgH: number };
type Clip = { title: string; bunnyId: string; orientation?: "landscape" | "portrait"; poster?: string; line?: string; by?: string; focus?: string; crop?: Crop };

// The gallery file is a wide card with a sharp photo in the middle. This window is that photo, so the blur around it never shows.
function cropStyle(crop: Crop): CSSProperties {
  return { width: `${(crop.imgW / crop.w) * 100}%`, height: `${(crop.imgH / crop.h) * 100}%`, left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%` };
}

// The poster stays up until the visitor asks for the film. The player is not loaded before that click.
// Bunny stills and the player reject some hosts. A request with no referrer is allowed, so the poster and the film can show.
function InterviewCard({ item, lead }: { item: Clip; lead?: boolean }) {
  const [open, setOpen] = useState(false);
  const tall = item.orientation !== "landscape";
  // Muted so the browser allows the film to start on this same tap. Sound stays a control inside the player.
  const src = `https://iframe.mediadelivery.net/embed/843596/${item.bunnyId}?autoplay=true&muted=true&playsinline=true&preload=true&responsive=true`;
  const start = () => { flushSync(() => setOpen(true)); };
  const playLabel = `Play ${item.title}${item.by ? ` by ${item.by}` : ""}`;
  return <figure className={`rz-iv-card${tall ? " is-tall" : ""}${lead ? " is-lead" : ""}`}>
    {open ? <div className="rz-iv-stage"><iframe src={src} title={item.title} referrerPolicy="no-referrer" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
      : <button type="button" className="rz-iv-play" onClick={start} aria-label={playLabel}>
          {item.poster && <img className={item.crop ? "is-crop" : undefined} src={item.poster} alt="" referrerPolicy="no-referrer" style={item.crop ? cropStyle(item.crop) : item.focus ? { objectPosition: item.focus } : undefined} />}
          <span className="rz-iv-mark" aria-hidden><svg viewBox="0 0 12 12" width="11" height="11"><path d="M3 1.6v8.8L10.2 6 3 1.6z" fill="currentColor" /></svg></span>
        </button>}
    <figcaption><b>{item.title}</b>{item.line && <span>{item.line}</span>}</figcaption>
  </figure>;
}

export default function InterviewClips({ items, featureFirst }: { items: Clip[]; featureFirst?: boolean }) {
  if (!items.length) return null;
  // The first interview is the one that introduces the night, so its card is the large one.
  return <div className="rz-iv-row">{items.map((item, i) => <InterviewCard key={item.bunnyId} item={item} lead={!!featureFirst && i === 0} />)}</div>;
}
