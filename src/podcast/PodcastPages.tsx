// The Rhoze Podcast is public. Anyone can open /podcast and an episode. There is no sign-in.
import { useEffect } from "react";
import { Shell } from "@/create/shared";
import { DepthFrame, Drift, Reveal } from "@/about/motion";
import { PODCAST, episodeBySlug, episodeNeighbors, episodesInSeason, type Episode } from "./catalog";
import "./podcast.css";

function EpisodeCard({ episode, depth = false }: { episode: Episode; depth?: boolean }) {
  const still = <img src={episode.thumbnail} alt="" width={640} height={360} loading="lazy" decoding="async" />;
  return (
    <a className="rz-pod-card" href={`/podcast/${episode.slug}`}>
      {depth ? <DepthFrame className="tl-pod-card-still">{still}</DepthFrame> : still}
      <span className="rz-mono">Episode {episode.number} · {episode.duration}</span>
      <b>{episode.title}</b>
      <span className="rz-pod-guest">{episode.guest}</span>
    </a>
  );
}

function SeasonRail({ season, depth = false }: { season: number; depth?: boolean }) {
  const episodes = episodesInSeason(season);
  return (
    <section className="rz-pod-season" aria-labelledby={`season-${season}`}>
      <header>
        {depth ? (
          <>
            <Reveal><p className="rz-mono">Season {season}</p></Reveal>
            <Reveal delay={0.05}><h2 id={`season-${season}`}>{episodes.length} episodes</h2></Reveal>
          </>
        ) : (
          <>
            <p className="rz-mono">Season {season}</p>
            <h2 id={`season-${season}`}>{episodes.length} episodes</h2>
          </>
        )}
      </header>
      <ul className="rz-pod-rail">
        {episodes.map((episode) => <li key={episode.slug}><EpisodeCard episode={episode} depth={depth} /></li>)}
      </ul>
    </section>
  );
}

/** The show itself: stills, seasons, episode cards and the link through to each player. */
export function PodcastBoard({ embedded = false }: { embedded?: boolean }) {
  const Title = embedded ? "h2" : "h1";
  return (
    <div className={`rz-pod${embedded ? " rz-pod-embed" : ""}`}>
      {/* One picture, words on the paper under it. The two-column opener is gone. */}
      <section className={embedded ? "rz-pod-hero" : "rz-pod-hero pub-hero"} data-ink="event" aria-labelledby="pod-title">
        {/* A clean frame from the episode file. The illustrated poster stays on the small cards. */}
        {embedded ? (
          <Drift range={24}>
            <DepthFrame className="tl-pod-hero-still" gentle fill>
              <img src="/podcast/frames/ep01-studio.webp" alt="Michael Lé and Vanshika Khanna recording The Rhoze Podcast" width={1920} height={1080} loading="lazy" decoding="async" />
            </DepthFrame>
          </Drift>
        ) : (
          <img src="/podcast/frames/ep01-studio.webp" alt="Michael Lé and Vanshika Khanna recording The Rhoze Podcast" width={1920} height={1080} loading="eager" decoding="async" />
        )}
        <div className="pub-hero-copy">
          {embedded ? <Reveal><span className="pub-bar" aria-hidden="true" /></Reveal> : <span className="pub-bar" aria-hidden="true" />}
          {embedded ? <Reveal delay={0.04}><p className="pub-kicker">The Rhoze Podcast</p></Reveal> : <p className="pub-kicker">The Rhoze Podcast</p>}
          {embedded ? <Reveal delay={0.08}><Title id="pod-title">Conversations from the house.</Title></Reveal> : <Title id="pod-title">Conversations from the house.</Title>}
          {embedded ? <Reveal delay={0.12}><p>{PODCAST.blurb}</p></Reveal> : <p>{PODCAST.blurb}</p>}
          {embedded ? <Reveal delay={0.16}><p className="rz-pod-host">Hosted by {PODCAST.host}. Open to everyone.</p></Reveal> : <p className="rz-pod-host">Hosted by {PODCAST.host}. Open to everyone.</p>}
        </div>
      </section>
      <SeasonRail season={1} depth={embedded} />
      {/* A second picture between the seasons, using a real episode still. */}
      <a className="pub-band" href="/podcast/ep02-ezra">
        {embedded ? (
          <DepthFrame className="tl-pod-band-still" fill>
            <img src="/podcast/frames/ep02-studio.webp" alt="" width={1920} height={1080} loading="lazy" decoding="async" />
          </DepthFrame>
        ) : (
          <img src="/podcast/frames/ep02-studio.webp" alt="" width={1920} height={1080} loading="lazy" decoding="async" />
        )}
        <span className="pub-band-copy">
          <span className="pub-kicker">Episode 2</span>
          <span className="pub-band-title">Ezra Dey</span>
        </span>
      </a>
      <SeasonRail season={2} depth={embedded} />
    </div>
  );
}

