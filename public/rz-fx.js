/* Rhoze visual layer: raw-WebGL gradient hero (seeded per visit) and slide-up scroll reveals. */
(function(){
  if (window.__rzFx) return; window.__rzFx = true;
  if (!document.querySelector('link[data-rz-fx]')) { var l=document.createElement('link'); l.rel='stylesheet'; l.href='/rz-fx.css'; l.setAttribute('data-rz-fx',''); document.head.appendChild(l); }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SEED = Math.random()*1000;

  var VERT='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FRAG=[
  'precision mediump float;uniform vec2 r;uniform float t;uniform float s;uniform float d;',
  'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+s)*43758.5453);}',
  'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
  'float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=p*2.03+7.1;a*=.5;}return v;}',
  'void main(){vec2 u=gl_FragCoord.xy/r;vec2 q=vec2(u.x*r.x/r.y,u.y)*1.15;float tt=t*.045;',
  'vec2 w=vec2(fb(q+vec2(tt,-tt*.7)+s*.01),fb(q*1.2-vec2(tt*.8,tt)+3.7));',
  'float a=fb(q+w*1.6+tt*.5),b=fb(q*.8-w*1.3+9.2),c=fb(q*1.4+w+4.4-tt*.3);',
  'vec3 mg=vec3(.91,.32,1.),aq=vec3(.48,1.,.97),og=vec3(1.,.53,0.),gr=vec3(.29,.65,.4),yl=vec3(.98,.96,.01);',
  'vec3 col=mix(aq,mg,smoothstep(.3,.75,a));col=mix(col,yl,smoothstep(.45,.85,b)*.75);col=mix(col,og,smoothstep(.55,.9,c)*.6);col=mix(col,gr,smoothstep(.62,.95,a*b*2.)*.25);',
  'vec3 base=mix(vec3(.98,.98,.973),vec3(.067,.067,.075),d);float k=mix(.34,.26,d)*(.55+.45*smoothstep(.2,.9,a+b*.5));',
  'gl_FragColor=vec4(mix(base,col,k),1.);}'].join('\n');

  function attach(host){
    if (host.__rzGrad) return; host.__rzGrad = true;
    host.classList.add('rz-gradient-host');
    var cv=document.createElement('canvas'); cv.className='rz-gradient'; cv.setAttribute('aria-hidden','true');
    var gl=null; try{ gl=cv.getContext('webgl',{antialias:false,alpha:false,powerPreference:'low-power'}); }catch(e){}
    if(!gl) return; // static CSS fallback stays
    function sh(type,src){var o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);return gl.getShaderParameter(o,gl.COMPILE_STATUS)?o:null;}
    var vs=sh(gl.VERTEX_SHADER,VERT), fs=sh(gl.FRAGMENT_SHADER,FRAG); if(!vs||!fs) return;
    var pr=gl.createProgram(); gl.attachShader(pr,vs); gl.attachShader(pr,fs); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    var loc=gl.getAttribLocation(pr,'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    var uR=gl.getUniformLocation(pr,'r'),uT=gl.getUniformLocation(pr,'t'),uS=gl.getUniformLocation(pr,'s'),uD=gl.getUniformLocation(pr,'d');
    gl.uniform1f(uS,SEED);
    host.insertBefore(cv,host.firstChild);
    var visible=false, raf=0, start=performance.now();
    function size(){ var dpr=Math.min(window.devicePixelRatio||1,1.5)*.6; var w=Math.max(1,Math.round(host.clientWidth*dpr)), h=Math.max(1,Math.round(host.clientHeight*dpr)); if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h);} }
    function draw(){ size(); gl.uniform2f(uR,cv.width,cv.height); gl.uniform1f(uT,(performance.now()-start)/1000+SEED); gl.uniform1f(uD,document.documentElement.classList.contains('dark')?1:0); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    function loop(){ raf=0; if(!visible||document.hidden) return; draw(); raf=requestAnimationFrame(loop); }
    function kick(){ if(reduce){ draw(); return; } if(!raf&&visible&&!document.hidden) raf=requestAnimationFrame(loop); }
    draw(); cv.classList.add('is-on');
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();cv.classList.remove('is-on');visible=false;});
    if('IntersectionObserver' in window) new IntersectionObserver(function(es){ visible=es[0].isIntersecting; kick(); }).observe(host); else { visible=true; kick(); }
    document.addEventListener('visibilitychange',kick);
    window.addEventListener('resize',function(){ if(reduce||!raf) draw(); });
    new MutationObserver(function(){ if(reduce||!raf) draw(); }).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  }

  var REVEAL='.fh-section,.fh-partners,.fh-paths>*,.story-section,.rz-rw-intro,.rz-rw-col,.rz-dist-card,.rz-pass-benefits,[data-rz-reveal]';
  var io=null;
  function reveal(){
    if(reduce||!('IntersectionObserver' in window)) return;
    if(!io) io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('rz-in-view'); io.unobserve(e.target); } }); },{rootMargin:'0px 0px -8% 0px'});
    document.querySelectorAll(REVEAL).forEach(function(el,i){
      if(el.__rzRev) return; el.__rzRev=true;
      if(el.getBoundingClientRect().top < window.innerHeight*.9) return; // already on screen: leave as is
      el.classList.add('rz-reveal'); io.observe(el);
    });
  }
  function scan(){
    document.querySelectorAll('[data-rz-gradient],.fh-network .fh-house-intro').forEach(attach);
    reveal();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',scan); else scan();
  [400,1200,2600].forEach(function(ms){ setTimeout(scan,ms); });
  window.rzFxScan=scan;
})();
