// Lazy WebGL. The intro turns footage into a coloured silhouette, then a
// halftone dither opens onto the real picture. The ripple is the same chunk.
import { Camera, Mesh, Program, Renderer, Texture, Transform, Triangle } from "ogl";

const VERT = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const DITHER = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tVideo;
uniform float uReveal;
uniform float uReady;
uniform vec2 uVideo;
uniform vec2 uView;
uniform vec2 uSubject;
uniform vec2 uPlace;
uniform float uZoom;
uniform float uWarp;
uniform float uTime;
uniform float uScroll;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

// Cover the screen, then park one point of the picture (the face) at one point of the screen.
vec2 frameUv(vec2 screen) {
  float va = uVideo.x / max(uVideo.y, 1.0);
  float ca = uView.x / max(uView.y, 1.0);
  vec2 vis = vec2(1.0);
  if (ca > va) vis.y = va / ca;
  else vis.x = ca / va;
  vis /= max(uZoom, 1.0);
  return uSubject + (screen - uPlace) * vis;
}

float bayer(vec2 p) {
  vec2 f = floor(mod(p, 4.0));
  float x = f.x;
  float y = f.y;
  float v = 0.0;
  v += step(abs(x - 0.0) + abs(y - 0.0), 0.1) * 0.0;
  v += step(abs(x - 1.0) + abs(y - 0.0), 0.1) * 8.0;
  v += step(abs(x - 2.0) + abs(y - 0.0), 0.1) * 2.0;
  v += step(abs(x - 3.0) + abs(y - 0.0), 0.1) * 10.0;
  v += step(abs(x - 0.0) + abs(y - 1.0), 0.1) * 12.0;
  v += step(abs(x - 1.0) + abs(y - 1.0), 0.1) * 4.0;
  v += step(abs(x - 2.0) + abs(y - 1.0), 0.1) * 14.0;
  v += step(abs(x - 3.0) + abs(y - 1.0), 0.1) * 6.0;
  v += step(abs(x - 0.0) + abs(y - 2.0), 0.1) * 3.0;
  v += step(abs(x - 1.0) + abs(y - 2.0), 0.1) * 11.0;
  v += step(abs(x - 2.0) + abs(y - 2.0), 0.1) * 1.0;
  v += step(abs(x - 3.0) + abs(y - 2.0), 0.1) * 9.0;
  v += step(abs(x - 0.0) + abs(y - 3.0), 0.1) * 15.0;
  v += step(abs(x - 1.0) + abs(y - 3.0), 0.1) * 7.0;
  v += step(abs(x - 2.0) + abs(y - 3.0), 0.1) * 13.0;
  v += step(abs(x - 3.0) + abs(y - 3.0), 0.1) * 5.0;
  return v / 16.0;
}

