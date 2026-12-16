import "./create.css";
import "./rz-paper.css";
import "./rz-spec.css";
import SiteNav from "@/components/SiteNav";
import SiteFooter from '@/components/SiteFooter';
import { AccentGradientBackground } from "@/design/AccentGradientBackground";
import { FluxCaseChrome } from "@/design/FluxCase";

export type Milestone = { id: string; title: string; deliverable: string; amount_cents: number };

export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: cents % 100 ? 2 : 0 });

export const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export function Shell({ children, right, className = "" }: { children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  // The glass layer is proved on Runner's Club only. Other shells stay as they are.
  const flux = typeof location !== "undefined" && /^\/project\/runners-club\/?$/.test(location.pathname);
  return (
    <div className={`rz-flow${flux ? " rz-flux" : ""} ${className}`}>
      <SiteNav flux={flux} />
      {flux && <AccentGradientBackground />}
      <main className="rz-stage">{flux && <FluxCaseChrome />}{right && <div className="rz-subnav">{right}</div>}{children}</main>
      <SiteFooter />
    </div>
  );
}
