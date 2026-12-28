// All sound is synthesised here; there are no recordings. createAudio() must be called from a touch.
// frame(s) is called once per picture with what can be heard: see the end of scene.js pose().
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Engines. fire: explosions per second at idle and at full revs; gears: top of each gear as a share of top speed;
// tone: levels of the half, full and one-and-a-half orders; cut: brightness; clack: diesel clatter; hum: whistle.
export const ENGINES={
  sport:{fire:[58,390],gears:[.16,.29,.44,.61,.80,1.03],tone:[.55,.8,.34],cut:[260,3400],drive:3.2,clack:0,hum:.02,gain:.20},
  hatch:{fire:[38,190],gears:[.19,.37,.58,.80,1.05],tone:[.8,.55,.45],cut:[240,1500],drive:2.2,clack:.05,hum:0,gain:.20},
  taxi:{fire:[27,120],gears:[.15,.28,.43,.60,.80,1.05],tone:[.55,.8,.25],cut:[230,1100],drive:2.4,clack:.30,hum:.035,gain:.22},
  rider:{fire:[26,118],gears:[1.02],tone:[.25,1,.5],cut:[420,2300],drive:4,clack:.16,hum:0,gain:.17},
  van:{fire:[25,108],gears:[.15,.29,.46,.66,.86,1.05],tone:[.65,.8,.25],cut:[210,900],drive:2.6,clack:.42,hum:.05,gain:.24},
  bus:{fire:[20,72],gears:[.20,.36,.56,.80,1.05],tone:[.9,.7,.3],cut:[170,620],drive:2.8,clack:.34,hum:.09,gain:.30}
};
export const HORNS={sport:[415,523],hatch:[440,554],taxi:[392,494],rider:[587],van:[330,415],bus:[233,294,349],sedan:[405,510]};
// Revs of a vehicle, 0 idle to 1 full. m remembers the gear, with some slack so that it does not hunt.
export function revs(kind,v,top,load,m){
  const e=ENGINES[kind],q=v/top;if(m.kind!==kind){m.kind=kind;m.gear=0;m.shift=0}
  if(e.gears.length===1){m.gear=0;return clamp(q<.02?0:.34+.5*Math.min(q*2.2,1)+.16*q-(load?0:.16),0,1)} // belt drive
  const at=g=>q/e.gears[g],up=load?.93:.72;
  if(m.gear<e.gears.length-1&&at(m.gear)>up){m.gear++;m.shift=.16}else if(m.gear>0&&q<e.gears[m.gear-1]*(load?.60:.45)){m.gear--;m.shift=.1}
  return clamp(at(m.gear),0,1);
}
export function createAudio(A=new (window.AudioContext||window.webkitAudioContext)()){
  const R=A.sampleRate,N=(type,f,q=1)=>{const b=A.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;return b},G=v=>{const g=A.createGain();g.gain.value=v;return g};
  const to=(p,v,t)=>p.setTargetAtTime(v,A.currentTime,t);
  const pan=v=>{if(!A.createStereoPanner)return G(1);const p=A.createStereoPanner();p.pan.value=v;return p};
  const buffer=(sec,f)=>{const b=A.createBuffer(1,Math.round(R*sec),R);f(b.getChannelData(0),R);return b};
  const loop=b=>{const s=A.createBufferSource();s.buffer=b;s.loop=true;s.start(0,Math.random()*b.duration);return s};
  // Closes the seam of a loop by fading its end into its start.
  const seam=(d,k)=>{const n=d.length-k;for(let i=0;i<k;i++){const t=i/k;d[i]=d[i]*Math.sqrt(t)+d[n+i]*Math.sqrt(1-t)}return n};
  const looped=(sec,f)=>{const k=Math.round(R*.25),long=new Float32Array(Math.round(R*sec)+k);f(long,R);const n=seam(long,k),b=A.createBuffer(1,n,R);b.copyToChannel(long.subarray(0,n),0);return b};
  // out <- limiter <- (cabin <- outside world), (inside sounds)
  const out=G(0),lim=A.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=8;lim.attack.value=.004;lim.release.value=.2;out.connect(lim).connect(A.destination);
  const shell=N('lowpass',18000,.5),world=G(1);world.connect(shell).connect(out);
  const noise=buffer(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
  // Tunnel: reverberation from a decaying noise
  const hall=A.createConvolver(),send=G(0),ret=G(.55);
  {const b=A.createBuffer(2,Math.round(R*1.7),R);for(let c=0;c<2;c++){const d=b.getChannelData(c);let y=0;for(let i=0;i<d.length;i++){const t=i/R;y+=(Math.random()*2-1-y)*(.55*Math.exp(-t*1.6)+.05);d[i]=y*Math.exp(-t*3.4)*(t<.012?t/.012:1)}}hall.buffer=b}
  send.connect(hall).connect(ret).connect(world);
  const hiss=(type,f,q,dest=world)=>{const s=loop(noise),b=N(type,f,q),g=G(0);s.connect(b).connect(g).connect(dest);return{g:g.gain,f:b.frequency}};
  // Engine
  const eng=G(0),drive=A.createWaveShaper(),lp=N('lowpass',300,.9),mix=G(1),cv=new Float32Array(513);for(let i=0;i<513;i++)cv[i]=Math.tanh((i/256-1)*2.4);drive.curve=cv;
  const osc=[.5,1,1.503].map((k,i)=>{const o=A.createOscillator(),g=G(.3);o.type=i===1?'sawtooth':'triangle';o.connect(g).connect(mix);o.start();return{o,g:g.gain,k}});
  mix.connect(drive).connect(lp).connect(eng);eng.connect(world);eng.connect(send);
  const clack=G(0),beat=A.createOscillator(),depth=G(0),cl=N('bandpass',1500,.8);{const s=loop(noise);s.connect(cl).connect(clack).connect(eng);beat.type='sawtooth';beat.connect(depth).connect(clack.gain);beat.start()}
  const whistle=A.createOscillator(),wg=G(0);whistle.type='sine';whistle.connect(wg).connect(world);whistle.start();
  const rain=hiss('highpass',2400,.5),roof=hiss('bandpass',620,.6,out),tyre=hiss('bandpass',850,.7),wet=hiss('highpass',3200,.5),skid=hiss('bandpass',1650,2.5),wind=hiss('lowpass',420,.5),city=hiss('lowpass',190,.6),river=hiss('bandpass',480,.5);
  // Places: a crowd at tables, a market, a fountain, crickets
  const voices=(n,lo,hi)=>looped(7,(d,R)=>{for(let v=0;v<n;v++){
    let ph=0;const t=Math.random()*1.5;let base=lo+Math.random()*(hi-lo),a=[0,0],b=[0,0],K=null,end=0,start=0,gain=0,next=t;const loud=.5+Math.random()*.6;
    for(let i=0;i<d.length;i++){const s=i/R;
      if(s>=next){start=s;end=s+.09+Math.random()*.15;next=end+(Math.random()<.18?.4+Math.random()*1.3:.01+Math.random()*.05);K=[[320,2100],[480,1750],[720,1200],[520,900],[350,780]][Math.floor(Math.random()*5)].map((f,j)=>{const q=Math.exp(-Math.PI*(j?140:90)/R);return[(1-q)*3,2*q*Math.cos(2*Math.PI*f/R),q*q]});gain=loud*(.6+Math.random()*.4)}
      const e=s<end?Math.sin(Math.PI*(s-start)/(end-start)):0,f=base*(1+.10*Math.sin(s*2.1+v)+.05*Math.sin(s*6.7+v*2));ph+=f/R;if(ph>=1)ph-=1;
      const x=((ph<.12?1-ph/.12:0)-.06+(Math.random()-.5)*.05)*e*gain;
if(K)for(let j=0;j<2;j++){const z=j?b:a,y=x*K[j][0]+K[j][1]*z[0]-K[j][2]*z[1];z[1]=z[0];z[0]=y;d[i]+=j?y*.6:y}}}
    let p=0;for(const x of d)p=Math.max(p,Math.abs(x));for(let i=0;i<d.length;i++)d[i]*=.8/p});
  const ring=(d,R,at,f,len,g)=>{const o=Math.floor(at*R);for(let i=0;i<len*R&&o+i<d.length;i++){const t=i/R;d[o+i]+=g*Math.exp(-t*6/len)*Math.sin(2*Math.PI*f*t)}};
  const clinks=looped(9,(d,R)=>{for(let k=0;k<22;k++){const t=Math.random()*8.8,f=2300+Math.random()*2600,g=.1+Math.random()*.25;ring(d,R,t,f,.16,g);ring(d,R,t,f*1.62,.10,g*.6);if(Math.random()<.4)ring(d,R,t+.07,f*1.08,.13,g*.7)}});
  const water=looped(5,(d,R)=>{for(let k=0;k<2600;k++){const t=Math.random()*4.95,f=420+Math.random()**2*2600,len=.012+Math.random()*.05,o=Math.floor(t*R),g=.02+Math.random()*.10;let ph=0;for(let i=0;i<len*R&&o+i<d.length;i++){const u=i/(len*R);ph+=2*Math.PI*f*(1+u*.35)/R;d[o+i]+=g*Math.sin(ph)*Math.exp(-u*5)*Math.min(u*20,1)}}let y=0;for(let i=0;i<d.length;i++){y+=(Math.random()*2-1-y)*.22;d[i]+=y*.10}});
  const cricket=looped(4,(d,R)=>{for(let v=0;v<3;v++){const f=4100+v*230,p=.62+v*.11;for(let t=v*.2;t<4;t+=p)for(let c=0;c<4;c++)for(let i=0,o=Math.floor((t+c*.034)*R);i<.02*R&&o+i<d.length;i++)d[o+i]+=.25*Math.sin(2*Math.PI*f*i/R)*Math.sin(Math.PI*i/(.02*R))}});
  const place=(...b)=>{const g=G(0),p=pan(0);for(const[x,v]of b)loop(x).connect(G(v)).connect(g);g.connect(p).connect(world);return{g:g.gain,p:p.pan}};
  const spots={0:place([voices(7,95,210),.5],[clinks,.55]),3:place([voices(11,105,260),.85]),2:place([water,1.1]),4:place([cricket,.5])};
  // Single sounds
  const hit=(type,f0,f1,time,gain,o={})=>{
    const n=A.currentTime+(o.at||0),s=A.createBufferSource(),b=N(type,f0,o.q||1),g=G(0),p=pan(o.pan||0);s.buffer=noise;b.frequency.setValueAtTime(f0,n);b.frequency.exponentialRampToValueAtTime(f1,n+time);
    g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(gain,n+(o.rise||.003));g.gain.exponentialRampToValueAtTime(.0005,n+time);s.connect(b).connect(g).connect(p).connect(o.inside?out:world);if(!o.inside)p.connect(send);s.start(n,Math.random()*2);s.stop(n+time+.02)};
  const note=(f,at,time,gain,type='sine',o={})=>{const n=A.currentTime+at,s=A.createOscillator(),g=G(0);s.type=type;s.frequency.setValueAtTime(f,n);if(o.to)s.frequency.exponentialRampToValueAtTime(o.to,n+time);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(gain,n+(o.rise||.004));g.gain.exponentialRampToValueAtTime(.0005,n+time);s.connect(g).connect(o.world?world:out);s.start(n);s.stop(n+time+.02)};
  const hornNode=(kind,p,gain)=>{const g=G(0),lo=N('lowpass',kind==='bus'?1500:2600,.8),w=pan(p),all=(HORNS[kind]||HORNS.sedan).flatMap(f=>[f,f*1.004].map((q,i)=>{const o=A.createOscillator(),k=G(i?.35:.5);o.type=i?'square':'sawtooth';o.frequency.value=q;o.connect(k).connect(lo);o.start();return o}));
    lo.connect(g).connect(w).connect(world);w.connect(send);g.gain.setTargetAtTime(gain,A.currentTime,.012);return()=>{const n=A.currentTime;g.gain.cancelScheduledValues(n);g.gain.setTargetAtTime(0,n,.025);for(const o of all)o.stop(n+.25)}};
  let mine=null;
  const S={A,ctx:A,on:false,
    async start(){S.on=true;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}if(A.state!=='running')await A.resume();to(out.gain,.8,.12)},
    stop(){S.on=false;S.horn(false);to(out.gain,0,.08)},
    horn(on,kind='sport'){if(on&&S.on&&!mine)mine=hornNode(kind,0,.44);else if(!on&&mine){mine();mine=null}},
    honk(kind,p,near,twice){if(!S.on)return;const go=()=>{const end=hornNode(kind,clamp(p,-1,1),.30*near);setTimeout(end,twice?130:420)};go();if(twice)setTimeout(go,260)},
    splash:k=>S.on&&hit('highpass',1700,500,.55,.8*k,{rise:.03}),
    knock:k=>{if(!S.on)return;hit('lowpass',900,180,.32,2.6*k,{inside:true});hit('bandpass',2600,1300,.22,1.3*k,{q:3});note(150,0,.22,.8*k,'triangle',{to:55});for(let i=0;i<3;i++)hit('highpass',3500,2500,.10,.35*k,{at:.10+Math.random()*.35})},
    thunder:()=>{if(!S.on)return;hit('lowpass',700,110,1.0,2.4,{rise:.02});hit('lowpass',190,55,4.2,6,{rise:.25})},
    pass:(p,k)=>S.on&&hit('bandpass',1150,380,.75,1.0*k,{pan:clamp(p,-1,1),q:.7,rise:.16}),
    shift:()=>{},air:()=>S.on&&hit('highpass',2600,4200,.9,.45,{rise:.02}),
    tick:i=>S.on&&hit('bandpass',i?2500:1900,i?2300:1700,.022,.20,{q:4,inside:true}),
    wipe:k=>{if(!S.on)return;hit('bandpass',700,1250,.55,.22*k,{q:2.2,inside:true,rise:.18});hit('lowpass',260,120,.09,.7*k,{at:.62,inside:true})},
    door:()=>{if(!S.on)return;hit('bandpass',1500,700,.07,.7,{inside:true});for(const at of[.55,1.25]){hit('lowpass',420,110,.20,3,{at,inside:true});note(92,at,.16,.6,'sine',{to:52});hit('bandpass',2400,1700,.04,.5,{at:at+.012,inside:true})}},
    cash:()=>{if(!S.on)return;[1319,1760,2637].forEach((f,i)=>note(f,i*.09,.55,.24,'triangle'));hit('highpass',5200,4200,.12,.07,{inside:true})},
    bad:()=>{if(!S.on)return;note(233,0,.18,.12,'square');note(185,.17,.30,.12,'square')},
    frame(s){
      if(!S.on)return;const e=ENGINES[s.kind],run=s.still?0:1,fire=e.fire[0]+(e.fire[1]-e.fire[0])*s.revs,push=s.load,V=s.v,in_=s.cabin;
      for(const[i,{o,g,k}]of osc.entries()){to(o.frequency,fire*k,.035);to(g,e.tone[i]*(.5+.5*push)*e.drive*.32,.05)}
      to(lp.frequency,e.cut[0]+(e.cut[1]-e.cut[0])*(s.revs*.6+.4*s.revs*push)*(.55+.45*push),.06);to(eng.gain,e.gain*(.22+.48*push+.26*s.revs)*(s.shift?.35:1)*(run?1:.35),s.shift?.02:.07);
      to(beat.frequency,fire,.035);to(clack.gain,e.clack*(.34+.4*push)*(1-.45*s.revs),.08);to(depth.gain,e.clack*.32*(1-.45*s.revs),.08);
      to(whistle.frequency,1500+4300*s.revs,.15);to(wg.gain,e.hum*.35*s.revs*push*run,.15);
      to(shell.frequency,in_?1500:18000,.1);to(world.gain,in_?1.25:1,.1);to(send.gain,s.tunnel?.75:s.street?.10:.02,.15);
      to(rain.g,s.rain*(s.tunnel?.004:.12),.25);to(roof.g,in_&&!s.tunnel?s.rain*.42:0,.2);to(tyre.g,run*clamp(V/40,0,1)*(.10+.05*(s.street?1:0)),.1);to(tyre.f,600+V*16,.2);to(wet.g,run*s.rain*(s.tunnel?.1:1)*clamp((V-3)/35,0,1)*.13,.12);to(skid.g,run*s.slip*clamp(V/20,0,1)*.13,.07);
      to(wind.g,run*(V/47)**2*.26,.2);to(city.g,.05+.10*s.traffic,.5);to(river.g,s.river*.13,.4);
      for(const k in spots){const q=s.spots[k];to(spots[k].g,q?q.g*2.2:0,.15);if(q&&spots[k].p)to(spots[k].p,clamp(q.p,-1,1),.12)}
    }};
  return S;
}
