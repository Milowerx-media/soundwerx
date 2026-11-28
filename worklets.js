// Soundwerx AudioWorklet processors: live pitch shift, auto-tune, bitcrusher.
const SETS=[[0,1,2,3,4,5,6,7,8,9,10,11],[0,2,4,5,7,9,11],[0,2,3,5,7,8,10],[0,2,4,7,9],[0,3,5,7,10],[0,3,5,6,7,10]];
class Shifter{
  constructor(){this.size=16384;this.m=this.size-1;this.b=new Float32Array(this.size);this.w=0;this.p=0}
  tick(x,ratio,G){
    this.b[this.w]=x;
    this.p+=(1-ratio)/G;this.p-=Math.floor(this.p);
    const p1=this.p,p2=p1+0.5-Math.floor(p1+0.5);
    const s1=Math.sin(Math.PI*p1),s2=Math.sin(Math.PI*p2);
    const y=this.rd(p1*G+2)*s1*s1+this.rd(p2*G+2)*s2*s2;
    this.w=(this.w+1)&this.m;return y;
  }
  rd(d){const pos=this.w-d,i=Math.floor(pos),f=pos-i,m=this.m;return this.b[i&m]*(1-f)+this.b[(i+1)&m]*f}
}
class StudioPitch extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'semi',defaultValue:0,minValue:-24,maxValue:24,automationRate:'k-rate'},{name:'fine',defaultValue:0,minValue:-100,maxValue:100,automationRate:'k-rate'},{name:'mix',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}]}
  constructor(){super();this.sh=[];this.G=Math.round(0.04*sampleRate)}
  process(ins,outs,p){
    const i=ins[0],o=outs[0];if(!i||!i.length)return true;
    const st=p.semi[0]+p.fine[0]/100,ratio=Math.pow(2,st/12),mix=p.mix[0];
    for(let c=0;c<o.length;c++){
      const x=i[c]||i[0],y=o[c],s=this.sh[c]||(this.sh[c]=new Shifter());
      if(Math.abs(st)<0.001){y.set(x);continue}
      for(let n=0;n<y.length;n++)y[n]=x[n]*(1-mix)+s.tick(x[n],ratio,this.G)*mix;
    }
    return true;
  }
}
class StudioAutoTune extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'key',defaultValue:0,minValue:0,maxValue:11,automationRate:'k-rate'},{name:'scale',defaultValue:1,minValue:0,maxValue:5,automationRate:'k-rate'},{name:'speed',defaultValue:20,minValue:0,maxValue:1000,automationRate:'k-rate'},{name:'mix',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}]}
  constructor(){
    super();this.N=2048;this.ring=new Float32Array(this.N);this.ri=0;this.cnt=0;this.hop=512;
    this.x=new Float32Array(this.N/2);this.d=new Float32Array(this.N/2);this.cm=new Float32Array(this.N/2);
    this.sh=[];this.ratio=1;this.target=1;this.G=Math.round(0.04*sampleRate);this.Gt=this.G;this.mc=0;this.det=0;this.tgt=0;this.voiced=false;
  }
  detect(){
    const N=this.N,h=N>>1,x=this.x,r=this.ring;let e=0;
    for(let j=0;j<h;j++){const v=(r[(this.ri+2*j)%N]+r[(this.ri+2*j+1)%N])*0.5;x[j]=v;e+=v*v}
    if(e/h<2e-5)return 0;
    const sr=sampleRate/2,W=h>>1,minT=Math.max(2,Math.floor(sr/1100)),maxT=Math.min(h-W-1,Math.floor(sr/65)),d=this.d,cm=this.cm;
    for(let t=1;t<=maxT;t++){let s=0;for(let j=0;j<W;j++){const df=x[j]-x[j+t];s+=df*df}d[t]=s}
    let run=0;cm[0]=1;for(let t=1;t<=maxT;t++){run+=d[t];cm[t]=run>0?d[t]*t/run:1}
    let best=-1;for(let t=minT;t<=maxT;t++){if(cm[t]<0.15){while(t+1<=maxT&&cm[t+1]<cm[t])t++;best=t;break}}
    if(best<0)return 0;
    let sh=0;if(best>1&&best<maxT){const a=cm[best-1],b=cm[best],c=cm[best+1],den=a-2*b+c;if(den!==0)sh=0.5*(a-c)/den}
    return sr/(best+sh);
  }
  process(ins,outs,p){
    const i=ins[0],o=outs[0];if(!i||!i.length)return true;
    const key=Math.round(p.key[0]),set=SETS[Math.round(p.scale[0])]||SETS[0],sp=p.speed[0],mix=p.mix[0];
    const cs=sp<=0?1:1-Math.exp(-1/(sp/1000*sampleRate)),n=i[0].length,ch=o.length;
    for(let c=0;c<ch;c++)if(!this.sh[c])this.sh[c]=new Shifter();
    for(let k=0;k<n;k++){
      this.ring[this.ri]=i.length>1?(i[0][k]+i[1][k])*0.5:i[0][k];this.ri=(this.ri+1)%this.N;
      if(++this.cnt>=this.hop){
        this.cnt=0;const f=this.detect();
        if(f>0){
          const midi=69+12*Math.log2(f/440);let best=Math.round(midi),bd=99;
          for(let q=Math.floor(midi)-6;q<=Math.ceil(midi)+6;q++){if(set.includes(((q-key)%12+12)%12)){const dd=Math.abs(q-midi);if(dd<bd){bd=dd;best=q}}}
          this.target=Math.pow(2,(best-midi)/12);this.det=midi;this.tgt=best;this.voiced=true;
          const T=sampleRate/f;this.Gt=2*T*Math.max(1,Math.round(0.02*sampleRate/T));
        }else{this.target=1;this.voiced=false}
      }
      this.ratio+=(this.target-this.ratio)*cs;this.G+=(this.Gt-this.G)*0.002;
      for(let c=0;c<ch;c++){const x=(i[c]||i[0])[k];o[c][k]=x*(1-mix)+this.sh[c].tick(x,this.ratio,this.G)*mix}
    }
    if((this.mc+=n)>=sampleRate/12){this.mc=0;this.port.postMessage(this.voiced?{d:this.det,t:this.tgt}:null)}
    return true;
  }
}
class StudioCrush extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'bits',defaultValue:8,minValue:1,maxValue:16,automationRate:'k-rate'},{name:'down',defaultValue:4,minValue:1,maxValue:40,automationRate:'k-rate'},{name:'mix',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}]}
  constructor(){super();this.ph=[];this.hold=[]}
  process(ins,outs,p){
    const i=ins[0],o=outs[0];if(!i||!i.length)return true;
    const step=Math.pow(0.5,Math.round(p.bits[0])-1),down=p.down[0],mix=p.mix[0];
    for(let c=0;c<o.length;c++){
      const x=i[c]||i[0],y=o[c];let ph=this.ph[c]||0,h=this.hold[c]||0;
      for(let n=0;n<y.length;n++){ph+=1;if(ph>=down){ph-=down;h=Math.round(x[n]/step)*step}y[n]=x[n]*(1-mix)+h*mix}
      this.ph[c]=ph;this.hold[c]=h;
    }
    return true;
  }
}
registerProcessor('studio-pitch',StudioPitch);
registerProcessor('studio-autotune',StudioAutoTune);
registerProcessor('studio-crush',StudioCrush);

