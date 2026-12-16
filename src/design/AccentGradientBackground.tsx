import "./flux.css";

// Light grey field with slow, faint brand-colour blooms. Still when motion is reduced.
export function AccentGradientBackground() {
  return (
    <div className="flux-bg" aria-hidden="true">
      <span className="flux-blob flux-blob-a" />
      <span className="flux-blob flux-blob-b" />
      <span className="flux-blob flux-blob-c" />
      <span className="flux-blob flux-blob-d" />
      <span className="flux-blob flux-blob-e" />
    </div>
  );
}
