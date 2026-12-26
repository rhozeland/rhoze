// WebGL renderer for the home hero carousel: each card is a subdivided plane laid along the inside of a cylinder.
// The centre region is flat and drawn with one plain texture read (no blur, no filter); only the curved sides get
// distance-driven blur and RGB edge dispersion. Loaded on demand by hero-carousel.ts, which keeps the CSS version as the fallback.
export type GLSlide = { img: HTMLImageElement; video: HTMLVideoElement | null; kenBurns: boolean };
export type GLFrame = { pos: number; cardW: number; cardH: number; stageW: number; stageH: number; lift: number; radius: number; time: number; still: boolean };
export type HeroGL = { render(f: GLFrame): boolean; resize(w: number, h: number): void; destroy(): void };

const COLS = 48;
const VERT = `
attribute vec2 aPos;
uniform float uOff, uFlat, uR, uD, uCy;
uniform vec2 uScale;
varying vec2 vUv; varying float vBend; varying float vU;
void main(){
  float u = uOff + aPos.x;
  float a = abs(u);
  float b = max(a - uFlat, 0.0);
  float th = b / uR;
  float X = a <= uFlat ? u : sign(u) * (uFlat + uR * sin(th));
  float Z = uR * (1.0 - cos(th));
  float w = (uD - Z) / uD;
  gl_Position = vec4(X * uScale.x, aPos.y * uScale.y + uCy * w, 0.0, w);
  vUv = aPos + 0.5; vBend = b; vU = a;
}`;
const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uCover, uPx;
uniform float uZoom, uRad;
varying vec2 vUv; varying float vBend; varying float vU;
void main(){
  vec2 uv = (vUv - 0.5) * uCover / uZoom + 0.5;
  vec3 c;
  if (vBend < 0.002) {
    c = texture2D(uTex, uv).rgb;
  } else {
    float k = min(vBend, 1.3);
    float r = k * 0.011;
    float d = k * 0.0065;
    c = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float ang = fi * 2.39996;
      vec2 o = vec2(cos(ang), sin(ang) * 1.7778) * sqrt((fi + 0.5) / 8.0) * r;
      c += vec3(texture2D(uTex, uv + o + vec2(d, 0.0)).r, texture2D(uTex, uv + o).g, texture2D(uTex, uv + o - vec2(d, 0.0)).b);
    }
    c = c / 8.0 + 0.05 * smoothstep(0.0, 1.0, vBend);
  }
  vec2 p = (vUv - 0.5) * uPx;
  vec2 q = abs(p) - uPx * 0.5 + uRad;
  float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad;
  float al = (1.0 - smoothstep(-1.0, 0.5, dist)) * (1.0 - smoothstep(1.3, 2.05, vU));
  gl_FragColor = vec4(c * al, al);
}`;

export function createHeroGL(canvas: HTMLCanvasElement, slides: GLSlide[]): HeroGL | null {
  const gl = (canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: "high-performance" })
    || canvas.getContext("experimental-webgl")) as WebGLRenderingContext | null;
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const verts: number[] = [];
  for (let i = 0; i < COLS; i++) {
    const x0 = i / COLS - 0.5, x1 = (i + 1) / COLS - 0.5;
    verts.push(x0, -0.5, x1, -0.5, x0, 0.5, x0, 0.5, x1, -0.5, x1, 0.5);
  }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const uOff = U("uOff"), uFlat = U("uFlat"), uR = U("uR"), uD = U("uD"), uCy = U("uCy"), uScale = U("uScale"), uCover = U("uCover"), uPx = U("uPx"), uZoom = U("uZoom"), uRad = U("uRad");
  gl.uniform1i(U("uTex"), 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const makeTex = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  };
  const blank = makeTex();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([216, 232, 234, 255]));
  const state = slides.map(() => ({ tex: makeTex(), ready: false, fromVideo: false, t: -1, aspect: 16 / 9 }));
  let failed = false;

  /** Newest picture for a slide: the playing clip's frame once it has one, the poster until then. */
  function refresh(i: number) {
    const s = slides[i], st = state[i], v = s.video;
    try {
      if (v && v.readyState >= 2 && v.videoWidth > 0 && (!st.fromVideo || v.currentTime !== st.t)) {
        gl.bindTexture(gl.TEXTURE_2D, st.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        st.ready = st.fromVideo = true; st.t = v.currentTime; st.aspect = v.videoWidth / v.videoHeight;
      } else if (!st.ready && s.img.complete && s.img.naturalWidth > 0) {
        gl.bindTexture(gl.TEXTURE_2D, st.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, s.img);
        st.ready = true; st.aspect = s.img.naturalWidth / s.img.naturalHeight;
      }
    } catch { failed = true; }
  }

  return {
    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, Math.round(w * dpr)), ch = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch);
    },
    render(f) {
      if (failed || gl.isContextLost()) return false;
      const n = slides.length, gap = 0.05, step = 1 + gap;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uFlat, 0.5 + gap / 2); gl.uniform1f(uR, 1.55); gl.uniform1f(uD, 2.6);
      gl.uniform2f(uScale, (2 * f.cardW) / f.stageW, (2 * f.cardH) / f.stageH);
      gl.uniform1f(uCy, (2 * f.lift) / f.stageH);
      gl.uniform2f(uPx, f.cardW, f.cardH); gl.uniform1f(uRad, f.radius);
      const order: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        let o = (((i - f.pos) % n) + n) % n; if (o > n / 2) o -= n;
        if (Math.abs(o) < 2.3) order.push([i, o]);
      }
      order.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); // far cards first, the centre card last and on top
      for (const [i, o] of order) {
        refresh(i);
        const st = state[i];
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, st.ready ? st.tex : blank);
        const card = 16 / 9, a = st.ready ? st.aspect : card; // object-fit: cover
        gl.uniform2f(uCover, a > card ? card / a : 1, a > card ? 1 : a / card);
        gl.uniform1f(uZoom, slides[i].kenBurns && !f.still ? 1.025 - 0.025 * Math.cos((f.time / 14000) * Math.PI) : 1);
        gl.uniform1f(uOff, o * step);
        gl.drawArrays(gl.TRIANGLES, 0, COLS * 6);
      }
      return !failed && gl.getError() === gl.NO_ERROR;
    },
    destroy() { const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); },
  };
}
