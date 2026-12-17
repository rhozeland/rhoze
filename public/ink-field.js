/* One moving ink field for the public pages.
   The brand colours stay. They travel as liquid, not as a flat logo stripe.
   A hidden tab or a field that has left the screen stops the draw. */
(function () {
  if (window.__rzInk) return;
  window.__rzInk = true;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var coarse = matchMedia("(pointer: coarse)").matches;
  var canvas = document.createElement("canvas");
  canvas.id = "rz-ink";
  canvas.setAttribute("aria-hidden", "true");
  document.documentElement.classList.add("rz-ink");
  document.body.prepend(canvas);

  var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:absolute;width:0;height:0";
  svg.innerHTML = '<filter id="rz-refract" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.01 0.02" numOctaves="2" seed="3" result="n"><animate attributeName="baseFrequency" dur="18s" values="0.01 0.02;0.018 0.012;0.01 0.02" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.prepend(svg);

  var gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  // No field: drop the hook so the paper background can show instead of a blank page.
  if (!gl) { canvas.remove(); document.documentElement.classList.remove("rz-ink"); return; }
  var vert = "#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}";
  var frag = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uVel;
uniform float uScroll;
uniform vec3 uTint;
uniform float uStill;
uniform vec3 uA;
uniform vec3 uB;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
  vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float fbm(vec2 p){
  float v=0.0, a=0.5;
  for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; }
  return v;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 p=uv*vec2(uRes.x/uRes.y,1.0)*1.6;
  vec2 pull=uPointer-uv;
  float near=exp(-dot(pull,pull)*5.5);
  p+=pull*near*0.45 + uVel*0.22;
  float t=uTime*mix(0.13,0.015,uStill);
  vec2 q=vec2(fbm(p+t), fbm(p+vec2(5.2,1.3)-t*0.8));
  vec2 r=vec2(fbm(p+2.1*q+vec2(1.7,9.2)+t*0.4), fbm(p+2.1*q.yx-t*0.3));
  float f=fbm(p+2.6*r + uScroll*vec2(0.4,-0.2));
  vec3 pink=vec3(0.949,0.298,0.682);
  vec3 sky=vec3(0.486,0.835,0.941);
  vec3 orange=vec3(0.969,0.553,0.067);
  vec3 mint=vec3(0.439,0.804,0.663);
  vec3 yellow=vec3(0.980,0.906,0.016);
  vec3 col=mix(uA, uB, smoothstep(0.25,0.75,f));
  col=mix(col, mix(pink,orange,f), 0.55);
  col=mix(col, sky, smoothstep(0.4,0.9,r.x)*0.55);
  col=mix(col, mint, smoothstep(0.5,0.95,q.y)*0.4);
  col=mix(col, yellow, smoothstep(0.78,0.98,f)*0.22);
  col=mix(col, uTint, 0.22);
  float edge=length(r-q);
  col.r=mix(col.r, pink.r, edge*0.45);
  col.b=mix(col.b, sky.b, edge*0.4 + uScroll*0.08);
  float caustic=pow(abs(sin(f*16.0+t*2.0)), 10.0);
  col+=caustic*0.1;
  float grain=hash(gl_FragCoord.xy+fract(uTime*13.0)*80.0)-0.5;
  col+=grain*0.04;
  col=mix(vec3(0.957,0.965,0.969), col, 0.72);
  o=vec4(col,1.0);
}`;
  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    canvas.remove();
    document.documentElement.classList.remove("rz-ink");
    return;
  }
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {
    res: gl.getUniformLocation(prog, "uRes"),
    time: gl.getUniformLocation(prog, "uTime"),
    pointer: gl.getUniformLocation(prog, "uPointer"),
    vel: gl.getUniformLocation(prog, "uVel"),
    scroll: gl.getUniformLocation(prog, "uScroll"),
    tint: gl.getUniformLocation(prog, "uTint"),
    still: gl.getUniformLocation(prog, "uStill"),
    a: gl.getUniformLocation(prog, "uA"),
    b: gl.getUniformLocation(prog, "uB"),
  };
  var pointer = [0.5, 0.35], vel = [0, 0], target = [0.5, 0.35];
  var scrollV = 0, lastScroll = window.scrollY || 0;
  var tint = [0.95, 0.4, 0.55];
  var palA = [0.95, 0.3, 0.68], palB = [0.97, 0.55, 0.07];
  var wantA = palA.slice(), wantB = palB.slice();
  var PAL = {
    work: [[0.95, 0.3, 0.68], [0.97, 0.55, 0.07]],
    live: [[0.98, 0.91, 0.02], [0.95, 0.3, 0.68]],
    event: [[0.49, 0.84, 0.94], [0.44, 0.8, 0.66]],
    shop: [[0.98, 0.91, 0.02], [0.49, 0.84, 0.94]],
  };
  var running = true, seen = true, last = performance.now();
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6;
    var w = Math.max(2, Math.floor(window.innerWidth * dpr));
    var h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  size();
  window.addEventListener("resize", size);
  if (!coarse) {
    window.addEventListener("pointermove", function (e) {
      var nx = e.clientX / window.innerWidth, ny = 1 - e.clientY / window.innerHeight;
      vel[0] += (nx - target[0]) * 4;
      vel[1] += (ny - target[1]) * 4;
      target[0] = nx; target[1] = ny;
      document.documentElement.style.setProperty("--ink-x", (nx * 100).toFixed(1) + "%");
      document.documentElement.style.setProperty("--ink-y", ((1 - ny) * 100).toFixed(1) + "%");
    }, { passive: true });
  } else if (window.DeviceOrientationEvent) {
    window.addEventListener("deviceorientation", function (e) {
      var x = (Number(e.gamma) || 0) / 45;
      var y = (Number(e.beta) || 0) / 45;
      target[0] = Math.min(1, Math.max(0, 0.5 + x * 0.35));
      target[1] = Math.min(1, Math.max(0, 0.5 - y * 0.2));
    });
  }
  document.addEventListener("visibilitychange", function () { running = document.visibilityState !== "hidden"; if (running) requestAnimationFrame(frame); });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (ents) { seen = ents.some(function (e) { return e.isIntersecting; }); });
    io.observe(canvas);
  }
  var sample = document.createElement("canvas");
  sample.width = 8; sample.height = 8;
  var sctx = sample.getContext("2d", { willReadFrequently: true });
  function sampleFilm() {
    var v = document.querySelector("video.cine-video, .cine-glass-card video, .rz-cs-frame video");
    if (!v || v.readyState < 2) return;
    try {
      sctx.drawImage(v, 0, 0, 8, 8);
      var d = sctx.getImageData(0, 0, 8, 8).data, r = 0, g = 0, b = 0, n = 0;
      for (var i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      if (n) tint = [r / n / 255, g / n / 255, b / n / 255];
    } catch (e) { /* a tainted frame is skipped */ }
  }
  setInterval(sampleFilm, 400);
  var sections = function () { return document.querySelectorAll("[data-ink]"); };
  function palette() {
    var best = null, bestTop = 1e9;
    sections().forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < 80 || r.top > window.innerHeight * 0.7) return;
      if (r.top < bestTop) { bestTop = r.top; best = el.getAttribute("data-ink"); }
    });
    var pair = PAL[best] || PAL.work;
    wantA = pair[0]; wantB = pair[1];
  }
  window.addEventListener("scroll", palette, { passive: true });
  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (seen) {
      pointer[0] += (target[0] - pointer[0]) * Math.min(1, dt * 4);
      pointer[1] += (target[1] - pointer[1]) * Math.min(1, dt * 4);
      vel[0] *= 0.9; vel[1] *= 0.9;
      var sy = window.scrollY || 0;
      scrollV += ((sy - lastScroll) / Math.max(1, window.innerHeight) - scrollV) * 0.2;
      lastScroll = sy;
      palA[0] += (wantA[0] - palA[0]) * 0.04;
      palA[1] += (wantA[1] - palA[1]) * 0.04;
      palA[2] += (wantA[2] - palA[2]) * 0.04;
      palB[0] += (wantB[0] - palB[0]) * 0.04;
      palB[1] += (wantB[1] - palB[1]) * 0.04;
      palB[2] += (wantB[2] - palB[2]) * 0.04;
      gl.uniform2f(U.res, canvas.width, canvas.height);
      gl.uniform1f(U.time, now / 1000);
      gl.uniform2f(U.pointer, pointer[0], pointer[1]);
      gl.uniform2f(U.vel, vel[0], vel[1]);
      gl.uniform1f(U.scroll, scrollV);
      gl.uniform3f(U.tint, tint[0], tint[1], tint[2]);
      gl.uniform1f(U.still, reduced ? 1 : 0);
      gl.uniform3f(U.a, palA[0], palA[1], palA[2]);
      gl.uniform3f(U.b, palB[0], palB[1], palB[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
