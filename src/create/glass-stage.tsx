// WebGL artboard. The page stays paper-white. The rounded board paints a background,
// then each glass card refracts that background (separate red and blue samples).
import { useEffect, useRef } from "react";
import { GLASS_FRAG, type GlassCard } from "./glass-math";

const VERT = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

export type StageMode = "film" | "live" | "grid" | "photo";

type Plate = Pick<GlassCard, "x" | "y" | "w" | "h" | "radius" | "shape" | "kind"> & {
  refraction: number;
  dispersion: number;
  blur: number;
};

/** Painted dunes, so Live mode has contour lines the glass can bend. Original, not a photo. */
export function paintDunes(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#8fd4ee");
  g.addColorStop(0.42, "#f2c56a");
  g.addColorStop(0.72, "#f78d11");
  g.addColorStop(1, "#e23b22");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const bands = 46;
  for (let i = 0; i < bands; i++) {
    const y0 = h * (0.28 + (i / bands) * 0.78);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const n = Math.sin(x * 0.012 + i * 0.55 + t) * 18 + Math.sin(x * 0.004 + t * 0.6) * 36 + Math.sin(i * 0.8) * 10;
      const y = y0 + n;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.14 + (i % 5 === 0 ? 0.18 : 0)})`;
    ctx.lineWidth = i % 5 === 0 ? 1.4 : 0.7;
    ctx.stroke();
  }
}

function paintGrid(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#123a86";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(120, 190, 255, 0.45)";
  ctx.lineWidth = 1;
  const s = 28;
  for (let x = 0; x <= w; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
}

function coverDraw(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, w: number, h: number) {
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
  return s;
}

export default function GlassStage({
  width, height, mode, plates, playing, photoUrl, filmUrl, className = "",
}: {
  width: number;
  height: number;
  mode: StageMode;
  plates: Plate[];
  playing: boolean;
  photoUrl?: string;
  filmUrl?: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const photo = useRef<HTMLImageElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const platesRef = useRef(plates);
  const playRef = useRef(playing);
  platesRef.current = plates;
  playRef.current = playing;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: true, premultipliedAlpha: false, alpha: false });
    if (!gl) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    let prog: WebGLProgram;
    try {
      prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, GLASS_FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link");
    } catch (err) {
      console.warn("Glass board fell back", err);
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uBg = gl.getUniformLocation(prog, "uBg");
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uCount = gl.getUniformLocation(prog, "uCount");
    const uRect = gl.getUniformLocation(prog, "uRect[0]");
    const uOpt = gl.getUniformLocation(prog, "uOpt[0]");
    const uEll = gl.getUniformLocation(prog, "uEllipse[0]");
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);

    const bg = document.createElement("canvas");
    bg.width = canvas.width;
    bg.height = canvas.height;
    const ctx = bg.getContext("2d")!;
    const img = new Image();
    img.crossOrigin = "anonymous";
    if (photoUrl) img.src = photoUrl;
    photo.current = img;
    const vid = document.createElement("video");
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.crossOrigin = "anonymous";
    if (filmUrl) vid.src = filmUrl;
    video.current = vid;

    let frame = 0;
    let dead = false;
    const rect = new Float32Array(12 * 4);
    const opt = new Float32Array(12 * 4);
    const ell = new Float32Array(12);

    const draw = (now: number) => {
      if (dead) return;
      frame = requestAnimationFrame(draw);
      const t = now / 1000;
      ctx.clearRect(0, 0, bg.width, bg.height);
      if (mode === "film") {
        if (playRef.current && vid.paused) vid.play().catch(() => {});
        if (!playRef.current && !vid.paused) vid.pause();
      }
      if (mode === "grid") paintGrid(ctx, bg.width, bg.height);
      else if (mode === "photo" && img.complete && img.naturalWidth) coverDraw(ctx, img, img.naturalWidth, img.naturalHeight, bg.width, bg.height);
      else if (mode === "film" && vid.readyState >= 2) coverDraw(ctx, vid, vid.videoWidth, vid.videoHeight, bg.width, bg.height);
      else paintDunes(ctx, bg.width, bg.height, mode === "live" && playRef.current ? t : 0.4);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bg);
      const list = platesRef.current.slice(0, 12);
      rect.fill(0); opt.fill(0); ell.fill(0);
      list.forEach((p, i) => {
        const media = p.kind === "image" || p.kind === "video";
        rect[i * 4] = p.x * dpr;
        rect[i * 4 + 1] = p.y * dpr;
        rect[i * 4 + 2] = p.w * dpr;
        rect[i * 4 + 3] = p.h * dpr;
        opt[i * 4] = p.radius * dpr;
        opt[i * 4 + 1] = media ? 0 : p.refraction / 100;
        opt[i * 4 + 2] = media ? 0 : p.dispersion / 100;
        opt[i * 4 + 3] = media ? -1 : p.blur * dpr;
        ell[i] = p.shape === "circle" ? 1 : 0;
      });
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1i(uCount, list.length);
      gl.uniform4fv(uRect, rect);
      gl.uniform4fv(uOpt, opt);
      gl.uniform1fv(uEll, ell);
      gl.uniform1i(uBg, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      vid.pause();
      gl.deleteTexture(tex);
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
    };
  }, [width, height, mode, photoUrl, filmUrl]);

  return <canvas ref={ref} className={className} width={width} height={height} aria-hidden />;
}
