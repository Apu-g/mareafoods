// Damped, two-dimensional free-surface wave equation on a fixed grid.
// A pointer creates a signed pressure bowl and surrounding raised water,
// rather than drawing circles or animating a decorative overlay.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export class RippleField {
 constructor(width=120,height=72){
  this.width=width;this.height=height;this.aspect=width/height;
  const n=width*height;this.h=new Float32Array(n);this.prev=new Float32Array(n);this.next=new Float32Array(n);
  this.pixels=new Uint8Array(n*4);this.active=0;this.events=0;this.encode();
 }
 setAspect(aspect){this.aspect=clamp(aspect,.35,3.5)}
 // Compact, smooth, compensated pressure profile. Negative central
 // displacement pushes water outward into the positive raised annulus.
 repel(x,y,amount=.30,radius=.065){
  const w=this.width,h=this.height,ax=Math.max(.016,radius/this.aspect),ay=radius;
  const cx=clamp(x,0,1)*(w-1),cy=clamp(y,0,1)*(h-1),rx=ax*(w-1),ry=ay*(h-1);
  const x0=Math.max(1,Math.floor(cx-rx*2.0)),x1=Math.min(w-2,Math.ceil(cx+rx*2.0));
  const y0=Math.max(1,Math.floor(cy-ry*2.0)),y1=Math.min(h-2,Math.ceil(cy+ry*2.0));
  const k=clamp(amount,0,.62);if(k<=0)return;
  // Subtract the spatial mean in the pressure footprint, including clipping
  // at the walls. It keeps the displaced volume approximately conserved.
  let sum=0,n=0;
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const q=((i-cx)/rx)**2+((j-cy)/ry)**2;if(q<=4){sum+=(q*2.75-1)*Math.exp(-2.75*q);n++}}
  const mean=sum/Math.max(1,n);
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
   const q=((i-cx)/rx)**2+((j-cy)/ry)**2;if(q>4)continue;
   const delta=k*((q*2.75-1)*Math.exp(-2.75*q)-mean),idx=j*w+i;
   this.h[idx]=clamp(this.h[idx]+delta,-.78,.78);
   this.prev[idx]=clamp(this.prev[idx]+delta*.66,-.78,.78);
  }
  this.active=1;this.events++;
 }
 step(){
  const w=this.width,h=this.height,a=this.h,b=this.prev,c=this.next;
  // Reflecting boundary conditions with a small edge absorber prevent
  // unlimited resonance. Stable CFL <= 0.5 in 2D, 120 Hz fixed timestep.
  const c2=.235,loss=.025;
  for(let y=1;y<h-1;y++){let i=y*w+1;for(let x=1;x<w-1;x++,i++){
    const lap=a[i-1]+a[i+1]+a[i-w]+a[i+w]-4*a[i];
    c[i]=clamp((2-loss)*a[i]-(1-loss)*b[i]+c2*lap,-.86,.86);
  }}
  for(let x=1;x<w-1;x++){c[x]=c[x+w]*.96;c[(h-1)*w+x]=c[(h-2)*w+x]*.96}
  for(let y=0;y<h;y++){c[y*w]=c[y*w+1]*.96;c[y*w+w-1]=c[y*w+w-2]*.96}
  this.prev=a;this.h=c;this.next=b;this.active*=.992;
 }
 encode(){
  const w=this.width,h=this.height,a=this.h,p=this.pixels;
  // R stores signed elevation; G/B pack signed slope vectors for a single
  // texture fetch per pixel in the optical shader. Neutral = exactly 128.
  for(let y=0;y<h;y++){for(let x=0;x<w;x++){const i=y*w+x,j=i*4;
   const dx=(a[y*w+Math.min(w-1,x+1)]-a[y*w+Math.max(0,x-1)])*.5;
   const dy=(a[Math.min(h-1,y+1)*w+x]-a[Math.max(0,y-1)*w+x])*.5;
   p[j]=Math.round(128+127*clamp(a[i],-1,1));
   p[j+1]=Math.round(128+127*clamp(dx*5,-1,1));
   p[j+2]=Math.round(128+127*clamp(dy*5,-1,1));p[j+3]=255;
  }}
 }
 energy(){let e=0;for(let i=0;i<this.h.length;i++)e+=this.h[i]*this.h[i];return e/this.h.length;}
 heightAt(x,y){return this.h[Math.round(clamp(y,0,1)*(this.height-1))*this.width+Math.round(clamp(x,0,1)*(this.width-1))]}
}
