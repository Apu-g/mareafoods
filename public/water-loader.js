/* Marea water splash — real-time WebGL2 shader compositor.
   Exposes window.MareaWaterEngine.mount(canvas) -> { setProgress, setPointer, resize, destroy, supported }. */
(function () {
  'use strict';
  var VERT = [
    '#version 300 es',
    'in vec2 a;',
    'out vec2 vUv;',
    'void main(){ vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }'
  ].join('\n');

  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uProgress;',
    'uniform vec2 uMouse;',
    'uniform float uRippleT;',
    'uniform float uRippleAmp;',
    'out vec4 outColor;',
    'float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float noise(vec2 p){',
    '  vec2 i = floor(p), f = fract(p);',
    '  f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
    '}',
    'float fbm(vec2 p){',
    '  float v = 0.0, a = 0.5;',
    '  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);',
    '  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }',
    '  return v;',
    '}',
    'void main(){',
    '  vec2 uv = gl_FragCoord.xy / uRes;',
    '  float asp = uRes.x / uRes.y;',
    '  vec2 p = vec2(uv.x * asp, uv.y);',
    '  float t = uTime;',
    '  float flow = t * 0.5;',
    /* leading and trailing edges of the water band, in aspect-corrected x */
    '  float pf = clamp(uProgress / 0.70, 0.0, 1.0);',
    '  float fe = mix(-0.16, asp + 0.38, pf * pf * (3.0 - 2.0 * pf));',
    '  float pb = clamp((uProgress - 0.52) / 0.48, 0.0, 1.0);',
    '  float be = mix(-0.42, asp + 0.46, pb * pb * (3.0 - 2.0 * pb));',
    '  float nEdge = fbm(vec2(uv.y * 5.0 + flow * 0.4, t * 0.35));',
    '  float nEdge2 = fbm(vec2(uv.y * 7.0 - flow * 0.3 + 9.0, t * 0.3));',
    '  float feD = fe + (nEdge - 0.5) * 0.22 + sin(uv.y * 18.0 + t * 2.0) * 0.016;',
    '  float beD = be + (nEdge2 - 0.5) * 0.18;',
    '  float x = uv.x * asp;',
    '  float inFront = smoothstep(feD + 0.012, feD - 0.012, x);',
    '  float inBack = smoothstep(beD - 0.012, beD + 0.012, x);',
    '  float mask = inFront * inBack;',
    '  float dFront = feD - x;',
    '  float dBack = x - beD;',
    /* pointer ripple */
    '  vec2 mp = vec2(uMouse.x * asp, uMouse.y);',
    '  float md = length(p - mp);',
    '  float age = max(0.0, uTime - uRippleT);',
    '  float ripple = sin(md * 34.0 - age * 11.0) * exp(-md * 5.0) * exp(-age * 1.8) * uRippleAmp;',
    /* streaming flow field */
    '  vec2 q = vec2(x * 1.5 - t * 0.55, uv.y * 1.6 - t * 0.18);',
    '  q += ripple * vec2(0.35, 0.18);',
    '  float f1 = fbm(q * 1.8);',
    '  float f2 = fbm(q * 3.6 + vec2(4.1, 1.7) + f1 * 1.4);',
    '  float f3 = fbm(q * 7.0 - t * 0.4 + f2 * 1.2);',
    /* body colour */
    '  vec3 deep = vec3(0.012, 0.062, 0.095);',
    '  vec3 mid = vec3(0.028, 0.245, 0.32);',
    '  vec3 aqua = vec3(0.38, 0.80, 0.86);',
    '  vec3 foam = vec3(0.95, 0.99, 0.972);',
    '  float depthF = clamp((uv.y - 0.12) * 1.05, 0.0, 1.0);',
    '  vec3 col = mix(mid, deep, depthF * 0.86);',
    '  float streak = smoothstep(0.46, 0.78, f2 + f3 * 0.35);',
    '  col = mix(col, aqua, streak * 0.52);',
    '  float caust = smoothstep(0.60, 0.84, fbm(q * 5.5 + vec2(0.0, t * 0.5)));',
    '  col += vec3(0.34, 0.70, 0.76) * caust * 0.26;',
    '  col += vec3(0.12, 0.32, 0.36) * smoothstep(0.28, 0.96, uv.y) * 0.5;',
    /* light on the sloped face of the wave */
    '  float slope = smoothstep(0.06, 0.0, abs(dFront - 0.16)) * smoothstep(0.35, 0.8, f2 + f3 * 0.4);',
    '  col += aqua * slope * 0.35;',
    '  col += vec3(0.52, 0.86, 0.86) * ripple * 0.6;',
    '  col = mix(col, vec3(0.92, 1.0, 0.98), smoothstep(0.06, 0.0, abs(ripple)) * 0.18);',
    /* bubbles inside the water */
    '  vec2 bq = vec2(q.x * 0.9, uv.y * asp * 0.9 + t * 0.35);',
    '  vec2 bcell = floor(bq * 4.0);',
    '  vec2 bcf = fract(bq * 4.0) - 0.5;',
    '  float brnd = hash21(bcell);',
    '  vec2 boff = (vec2(hash21(bcell + 1.3), hash21(bcell + 2.7)) - 0.5) * 0.5;',
    '  float brad = 0.028 + brnd * 0.065;',
    '  float bd = length(bcf - boff);',
    '  float ring = (smoothstep(brad, brad - 0.012, bd) - smoothstep(brad - 0.024, brad - 0.042, bd)) * step(0.58, brnd);',
    '  float dotHi = smoothstep(brad * 0.3, 0.0, length(bcf - boff + vec2(brad * 0.3, -brad * 0.3))) * step(0.58, brnd);',
    '  col += vec3(0.78, 0.96, 0.98) * (ring * 0.34 + dotHi * 0.3) * 0.8;',
    /* foam on both edges of the band */
    '  float foamTex = fbm(vec2(uv.y * 10.0 + flow, t * 1.1) + f3 * 1.5);',
    '  float foamF = smoothstep(0.17, 0.0, dFront + (foamTex - 0.5) * 0.08) * smoothstep(0.28, 0.86, foamTex * 0.62 + 0.55);',
    '  float lipF = smoothstep(0.05, 0.0, dFront);',
    '  float foamB = smoothstep(0.11, 0.0, dBack + (foamTex - 0.5) * 0.06);',
    '  float sprayF = smoothstep(0.11, 0.0, abs(dFront - 0.075)) * smoothstep(0.5, 0.86, foamTex) * 0.8;',
    '  float foamAmt = clamp(foamF * 1.35 + lipF * 0.95 + foamB * 0.55 + sprayF, 0.0, 1.0);',
    '  col += vec3(0.55, 0.85, 0.86) * smoothstep(0.09, 0.0, dFront) * 0.35;',
    '  col = mix(col, foam, foamAmt * 0.93);',
    /* spray droplets thrown ahead of the crest */
    '  vec2 dq = vec2(uv.x * asp, uv.y + sin(t * 2.0) * 0.01);',
    '  vec2 dgrid = vec2(6.0, 9.0);',
    '  vec2 dcell = floor(dq * dgrid);',
    '  vec2 dcf = fract(dq * dgrid) - 0.5;',
    '  float drnd = hash21(dcell + 3.1);',
    '  vec2 doff = (vec2(hash21(dcell + 7.0), hash21(dcell + 11.0)) - 0.5) * 0.52;',
    '  float drad = 0.05 + 0.10 * hash21(dcell + 5.0);',
    '  float dd = length(dcf - doff);',
    '  float drop = smoothstep(drad, drad * 0.74, dd);',
    '  float zone = smoothstep(-0.34, -0.01, dFront) * step(dFront, 0.05);',
    '  float drops = drop * zone * step(0.5, drnd);',
    '  float highlight = smoothstep(drad * 0.34, 0.0, length(dcf - doff + vec2(drad * 0.3, -drad * 0.3)));',
    '  vec3 dropCol = mix(vec3(0.55, 0.86, 0.9), vec3(0.98, 1.0, 1.0), highlight);',
    '  col = mix(col, dropCol, clamp(drops, 0.0, 1.0) * 0.92);',
    '  float alpha = max(mask, drops * 0.88);',
    /* subtle vignette on the water only */
    '  col *= 1.0 - 0.24 * smoothstep(0.78, 1.35, length(p - vec2(asp * 0.5, 0.5)));',
    '  outColor = vec4(col, clamp(alpha, 0.0, 1.0));',
    '}'
  ].join('\n');

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('shader: ' + log);
    }
    return sh;
  }

  function mount(canvas, opts) {
    opts = opts || {};
    var gl = null;
    try {
      gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    } catch (e) { gl = null; }
    if (!gl) return null;

    var prog, vao, uRes, uTime, uProgress, uMouse, uRippleT, uRippleAmp, raf = 0, alive = true;
    var state = { progress: 0, mouse: [0.5, 0.5], rippleT: -10, rippleAmp: 0 };
    var start = performance.now();
    var maxDim = opts.maxDim || 1600;
    var mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;

    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uRes = gl.getUniformLocation(prog, 'uRes');
      uTime = gl.getUniformLocation(prog, 'uTime');
      uProgress = gl.getUniformLocation(prog, 'uProgress');
      uMouse = gl.getUniformLocation(prog, 'uMouse');
      uRippleT = gl.getUniformLocation(prog, 'uRippleT');
      uRippleAmp = gl.getUniformLocation(prog, 'uRippleAmp');
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    } catch (err) {
      try { gl.getExtension('WEBGL_lose_context') && gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {}
      return null;
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.1 : 1.35) * (mobile ? 0.82 : 1);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      var scale = Math.min(1, maxDim / Math.max(w, h));
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    }

    function frame() {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      resize();
      var now = (performance.now() - start) / 1000;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, now);
      gl.uniform1f(uProgress, state.progress);
      gl.uniform2f(uMouse, state.mouse[0], state.mouse[1]);
      gl.uniform1f(uRippleT, state.rippleT);
      gl.uniform1f(uRippleAmp, state.rippleAmp);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    resize();
    raf = requestAnimationFrame(frame);

    function onContextLost(e) { e.preventDefault(); alive = false; if (opts.onLost) opts.onLost(); }

    return {
      supported: true,
      setProgress: function (p) {
        state.progress = p;
        // the ripple fades with the same clock as the flow
        var now = (performance.now() - start) / 1000;
        if (state.rippleAmp > 0 && now - state.rippleT > 4) state.rippleAmp = 0;
      },
      setPointer: function (nx, ny, strength) {
        var now = (performance.now() - start) / 1000;
        state.mouse[0] = nx;
        state.mouse[1] = ny;
        state.rippleT = now;
        state.rippleAmp = strength == null ? 0.7 : strength;
      },
      resize: resize,
      destroy: function () {
        alive = false;
        if (raf) cancelAnimationFrame(raf);
        try {
          gl.deleteProgram(prog);
          gl.deleteVertexArray(vao);
          var ext = gl.getExtension('WEBGL_lose_context');
          if (ext) ext.loseContext();
        } catch (e) {}
      }
    };
  }

  window.MareaWaterEngine = { mount: mount };
})();
