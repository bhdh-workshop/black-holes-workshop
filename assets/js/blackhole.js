/* ==========================================================================
   Live black hole
   --------------------------------------------------------------------------
   Ray-traces null geodesics around a Schwarzschild black hole (units r_s = 1)
   in a WebGL fragment shader, with a thin, differentially rotating accretion
   disk (Doppler beaming + gravitational redshift) and a procedural sky.
   A second 2D canvas draws a faint "detector ring at null infinity".

   Usage: <canvas id="bh-canvas"></canvas> <canvas id="bh-hud"></canvas>
   Optional data attributes on the canvas:
     data-stars="0"     -> render without stars (transparent-looking on black)
     data-static="1"    -> render a single frame only
   ========================================================================== */
(function () {
  "use strict";

  var canvas = document.getElementById("bh-canvas");
  if (!canvas) return;

  var gl =
    canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: true }) ||
    canvas.getContext("experimental-webgl");
  if (!gl) {
    document.documentElement.classList.add("no-webgl");
    return;
  }

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isStatic = canvas.dataset.static === "1" || reduceMotion;
  var withStars = canvas.dataset.stars !== "0";

  /* ---------------------------------------------------------------- shaders */
  var VERT =
    "attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }";

  var FRAG = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "uniform vec2  uRes;",
    "uniform vec2  uCenter;   // black-hole centre in canvas pixels",
    "uniform float uTime;",
    "uniform vec2  uMouse;    // -1..1",
    "uniform float uFocal;",
    "uniform float uStars;",
    "",
    "const float RIN  = 2.9;",
    "const float ROUT = 13.0;",
    "",
    "float hash3(vec3 p){",
    "  p = fract(p * 0.3183099 + 0.1); p *= 17.0;",
    "  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));",
    "}",
    "float noise(vec3 x){",
    "  vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);",
    "  return mix(mix(mix(hash3(i),              hash3(i+vec3(1,0,0)), f.x),",
    "                 mix(hash3(i+vec3(0,1,0)), hash3(i+vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(hash3(i+vec3(0,0,1)), hash3(i+vec3(1,0,1)), f.x),",
    "                 mix(hash3(i+vec3(0,1,1)), hash3(i+vec3(1,1,1)), f.x), f.y), f.z);",
    "}",
    "float fbm(vec3 p){",
    "  float a = 0.5, s = 0.0;",
    "  for (int i = 0; i < 4; i++){ s += a*noise(p); p = p*2.03 + vec3(1.7,9.2,3.1); a *= 0.5; }",
    "  return s;",
    "}",
    "",
    "// approximate black-body ramp, t ~ 0 .. 1.8",
    "vec3 blackbody(float t){",
    "  vec3 c0 = vec3(0.30,0.02,0.00);",
    "  vec3 c1 = vec3(0.95,0.26,0.04);",
    "  vec3 c2 = vec3(1.00,0.62,0.26);",
    "  vec3 c3 = vec3(1.00,0.90,0.76);",
    "  vec3 c4 = vec3(0.80,0.88,1.00);",
    "  vec3 c = mix(c0, c1, smoothstep(0.0, 0.45, t));",
    "  c = mix(c, c2, smoothstep(0.40, 0.85, t));",
    "  c = mix(c, c3, smoothstep(0.80, 1.25, t));",
    "  c = mix(c, c4, smoothstep(1.25, 1.8, t));",
    "  return c;",
    "}",
    "",
    "float diskDensity(float r, float ang, float ph, float seed){",
    "  float omega = 1.0 / pow(r, 1.5);",
    "  float a = ang - omega * ph * 7.0;",
    "  vec3 q = vec3(cos(a)*1.6, sin(a)*1.6, r*1.35 + seed);",
    "  float n = fbm(q*1.0 + vec3(0.0, 0.0, seed));",
    "  float fine = noise(vec3(cos(a)*5.0, sin(a)*5.0, r*6.0 + seed));",
    "  return n*0.8 + fine*0.25;",
    "}",
    "",
    "vec4 disk(vec3 c, vec3 dir){",
    "  float r = length(c.xz);",
    "  float ang = atan(c.z, c.x);",
    "  float T = uTime * 0.22;",
    "  float p1 = fract(T), p2 = fract(T + 0.5);",
    "  float w1 = 1.0 - abs(2.0*p1 - 1.0);",
    "  float d = diskDensity(r, ang, p1, 0.0) * w1 + diskDensity(r, ang, p2, 11.3) * (1.0 - w1);",
    "  float dens = smoothstep(0.32, 0.95, d);",
    "  float prof = smoothstep(RIN, RIN + 0.9, r) * (1.0 - smoothstep(ROUT*0.45, ROUT, r));",
    "  // Novikov-Thorne-like temperature profile",
    "  float x = RIN / r;",
    "  float temp = pow(x, 0.75) * pow(max(1.0 - sqrt(x*0.985), 0.0), 0.25) / 0.49;",
    "  // Doppler + gravitational shift",
    "  vec3 vdir = normalize(vec3(-c.z, 0.0, c.x));",
    "  float beta = min(sqrt(0.5 / max(r - 1.0, 0.2)), 0.62);",
    "  float gam = 1.0 / sqrt(1.0 - beta*beta);",
    "  vec3 n = -normalize(dir);",
    "  float g = 1.0 / (gam * (1.0 - beta * dot(vdir, n)));",
    "  float gT = g * sqrt(1.0 - 1.0 / r);",
    "  float teff = temp * gT * 1.05;",
    "  float I = pow(gT, 3.0) * pow(temp, 1.6) * 2.4;",
    "  vec3 col = blackbody(teff) * I * (0.35 + 1.25*dens);",
    "  float a = clamp(prof * (0.25 + 0.85*dens), 0.0, 1.0);",
    "  return vec4(col, a);",
    "}",
    "",
    "vec3 sky(vec3 d){",
    "  vec3 col = vec3(0.0);",
    "  // faint nebula",
    "  float n1 = fbm(d*2.2 + vec3(3.0,1.0,7.0));",
    "  float n2 = fbm(d*4.5 + vec3(9.0,2.0,4.0));",
    "  col += vec3(0.10,0.05,0.16) * pow(n1, 3.0) * 0.9;",
    "  col += vec3(0.02,0.06,0.12) * pow(n2, 3.0) * 0.8;",
    "  // stars, two layers",
    "  for (int L = 0; L < 2; L++){",
    "    float sc = (L == 0) ? 70.0 : 170.0;",
    "    vec3 p = d * sc; vec3 id = floor(p); vec3 f = fract(p) - 0.5;",
    "    float h = hash3(id);",
    "    float th = (L == 0) ? 0.955 : 0.93;",
    "    if (h > th){",
    "      vec3 o = vec3(hash3(id+1.3), hash3(id+2.7), hash3(id+4.1)) - 0.5;",
    "      float dist = length(f - o*0.55);",
    "      float b = smoothstep(0.16, 0.0, dist) * (h - th) / (1.0 - th);",
    "      b *= 0.75 + 0.25*sin(uTime*1.7 + h*91.0);",
    "      vec3 tint = mix(vec3(1.0,0.82,0.62), vec3(0.72,0.82,1.0), hash3(id+7.7));",
    "      col += tint * b * ((L == 0) ? 2.2 : 1.1);",
    "    }",
    "  }",
    "  return col;",
    "}",
    "",
    "void main(){",
    "  float m = min(uRes.x, uRes.y);",
    "  vec2 uv = (gl_FragCoord.xy - uCenter) / m;",
    "  // gentle camera roll for a cinematic tilt",
    "  float roll = -0.16;",
    "  uv = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * uv;",
    "",
    "  float D  = 24.0;",
    "  float el = 0.105 + uMouse.y * 0.05;",
    "  float az = uMouse.x * 0.18;",
    "  vec3 cam = D * vec3(cos(el)*sin(az), sin(el), -cos(el)*cos(az));",
    "  vec3 f = normalize(-cam);",
    "  vec3 rgt = normalize(cross(vec3(0.0,1.0,0.0), f));",
    "  vec3 up = cross(f, rgt);",
    "  vec3 v = normalize(f*uFocal + rgt*uv.x + up*uv.y);",
    "  vec3 p = cam;",
    "",
    "  vec3 hv = cross(p, v);",
    "  float h2 = dot(hv, hv);",
    "  vec3 col = vec3(0.0);",
    "  float alpha = 0.0;",
    "  float rmin = 1e5;",
    "  bool captured = false;",
    "  bool escaped = false;",
    "",
    "  for (int i = 0; i < 220; i++){",
    "    float r2 = dot(p, p);",
    "    float r = sqrt(r2);",
    "    rmin = min(rmin, r);",
    "    float dt = clamp(0.055 * r, 0.025, 1.2);",
    "    vec3 acc = -1.5 * h2 * p / (r2 * r2 * r);",
    "    v += acc * dt;",
    "    vec3 pn = p + v * dt;",
    "    if (p.y * pn.y < 0.0){",
    "      vec3 c = mix(p, pn, p.y / (p.y - pn.y));",
    "      float rc = length(c.xz);",
    "      if (rc > RIN && rc < ROUT){",
    "        vec4 dk = disk(c, v);",
    "        col += (1.0 - alpha) * dk.rgb * dk.a;",
    "        alpha += (1.0 - alpha) * dk.a;",
    "      }",
    "    }",
    "    p = pn;",
    "    if (dot(p,p) < 1.0){ captured = true; break; }",
    "    if (r > 70.0){ escaped = true; break; }",
    "    if (alpha > 0.985) break;",
    "  }",
    "",
    "  if (escaped){",
    "    vec3 bg = uStars > 0.5 ? sky(normalize(v)) : vec3(0.0);",
    "    // soft glow from rays grazing the photon sphere",
    "    float glow = exp(-(rmin - 1.5) * 2.2) * 0.22;",
    "    bg += vec3(1.0, 0.55, 0.22) * glow;",
    "    col += (1.0 - alpha) * bg;",
    "  }",
    "",
    "  // tone map + vignette + grain",
    "  col = 1.0 - exp(-col * 1.35);",
    "  vec2 q = gl_FragCoord.xy / uRes;",
    "  col *= mix(0.55, 1.0, smoothstep(1.25, 0.25, length((q - 0.5) * vec2(1.25, 1.0))));",
    "  col = pow(col, vec3(0.92));",
    "  col += (hash3(vec3(gl_FragCoord.xy, uTime)) - 0.5) * 0.018;",
    "  gl_FragColor = vec4(col, 1.0);",
    "}",
  ].join("\n");

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  var vs = compile(gl.VERTEX_SHADER, VERT);
  var fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) {
    document.documentElement.classList.add("no-webgl");
    return;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    document.documentElement.classList.add("no-webgl");
    return;
  }
  gl.useProgram(prog);

  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  var U = {};
  ["uRes", "uCenter", "uTime", "uMouse", "uFocal", "uStars"].forEach(function (n) {
    U[n] = gl.getUniformLocation(prog, n);
  });

  /* ---------------------------------------------------------------- layout */
  var quality = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
  var W = 0, H = 0, cssW = 0, cssH = 0;

  // Where the black hole sits (fraction of the viewport) and how big it is.
  function layout() {
    var wide = cssW > 860 && cssW / cssH > 1.05;
    var cx = canvas.dataset.cx ? parseFloat(canvas.dataset.cx) : wide ? 0.68 : 0.5;
    var cy = canvas.dataset.cy ? parseFloat(canvas.dataset.cy) : wide ? 0.46 : 0.62;
    var focal = canvas.dataset.focal ? parseFloat(canvas.dataset.focal) : wide ? 0.68 : 0.78;
    // On narrow screens: place the black hole in the free space above the title.
    var txt = document.querySelector(".hero-text");
    if (!wide && txt && !canvas.dataset.cy) {
      var top = txt.getBoundingClientRect().top - canvas.getBoundingClientRect().top - 12;
      var avail = Math.max(120, top - 64);
      cy = 1 - (64 + avail * 0.5) / cssH;
      focal = Math.max(0.36, Math.min(0.8, avail / (0.5 * Math.min(cssW, cssH))));
    }
    return { cx: cx, cy: cy, focal: focal, wide: wide };
  }
  var L = { cx: 0.5, cy: 0.5, focal: 0.8 };

  function resize() {
    var rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    W = Math.round(cssW * quality);
    H = Math.round(cssH * quality);
    canvas.width = W;
    canvas.height = H;
    gl.viewport(0, 0, W, H);
    L = layout();
    hud.resize();
    if (isStatic) draw(performance.now());
  }

  /* ---------------------------------------------------------------- input */
  var mouse = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  if (!isStatic) {
    window.addEventListener("pointermove", function (e) {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }

  /* ---------------------------------------------------------------- HUD: detector ring */
  var hud = (function () {
    var c = document.getElementById("bh-hud");
    var ctx = c ? c.getContext("2d") : null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var hits = [];
    var N = 96;
    function resize() {
      if (!c) return;
      c.width = Math.round(cssW * dpr);
      c.height = Math.round(cssH * dpr);
    }
    function draw(t) {
      if (!ctx) return;
      var w = c.width, h = c.height;
      ctx.clearRect(0, 0, w, h);
      var m = Math.min(w, h);
      var cx = L.cx * w, cy = (1 - L.cy) * h;
      var R = m * (0.64 * L.focal + 0.035);
      if (L.wide) R = Math.min(R, cy - 92 * dpr);
      var rot = t * 0.000025;

      ctx.save();
      ctx.translate(cx, cy);
      // ring
      ctx.strokeStyle = "rgba(236,232,225,0.10)";
      ctx.lineWidth = 1 * dpr;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      // dashed inner ring
      ctx.setLineDash([2 * dpr, 7 * dpr]);
      ctx.strokeStyle = "rgba(236,232,225,0.07)";
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.93, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // ticks (detectors)
      for (var i = 0; i < N; i++) {
        var a = rot + (i / N) * Math.PI * 2;
        var big = i % 8 === 0;
        var l = big ? 10 * dpr : 4 * dpr;
        var glow = 0;
        for (var k = 0; k < hits.length; k++) {
          if (hits[k].i === i && hits[k].phase === 1) glow = Math.max(glow, hits[k].life);
        }
        ctx.strokeStyle = glow > 0
          ? "rgba(255,190,110," + (0.25 + 0.75 * glow).toFixed(3) + ")"
          : "rgba(236,232,225," + (big ? 0.28 : 0.14) + ")";
        ctx.lineWidth = (glow > 0 ? 2 : 1) * dpr;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
        ctx.lineTo(Math.cos(a) * (R + l + glow * 8 * dpr), Math.sin(a) * (R + l + glow * 8 * dpr));
        ctx.stroke();
      }

      // light-rays travelling out to the detectors
      for (var j = hits.length - 1; j >= 0; j--) {
        var hgt = hits[j];
        var ang = rot + (hgt.i / N) * Math.PI * 2;
        if (hgt.phase === 0) {
          hgt.s += 0.012;
          var r0 = R * 0.30, r1 = R;
          var rr = r0 + (r1 - r0) * hgt.s;
          var tail = Math.max(r0, rr - R * 0.12);
          var grd = ctx.createLinearGradient(Math.cos(ang) * tail, Math.sin(ang) * tail, Math.cos(ang) * rr, Math.sin(ang) * rr);
          grd.addColorStop(0, "rgba(255,190,110,0)");
          grd.addColorStop(1, "rgba(255,210,150,0.55)");
          ctx.strokeStyle = grd;
          ctx.lineWidth = 1.2 * dpr;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * tail, Math.sin(ang) * tail);
          ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          ctx.stroke();
          if (hgt.s >= 1) { hgt.phase = 1; hgt.life = 1; }
        } else {
          hgt.life -= 0.012;
          if (hgt.life <= 0) hits.splice(j, 1);
        }
      }

      // label: future null infinity (wide screens only)
      if (L.wide) {
      var la = -0.62;
      ctx.fillStyle = "rgba(236,232,225,0.32)";
      ctx.font = 11 * dpr + "px 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.save();
      ctx.rotate(la + Math.PI / 2);
      ctx.letterSpacing = (2 * dpr) + 'px';
      ctx.fillText("DETECTORS AT NULL INFINITY", 0, -R - 22 * dpr);
      ctx.restore();
      }
      ctx.restore();

      if (!isStatic && Math.random() < 0.02 && hits.length < 6) {
        hits.push({ i: Math.floor(Math.random() * N), s: 0, phase: 0, life: 0 });
      }
    }
    return { resize: resize, draw: draw };
  })();

  /* ---------------------------------------------------------------- render loop */
  var t0 = performance.now();
  var frames = 0, acc = 0, last = t0;

  function draw(now) {
    mouse.x += (target.x - mouse.x) * 0.03;
    mouse.y += (target.y - mouse.y) * 0.03;
    gl.uniform2f(U.uRes, W, H);
    gl.uniform2f(U.uCenter, L.cx * W, L.cy * H);
    gl.uniform1f(U.uTime, isStatic ? 12.0 : (now - t0) / 1000);
    gl.uniform2f(U.uMouse, mouse.x, -mouse.y);
    gl.uniform1f(U.uFocal, L.focal);
    gl.uniform1f(U.uStars, withStars ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hud.draw(now);
  }

  function loop(now) {
    var dt = now - last;
    last = now;
    // adaptive resolution during the first seconds
    if (frames < 90) {
      frames++;
      acc += dt;
      if (frames % 30 === 0) {
        var avg = acc / 30;
        acc = 0;
        if (avg > 30 && quality > 0.35) { quality *= 0.75; resize(); }
      }
    }
    draw(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  document.documentElement.classList.add("webgl-ready");
  if (isStatic) draw(performance.now());
  else requestAnimationFrame(loop);
})();
