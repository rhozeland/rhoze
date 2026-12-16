import { useEffect, useState } from 'react';

let clipsPromise: Promise<Record<string, string>> | null = null;

// The Work grid's hover clips, one file, so a case-page card plays the same preview.
export function loadHoverClips() {
  clipsPromise ??= fetch('/hover-clips.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return clipsPromise;
}

// Start the clip when the pointer enters the card, and park it on the first frame when the pointer leaves.
export function playCardClip(event: { currentTarget: Element }) {
  const video = event.currentTarget.querySelector('video');
  if (!video) return;
  video.currentTime = 0;
  const pending = video.play();
  if (pending && typeof pending.catch === 'function') pending.catch(() => {});
}

export function stopCardClip(event: { currentTarget: Element }) {
  const video = event.currentTarget.querySelector('video');
  if (!video) return;
  video.pause();
  video.currentTime = 0;
}

// Still on the bottom, clip on top. The clip stays invisible until the card is hovered.
export default function HoverFrame({ slug, image }: { slug: string; image?: string | null }) {
  const [clip, setClip] = useState('');
  useEffect(() => {
    let live = true;
    loadHoverClips().then((map) => { if (live) setClip(map[slug] || ''); });
    return () => { live = false; };
  }, [slug]);
  return <span className="rz-hover-frame">
    {image ? <img src={image} alt="" loading="lazy" /> : null}
    {clip ? <video className="work-video" src={clip} muted playsInline loop preload="none" aria-hidden /> : null}
  </span>;
}
