import { describe, expect, it } from "vitest";
import { GLASS_FRAG, boardHtml, isEllipse, shapeRadius, sizeReadout, springStep, type GlassCard } from "./glass-math";

const card = (over: Partial<GlassCard> = {}): GlassCard => ({
  id: "a", kind: "note", x: 40, y: 50, w: 537, h: 389, radius: 30, shape: "card",
  title: "Night Drive", caption: "Opening shot", direction: "vertical", color: "#ffffff", showText: true, url: "",
  ...over,
});

describe("liquid glass math", () => {
  it("maps the four shape presets", () => {
    expect(shapeRadius("card", 537, 389)).toBe(30);
    expect(shapeRadius("square", 537, 389)).toBe(4);
    expect(shapeRadius("pill", 537, 389)).toBe(195);
    expect(shapeRadius("circle", 537, 389)).toBe(195);
    expect(isEllipse("circle")).toBe(true);
    expect(isEllipse("pill")).toBe(false);
  });
  it("prints a size readout with a middle dot", () => {
    expect(sizeReadout(537.2, 389.4, 195)).toBe("537 x 389 · R 195");
    expect(sizeReadout(537, 389, 195)).not.toContain("\u2014");
  });
  it("springs toward a target without jumping past in one stiff step", () => {
    const a = springStep(0, 0, 100);
    expect(a.value).toBeGreaterThan(0);
    expect(a.value).toBeLessThan(100);
  });
  it("exports cards as a snippet and leaves private pay figures out", () => {
    const html = boardHtml({ title: "Board", mode: "live", refraction: 100, dispersion: 250, blur: 1, cards: [card({ url: "javascript:alert(1)" }), card({ id: "b", kind: "image", url: "https://rhozeland.com/a.jpg" })] });
    expect(html).toContain('refraction="100"');
    expect(html).toContain('src="https://rhozeland.com/a.jpg"');
    expect(html).not.toContain("javascript:");
    expect(html).not.toMatch(/\$\d|credit|studio|Pump/i);
    expect(html).not.toContain("\u2014");
  });
  it("splits colour channels so dispersion is real refraction, not a blur", () => {
    expect(GLASS_FRAG).toContain("g.r = sampleBlur(bent + chroma, blur).r");
    expect(GLASS_FRAG).toContain("g.b = sampleBlur(bent - chroma, blur).b");
    expect(GLASS_FRAG).toContain("sdEllipse");
  });
});
