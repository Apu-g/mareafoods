// Optimized LiquidDrag WebGL2 transition for Home <-> Seafood (Shop) navigation.
// Uses the refractive lens, chromatic dispersion, bow, and specular gleam math
// from LiquidDrag in a single transparent, responsive WebGL2 pass.

export type LiquidDirection = 'marea-to-shop' | 'marea-to-home';

export const LIQUID_DURATION = { desktop: 680, mobile: 580 } as const;

const VERT = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;

uniform float aspect;
uniform float progress;
uniform float velocity;
uniform float pointerY;
uniform float dir;

float bell(float x) { return exp(-x * x); }

void main() {
  float amount = smoothstep(0.0, 0.18, min(progress, 1.0 - progress));
  float speed = clamp(velocity, -3.0, 3.0);

  // Flip horizontal direction for reverse navigation (Shop -> Home)
  float ux = dir > 0.0 ? uv.x : (1.0 - uv.x);
  float uy = uv.y;

  float y = uy - pointerY;
  float bow = bell(y * 3.45);
  float curl = cos(uy * 6.28 - 0.45) * 0.017;
  float edge = 1.125 - 1.25 * progress + amount * (curl + 0.035 * speed - 0.185 * tanh(speed * 0.62) * bow);

  float d = ux - edge;
  float w = 1.0 + 0.08 * sin(uy * 5.4 - progress * 4.0) - 0.16 * bow;
  float x = d / w;

  float lens = bell(x * (14.0 + 2.0 * bow));
  float band = bell(x * 6.2);

  // Liquid wave body: covers the transition midpoint cleanly while staying
  // transparent at the start and end so the real pages show through.
  float bodyMask = smoothstep(-0.22, 0.02, d) * smoothstep(0.45, -0.05, d);
  float cover = smoothstep(0.32, 0.50, progress) * (1.0 - smoothstep(0.50, 0.68, progress));

  vec3 deep = vec3(0.018, 0.095, 0.140);
  vec3 teal = vec3(0.055, 0.305, 0.375);
  vec3 aqua = vec3(0.440, 0.810, 0.855);

  float grad = clamp(0.5 + 0.5 * sin(uy * 3.14 + progress * 2.5), 0.0, 1.0);
  vec3 color = mix(deep, teal, grad * 0.85 + 0.15 * band);

  // Specular ridge & chromatic gleam from LiquidDrag
  float ridge = x + 0.023 * cos(uy * 6.28) + 0.008 + 0.008 * sin(uy * 14.0);
  float glint = smoothstep(-1.25, 1.25, speed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);

  // Subtle RGB dispersion along the refractive lens edge
  vec3 disp = vec3(
    bell((ridge - 0.012) * 38.0),
    bell(ridge * 38.0),
    bell((ridge + 0.012) * 38.0)
  ) * 0.14 * lens * amount;

  color += amount * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color)) + disp;
  color = mix(color, aqua, clamp(gleam * 0.35, 0.0, 0.5));

  float alpha = clamp(max(bodyMask * 0.94, cover * 0.96) + gleam * amount * 0.55 + lens * amount * 0.35, 0.0, 1.0);
  alpha *= smoothstep(0.0, 0.06, progress) * (1.0 - smoothstep(0.94, 1.0, progress));

  fragColor = vec4(color * alpha, alpha);
}`;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

let activeCancel: (() => void) | null = null;
let lastPointerY = 0.5;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    (e: PointerEvent) => {
      if (window.innerHeight > 0) {
        lastPointerY = clamp(e.clientY / window.innerHeight, 0, 1);
      }
    },
    { passive: true }
  );
}

export function liquidMotionAllowed(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function cancelLiquidDrag(): void {
  if (activeCancel) {
    activeCancel();
    activeCancel = null;
  }
}

export function playLiquidDrag(direction: LiquidDirection): Promise<void> {
  cancelLiquidDrag();
  if (!liquidMotionAllowed()) return Promise.resolve();

  return new Promise<void>(resolve => {
    const canvas = document.createElement('canvas');
    canvas.id = 'marea-liquid-drag';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100dvh;z-index:9999;pointer-events:none;display:block;';
    document.body.appendChild(canvas);

    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
    if (!gl) {
      canvas.remove();
      resolve();
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      canvas.remove();
      resolve();
      return;
    }

    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG]
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) continue;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      canvas.remove();
      resolve();
      return;
    }
    gl.useProgram(program);

    const uAspect = gl.getUniformLocation(program, 'aspect');
    const uProgress = gl.getUniformLocation(program, 'progress');
    const uVelocity = gl.getUniformLocation(program, 'velocity');
    const uPointerY = gl.getUniformLocation(program, 'pointerY');
    const uDir = gl.getUniformLocation(program, 'dir');

    const isMobile = window.matchMedia('(max-width: 670px)').matches;
    const duration = isMobile ? LIQUID_DURATION.mobile : LIQUID_DURATION.desktop;
    const dirValue = direction === 'marea-to-shop' ? 1.0 : -1.0;
    const pointerY = lastPointerY;

    let raf = 0;
    let start = 0;
    let prevProgress = 0;
    let prevTime = 0;
    let velocity = 0;
    let done = false;

    const cleanup = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      gl.deleteProgram(program);
      canvas.remove();
      if (activeCancel === cleanup) activeCancel = null;
      resolve();
    };
    activeCancel = cleanup;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2400000 / (w * h)));
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
    };

    const tick = (now: number) => {
      if (done) return;
      if (!start) {
        start = now;
        prevTime = now;
      }
      const t = clamp((now - start) / duration, 0, 1);
      // Smooth ease-in-out with gentle momentum feel
      const ease = t * t * (3 - 2 * t);
      const dt = clamp((now - prevTime) / 1000, 0.001, 0.05);
      const instVel = (ease - prevProgress) / dt;
      velocity += (instVel - velocity) * (1 - Math.exp(-dt / 0.035));
      prevProgress = ease;
      prevTime = now;

      resize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uAspect, canvas.width / Math.max(1, canvas.height));
      gl.uniform1f(uProgress, ease);
      gl.uniform1f(uVelocity, velocity * dirValue);
      gl.uniform1f(uPointerY, pointerY);
      gl.uniform1f(uDir, dirValue);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        cleanup();
      }
    };

    raf = requestAnimationFrame(tick);
  });
}
