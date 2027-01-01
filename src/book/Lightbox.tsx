import { useEffect, useRef } from "react";

export type LightboxItem = { src: string; alt: string; video?: string; caption?: string };

export default function Lightbox({
  items, index, onClose, onIndex,
}: {
  items: LightboxItem[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const startX = useRef(0);
  const item = items[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex((index + 1) % items.length);
      if (event.key === "ArrowLeft") onIndex((index - 1 + items.length) % items.length);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, items.length, onClose, onIndex]);

  if (!item) return null;

  return (
    <div className="rz-lightbox" role="dialog" aria-modal="true" aria-label={item.alt} onClick={onClose}>
      <button type="button" className="rz-lightbox-close" onClick={onClose} aria-label="Close">Close</button>
      {items.length > 1 && (
        <button type="button" className="rz-lightbox-nav is-prev" aria-label="Previous" onClick={(event) => { event.stopPropagation(); onIndex((index - 1 + items.length) % items.length); }}>‹</button>
      )}
      <figure
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => { startX.current = event.changedTouches[0]?.clientX || 0; }}
        onTouchEnd={(event) => {
          const dx = (event.changedTouches[0]?.clientX || 0) - startX.current;
          if (dx < -40) onIndex((index + 1) % items.length);
          if (dx > 40) onIndex((index - 1 + items.length) % items.length);
        }}
      >
        {item.video
          ? <video src={item.video} poster={item.src} controls playsInline autoPlay />
          : <img src={item.src} alt={item.alt} />}
        <figcaption>{item.caption || item.alt} · {index + 1} / {items.length}</figcaption>
      </figure>
      {items.length > 1 && (
        <button type="button" className="rz-lightbox-nav is-next" aria-label="Next" onClick={(event) => { event.stopPropagation(); onIndex((index + 1) % items.length); }}>›</button>
      )}
    </div>
  );
}
