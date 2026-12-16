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

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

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
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  vec3 vid = texture2D(tVideo, uv).rgb;
  float L = luma(vid);
  vec3 pink = vec3(0.949, 0.298, 0.682);
  vec3 amber = vec3(0.969, 0.553, 0.067);
  vec3 aqua = vec3(0.486, 0.835, 0.941);
  vec3 grad = mix(pink, amber, smoothstep(0.15, 0.85, uv.y));
  grad = mix(grad, aqua, smoothstep(0.2, 0.9, uv.x) * 0.85);
  float sil = smoothstep(0.12, 0.62, L);
  vec3 poster = mix(grad * 0.42, grad, sil);
  float cell = bayer(gl_FragCoord.xy / 2.0);
  float cut = smoothstep(0.08, 0.92, uReveal);
  float show = step(cell, cut);
  vec3 col = mix(poster, vid, show * uReady);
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

// Draws the dither reveal over a playing video. Stops itself when the picture is fully open.
export function playIntro(canvas: HTMLCanvasElement, video: HTMLVideoElement): IntroHandle {
  const renderer = new Renderer({ canvas, dpr: Math.min(window.devicePixelRatio || 1, 1.25), alpha: false, antialias: false });
  const gl = renderer.gl;
  const camera = new Camera(gl);
  const scene = new Transform();
  const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR });
  const program = new Program(gl, {
    vertex: VERT,
    fragment: DITHER,
    uniforms: { tVideo: { value: texture }, uReveal: { value: 0 }, uReady: { value: 0 } },
  });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  mesh.setParent(scene);
  let reveal = 0;
  let running = true;
  let last = performance.now();
  const fit = () => {
    const r = canvas.parentElement?.getBoundingClientRect();
    renderer.setSize(r?.width || window.innerWidth, r?.height || window.innerHeight);
  };
  fit();
  const onResize = () => fit();
  window.addEventListener("resize", onResize);
  const frame = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (video.readyState >= 2) {
      texture.image = video;
      texture.needsUpdate = true;
      program.uniforms.uReady.value = 1;
      reveal += dt * 0.7;
    }
    program.uniforms.uReveal.value = Math.min(1, reveal);
    renderer.render({ scene, camera, frustumCull: false });
    if (reveal >= 1.05) {
      running = false;
      canvas.classList.add("is-done");
      canvas.dispatchEvent(new Event("cine-open"));
      window.removeEventListener("resize", onResize);
      return;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return {
    restart() {
      reveal = 0;
      canvas.classList.remove("is-done");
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