// Opto compressor inspired by the LA-2A: soft knee, ~10 ms attack, two-stage program-dependent release.
class StudioOpto extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'peak',defaultValue:40,minValue:0,maxValue:100,automationRate:'k-rate'},{name:'gain',defaultValue:6,minValue:0,maxValue:40,automationRate:'k-rate'},{name:'mode',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'emph',defaultValue:0,minValue:0,maxValue:1,automationRate:'k-rate'},{name:'mix',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}]}
  constructor(){super();this.e2=0;this.lp=0;this.gf=0;this.gs=0;this.m=0;this.mc=0;this.gmax=0;
    const sr=sampleRate;this.aDet=1-Math.exp(-1/(0.005*sr));this.aAtt=1-Math.exp(-1/(0.010*sr));this.rf=Math.exp(-1/(0.06*sr));this.aLp=1-Math.exp(-2*Math.PI*1000/sr);
    this.mUp=1/(3*sr);this.mDn=1/(10*sr)}
  process(ins,outs,p){
    const i=ins[0],o=outs[0];if(!i||!i.length)return true;
    const drive=p.peak[0]*0.3,mk=Math.pow(10,p.gain[0]/20),ratio=p.mode[0]>=0.5?10:3,emph=p.emph[0],mix=p.mix[0],T=-6,W=12,sl=1-1/ratio,n=i[0].length,ch=o.length,sr=sampleRate;
    for(let k=0;k<n;k++){
      let s=0;for(let c=0;c<i.length;c++)s+=i[c][k];s/=i.length;
      this.lp+=(s-this.lp)*this.aLp;const sc=s+emph*2*(s-this.lp);
      this.e2+=(sc*sc-this.e2)*this.aDet;
      const x=10*Math.log10(this.e2+1e-12)+3+drive,d=x-T;
      const t=d<=-W/2?0:d>=W/2?d*sl:sl*(d+W/2)*(d+W/2)/(2*W);
      const g=this.gf+this.gs;
      if(t>g){const dl=(t-g)*this.aAtt;this.gf+=0.6*dl;this.gs+=0.4*dl}
      else{this.gf*=this.rf;this.gs*=Math.exp(-1/((0.4+4.6*this.m)*sr));if(this.gf+this.gs<t)this.gf=t-this.gs}
      const gt=this.gf+this.gs;this.m+=gt>2?(1-this.m)*this.mUp:-this.m*this.mDn;if(gt>this.gmax)this.gmax=gt;
      const lin=Math.pow(10,-gt/20)*mk;
      for(let c=0;c<ch;c++){const x0=(i[c]||i[0])[k],y=Math.tanh(x0*lin*0.9)/0.9;o[c][k]=x0*(1-mix)+y*mix}
    }
    if((this.mc+=n)>=sr/20){this.mc=0;this.port.postMessage({gr:this.gmax});this.gmax=0}
    return true;
  }
}
// Brickwall lookahead limiter (5 ms lookahead, linked stereo).
class StudioLimiter extends AudioWorkletProcessor{
  static get parameterDescriptors(){return[{name:'input',defaultValue:0,minValue:0,maxValue:24,automationRate:'k-rate'},{name:'ceiling',defaultValue:-1,minValue:-12,maxValue:0,automationRate:'k-rate'},{name:'release',defaultValue:80,minValue:1,maxValue:1000,automationRate:'k-rate'}]}
  constructor(){super();const L=this.L=Math.max(2,Math.round(0.005*sampleRate));
    this.dl=[new Float32Array(L),new Float32Array(L)];this.w=0;this.qv=new Float32Array(L+1);this.qi=new Float64Array(L+1);this.qh=0;this.qn=0;this.n=0;
    this.box=new Float32Array(L).fill(1);this.bs=L;this.bp=0;this.gr=1;this.mc=0;this.gmin=1}
  process(ins,outs,p){
    const i=ins[0],o=outs[0];if(!i||!i.length)return true;
    const L=this.L,cap=L+1,ig=Math.pow(10,p.input[0]/20),ceil=Math.pow(10,p.ceiling[0]/20),rel=1-Math.exp(-1/(p.release[0]/1000*sampleRate)),ch=o.length,nn=i[0].length;
    for(let k=0;k<nn;k++){
      let pk=0;for(let c=0;c<ch;c++){const v=Math.abs((i[c]||i[0])[k]*ig);if(v>pk)pk=v}
      const req=pk>ceil?ceil/pk:1,n=this.n++;
      while(this.qn>0){const last=(this.qh+this.qn-1)%cap;if(this.qv[last]>=req)this.qn--;else break}
      const t=(this.qh+this.qn)%cap;this.qv[t]=req;this.qi[t]=n;this.qn++;
      while(this.qi[this.qh]<=n-L){this.qh=(this.qh+1)%cap;this.qn--}
      const hold=this.qv[this.qh];
      this.gr=hold<this.gr?hold:this.gr+(hold-this.gr)*rel;
      this.bs+=this.gr-this.box[this.bp];this.box[this.bp]=this.gr;this.bp=(this.bp+1)%L;
      const g=Math.min(1,this.bs/L);if(g<this.gmin)this.gmin=g;
      const r=(this.w+1)%L;
      for(let c=0;c<ch;c++){const d=this.dl[c]||(this.dl[c]=new Float32Array(L));const y=d[r]*g;d[this.w]=(i[c]||i[0])[k]*ig;o[c][k]=y>ceil?ceil:y<-ceil?-ceil:y}
      this.w=r;
    }
    if((this.mc+=nn)>=sampleRate/20){this.mc=0;this.port.postMessage({gr:-20*Math.log10(this.gmin)});this.gmin=1}
    return true;
  }
}
registerProcessor('studio-opto',StudioOpto);
registerProcessor('studio-limiter',StudioLimiter);
