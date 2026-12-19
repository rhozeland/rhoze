import { useEffect, useState } from 'react';

let clipsPromise: Promise<Record<string, string>> | null = null;

// The Work grid's hover clips, one file, so a case-page card plays the same preview.
export function loadHoverClips() {
  clipsPromise ??= fetch('/hover-clips.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  return clipsPromise;
}

const previewRequests = new WeakSet<Element>();

// Keep the still visible until the muted clip is really playing.
export function playCardClip(event: { currentTarget: Element }) {
  const card = event.currentTarget;
  const video = card.querySelector('video');
  if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  previewRequests.add(card);
  video.muted = true;
  video.defaultMuted = true;
  if (video.readyState > 0) video.currentTime = 0;
  const pending = video.play();
  if (pending && typeof pending.then === 'function') {
    pending.then(() => {
      if (previewRequests.has(card)) card.classList.add('is-hover-preview');
    }).catch(() => card.classList.remove('is-hover-preview'));
  }
}

export function stopCardClip(event: { currentTarget: Element }) {
  const card = event.currentTarget;
  const video = card.querySelector('video');
  previewRequests.delete(card);
  card.classList.remove('is-hover-preview');
  if (!video) return;
  video.pause();
  if (video.readyState > 0) video.currentTime = 0;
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
