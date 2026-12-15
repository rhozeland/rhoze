// Liquid-glass math for the Creator Board. Pure functions so the look can be tested
// without a WebGL context: shape presets, the size readout, and the export snippet.

export type GlassShape = "card" | "square" | "pill" | "circle";
export type BoardKind = "image" | "video" | "note" | "link" | "shape" | "text";

export type GlassCard = {
  id: string;
  kind: BoardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  radius: number;
  shape: GlassShape;
  title: string;
  caption: string;
  direction: "horizontal" | "vertical";
  color: string;
  showText: boolean;
  url: string;
};

export const GLASS_DEFAULTS = { refraction: 100, dispersion: 63, blur: 0 };

/** Corner radius for a preset. Circle is an ellipse (half the shorter side). */
export function shapeRadius(shape: GlassShape, w: number, h: number): number {
  const m = Math.max(1, Math.min(w, h));
  if (shape === "square") return 4;
  if (shape === "card") return 30;
  return Math.round(m / 2);
}

export function isEllipse(shape: GlassShape): boolean {
  return shape === "circle";
}

/** Live size readout. Middle dot, never an em dash. */
export function sizeReadout(w: number, h: number, radius: number): string {
  return `${Math.round(w)} x ${Math.round(h)} · R ${Math.round(radius)}`;
}

export function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

/** Spring step. Returns the next value and velocity toward a target. */
export function springStep(value: number, velocity: number, target: number, stiffness = 0.28, damp = 0.72) {
  const v = (velocity + (target - value) * stiffness) * damp;
  return { value: value + v, velocity: v };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

/** HTML snippet for one board. Media stays a URL. Notes carry no payment figures. */
export function boardHtml(opts: {
  title: string;
  mode: string;
  refraction: number;
  dispersion: number;
  blur: number;
  cards: GlassCard[];
  inline?: boolean;
}): string {
  const cards = opts.cards.map((c) => {
    const media = c.kind === "image" || c.kind === "video";
    const src = media && /^https:\/\//i.test(c.url) ? ` src="${esc(c.url)}"` : "";
    return `  <glass-card kind="${c.kind}" x="${Math.round(c.x)}" y="${Math.round(c.y)}" width="${Math.round(c.w)}" height="${Math.round(c.h)}" radius="${Math.round(c.radius)}" shape="${c.shape}" heading="${esc(c.title)}" caption="${esc(c.caption)}" direction="${c.direction}" color="${esc(c.color)}"${src}></glass-card>`;
  }).join("\n");
  return `<liquid-board title="${esc(opts.title)}" mode="${esc(opts.mode)}" refraction="${Math.round(opts.refraction)}" dispersion="${Math.round(opts.dispersion)}" blur="${Math.round(opts.blur)}"${opts.inline ? ' include="inline"' : ""}>\n${cards}\n</liquid-board>\n`;
}

export const GLASS_FRAG = `
precision highp float;
uniform sampler2D uBg;
uniform vec2 uRes;
uniform int uCount;
uniform vec4 uRect[12];
uniform vec4 uOpt[12];
uniform float uEllipse[12];
varying vec2 vUv;
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float sdEllipse(vec2 p, vec2 r) {
  vec2 q = p / max(r, vec2(1.0));
  return (length(q) - 1.0) * min(r.x, r.y);
}
vec3 sampleBg(vec2 px) {
  vec2 uv = vec2(px.x / uRes.x, 1.0 - px.y / uRes.y);
  return texture2D(uBg, clamp(uv, 0.002, 0.998)).rgb;
}
vec3 sampleBlur(vec2 px, float blur) {
  if (blur < 0.6) return sampleBg(px);
  vec3 c = sampleBg(px);
  for (int i = 0; i < 8; i++) {
    float a = 6.283185 * float(i) / 8.0;
    c += sampleBg(px + vec2(cos(a), sin(a)) * blur);
  }
  return c / 9.0;
}
void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec3 col = sampleBg(px);
  for (int i = 0; i < 12; i++) {
    if (i >= uCount) break;
    if (uOpt[i].w < -0.5) continue;
    vec2 b = max(uRect[i].zw * 0.5, vec2(1.0));
    vec2 c = uRect[i].xy + b;
    vec2 p = px - c;
    float rad = min(uOpt[i].x, min(b.x, b.y) - 0.5);
    float sd = uEllipse[i] > 0.5 ? sdEllipse(p, b) : sdRoundBox(p, b, max(rad, 0.0));
    if (sd > 1.5) continue;
    float refr = uOpt[i].y;
    float disp = uOpt[i].z;
    float blur = max(uOpt[i].w, 0.0);
    vec2 local = p / b;
    vec2 wave = vec2(sin(local.y * 10.0 + local.x * 2.4), cos(local.x * 8.0 - local.y * 2.2)) * refr * 26.0;
    vec2 lens = local * refr * 18.0;
    vec2 bent = px + wave + lens;
    float edge = smoothstep(0.0, 28.0, -sd);
    vec2 chroma = normalize(local + vec2(0.0008)) * disp * 7.0 * (1.0 - edge * 0.35);
    vec3 g;
    g.r = sampleBlur(bent + chroma, blur).r;
    g.g = sampleBlur(bent, blur).g;
    g.b = sampleBlur(bent - chroma, blur).b;
    float rim = smoothstep(10.0, 0.0, abs(sd));
    g += rim * vec3(1.0, 0.94, 0.9) * 0.62;
    g.r += rim * min(disp, 3.0) * 0.07;
    g.b += rim * min(disp, 3.0) * 0.05;
    float spec = exp(-pow((local.x * 0.55 - local.y - 0.2) * 3.4, 2.0));
    g += spec * vec3(1.0) * 0.28;
    g *= 0.94 + 0.1 * (1.0 - dot(local, local));
    float a = smoothstep(1.4, -1.0, sd);
    col = mix(col, g, a);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;
