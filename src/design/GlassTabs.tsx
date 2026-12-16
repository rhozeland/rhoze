import { FluxLens } from "./FluxLens";
import { GlassSurface } from "./GlassSurface";

export type GlassTab = { id: string; label: string };

// Segmented control. The same lens as the nav, sprung to the section in view.
export function GlassTabs({
  items,
  value,
  onChange,
  label = "On this page",
}: {
  items: GlassTab[];
  value: string;
  onChange?: (id: string) => void;
  label?: string;
}) {
  const index = Math.max(0, items.findIndex((item) => item.id === value));

  return (
    <GlassSurface className="flux-tabs">
      <div className="flux-tabs-track" role="tablist" aria-label={label}>
        <FluxLens index={items.length ? index : null} />
        {items.map((item) => {
          const on = item.id === value;
          return (
            <a
              key={item.id}
              className="flux-tab"
              href={`#${item.id}`}
              role="tab"
              aria-selected={on}
              onClick={() => onChange?.(item.id)}
            >
              <span>{item.label}</span>
            </a>
          );
        })}
      </div>
    </GlassSurface>
  );
}
