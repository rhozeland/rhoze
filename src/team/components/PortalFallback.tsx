// A failed portal used to leave a blank dark page. This card stays readable on paper.
import { Component, type ReactNode } from "react";

export function PortalFallback({ title, detail, onRetry, quiet = false }: { title: string; detail: string; onRetry?: () => void; quiet?: boolean }) {
  return (
    <div className="portal-fallback" role={quiet ? "status" : "alert"}>
      <div className="portal-fallback-card">
        <h1>{title}</h1>
        <p>{detail}</p>
        {!quiet && (
          <div className="portal-fallback-actions">
            {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
            <a href="/team.html#/portal">Open sign-in</a>
            <a href="/">Back to Rhozeland</a>
          </div>
        )}
      </div>
    </div>
  );
}

export class PortalErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error("team portal", error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <PortalFallback
        title="The team portal hit a problem"
        detail="This screen could not be drawn. Your sign-in is still saved. Try again, or go back to the website."
        onRetry={() => this.setState({ error: null })}
      />
    );
  }
}
