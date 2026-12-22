// Original bounded cross-section model. Each standing-wave mode is a damped
// oscillator with reflecting tank walls; zero-mean cosine modes conserve volume.
export class TankSolver {
  constructor(count=128){
    this.count=count;this.height=new Float32Array(count);this.pixels=new Uint8Array(count*4);
    this.modes=new Float64Array(5);this.velocity=new Float64Array(5);this.basis=new Float32Array(count*5);
    this.modes[0]=.013;this.modes[1]=-.006;this.modes[2]=.004;this.time=0;this.level=.23;
    for(let i=0;i<count;i++)for(let n=0;n<5;n++)this.basis[i*5+n]=Math.cos((n+1)*Math.PI*i/(count-1));
    this.updateProfile();
  }
  impulse(amount,x=.5){const a=Math.max(-1.7,Math.min(1.7,amount));for(let n=0;n<5;n++)this.velocity[n]=Math.max(-1.8,Math.min(1.8,this.velocity[n]+a*Math.cos((n+1)*Math.PI*x)*(n===0?1:.18/(n+1))));}
  step(dt,targetLevel,force=0){
    this.time+=dt;this.level+=(targetLevel-this.level)*(1-Math.exp(-dt*7));
    for(let n=0;n<5;n++){const k=n+1,w=2.32*Math.sqrt(k*Math.tanh(k*.88)),damp=.90+n*.45;
      const drive=n===0?force*4.1+.018*Math.sin(this.time*.65):n===1?.015*Math.sin(this.time*1.85):0;
      this.velocity[n]+=(drive-w*w*this.modes[n]-damp*this.velocity[n])*dt;
      this.modes[n]+=this.velocity[n]*dt;
      const cap=n===0?.32:.10/Math.sqrt(k);if(Math.abs(this.modes[n])>cap){this.modes[n]=Math.sign(this.modes[n])*cap;this.velocity[n]*=-.15;}
    }
  }
  updateProfile(){
    for(let i=0;i<this.count;i++){let v=0;for(let n=0;n<5;n++)v+=this.modes[n]*this.basis[i*5+n];this.height[i]=v;
      const q=Math.round(Math.max(0,Math.min(1,(v+.48)/.96))*65535);const j=i*4;this.pixels[j]=q>>8;this.pixels[j+1]=q&255;this.pixels[j+2]=0;this.pixels[j+3]=255;
    }
  }
  energy(){let e=0;for(let n=0;n<5;n++)e+=this.modes[n]*this.modes[n]+this.velocity[n]*this.velocity[n]*.03;return e;}
}