export function PodcastHome() {
  useEffect(() => { document.title = "The Rhoze Podcast | Rhozeland"; }, []);
  return (
    <Shell className="rz-pod-shell">
      <PodcastBoard />
    </Shell>
  );
}

function canEmbed() {
  // Bunny only plays on rhozeland.com and Lovable previews. Anywhere else, keep the still so the frame is not an error page.
  return /(^|\.)rhozeland\.com$|\.lovable\.app$/.test(location.hostname);
}

function BunnyPlayer({ episode }: { episode: Episode }) {
  // The still is the poster. The Bunny player sits on top of it once the host is allowed to embed.
  const src = `${episode.embed_url}?autoplay=false&preload=true`;
  return (
    <div className="rz-pod-player">
      <img className="rz-pod-poster" src={episode.thumbnail} alt="" />
      {canEmbed() && (
        <iframe
          src={src}
          title={`${episode.title}, video`}
          referrerPolicy="no-referrer"
          loading="lazy"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      )}
    </div>
  );
}

export function EpisodePage({ slug }: { slug: string }) {
  const episode = episodeBySlug(slug);
  const { prev, next } = episodeNeighbors(slug);
  useEffect(() => {
    document.title = episode ? `${episode.title} | The Rhoze Podcast` : "The Rhoze Podcast | Rhozeland";
  }, [episode]);
  if (!episode) {
    return (
      <Shell className="rz-pod-shell">
        <div className="rz-pod rz-pod-missing">
          <h1>That episode is not on the show.</h1>
          <a className="rz-pill" href="/about#podcast">Back to the podcast</a>
        </div>
      </Shell>
    );
  }
  return (
    <Shell className="rz-pod-shell">
      <article className="rz-pod rz-pod-episode">
        <p className="rz-mono"><a href="/about#podcast">The Rhoze Podcast</a> · Season {episode.season} · Episode {episode.number}</p>
        <h1>{episode.title}</h1>
        <p className="rz-pod-guest">{episode.guest} · {episode.duration}</p>
        <BunnyPlayer episode={episode} />
        {episode.status !== "finished" && <p className="rz-pod-wait">This episode is still finishing its upload. Press play when the picture appears.</p>}
        <p className="rz-pod-copy">{episode.description}</p>
        <nav className="rz-pod-turn" aria-label="More episodes">
          {prev ? <a href={`/podcast/${prev.slug}`}><span className="rz-mono">Previous</span><b>{prev.title}</b><span>{prev.guest}</span></a> : <span />}
          {next ? <a href={`/podcast/${next.slug}`}><span className="rz-mono">Next</span><b>{next.title}</b><span>{next.guest}</span></a> : <span />}
        </nav>
      </article>
    </Shell>
  );
}

/** /podcast/slug is one episode. The series itself lives on the About page. */
export default function PodcastApp() {
  const match = location.pathname.match(/^\/podcast\/([^/]+)\/?$/);
  if (match) return <EpisodePage slug={decodeURIComponent(match[1])} />;
  location.replace("/about#podcast");
  return null;
}