void main() {
  // vUv.y is 0 at the bottom of the screen. Screen y here grows downward, matching a photo.
  // The video texture is stored the other way up, so the sample flips y or the face lands upside down.
  vec2 uv = frameUv(vec2(vUv.x, 1.0 - vUv.y));
  // A liquid bend while one project hands off to the next. It settles back to a still frame.
  float wobble = sin(uv.y * 16.0 + uTime * 3.2) * uWarp;
  uv += vec2(wobble, cos(uv.x * 12.0 - uTime * 2.2) * uWarp) * 0.07;
  vec3 vid = texture2D(tVideo, clamp(vec2(uv.x, 1.0 - uv.y), 0.0, 1.0)).rgb;
  float L = luma(vid);
  vec3 pink = vec3(0.949, 0.298, 0.682);
  vec3 amber = vec3(0.969, 0.553, 0.067);
  vec3 aqua = vec3(0.486, 0.835, 0.941);
  // The colour on the film is warped, not a straight ramp from one logo colour to the next.
  float drift = sin(uv.x * 5.0 + uTime * 0.35) * 0.12 + cos(uv.y * 4.0 - uTime * 0.28) * 0.1;
  vec3 grad = mix(pink, amber, smoothstep(0.15, 0.85, clamp(uv.y + drift, 0.0, 1.0)));
  grad = mix(grad, aqua, smoothstep(0.2, 0.9, clamp(uv.x - drift, 0.0, 1.0)) * 0.65);
  float sil = smoothstep(0.12, 0.62, L);
  vec3 poster = mix(grad * 0.42, grad, sil);
  // The picture stays the picture. The flat colour only tints it, so the frame does not turn into a logo gradient.
  vec3 tinted = mix(poster, vid, 0.82);
  float cell = bayer(gl_FragCoord.xy / 3.0);
  tinted = mix(tinted * 0.88, tinted, smoothstep(0.18, 0.82, cell) * 0.5 + 0.5);
  float cut = smoothstep(0.02, 1.0, uReveal);
  vec3 col = mix(poster, tinted, cut * uReady);
  float scrim = smoothstep(0.62, 0.05, gl_FragCoord.y / max(uView.y, 1.0));
  col *= mix(1.0, 0.42, scrim * cut);
  // Spectral shimmer only during the hand-off, plus a slow grade that follows the scroll.
  vec3 shine = mix(vec3(0.949, 0.298, 0.682), vec3(0.486, 0.835, 0.941), 0.5 + 0.5 * sin(uv.x * 6.0 + uTime + uScroll));
  shine = mix(shine, vec3(0.969, 0.553, 0.067), 0.35 + 0.35 * cos(uv.y * 5.0 - uScroll));
  col = mix(col, shine, clamp(uWarp, 0.0, 1.0) * 0.62);
  gl_FragColor = vec4(col, 1.0);
}
`;

const RIPPLE = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uPointer;
uniform float uTime;
uniform float uAmp;
void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float d = distance(uv, uPointer);
  float wave = sin(d * 46.0 - uTime * 7.0) * exp(-d * 5.5) * uAmp;
  vec2 dir = d > 0.0001 ? normalize(uv - uPointer) : vec2(0.0);
  vec3 col = texture2D(tMap, uv + dir * wave * 0.045).rgb;
  gl_FragColor = vec4(col, 1.0);
}
`;

export type IntroHandle = { restart: () => void; stop: () => void };

