/**
 * Damped, finite-difference 2D height field. The changing surface is uploaded
 * as one small texture; wave gradients drive optical refraction in the shader.
 * This is a shallow-water visual approximation, not a CFD solver.
 */
export class WaterField {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;
  private previous: Float32Array;
  private current: Float32Array;
  private next: Float32Array;
  constructor(width = 128, height = 72) {
    this.width = width; this.height = height;
    const size = width * height;
    this.previous = new Float32Array(size);
    this.current = new Float32Array(size);
    this.next = new Float32Array(size);
    this.pixels = new Uint8Array(size);
    this.pixels.fill(128);
  }
  disturb(x: number, y: number, amplitude: number, radius = 5) {
    const w = this.width, h = this.height;
    const cx = Math.round(Math.max(0, Math.min(1, x)) * (w - 1));
    const cy = Math.round(Math.max(0, Math.min(1, y)) * (h - 1));
    const r = Math.max(1, Math.min(12, radius));
    const strength = Math.max(-0.85, Math.min(0.85, amplitude));
    for (let iy = Math.max(1, cy-r); iy <= Math.min(h-2, cy+r); iy++) {
      for (let ix = Math.max(1, cx-r); ix <= Math.min(w-2, cx+r); ix++) {
        const d = Math.hypot(ix-cx, iy-cy) / r;
        if (d < 1) {
          const i = iy*w+ix;
          const impulse = strength * (1-d)*(1-d);
          this.current[i] = Math.max(-1, Math.min(1, this.current[i]+impulse));
        }
      }
    }
  }
  step() {
    const w = this.width, h = this.height, a = this.current, b = this.previous, c = this.next;
    for (let y=1; y<h-1; y++) {
      const row=y*w;
      for(let x=1; x<w-1; x++) {
        const i=row+x, center=a[i];
        const lap=a[i-1]+a[i+1]+a[i-w]+a[i+w]-4*center;
        // Courant-stable coefficient below the 2D wave-equation stability limit.
        const edge=Math.min(x,y,w-1-x,h-1-y);
        const damping=edge<5 ? 0.88+edge*0.018 : 0.994;
        c[i]=Math.max(-1,Math.min(1,(2*center-b[i]+0.205*lap)*damping));
      }
    }
    this.previous=a; this.current=c; this.next=b;
  }
  encode() {
    for(let i=0;i<this.current.length;i++)this.pixels[i]=Math.round((this.current[i]*0.5+0.5)*255);
    return this.pixels;
  }
  sample(x:number,y:number){return this.current[Math.round(y)*(this.width)+Math.round(x)]||0}
  energy(){let total=0;for(let i=0;i<this.current.length;i++)total+=Math.abs(this.current[i]);return total/this.current.length}
}
