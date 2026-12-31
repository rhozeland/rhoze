import "./play-entry.css";

/** Homepage Play card. Isolated so the Concept B homepage can mount the same block. */
export default function PlayEntry() {
  return (
    <section className="rz-play-entry" aria-labelledby="play-entry-title">
      <a className="rz-play-entry-card" href="/play">
        <img
          className="rz-play-entry-still"
          src="/play/house.webp"
          alt="The Rhozeland hall, with the yellow cube in the centre"
          width={1600}
          height={900}
        />
        <div className="rz-play-entry-copy">
          <p className="rz-play-entry-kicker">Play</p>
          <h2 id="play-entry-title">Walk the house</h2>
          <span className="rz-play-entry-go">Enter</span>
        </div>
      </a>
    </section>
  );
}