// The dither opens onto a graded picture and stays there. The canvas never steps aside for the raw clip.
export function playIntro(canvas: HTMLCanvasElement, video: HTMLVideoElement): IntroHandle {
  const renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.25), alpha: false, antialias: false });
  const gl = renderer.gl;
  const camera = new Camera(gl);
  const scene = new Transform();
  const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR });
  const program = new Program(gl, {
    vertex: VERT,
    fragment: DITHER,
    uniforms: {
      tVideo: { value: texture },
      uReveal: { value: 0 },
      uReady: { value: 0 },
      uVideo: { value: [16, 9] },
      uView: { value: [1, 1] },
      uSubject: { value: [0.5, 0.3] },
      uPlace: { value: [0.7, 0.35] },
      uZoom: { value: 1 },
      uWarp: { value: 0 },
      uTime: { value: 0 },
      uScroll: { value: 0 },
    },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  mesh.setParent(scene);
  let reveal = 0;
  let running = true;
  let opened = false;
  let last = performance.now();
  const fit = () => {
    const r = canvas.parentElement?.getBoundingClientRect();
    renderer.setSize(r?.width || window.innerWidth, r?.height || window.innerHeight);
    program.uniforms.uView.value = [canvas.width, canvas.height];
  };
  fit();
  const onResize = () => fit();
  window.addEventListener("resize", onResize);
  const frame = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    const subject = (video.dataset.subject || "0.5 0.3").split(" ").map(Number);
    const place = (video.dataset.place || "0.7 0.35").split(" ").map(Number);
    program.uniforms.uSubject.value = [subject[0] || 0.5, subject[1] || 0.3];
    program.uniforms.uPlace.value = [place[0] || 0.7, place[1] || 0.35];
    program.uniforms.uZoom.value = Number(video.dataset.zoom || 1);
    // The page writes these. Warp is the liquid hand-off. Scroll tints the grade.
    program.uniforms.uWarp.value = Number(video.dataset.warp || 0);
    program.uniforms.uTime.value = now / 1000;
    program.uniforms.uScroll.value = Number(document.documentElement.dataset.fluxShift || 0);
    if (video.videoWidth) program.uniforms.uVideo.value = [video.videoWidth, video.videoHeight];
    if (video.readyState >= 2) {
      texture.image = video;
      texture.needsUpdate = true;
      program.uniforms.uReady.value = 1;
      reveal = Math.min(1, reveal + dt * 0.85);
    }
    program.uniforms.uReveal.value = reveal;
    renderer.render({ scene, camera, frustumCull: false });
    if (reveal >= 1 && !opened) {
      opened = true;
      canvas.dispatchEvent(new Event("cine-open"));
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return {
    restart() {
      reveal = 0;
      opened = false;
      if (!running) {
        running = true;
        last = performance.now();
        requestAnimationFrame(frame);
      }
    },
    stop() {
      running = false;
      window.removeEventListener("resize", onResize);
    },
  };
}

// A soft ring that bends the picture under the pointer. One panel at a time.
export function playRipple(canvas: HTMLCanvasElement, source: HTMLVideoElement | HTMLImageElement) {
  const renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.25), alpha: false, antialias: false });
  const gl = renderer.gl;
  const camera = new Camera(gl);
  const scene = new Transform();
  const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR });
  const program = new Program(gl, {
    vertex: VERT,
    fragment: RIPPLE,
    uniforms: {
      tMap: { value: texture },
      uPointer: { value: [0.5, 0.5] },
      uTime: { value: 0 },
      uAmp: { value: 0 },
    },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  mesh.setParent(scene);
  let running = true;
  let amp = 0;
  const start = performance.now();
  const fit = () => {
    const r = canvas.parentElement?.getBoundingClientRect();
    if (r) renderer.setSize(r.width, r.height);
  };
  fit();
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    program.uniforms.uPointer.value = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    amp = 1;
  };
  canvas.parentElement?.addEventListener("pointermove", move);
  const frame = (now: number) => {
    if (!running) return;
    const media = source instanceof HTMLVideoElement ? (source.readyState >= 2 ? source : null) : source.complete ? source : null;
    if (media) {
      texture.image = media;
      texture.needsUpdate = true;
    }
    amp += (0 - amp) * 0.04;
    program.uniforms.uAmp.value = amp;
    program.uniforms.uTime.value = (now - start) / 1000;
    renderer.render({ scene, camera, frustumCull: false });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => {
    running = false;
    canvas.parentElement?.removeEventListener("pointermove", move);
  };
}

const LENS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tBar;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uRadius;
uniform float uSquash;
void main() {
  vec2 px = vUv * uRes;
  vec2 d = px - uCenter;
  d.x /= max(uSquash, 0.72);
  float dist = length(d);
  if (dist > uRadius) discard;
  vec2 p = d / uRadius;
  float z = sqrt(max(0.0, 1.0 - dot(p, p)));
  float mag = mix(1.0, 0.52, z);
  vec2 samplePx = uCenter + vec2(d.x * uSquash, d.y) * mag;
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  float edge = pow(1.0 - z, 1.6);
  vec2 base = samplePx / uRes;
  vec3 col;
  col.r = texture2D(tBar, base + dir * edge * 0.02).r;
  col.g = texture2D(tBar, base).g;
  col.b = texture2D(tBar, base - dir * edge * 0.016).b;
  vec3 n = normalize(vec3(p, z));
  vec3 light = normalize(vec3(-0.35, 0.55, 0.75));
  float spec = pow(max(0.0, dot(reflect(-light, n), vec3(0.0, 0.0, 1.0))), 28.0);
  float fres = pow(1.0 - z, 2.2);
  vec3 rim = mix(vec3(0.95, 0.30, 0.68), vec3(0.62, 0.45, 1.0), p.x * 0.5 + 0.5);
  col = mix(col, rim, fres * 0.9);
  col += spec * vec3(1.0, 0.98, 0.95);
  gl_FragColor = vec4(col, 0.96);
}
`;

async function rasterBar(host: HTMLElement): Promise<HTMLCanvasElement> {
  const w = Math.max(2, host.clientWidth);
  const h = Math.max(2, host.clientHeight);
  const plate = document.createElement("canvas");
  const dpr = 2;
  plate.width = w * dpr;
  plate.height = h * dpr;
  const ctx = plate.getContext("2d");
  if (!ctx) return plate;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, h / 2);
  ctx.fill();
  const hostBox = host.getBoundingClientRect();
  // Round stills of each subject, so the lens magnifies a face instead of a drawn icon.
  const buttons = [...host.querySelectorAll("button")];
  await Promise.all(buttons.map((btn) => {
    const img = btn.querySelector("img");
    if (!img) return Promise.resolve();
    if (img.complete && img.naturalWidth) return Promise.resolve();
    return img.decode().catch(() => undefined);
  }));
  buttons.forEach((btn) => {
    const img = btn.querySelector("img");
    if (!img || !img.naturalWidth) return;
    const box = btn.getBoundingClientRect();
    const size = 28;
    const x = box.left - hostBox.left + (box.width - size) / 2;
    const y = box.top - hostBox.top + (box.height - size) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, x, y, size, size);
    ctx.restore();
  });
  return plate;
}

// A glass sphere that magnifies the icons under it. The plain orb shows until this is ready.
export async function mountLens(host: HTMLElement) {
  const plate = await rasterBar(host);
  const canvas = document.createElement("canvas");
  canvas.className = "cine-lens-gl";
  host.appendChild(canvas);
  const renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.5), alpha: true, antialias: false });
  const gl = renderer.gl;
  gl.clearColor(0, 0, 0, 0);
  const camera = new Camera(gl);
  const scene = new Transform();
  const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, flipY: false, image: plate });
  const program = new Program(gl, {
    vertex: VERT,
    fragment: LENS,
    transparent: true,
    depthTest: false,
    uniforms: {
      tBar: { value: texture },
      uRes: { value: [plate.width, plate.height] },
      uCenter: { value: [plate.width / 2, plate.height / 2] },
      uRadius: { value: 36 },
      uSquash: { value: 1 },
    },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  mesh.setParent(scene);
  let running = true;
  let prev = 0;
  const fit = () => {
    renderer.setSize(host.clientWidth, host.clientHeight);
    program.uniforms.uRes.value = [canvas.width, canvas.height];
  };
  fit();
  const frame = () => {
    if (!running) return;
    const orb = host.querySelector<HTMLElement>(".cine-orb");
    const bar = host.getBoundingClientRect();
    const o = orb?.getBoundingClientRect();
    if (o && bar.width) {
      const cx = (o.left + o.width / 2 - bar.left) / bar.width * canvas.width;
      const cy = (o.top + o.height / 2 - bar.top) / bar.height * canvas.height;
      const vel = cx - prev;
      prev = cx;
      const squash = 1 + Math.min(0.22, Math.abs(vel) / canvas.width * 6);
      program.uniforms.uCenter.value = [cx, canvas.height - cy];
      program.uniforms.uRadius.value = (o.width / 2) / bar.width * canvas.width;
      program.uniforms.uSquash.value = squash;
    }
    renderer.render({ scene, camera, frustumCull: false });
    requestAnimationFrame(frame);
  };
  host.classList.add("is-lens");
  requestAnimationFrame(frame);
  return () => { running = false; };
}
