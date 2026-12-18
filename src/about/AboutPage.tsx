import { useEffect } from "react";
import { Shell } from "@/create/shared";
import { PodcastBoard } from "@/podcast/PodcastPages";
import { ERAS, TIMELINE_INTRO, type TlMedia } from "./timeline";

function Strip({ media, label }: { media: TlMedia[]; label: string }) {
  if (!media.length) return null;
  return (
    <div className="tl-strip" role="list" aria-label={label}>
      {media.map((item) => (
        <div className="tl-frame" role="listitem" key={item.src + item.alt}>
          <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
        </div>
      ))}
    </div>
  );
}

export default function AboutPage() {
  useEffect(() => {
    document.title = "History · Rhozeland";
    const run = () => {
      const scan = (window as Window & { rzStoryScan?: () => void }).rzStoryScan;
      scan?.();
      const id = location.hash.replace(/^#/, "");
      if (!id) return;
      document.getElementById(id)?.scrollIntoView();
    };
    run();
    const timer = window.setTimeout(run, 60);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Shell className="tl-shell">
      <article className="tl-page">
        <header className="tl-open tl-reveal">
          <p className="tl-kicker">Toronto content house</p>
          <h1 id="story-title">History</h1>
          <p className="tl-lede">{TIMELINE_INTRO}</p>
        </header>
        <div className="tl-rule" aria-hidden="true" />

        <nav className="tl-rail" aria-label="Timeline">
          {ERAS.map((era, index) => (
            <a key={era.id} href={`#${era.id}`} {...(index === 0 ? { "aria-current": "true" as const } : {})}>
              <span className="tl-tick" aria-hidden="true" />
              <span>{era.years}</span>
            </a>
          ))}
          <a href="#podcast">
            <span className="tl-tick" aria-hidden="true" />
            <span>Podcast</span>
          </a>
        </nav>

        {ERAS.map((era) => (
          <section className="tl-era tl-reveal" id={era.id} key={era.id} data-tl-era={era.id} aria-labelledby={`${era.id}-title`}>
            <p className="tl-code">{era.code}</p>
            <div className="tl-era-head">
              <p className="tl-years">{era.years}</p>
              <h2 id={`${era.id}-title`}>{era.title}</h2>
            </div>
            <p className="tl-copy">{era.copy}</p>
            <Strip media={era.media} label={`${era.code} pictures`} />
            <div className="tl-entries">
              {era.entries.map((entry) => (
                <article className="tl-entry tl-reveal" id={entry.id} key={entry.id}>
                  <p className="tl-year">{entry.year}</p>
                  <h3>{entry.title}</h3>
                  <p className="tl-copy">{entry.copy}</p>
                  {entry.meta && <p className="tl-meta">{entry.meta}</p>}
                  {!!entry.links?.length && (
                    <p className="tl-links">
                      {entry.links.map((link) => (
                        <a
                          key={link.href}
                          href={link.href}
                          {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        >
                          {link.label}
                        </a>
                      ))}
                    </p>
                  )}
                  <Strip media={entry.media} label={entry.title} />
                </article>
              ))}
            </div>
          </section>
        ))}

        <section className="tl-podcast tl-reveal" id="podcast" data-tl-era="podcast" aria-label="The Rhoze Podcast">
          <PodcastBoard embedded />
        </section>

        <footer className="tl-close tl-reveal">
          <p className="tl-kicker">The next chapter</p>
          <p className="tl-close-line">Bring the idea. We take it from the first conversation to the day it goes out.</p>
          <a className="rz-pill" href="/start">Start a project</a>
        </footer>
      </article>
    </Shell>
  );
}
