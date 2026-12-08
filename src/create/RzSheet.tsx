import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "./team.css";

/** Shared sheet: a centred card on desktop and a bottom sheet on phones. Portalled into the page shell,
 *  because scaled project canvases trap fixed-position children. */
export default function RzSheet({ title, sub, busy, onClose, children }: { title: string; sub?: ReactNode; busy?: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  const host = document.querySelector(".rz-flow") || document.body;
  return createPortal(
    <div className="rz-psheet-back" onClick={() => !busy && onClose()}>
      <div className="rz-psheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="rz-psheet-handle" aria-hidden />
        <header className="rz-psheet-head">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          <button type="button" className="rz-psheet-x" aria-label="Close" disabled={busy} onClick={onClose}><X size={20} /></button>
        </header>
        {children}
      </div>
    </div>, host);
}
