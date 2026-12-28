import * as T from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import * as G from './shaders.js';
import CARS from './car.js';
import {KINDS,taxiSign} from './vehicles.js';
import * as R from './rome.js';
import {cabin} from './interior.js';
import {themes} from './streets.js';
import {createAudio,revs} from './audio.js';
import {L,RIVER,TUNNEL,SIGHTS,CROSS,LIGHTS,STOPS,D,MID,SIDE,LAND,leads,other,themeOf,sideSignal,mod,phase,lag,signal,inCross,within,open,curvature,bend} from './map.js';
import {PLACES,createGame} from './game.js';

const $=id=>document.getElementById(id),AHEAD=1,calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed=7;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0;return((seed^seed>>>13)>>>0)/2**32};
const pick=a=>a[Math.floor(rnd()*a.length)];

const renderer=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
renderer.autoClear=true;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,900);
camera.layers.enable(AHEAD); // layer 1 is left out of the mirrored render

// ---- Tileable noise: four independent channels
function noiseTexture(){
  const n=256,d=new Uint8Array(n*n*4),v=new Float32Array(n*n);
  for(let ch=0;ch<4;ch++){
    v.fill(0);
    for(let o=0,f=4,a=.5;o<6;o++,f*=2,a*=.55){
      const g=Float32Array.from({length:f*f},rnd);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const u=x*f/n,w=y*f/n,i=u|0,j=w|0,s=t=>t*t*(3-2*t),p=s(u-i),q=s(w-j),i1=(i+1)%f,j1=(j+1)%f;
        v[y*n+x]+=a*((g[j*f+i]*(1-p)+g[j*f+i1]*p)*(1-q)+(g[j1*f+i]*(1-p)+g[j1*f+i1]*p)*q);
      }
    }
    let lo=9,hi=-9;for(const x of v){lo=Math.min(lo,x);hi=Math.max(hi,x)}
    v.forEach((x,i)=>d[i*4+ch]=(x-lo)/(hi-lo)*255);
  }
  NOISE=d;const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
}
let NOISE;
const U={uS:{value:0},uT:{value:0},uRain:{value:1},uN:{value:noiseTexture()},uCar:{value:new T.Vector4(1.75,0,0,0)},uV:{value:0},uPx:{value:900},uHead:{value:0},uBox:{value:new T.Vector2(.98,2.1)},uTurn:{value:new T.Vector4(1,0,0,1)},uSkyA:{value:new T.Vector3()},uSkyB:{value:new T.Vector3()},uAmb:{value:new T.Vector3()},uSun:{value:new T.Vector3()},uFogK:{value:1},uMark:{value:new T.Vector4()},uHit:{value:new T.Vector4(0,0,0,9)}};
const mat=(s,o={},extra={})=>new T.ShaderMaterial({vertexShader:s.vs,fragmentShader:s.fs,uniforms:{...U,...extra},...o});
const inst=(geo,rows,attrs)=>{ // rows: arrays of numbers, attrs: {name: size}
  const g=new T.InstancedBufferGeometry();g.index=geo.index;
  for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);
  let at=0;for(const k in attrs){const n=attrs[k],a=new Float32Array(rows.length*n);rows.forEach((r,i)=>{for(let j=0;j<n;j++)a[i*n+j]=r[at+j]});g.setAttribute(k,new T.InstancedBufferAttribute(a,n));at+=n}
  g.instanceCount=rows.length;return g;
};
const add=(geo,m,layer=0)=>{const o=new T.Mesh(geo,m);o.frustumCulled=false;o.layers.set(layer);scene.add(o);return o};

// ---- Sky
{const m=mat(G.SKY,{side:T.BackSide,depthWrite:false});add(new T.SphereGeometry(100,24,16),m).renderOrder=-1}

const still=[]; // people who stay where they are
// ---- Palazzi with cornices, tiled roofs, balconies and signs, between the openings listed in map.js
{
  const blocks=[],solid=[],signs=[],panels=[],roofs=[],TR=[.40,.35,.28],IRON=[.03,.03,.032],TILE=[.27,.105,.05];
  const house=(x,cz,dx,w,floors,s,sg,tone=.75+rnd()*.5)=>{const h=4.6+floors*3.9+1.2;blocks.push([x,0,cz,dx,h,w,s]);roofs.push([x,h+.1,cz,dx+1.1,2.6,w+.5,...TILE.map(v=>v*tone)]);
    solid.push([x+sg*0,h-.05,cz,dx+1.2,.3,w+.6,...TR],[x,h-.4,cz,dx+.7,.42,w+.3,...TR],[x,h-1.25,cz,dx+.24,.16,w+.1,...TR]);return h};
  for(const sg of[-1,1]){
    const x=sg*12.5,runs=[];let a=0;for(const[f,t]of[...SIGHTS.filter(o=>o.side===sg).map(o=>[o.from,o.to]),[TUNNEL[0]-4,TUNNEL[1]+4],...CROSS.map(c=>[c-SIDE-24.1,c-SIDE+24.1])].sort((p,q)=>p[0]-q[0])){if(f-a>12)runs.push([a,f]);a=Math.max(a,t)}runs.push([a,L]);
    for(const[from,to]of runs){let z=from;while(z<to-1){
      let w=3.4*Math.floor(4+rnd()*4);if(to-z-w<13.6)w=to-z;
      const type=Math.floor(rnd()*3),s=(type+.03+rnd()*.94)/3,cz=z+w/2,h=house(x+sg*8,cz,16,w-.04,3+Math.floor(rnd()*2.6),s,sg);
      solid.push([x-sg*.14,4.46,cz,.56,.24,w-.04,...TR]);
      const bays=Math.floor((w-.02)/3.4),rail=(b,f,n)=>{const bz=z+(b+n/2)*3.4,y=4.6+f*3.9+.36,W=n*3.4-.7;solid.push([x-sg*.48,y,bz,.96,.16,W,...TR],[x-sg*.93,y+1.0,bz,.05,.05,W,...IRON]);
        for(let k=0;k<=n*8;k++)solid.push([x-sg*.93,y+.52,bz-W/2+k/(n*8)*W,.025,.94,.025,...IRON]);for(const e of[-.36,.36])solid.push([x-sg*.3,y-.28,bz+e*W,.5,.4,.22,...TR])};
      if(type===0)rail(Math.floor(bays/2)-(bays%2?0:1),0,bays%2?1:2);else for(let b=0;b<bays;b++)if(rnd()<.16)rail(b,Math.floor(rnd()*3),1);
      if(rnd()<.42){const H=2.5+rnd()*1.1,y=5.2+H/2,zz=z+1.7+3.4*Math.floor(rnd()*bays)-1.7+.35,k=Math.floor(rnd()*8);
        signs.push([x-sg*.85,y,zz+.1,H*.24,H,1,k]);panels.push([x-sg*.85,y,zz,H*.24+.1,H+.1,.16,.03,.03,.035],[x-sg*.2,y+H*.3,zz,.5,.05,.05,...IRON])}
      z+=w;
    }}
  }
  // Rooftops beyond the squares close the view.
  for(const o of SIGHTS)if(o.back)for(let z=o.from-30;z<o.to+30;z+=20.4)if(!CROSS.some(c=>Math.abs(z-c+SIDE)<36))house(o.side*o.back,z,18,20.4,3+Math.floor(rnd()*2.5),rnd(),o.side);
  // Side streets, D metres long to a twin crossing. Walls repeat in the same order seen from either end.
  const wall=[[3,rnd()],[4,rnd()],[3,rnd()],[4,rnd()]],corner=[[4,.21],[3,.87]];
  for(const c of CROSS)for(const sg of[-1,1])for(const dz of[-15.6,15.6]){
    const z=c-SIDE+dz;
    for(let k=0;k<4;k++)for(const o of[0,D]){const[f,s]=wall[(sg>0)===(dz<0)?k:3-k];house(sg*(o+42.4+27.2*k),z,27.2,17,f,s,sg,1)}
    house(sg*20.5,z,16,17,...corner[(sg>0)===(dz>0)?0:1],sg,1);
    for(const e of[-20.5,20.5])house(sg*D+e,z,16,17,...corner[(e>0)===(dz>0)?0:1],sg,1);
  }
  for(const c of CROSS)for(const sg of[-1,1]){house(sg*(D+145),c-SIDE,14,40.8,4,.4,sg,1);
    for(let k=1;k<15;k++)if(k<7||k>8){const x=sg*(10.4+20.8*k);solid.push([x,6.55,c-SIDE,.03,.03,14.2,...IRON],[x,6.4,c-SIDE,.03,.3,.03,...IRON])}}
  // Bus shelters
  for(const w of STOPS){const G=[.05,.055,.06];solid.push([11.3,2.55,w,1.7,.1,4.6,...G],[12.05,1.35,w,.06,2.1,4.4,.10,.12,.13],[11.8,.5,w,.45,.08,3.2,.3,.2,.1]);for(const e of[-2.1,2.1])solid.push([11.95,1.3,w+e,.09,2.6,.09,...G]);solid.push([10.1,1.35,w-3.2,.07,2.7,.07,...G],[10.1,2.6,w-3.2,.5,.6,.05,.42,.36,.05])}
  const box=new T.BoxGeometry(1,1,1);
  add(inst(box,blocks,{aPos:3,aSize:3,aSeed:1}),mat(G.FACADE));
  add(inst(R.roof(),roofs,{aPos:3,aSize:3,aCol:3}),mat(G.SOLID,{side:T.DoubleSide}));
  const props={};
  const lay=(list,s,x0,c)=>{for(const o of list){const q=[x0+s*o.a,o.y,c-SIDE+s*o.z];if(o.kind==='sign')signs.push([...q,(s*o.z>0?-1:1)*o.s[0],o.s[1],1,o.c[0]]);else if(o.kind==='man')still.push([...q,1,1,s*o.s[2],...o.c,0,.3]);else(props[o.kind]??=[]).push([...q,...o.s,...o.c])}};
  const T5=themes(rnd);for(const c of CROSS)for(const s of[1,-1]){lay(T5[themeOf(c,s)],s,0,c);lay(T5[themeOf(leads(c,s),-s)],-s,s*D,c);lay(T5[themeOf(leads(c,s),s)],s,s*D,c)}
  {const A={aPos:3,aSize:3,aCol:3},g={cyl:new T.CylinderGeometry(1,1,1,14),ball:new T.SphereGeometry(1,10,7),cone:new T.ConeGeometry(1,1,8),leaf:new T.IcosahedronGeometry(1,1),glow:new T.SphereGeometry(1,8,6)};
    solid.push(...props.box);for(const k in g){if(k==='glow')g[k].setAttribute('glow',new T.BufferAttribute(new Float32Array(g[k].attributes.position.count).fill(1),1));add(inst(g[k],props[k],A),mat(G.SOLID,{side:T.DoubleSide,defines:k==='glow'?{GLOW:1}:k==='leaf'?{LEAF:1}:{}}))}}
  add(inst(box,[...solid,...panels],{aPos:3,aSize:3,aCol:3}),mat(G.SOLID));
  const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');
  [['HOTEL','#ff5a45'],['BAR','#ffb347'],['GELATO','#ffd9a0'],['TABACCHI','#7db4ff'],['PIZZERIA','#ff7a2e'],['FARMACIA','#58ff8d'],['TRATTORIA','#ffcf6b'],['CAFFÈ','#ffe9c4']].forEach(([w,col],i)=>{
    const x=i*128;g.fillStyle='#08080b';g.fillRect(x,0,128,512);g.strokeStyle=col;g.lineWidth=5;g.strokeRect(x+12,12,104,488);
    const s=Math.min(456/w.length,94);g.font=`700 ${s*.92}px "Arial Narrow",Arial,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.shadowColor=col;g.shadowBlur=14;
    [...w].forEach((ch,k)=>g.fillText(ch,x+64,256+(k-(w.length-1)/2)*s));g.shadowBlur=0;
  });
  const at=new T.CanvasTexture(c);at.anisotropy=4;
  add(inst(new T.PlaneGeometry(1,1),signs,{aPos:3,aSize:3,aSeed:1}),mat(G.SIGN,{side:T.DoubleSide},{uAtlas:{value:at}}));
}

// ---- Sights: the Colosseum, a ruined forum, a domed church with its obelisk, and the great dome at the end
{
  const m=mat(G.MONUMENT,{side:T.DoubleSide}),one=(g,x,z,h,haze=.55,fixed=0)=>add(inst(g,[[x,0,z,h,haze,fixed]],{aPos:3,aInfo:3}),m);
  one(R.colosseum(),-60,182,34);one(R.castle(),-58,946,50);one(R.bridge(),0,(RIVER[0]+RIVER[1])/2,14);one(R.tunnelHill(TUNNEL[1]-TUNNEL[0]),0,(TUNNEL[0]+TUNNEL[1])/2,30);one(R.vittoriano().rotateY(.62),-56,1594,42);one(R.forum(),14,462,24);one(R.church().rotateY(-Math.PI/2),-31,634,34);one(R.basilica(),0,-400,120,.42,1);
}
// ---- Street lamps and the lit rain beneath them
let lateLamps;
{
  const parts=[[new T.CylinderGeometry(.06,.1,8.3,8).translate(0,4.15,0),0],[new T.CylinderGeometry(.13,.16,1,8).translate(0,.5,0),0],
    [new T.CylinderGeometry(.045,.05,2.6,6).rotateZ(Math.PI/2-.06).translate(-1.25,8.3,0),0],[new T.BoxGeometry(.75,.12,.3).translate(-2.6,8.32,0),0],[new T.BoxGeometry(.6,.05,.22).translate(-2.6,8.24,0),1]];
  const p=[],n=[],gl=[],ix=[];
  for(const[g,e]of parts){const o=p.length/3;p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);for(let i=0;i<g.attributes.position.count;i++)gl.push(e);ix.push(...[...g.index.array].map(i=>i+o))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('glow',new T.Float32BufferAttribute(gl,1));g.setIndex(ix);
  const rows=[],cones=[];
  for(let k=0;k<L/28;k++)for(const sg of[1,-1]){const z=k*28+(sg<0?14:0);if(within(z,TUNNEL,3))continue;rows.push([sg*9.2,0,z,sg,1,1,.06,.065,.07]);cones.push([sg*6.5,4.15,z])}
  for(const c of CROSS)for(const e of[D,-D])for(const[sg,z]of[[1,c],[-1,c-14],[1,c-28],[-1,c-42]]){rows.push([e+sg*9.2,0,z,sg,1,1,.06,.065,.07]);cones.push([e+sg*6.5,4.15,z])}
  add(inst(g,rows,{aPos:3,aSize:3,aCol:3}),mat(G.SOLID,{defines:{GLOW:1},side:T.DoubleSide}));
  const lb=[[new T.BoxGeometry(.3,.42,.3).translate(0,6.02,0),1],[new T.CylinderGeometry(.05,.3,.18,6).translate(0,6.32,0),0]],lrows=[];
  for(const c of CROSS)for(const e of[1,-1])for(let k=1;k<15;k++)if(k<7||k>8)lrows.push([e*(10.4+20.8*k),0,c-SIDE,1,1,1,.05,.05,.055]);
  lateLamps=()=>add(inst(merge(lb),lrows,{aPos:3,aSize:3,aCol:3}),mat(G.SOLID,{defines:{GLOW:1}}));
  add(inst(new T.CylinderGeometry(.25,3.6,8.1,28,1,true),cones,{aPos:3}),mat(G.CONE,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),AHEAD);
}

// ---- Cars
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer;
function carGeometry(m){
  const g=new T.BufferGeometry(),p=Float32Array.from(new Int16Array(bytes(m.p)),v=>v/12000);
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(new Int8Array(bytes(m.q)),v=>v/127),3));
  g.setAttribute('cls',new T.BufferAttribute(Float32Array.from(new Uint8Array(bytes(m.c))),1));g.setIndex(new T.BufferAttribute(m.w===4?new Uint32Array(bytes(m.i)):new Uint16Array(bytes(m.i)),1));return g;
}
const uCol={value:new T.Vector4(.17,.003,.006,1)};
const uDent={value:Array.from({length:5},()=>new T.Vector4())},repair=()=>{for(const d of uDent.value)d.set(0,0,0,0)};
let sign,bodyM;const player=new T.Group(),bodyG=new T.Group(),wheels=[];
{
  const m=mat(G.CAR,{side:T.DoubleSide,defines:{DENT:1}},{uCol,uDent}),b=new T.Mesh(carGeometry(CARS.body),m);b.frustumCulled=false;b.userData.kind='sport';bodyM=m;bodyG.add(b);player.add(bodyG);
  const wg=carGeometry(CARS.wheel);
  for(const[x,y,z]of CARS.wheels){const h=new T.Group(),w=new T.Mesh(wg,m);h.position.set(x,y,z);if(x<0)h.rotation.y=Math.PI;w.frustumCulled=false;h.add(w);h.userData={spin:w,front:z>0,flip:x<0};player.add(h);wheels.push(h)}
  player.rotation.y=Math.PI;scene.add(player);
  const s=new T.Mesh(taxiSign(),m);s.position.set(0,1.165,-.05);s.frustumCulled=false;s.visible=false;bodyG.add(s);sign=s;
}
const PAINTS=[[.02,.02,.022],[.30,.30,.31],[.09,.095,.10],[.02,.045,.11],[.16,.012,.012],[.38,.37,.34],[.03,.06,.05]];
const M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0),P=new T.Vector3(),S=new T.Vector3();
// Traffic and parked cars share two meshes: a detailed one near the camera and a light one far away.
function fleet(g,n){
  const a=new T.InstancedBufferAttribute(new Float32Array(n*4),4);g.setAttribute('aCol',a);
  const m=new T.InstancedMesh(g,mat(G.CAR,{side:T.DoubleSide,defines:{INST:1}},{uCol}),n);m.frustumCulled=false;scene.add(m);return{m,a,n:0,max:n};
}
const near=fleet(carGeometry(CARS.mid),12),far=fleet(carGeometry(CARS.low),24),fleets=[near,far],parked=[];
for(const k in KINDS)if(KINDS[k].make)fleets.push(KINDS[k].fleet=fleet(KINDS[k].make(),KINDS[k].max));
const VESPA=[[.30,.02,.02],[.42,.40,.34],[.10,.24,.20],[.04,.10,.22],[.45,.28,.05],[.03,.03,.035]];
const WHITE=[.46,.46,.45],colour=k=>k==='taxi'?WHITE:k==='bus'?pick([[.30,.022,.03],[.34,.03,.03]]):k==='van'?pick([WHITE,WHITE,[.22,.23,.24],[.03,.07,.16]]):pick(PAINTS);
for(const sg of[1,-1])for(let z=5;z<L-3;z+=6.2)if(rnd()<.62&&Math.abs((z+56)%112-56)>8&&!open(sg,z,5)&&!inCross(z,20)&&!within(z,RIVER,4)&&!(sg>0&&[...STOPS,...PLACES.map(p=>p[1])].some(w=>z>w-13&&z<w+17))){if(rnd()<.24){for(let k=0;k<4;k++)parked.push({kind:'vespa',x:sg*7.75,z:z-1.8+k*1.15,turn:sg*1.15,c:pick(VESPA)});continue}const kind=pick(['sedan','sedan','hatch','hatch','hatch','van','sport','taxi']);parked.push({kind,x:sg*(8.72-KINDS[kind].hw),z,back:sg>0,c:colour(kind)})}
for(const[X,e]of[[33,1],[34.2,1],[35.4,1],[58,-1],[59.2,-1]]){const c=pick(VESPA);for(const k of CROSS)for(const[x,h]of[[X,1],[X-D,1],[-X,-1],[D-X,-1]])parked.push({kind:'vespa',x,z:k-SIDE+h*e*6.25,turn:h*Math.PI/2+e*.35,c})}
function put(o,z,back,light){
  let f=KINDS[o.kind].fleet;if(!f)f=z>-60&&near.n<near.max?near:far;
  if(f.n>=f.max||z<(o.kind==='vespa'?-230:-420))return;const k=o.kind==='sport'?.95:1;
  Q.setFromAxisAngle(UP,o.turn??(back?Math.PI:0));f.m.setMatrixAt(f.n,M.compose(P.set(o.x,0,z),Q,S.set(k,k,k)));f.a.setXYZW(f.n++,...o.c,light);
}
const LANES=[1.75,4.95,-1.75,-4.95],LINEUP=[['taxi','hatch','sedan'],['bus','van','taxi'],['sedan','taxi','sport'],['van','bus','hatch']],cars=[];
const spawn=(kind,x,z,v0,c)=>cars.push({kind,x,tx:x,x0:x,z0:z,z,v0,v:v0,c,brake:0,sig:0,sigT:0,cool:3,wait:0,served:-1,pass:0});
for(let i=0;i<12;i++){const lane=i%4,kind=LINEUP[lane][i>>2];spawn(kind,LANES[lane],-45-(i>>2)*110-lane*23,lane===0?15:lane===1?11.5:-15-lane*.6,colour(kind))}
// Scooters thread between the lanes.
for(let i=0;i<5;i++){const up=i<3;spawn('rider',up?3.32:-3.32,-30-i*88,up?17+i:-18,pick(VESPA))}
const turners=[]; // vehicles on a corner between avenue and side street
const crossing=[]; // vehicles using a side street while the avenue has red

// ---- People with umbrellas, traffic lights
const merge=parts=>{ // parts: [geometry, glow]
  const p=[],n=[],e=[],ix=[];
  for(const[g,v]of parts){const o=p.length/3,c=g.attributes.position.count;p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);for(let i=0;i<c;i++)e.push(v);ix.push(...(g.index?[...g.index.array]:[...Array(c).keys()]).map(i=>i+o))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('glow',new T.Float32BufferAttribute(e,1));g.setIndex(ix);return g;
};
lateLamps();
const walkers=[];
{
  const V=(...a)=>a.map(([x,y])=>new T.Vector2(x,y));
  const body=[[new T.CylinderGeometry(.075,.055,.86,8).translate(-.1,.43,0),0],[new T.CylinderGeometry(.075,.055,.86,8).translate(.1,.43,0),0],
    [new T.LatheGeometry(V([.25,.55],[.23,.9],[.2,1.1],[.24,1.36],[.2,1.46],[.07,1.52],[.06,1.58]),12).scale(1,1,.72),0],[new T.SphereGeometry(.115,12,10).translate(0,1.66,0),0],
    [new T.CylinderGeometry(.055,.05,.5,7).rotateX(.9).translate(.2,1.28,.12),0]];
  const brolly=[[new T.LatheGeometry(V([.62,1.84],[.52,1.97],[.34,2.07],[.14,2.13],[0,2.15]),10),0],[new T.CylinderGeometry(.012,.012,.95,5).translate(.05,1.62,.1),0]];
  const who=[],over=[],COATS=[[.05,.05,.06],[.16,.12,.08],[.05,.07,.13],[.18,.05,.04],[.2,.19,.17],[.06,.09,.07]],BR=[[.03,.03,.035],[.03,.03,.035],[.35,.04,.04],[.05,.12,.25],[.4,.32,.08]];
  // Passers-by repeat every 224 m, like the crossings, and come in pairs that mirror each other about them.
  for(let i=0;i<12;i++){const x=(i%2?1:-1)*(9.7+rnd()*1.9),z=rnd()*224,d=rnd()<.5?1:-1,k=.93+rnd()*.13,v=.9+rnd()*.6,a=rnd()*6,cc=pick(COATS),bc=rnd()<.78&&pick(BR),m=2*(CROSS[0]-SIDE);
    for(let n=0;n<8;n++)for(const e of[1,-1]){const row=[e*x,0,n*224+mod(e>0?z:m-z,224),e*k,k,e*k*d],t=[e*d*v,a+(e>0?0:Math.PI)];who.push([...row,...cc,...t]);if(bc)over.push([...row,...bc,...t])}}
  who.push(...still);
  const A={aPos:3,aSize:3,aCol:3,aWalk:2},m=()=>mat(G.SOLID,{defines:{GLOW:1,WALK:1},side:T.DoubleSide});
  add(inst(merge(body),who,A),m());add(inst(merge(brolly),over,A),m());
  const post=[[new T.CylinderGeometry(.06,.08,5.6,8).translate(0,2.8,0),0],[new T.CylinderGeometry(.045,.045,3.4,6).rotateZ(Math.PI/2).translate(-1.7,5.5,0),0],[new T.BoxGeometry(.34,1,.24).translate(-3.3,5.3,0),0],[new T.BoxGeometry(.3,.9,.22).translate(-.22,2.9,0),0],
    ...[[-3.3,5.3],[-.22,2.9]].flatMap(([x,y])=>[[.3,4],[0,3],[-.3,2]].map(([d,k])=>[new T.SphereGeometry(.115,12,8).scale(1,1,.5).translate(x,y+d,.13),k]))];
  const rows=[],C=[.05,.055,.055];for(const w of LIGHTS){rows.push([9.15,0,w-(CROSS.includes(w)?SIDE+9.5:4.6),1,1,1,...C,CROSS.includes(w)?0:w],[-9.15,0,w+(CROSS.includes(w)?9.5-SIDE:4.6),-1,1,-1,...C,CROSS.includes(w)?0:w])}
  for(const c of CROSS)for(const e of[D,-D])rows.push([e+9.15,0,c-SIDE-9.5,1,1,1,...C,0],[e-9.15,0,c-SIDE+9.5,-1,1,-1,...C,0]);
  const sm=mat(G.SOLID,{defines:{GLOW:1,SIGNAL:1},side:T.DoubleSide}),A3={aPos:3,aSize:3,aCol:3,aSig:1};add(inst(merge(post),rows,A3),sm);
  // Lights that face the side streets
  for(const d of[1,-1])add(inst(merge(post).rotateY(-d*Math.PI/2),CROSS.flatMap(c=>[0,d*D].map(e=>[e-d*10.6,0,c-SIDE+d*6.4,1,1,1,...C,1e4])),A3),sm);
  // Two groups of six people who use the next crossings on red
  const blank=(n,cs)=>Array.from({length:n},(_,i)=>[0,-9,0,1,1,1,...cs[i%cs.length],0,i]),t=()=>mat(G.SOLID,{defines:{GLOW:1,WALK:1,TURN:1},side:T.DoubleSide});
  for(const[geo,cs]of[[body,COATS],[brolly,BR]]){const g=inst(merge(geo),blank(12,cs),A);add(g,t());walkers.push(g)}
}

// ---- Umbrella pines around the sights
{
  const p=R.pine(),rows=[],put=(x,z)=>{const k=.95+rnd()*.45;rows.push([x,0,z,k,k*(.92+rnd()*.25),k])};
  for(const z of[252,288,326])put(-18-rnd()*3,z);for(let i=0;i<7;i++)put(-112-rnd()*9,150+i*28);for(let i=0;i<5;i++)put(-62-rnd()*30,262+i*15);
  for(let z=408;z<504;z+=13)if(Math.abs(z-462)>15)put(17+rnd()*30,z);for(let i=0;i<4;i++)put(40+rnd()*8,430+i*24);
  for(const z of[712,726])put(-20-rnd()*4,z);for(let i=0;i<5;i++)put(-20-rnd()*9,912+i*6.5);for(let i=0;i<4;i++)put(-22-rnd()*8,1530+i*8);for(let i=0;i<4;i++)put(-24-rnd()*12,1668+i*9);for(const z of[690,708,724])put(-52-rnd()*8,z);
  for(let i=0;i<9;i++){const x=(i-4)*9.5;rows.push([x,26.5-Math.abs(x)*.13,(i%2?TUNNEL[0]:TUNNEL[1])+(i%2?1:-1)*(16+rnd()*26),.8,.8,.8])}
  const A={aPos:3,aSize:3,aCol:3};
  add(inst(merge(p.trunk),rows.map(r=>[...r,.17,.105,.07]),A),mat(G.SOLID,{defines:{GLOW:1}}));
  add(inst(merge(p.crown),rows.map(r=>[...r,.055,.095,.035]),A),mat(G.SOLID,{defines:{GLOW:1,LEAF:1},side:T.DoubleSide}));
}

// ---- Road with a mirrored render of the street
const road=new Reflector(new T.PlaneGeometry(600,500,1,100),{shader:G.ROAD,textureWidth:256,textureHeight:256,clipBias:.002,multisample:0});
for(const k in road.material.uniforms)if(U[k])road.material.uniforms[k]=U[k];
road.rotation.x=-Math.PI/2;road.position.z=-210;road.frustumCulled=false;scene.add(road);

// ---- Rain and wheel spray
{
  const n=1500,a=new Float32Array(n*8);for(let i=0;i<n;i++){const r=[rnd(),rnd(),rnd()];a.set([...r,0,...r,1],i*8)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3));g.setAttribute('aR',new T.BufferAttribute(a,4));
  const o=new T.LineSegments(g,mat(G.RAIN,{transparent:true,blending:T.AdditiveBlending,depthWrite:false}));o.frustumCulled=false;o.layers.set(AHEAD);scene.add(o);
  const k=110,b=Float32Array.from({length:k*3},rnd),h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(new Float32Array(k*3),3));h.setAttribute('aR',new T.BufferAttribute(b,3));
  const s=new T.Points(h,mat(G.SPRAY,{transparent:true,blending:T.AdditiveBlending,depthWrite:false}));s.frustumCulled=false;s.layers.set(AHEAD);scene.add(s);
  const f={transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide},c=Float32Array.from({length:70*3},rnd),e=new T.BufferGeometry();e.setAttribute('position',new T.BufferAttribute(new Float32Array(210),3));e.setAttribute('aR',new T.BufferAttribute(c,3));
  const q=new T.Points(e,mat(G.SPARK,f));q.frustumCulled=false;q.layers.set(AHEAD);scene.add(q);
  add(new T.CylinderGeometry(2.3,2.3,8,40,1,true).translate(0,4,0),mat(G.MARK,f));
}

// ---- Post-processing and adaptive resolution
// Modes: 0 full, 1 without bloom, 2 plain 8-bit targets for phones that cannot do the rest.
let composer,mode=0;
const main=new RenderPass(scene,camera),bloom=new UnrealBloomPass(new T.Vector2(4,4),.13,.55,1.);
const final=new ShaderPass(G.FINAL);
function build(){
  composer?.dispose();
  composer=new EffectComposer(renderer,new T.WebGLRenderTarget(4,4,mode<2?{type:T.HalfFloatType,samples:4}:{}));
  composer.addPass(main);if(!mode)composer.addPass(bloom);composer.addPass(final);
}
build();
let shot=null;let scale=Math.min(devicePixelRatio||1,2.25);
function resize(){
  const w=innerWidth,h=innerHeight;if(!w||!h)return;
  renderer.setPixelRatio(scale);renderer.setSize(w,h,false);composer.setPixelRatio(scale);composer.setSize(w,h);
  road.getRenderTarget().setSize(Math.round(w*scale*.6),Math.round(h*scale*.6));
  shot?.dispose();shot=null;final.uniforms.uMix.value=0;camera.aspect=w/h;final.uniforms.uA.value=w/h;U.uPx.value=h*scale*.9;
}
addEventListener('resize',resize);resize();

// ---- State, settings and controls
const st={mode:'road',lat:1.75,th:0,cam:0,dir:0,c:0,turn:0,over:0,dw:0,jump:'',x:1.75,want:1.75,v:14,s:0,yaw:0,shake:0,view:0,turbo:false,brake:false,rain:1,left:false,right:false,time:0,slip:0,splash:0,flash:0,bolt:6,hitAge:9,wet:false,calmHit:0};
const VIEWS=['dietro','bassa','cofano','interno'];
const cfg={car:'sport',hour:'notte',sky:'pioggia',steer:'dito',paint:'rosso',audio:'no',quality:'auto'};
try{const c=JSON.parse(localStorage.getItem('roma')||'{}');for(const k in cfg)if(typeof c[k]==='string')cfg[k]=c[k]}catch{}
let best=0;try{best=+localStorage.getItem('roma-record')||0}catch{}
// Vehicles to drive: name, total earnings that unlock it, top and cruising speed, acceleration, camera distance and
// height, eye height in the cabin, height of the taxi sign (0: none needed).
const GARAGE={sport:{name:'Sportiva',at:0,top:47,cruise:21,acc:9.5,back:0,up:0,eye:0,sign:1.165},hatch:{name:'Utilitaria',at:60,top:38,cruise:19,acc:7,back:.3,up:.2,eye:.16,sign:1.55},
  taxi:{name:'Taxi bianco',at:150,top:42,cruise:20,acc:8,back:.6,up:.15,eye:.12,sign:0},rider:{name:'Scooter',at:300,top:36,cruise:19,acc:8.5,back:-1.6,up:.15,eye:.62,sign:0},
  van:{name:'Furgone',at:500,top:34,cruise:18,acc:5.5,back:1.8,up:1,eye:.62,sign:0},bus:{name:'Autobus 64',at:900,top:27,cruise:15,acc:4,back:6.5,up:2,eye:1.05,sign:0}};
const RANKS=['Novizio','Apprendista','Tassista','Esperto','Veterano','Leggenda di Roma'],STEPS=Object.values(GARAGE).map(g=>g.at);
let total=0;try{total=+localStorage.getItem('roma-totale')||0}catch{}
const rank=()=>STEPS.filter(v=>total>=v).length-1;
const progress=()=>{const n=rank(),next=STEPS[n+1];return`Livello ${n+1}: ${RANKS[n]}. `+(next?`Guadagni totali ${total} €, ancora ${next-total} € per sbloccare: ${Object.values(GARAGE)[n+1].name}.`:`Guadagni totali ${total} €.`)};
const HOURS={notte:{a:[.105,.068,.055],b:[.017,.021,.036],amb:[0,0,0],sun:[0,0,0]},tramonto:{a:[.60,.25,.12],b:[.085,.085,.19],amb:[.20,.12,.10],sun:[1.5,.52,.14]},alba:{a:[.46,.33,.33],b:[.11,.16,.30],amb:[.13,.14,.19],sun:[.80,.46,.30]}};
const SKIES={sereno:{rain:0,fog:.8,dim:1},pioggia:{rain:1,fog:1,dim:.92},nebbia:{rain:0,fog:2.7,dim:1.05},temporale:{rain:1,fog:1.25,dim:.6}};
const PAINT={rosso:[[.17,.003,.006],'#c4141c'],nero:[[.008,.008,.010],'#17181b'],bianco:[[.46,.46,.45],'#ecebe6'],blu:[[.008,.035,.19],'#1f4fc4'],giallo:[[.46,.23,.008],'#f0b21c'],verde:[[.010,.085,.045],'#1b7a4b']};
const CHOICES={car:Object.keys(GARAGE).map(k=>[k,GARAGE[k].name]),hour:[['notte','Notte'],['tramonto','Tramonto'],['alba','Alba']],sky:[['sereno','Sereno'],['pioggia','Pioggia'],['nebbia','Nebbia'],['temporale','Temporale']],steer:[['dito','Con il dito'],['pulsanti','Pulsanti']],paint:Object.keys(PAINT).map(k=>[k,k]),audio:[['si','Acceso'],['no','Spento']],quality:[['auto','Automatica'],['alta','Alta'],['leggera','Leggera']]};
for(const k in CHOICES)if(!CHOICES[k].some(c=>c[0]===cfg[k]))cfg[k]=CHOICES[k][0][0];
const tint=()=>uCol.value.set(...(cfg.car==='taxi'?WHITE:cfg.car==='bus'?[.32,.024,.03]:PAINT[cfg.paint][0]),uCol.value.w);
function garage(){ // names, prices and locks in the menu
  $('rank').textContent=progress();
  document.querySelectorAll('.set[data-k=car] button').forEach(b=>{const g=GARAGE[b.dataset.v],shut=total<g.at;b.disabled=shut;b.textContent=shut?`${g.name} · ${g.at} €`:g.name});
}
function ride(){ // puts the chosen vehicle on the road
  const k=st.own=cfg.car;repair();garage();st.hl=KINDS[k].hl;st.hw=k==='rider'?.42:Math.max(KINDS[k].hw,.93);
  for(const o of bodyG.children)if(o.userData.kind)o.visible=o.userData.kind===k;
  if(k!=='sport'&&!bodyG.children.some(o=>o.userData.kind===k)){const o=new T.Mesh(KINDS[k].make(),bodyM);o.frustumCulled=false;o.userData.kind=k;bodyG.add(o)}
  for(const w of wheels)w.visible=k==='sport';
}
function apply(k){
  if(k==='car'&&total<GARAGE[cfg.car].at)cfg.car='sport';
  document.querySelectorAll(`.set[data-k=${k}] button`).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===cfg[k]));
  if(k==='paint'||k==='car')tint();if(k==='car')ride();
  if(k==='steer'){$('steer').hidden=cfg.steer!=='pulsanti';$('hint').textContent=cfg.steer==='dito'?'Trascina a destra o a sinistra per sterzare':'Tieni premute le frecce per sterzare'}
  if(k==='quality'){scale=Math.min(devicePixelRatio||1,cfg.quality==='leggera'?1.1:cfg.quality==='alta'?2.6:2.25);resize()}
}
for(const k in CHOICES){
  const box=document.querySelector(`.set[data-k=${k}]`);
  for(const[v,label]of CHOICES[k]){const b=document.createElement('button');b.dataset.v=v;if(k==='paint'){b.className='sw';b.style.setProperty('--c',PAINT[v][1]);b.ariaLabel=label}else b.textContent=label;
    b.onclick=()=>{cfg[k]=v;apply(k);if(k==='audio')sound(v==='si');try{localStorage.setItem('roma',JSON.stringify(cfg))}catch{}};box.append(b)}
  apply(k);
}
// Steering input. Pushing well past the edge near a crossing also asks for the turn.
function push(d){
  const w=st.want+d,m=st.mode==='side'?3.9:5.6;st.want=clamp(w,-m,m);
  if(d&&w!==st.want&&reach()&&!st.turn){st.over+=w-st.want;if(Math.abs(st.over)>2.4)ask(Math.sign(st.over))}else if(w===st.want)st.over=0;
}
// Distance to where a turn can begin, or 0 when there is none in reach.
function reach(){
  if(st.mode==='road'){const w=-st.s;let d=1e9,c=0;for(const k of CROSS){const e=mod(w-k+SIDE-9.5,L);if(e<d){d=e;c=k}}st.next=c;return d<130?d+.01:0}
  if(st.mode==='side'){const d=-st.dir*st.x-13;return d>0?d:0}
  return 0;
}
const ask=t=>{st.turn=st.turn===t?0:t;st.over=0;$('hint').style.opacity=0};
let toastT=0;const say=t=>{$('toast').textContent=t;$('toast').style.opacity=1;toastT=2.6};
const game=createGame(say,(why,money,trips)=>{
  const was=rank();total+=money;try{localStorage.setItem('roma-totale',total)}catch{}garage();const up=rank()>was,rec=money>best;if(rec){best=money;try{localStorage.setItem('roma-record',best)}catch{}}
  $('why').textContent=why;$('sum').textContent=money+' €';$('rec').textContent=(trips===1?'1 corsa completata. ':trips+' corse completate. ')+(rec?'Nuovo record!':'Record: '+best+' €');
  $('lvl').textContent=(up?`Hai sbloccato: ${Object.values(GARAGE)[rank()].name}! `:'')+progress();$('bar2').style.width=(()=>{const n=rank();return STEPS[n+1]?(total-STEPS[n])/(STEPS[n+1]-STEPS[n])*100:100})()+'%';release();$('end').hidden=false;$('job').hidden=true;$('job').parentNode.classList.remove('work');$('start').hidden=false;$('again').focus();
},k=>play(k));
const release=()=>{horn(false);for(const k of['left','right','turbo','brake'])st[k]=false;document.querySelectorAll('.pedal.on').forEach(b=>b.classList.remove('on'))};
const paused=()=>!$('opts').hidden||!$('end').hidden;
const shift=()=>{game.bonus=1+rank()*.1;repair();$('end').hidden=true;$('start').hidden=true;$('job').hidden=false;$('job').parentNode.classList.add('work');$('hint').style.opacity=0;game.start(mod(-st.s,L))};
{
  let id=null,last=0;const c=$('c');
  c.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;last=e.clientX;try{c.setPointerCapture(id)}catch{}});
  c.addEventListener('pointermove',e=>{if(e.pointerId!==id||cfg.steer!=='dito')return;push((e.clientX-last)*8.5/Math.min(innerWidth,560));last=e.clientX;if(Math.abs(st.want-1.75)>.6)$('hint').style.opacity=0});
  for(const n of['pointerup','pointercancel'])c.addEventListener(n,e=>{if(e.pointerId===id)id=null});
  for(const[bid,k]of[['turbo','turbo'],['brake','brake'],['lt','left'],['rt','right']]){const b=$(bid),set=on=>{st[k]=on;b.classList.toggle('on',on);if(on&&k!=='turbo'&&k!=='brake')$('hint').style.opacity=0};
    b.addEventListener('pointerdown',e=>{set(true);try{b.setPointerCapture(e.pointerId)}catch{}});for(const n of['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(n,()=>set(false));
    b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')set(true)});b.addEventListener('keyup',()=>set(false))}
  {const b=$('horn');b.addEventListener('pointerdown',e=>{horn(true);try{b.setPointerCapture(e.pointerId)}catch{}});for(const n of['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(n,()=>horn(false));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')horn(true)});b.addEventListener('keyup',()=>horn(false))}
  addEventListener('keydown',e=>{if(e.key==='h'&&!paused())horn(true)});addEventListener('keyup',e=>{if(e.key==='h')horn(false)});
  $('tl').onclick=()=>{if(reach())ask(-1)};$('tr').onclick=()=>{if(reach())ask(1)};
  const keys={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'turbo',w:'turbo',ArrowDown:'brake',s:'brake'};
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('opts').hidden){$('close').click();return}if((e.key==='q'||e.key==='e')&&!paused()&&!e.repeat&&reach()){ask(e.key==='q'?-1:1);return}const k=keys[e.key];if(k&&!paused()){st[k]=true;$('hint').style.opacity=0;e.preventDefault()}});
  addEventListener('keyup',e=>{const k=keys[e.key];if(k)st[k]=false});
  addEventListener('blur',release);
  addEventListener('contextmenu',e=>e.preventDefault());
  $('cam').onclick=()=>{st.view=(st.view+1)%4;$('cam').textContent='Vista: '+VIEWS[st.view]};
  $('menu').onclick=()=>{release();$('quit').hidden=!game.on;$('fix').hidden=!uDent.value.some(d=>d.z);$('opts').hidden=false;$('close').focus()};
  $('close').onclick=()=>{$('opts').hidden=true;$('menu').focus()};
  $('fix').onclick=()=>{repair();$('close').click()};
  $('quit').onclick=()=>{$('opts').hidden=true;game.stop('Turno terminato.')};
  $('start').onclick=$('again').onclick=shift;$('free').onclick=()=>{$('end').hidden=true};
}

// ---- Sound: see audio.js. It starts from a touch, as phones require.
let snd=null;
async function sound(on){
  try{if(on){snd??=createAudio();await snd.start()}else snd?.stop()}catch{cfg.audio='no';apply('audio')}
}
const play=(k,...a)=>snd?.on&&snd[k](...a);
document.addEventListener('visibilitychange',()=>{if(snd)document.hidden?snd.A.suspend():snd.on&&snd.A.resume()});
for(const n of['pointerup','keydown'])addEventListener(n,()=>{if(cfg.audio==='si'&&(!snd||!snd.on||snd.A.state!=='running'))sound(true)});
// The horn: whoever is in front moves over if there is room.
function horn(on){
  if(on===!!st.horn)return;st.horn=on;$('horn').classList.toggle('on',on);snd?.horn(on,st.own);
  if(on&&st.mode==='road'){const c=cars.filter(c=>c.v0>0&&c.z<0&&c.z>-34&&Math.abs(c.x-st.x)<1.6).sort((a,b)=>b.z-a.z)[0];if(c&&c.tx===c.x&&c.kind!=='bus'&&c.kind!=='rider'){c.asks=true;c.cool=-1}}
}
const drv={},spots={};
function hear(dt,V,dry){ // everything the sound module needs to know about this moment
  const load=st.brake?0:clamp(.35+(st.v-(st.v1??st.v))/Math.max(dt,.001)/5,0,1);st.load=lerp(st.load??.4,load,ease(8,dt));st.v1=st.v;
  st.revs=revs(st.own,st.v,GARAGE[st.own].top,st.load>.5,drv);drv.shift=Math.max((drv.shift||0)-dt,0);
  // Another driver who has been stuck behind for a while complains.
  const back=st.mode==='road'&&st.v<1.5&&!paused()&&!LIGHTS.some(l=>signal(l,st.time)&&Math.abs(wrap(l+st.s))<45)&&cars.find(c=>c.v0>0&&c.z>0&&c.z<16&&Math.abs(c.x-st.x)<1.6);
  st.stuck=back?(st.stuck||0)+dt:0;if(st.stuck>5){st.stuck=1;play('honk',back.kind,.1,.9,true)}
  if(!snd?.on)return;
  if(st.own==='bus'||st.own==='van'){if(st.v>4)drv.air=true;else if(drv.air&&st.v<.3&&st.brake){drv.air=false;play('air')}}
  const blink=st.turn||st.mode==='turn'?Math.floor(st.time*3):-1;if(blink!==drv.blink){drv.blink=blink;if(blink>=0)play('tick',blink%2)}
  const cabin=st.view===3&&st.own!=='rider',sweep=Math.floor(st.time);if(sweep!==drv.sweep){drv.sweep=sweep;if(cabin&&!dry&&st.rain>.2&&!paused())play('wipe',st.rain)}
  // Which of the lively places is near, and on which side
  for(const k in spots)delete spots[k];
  if(st.mode!=='road'||Math.abs(wrap(st.c-SIDE+st.s))<40){
    const s=st.x<0?-1:1,t=themeOf(st.c,s),lat=mod(-st.s,L)-(st.c-SIDE);
    for(const[k,a,z,near,only]of[[0,49,6,9],[0,67,-6,8],[2,48,-6.5,9],[3,45,6,11],[4,50,-6,12,1]])if(k===t&&!(only&&st.rain>.3)){
      const dx=s*a-st.x,dz=s*z-(lat>99||lat<-99?0:lat),d=Math.hypot(dx,dz),g=.62/(1+(d/near)**2),p=(dx*Math.cos(st.th)-dz*Math.sin(st.th))/(d+3);if(!spots[k]||spots[k].g<g)spots[k]={g,p}}
  }
  const w=mod(-st.s,L);let busy=0;for(const c of cars)busy+=Math.max(1-Math.abs(c.z)/60,0)*.35;
  snd.frame({kind:st.own,revs:st.revs,load:st.load,shift:drv.shift>0,v:st.v,cabin,tunnel:dry&&st.mode==='road',street:st.mode==='side',rain:st.rain,slip:st.slip,traffic:Math.min(busy,1),river:clamp(1-Math.max(RIVER[0]-w,w-RIVER[1],0)/45,0,1)*(st.mode==='road'?1:.3),spots,still:paused()});
}

// ---- Simulation
const lerp=(a,b,k)=>a+(b-a)*k,ease=(r,dt)=>1-Math.exp(-r*dt),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),wrap=(d)=>mod(d+L/2,L)-L/2;
// The same puddle pattern the road shader draws, read from the noise texture.
function puddle(x,w){
  const g=U.uTurn.value,e=wrap(w-st.c+SIDE),here=mod(w,L);if(g.z&&Math.abs(e)<26){x=x*g.x+g.y;w=e*g.x+g.z}
  const at=(k,ch)=>NOISE[(Math.floor(mod(w/k,1)*256)*256+Math.floor(mod(x/k,1)*256))*4+ch]/255;
  return !within(here,TUNNEL)&&at(64,0)*.62+at(8,1)*.38-(1-st.rain)*.045>.56;
}
// While turning, the player's real outline decides: two boxes touch unless some side keeps them apart.
// (x, z): centre of the other vehicle, hx, hz: its half sizes along the axes.
function touching(x,z,hx,hz){
  if(st.mode!=='turn')return true;
  const s=Math.sin(st.th),c=Math.cos(st.th),dx=x-st.x,w=st.hw-.05,l=st.hl-.05;
  return Math.abs(dx)<hx+w*Math.abs(c)+l*Math.abs(s)&&Math.abs(z)<hz+w*Math.abs(s)+l*Math.abs(c)&&
    Math.abs(dx*c-z*s)<w+hx*Math.abs(c)+hz*Math.abs(s)&&Math.abs(dx*s+z*c)<l+hx*Math.abs(s)+hz*Math.abs(c);
}
function knock(x,z,force){
  st.shake=Math.min(st.shake+force*.03,1);
  if(force>4&&st.hitAge>.7){
    // The blow leaves a dent where it landed: near an old one it deepens it, otherwise it takes the shallowest place.
    const a=st.th+st.yaw,c=Math.cos(a),s=Math.sin(a),px=x-st.x,lx=clamp(-(px*c-z*s),-st.hw,st.hw),lz=clamp(-(px*s+z*c),-st.hl,st.hl),D5=uDent.value,deep=clamp(force/16,.2,.8)*.26;
    const d=D5.find(d=>d.z&&Math.hypot(d.x-lx,d.y-lz)<.5)||D5.reduce((p,q)=>q.z<p.z?q:p);d.set(lx,lz,Math.min(d.z&&Math.hypot(d.x-lx,d.y-lz)<.5?d.z+deep*.5:deep,.24),0);st.hitAge=0;U.uHit.value.set(x,z,0,0);play('knock',clamp(force/14,.3,1.2));game.event('hit')}
}
// Vehicles come back far ahead, but not so close to a stop line that they could not stop at it.
function clearOf(z,hl,up){
  for(let n=0;n<4;n++){const l=LIGHTS.find(l=>{const d=(up?wrap(z-st.s-l-4.6):wrap(l-(CROSS.includes(l)?SIDE+8.4:4.6)-z+st.s))-hl;return d>-3&&d<34});if(l===undefined)break;z-=38}
  return z;
}
function traffic(dt){
  const w0=-st.s-st.dw,vz=-st.dw/Math.max(dt,.001),sin=Math.abs(Math.sin(st.th)),cos=Math.abs(Math.cos(st.th)),wide=st.hw*cos+st.hl*sin,long=st.hl*cos+st.hw*sin; // vehicles have not moved yet this step, the road has
  // Traffic that can still stop gives way to the player turning left or coming out of a side street.
  const room=reach();let give=0;
  if(st.mode==='road'){if(st.turn<0&&room<42){give=st.next;st.give='left'}}
  else if(st.mode==='turn'){give=st.arc.out&&st.arc.t>0?0:st.c;st.give=st.arc.out?'left':'all'}
  else if(st.dir*st.x>-42&&st.dir*st.x<8&&(st.v>1||st.turn&&!st.brake)){give=st.c;st.give='all'}
  for(const c of cars){
    const me=KINDS[c.kind],up=c.v0>0,fwd=up?-1:1,w=c.z+w0;let gap=1e3,slow=null;
    for(const o of cars)if(o!==c&&(o.v0>0)===up){
      const h=me.hw+KINDS[o.kind].hw-.02;if(Math.max(o.x,o.tx)<=Math.min(c.x,c.tx)-h||Math.min(o.x,o.tx)>=Math.max(c.x,c.tx)+h)continue;
      const g=(o.z-c.z)*fwd;if(g>0&&g-KINDS[o.kind].hl-me.hl<gap){gap=g-KINDS[o.kind].hl-me.hl;slow=o}
    }
    if(Math.abs(c.x-st.x)<me.hw+wide-.03){const g=-c.z*fwd;if(g>0&&g-long-me.hl<gap){gap=g-long-me.hl;slow=st}}
    for(const l of LIGHTS){ // stop line, measured from the front bumper
      const yields=l===give&&(!up||st.mode!=='road'&&st.give!=='left'),k=yields?1:signal(l,st.time);if(!k)continue;
      const d=(up?wrap(w-(l+4.6)):wrap(l-(CROSS.includes(l)?SIDE+8.4:4.6)-w))-me.hl;
      if(d>-1.2&&d<60&&(k===2||d>c.v*c.v/20-1)&&d+1.6<gap){gap=d+1.6;slow=null}
    }
    for(const t of turners)if(t.s===(up?1:-1)&&t.a<.9&&Math.abs(c.tx)>4){const g=(wrap(t.w-w))*fwd;if(g>0&&g-me.hl-2.6<gap){gap=g-me.hl-2.6;slow=null}}
    // Some vehicles in the outer lane turn right into a side street.
    let corner=1e3;
    if(Math.abs(c.tx)===4.95&&c.kind!=='bus'&&c.kind!=='rider')for(const l of CROSS){
      const d=up?wrap(w-(l-SIDE+10.4)):wrap(l-SIDE-10.4-w);if(d<0||d>75)continue;
      if(c.asked!==l){c.asked=l;c.goes=Math.random()<.35&&c.tx===c.x&&!(st.mode!=='road'&&st.c===l)}
      if(!c.goes)break;corner=d;c.sig=.4;
      if(d<.8&&Math.abs(c.v)<9){
        turners.push({kind:c.kind,c:c.c,s:up?1:-1,l,a:0,v:Math.abs(c.v),into:true});
        c.goes=false;c.sig=0;c.z=Math.min(-380,...cars.filter(o=>o!==c&&(o.v0>0)===up&&Math.min(Math.abs(o.tx-c.tx),Math.abs(o.x-c.tx))<2.5).map(o=>o.z-36));c.z=clearOf(c.z,me.hl,up);c.v=c.v0;corner=1e3;
      }
      break;
    }
    if(c.kind==='bus'&&up)for(const b of STOPS){
      const d=wrap(w-b);if(c.served===b){if(Math.abs(d)>60)c.served=-1;continue}
      if(d>-3&&d<60){gap=Math.min(gap,d+1.2);slow=null;if(d<3&&Math.abs(c.v)<.6&&(c.wait+=dt)>5){c.wait=0;c.served=b}}
    }
    const v=Math.sign(c.v0)*Math.min(Math.abs(c.v0),Math.sqrt(Math.max(gap-1.6,0)*13),Math.sqrt(49+9*corner));
    c.brake=Math.abs(v)<Math.abs(c.v)-.4?.5:Math.max(c.brake-dt,0);
    c.v+=clamp(v-c.v,-10*dt,4.5*dt);if(!up&&v>c.v)c.v=Math.min(v,c.v+10*dt);
    // Overtake a slower vehicle: indicate first, then move across.
    c.cool-=dt;
    if(up&&(slow&&gap<16&&Math.abs(slow.v)<c.v0*.75||c.asks)&&!c.goes&&c.cool<0&&c.tx===c.x&&c.kind!=='bus'&&c.kind!=='rider'){
      c.asks=false;
      const tx=c.x<3?4.95:1.75,free=!cars.some(o=>o!==c&&o.v0>0&&(Math.abs(o.x-tx)<me.hw+KINDS[o.kind].hw+.1||Math.abs(o.tx-tx)<1)&&Math.abs(o.z-c.z)<me.hl+KINDS[o.kind].hl+9||o.kind==='rider'&&o.v0>0&&Math.abs(o.z-c.z)<me.hl+16)&&!(Math.abs(st.x-tx)<2.2&&Math.abs(c.z)<me.hl+12);
      if(free){c.tx=tx;c.sig=tx<c.x?.2:.4;c.sigT=0}else c.cool=1;
    }
    if(c.tx!==c.x){c.sigT+=dt;const n=c.sigT>.9?clamp(c.tx-c.x,-2*dt,2*dt)*clamp(Math.abs(c.v)/4,.15,1):0;c.x+=n;if(Math.abs(c.tx-c.x)<.02){c.x=c.tx;c.sig=0;c.cool=6}}
    const was=c.z;c.z+=(vz-c.v)*dt;
    const lane=cars.filter(o=>o!==c&&(o.v0>0)===up&&Math.abs(o.tx-c.tx)<2.3);
    if(c.z>36){c.z=Math.min(-370,...lane.map(o=>o.z-36));c.x=c.tx;c.sig=0;c.served=-1;c.wait=0;c.pass=0;c.z=clearOf(c.z,me.hl,up)}
    else if(c.z<-430&&c.v>vz&&!lane.some(o=>o.z>4)&&!(Math.abs(st.x-c.x)<2&&st.v<1))c.z=34;
    const dx=st.x-c.x,side=me.hw+wide;
    if(Math.abs(dx)<side&&Math.abs(c.z)<me.hl+long&&touching(c.x,c.z,me.hw,me.hl)){
      knock((st.x+c.x)/2,clamp(c.z,-2,2),Math.abs(vz-c.v));c.pass=2;
      if(st.mode!=='road')st.v=Math.min(st.v,4);
      else{if(c.z<0)st.v=Math.min(st.v,Math.max(c.v*.8,3));st.x=clamp(st.x+(dx<0?-1:1)*(side+.07-Math.abs(dx)),-6,6);st.want=st.lat=st.x}
    }else if(st.mode==='road'&&was<0&&c.z>=0&&Math.abs(dx)<side+.6&&st.v-c.v>8&&c.pass!==2){game.event('near');play('pass',(c.x-st.x)/2,1);if(st.v-c.v>14&&c.kind!=='rider')play('honk',c.kind,(c.x-st.x)/2,.6)}
    else if(was<0&&c.z>=0&&Math.abs(dx)<8)play('pass',(c.x-st.x)/5,clamp((st.v-c.v)/45,.05,1)*(c.kind==='bus'||c.kind==='van'?1.3:1)*3/(3+Math.abs(dx)))
    if(Math.abs(c.z)>20)c.pass=0;
  }
  // Side streets get green while the avenue waits.
  for(const l of CROSS){
    const z=wrap(l+st.s);if(z<-260||z>20)continue;const t=phase(l,st.time);
    if(t>9.6&&t<10.4&&!crossing.some(c=>c.l===l))for(const d of[1,-1]){if(st.mode!=='road'&&st.c===l&&d===-st.dir&&d*st.x<0)continue;const kind=pick(['hatch','sedan','taxi','rider']);crossing.push({l,kind,x:-d*(148+rnd()*14),d,v:16,w:l-SIDE+d*2.4,c:colour(kind),turn:d*Math.PI/2,joins:kind!=='rider'&&Math.random()<.45})}
  }
  corners(dt,wide);
  for(let i=crossing.length;i--;){
    const c=crossing[i],me=KINDS[c.kind],z=wrap(c.w+st.s),to=(st.x-c.x)*c.d-me.hl-wide-.6;
    let goal=Math.abs(z)<me.hw+long+.2&&to>-1?Math.min(16,Math.sqrt(Math.max(to-1,0)*13)):16;
    for(const o of crossing)if(o!==c&&o.l===c.l&&o.d===c.d){const g=(o.x-c.x)*c.d-KINDS[o.kind].hl-me.hl;if(g>-1&&g<30)goal=Math.min(goal,Math.sqrt(Math.max(g-1.6,0)*13))}
    if(c.joins){const g=-12.95-c.x*c.d;if(g>=0)goal=Math.min(goal,Math.sqrt(49+16*g));
      if(g<.4&&g>-1.5){const s=-c.d,far=cars.find(o=>(o.v0>0)===(s>0)&&o.kind!=='bus'&&o.kind!=='rider'&&!o.sig&&(o.z<-230||o.z>24)),clear=!cars.some(o=>o!==far&&(o.v0>0)===(s>0)&&Math.max(Math.abs(o.tx),Math.abs(o.x))>2.6&&Math.abs(o.z-z+s*8)<18)&&!turners.some(t=>t.s===s);
        if(far&&clear){turners.push({kind:c.kind,c:c.c,s,l:c.l,a:0,v:Math.min(c.v,8),into:false});crossing.splice(i,1);continue}c.joins=false}}
    c.v+=clamp(goal-c.v,-26*dt,8*dt);c.x+=c.d*c.v*dt;
    if(Math.abs(z)<me.hw+long&&Math.abs(st.x-c.x)<me.hl+wide&&touching(c.x,z,me.hl,me.hw)){knock((st.x+c.x)/2,clamp(z,-2,2),Math.abs(st.v-(st.mode==='side'&&st.dir===c.d?c.v:0)));st.v=Math.min(st.v,Math.max(c.v*.8,3));if(to>-2)c.v=0}
    if(c.x*c.d>190||z>34||z<-300)crossing.splice(i,1);
  }
}
// Right-hand corners: s is 1 for the lane toward -z and -1 for the other; every path is one quarter circle.
function corners(dt,wide){
  for(let i=turners.length;i--;){
    const t=turners[i],me=KINDS[t.kind],a=Math.min(t.a,Math.PI/2);
    if(t.into){t.x=t.s*(12.95-8*Math.cos(a));t.w=t.l-SIDE+t.s*(10.4-8*Math.sin(a));t.turn=(t.s>0?Math.PI:0)-a}
    else{t.x=t.s*(12.95-8*Math.sin(a));t.w=t.l-SIDE+t.s*(8*Math.cos(a)-10.4);t.turn=-t.s*Math.PI/2-a}
    const z=wrap(t.w+st.s),dx=st.x-t.x,ahead=dx*Math.sin(t.turn)-z*Math.cos(t.turn),off=Math.abs(dx*Math.cos(t.turn)+z*Math.sin(t.turn)),stop=ahead>0&&ahead<me.hl+4.5&&off<2.4;
    t.v+=clamp((stop?0:7.5)-t.v,-20*dt,5*dt);t.a+=t.v*dt/8;
    if(Math.hypot(dx,z)<2.3){knock((st.x+t.x)/2,clamp(z,-2,2),Math.abs(st.v-t.v)*.7);st.v=Math.min(st.v,4)}
    if(z>40||z<-420){turners.splice(i,1);continue}
    if(t.a<Math.PI/2)continue;
    turners.splice(i,1);
    if(t.into)crossing.push({l:t.l,kind:t.kind,x:t.x,d:t.s,v:t.v,w:t.w,c:t.c,turn:t.s*Math.PI/2});
    else{const c=cars.find(o=>(o.v0>0)===(t.s>0)&&o.kind!=='bus'&&o.kind!=='rider'&&!o.sig&&(o.z<-230||o.z>24));
      if(c)Object.assign(c,{kind:t.kind,c:t.c,x:t.s*4.95,tx:t.s*4.95,z,v:t.s*t.v,sig:0,sigT:0,cool:6,goes:false,asked:t.l,pass:0})}
  }
}
const people=Array.from({length:12},()=>({x:0,z:-900,dodge:0}));
function pedestrians(dt){
  // Each group serves every other light, so the next crossing is populated long before the car gets near.
  // Away from the avenue one group stays at this crossing, and then waits at the one ahead.
  const at=[null,null],far=st.mode==='side'&&st.dir*st.x>0?st.dir*D:0;
  if(st.mode==='road')LIGHTS.forEach((k,j)=>{const z=wrap(k+st.s);if(z>-430&&z<14&&(at[j%2]===null||z>wrap(at[j%2]+st.s)))at[j%2]=k});else at[LIGHTS.indexOf(st.c)%2]=st.c;
  people.forEach((p,j)=>{
    const l=at[j<6?0:1],i=j%6;
    if(l===null){p.z=-900;p.go=0;return}
    const t=phase(l,st.time),n=Math.round((st.time+lag(l)-t)/25),q=clamp((t-17.4-(i%3)*.35)/6.3,0,1),d=(i+n)%2?1:-1;
    const x=-d*9.5+d*19*q,z=wrap(l+st.s)+(i-2.5)*.62;
    p.go=q>0&&q<1?d:0;p.d=d;
    // People always jump clear of the car; it only costs the taxi driver money.
    const near=p.go&&st.mode!=='side'&&Math.abs(z)<5+st.v*.25&&z<3&&Math.abs(x-st.x)<2.3;
    if(near&&!p.dodge&&st.v>3&&st.calmHit<=0){st.calmHit=4;game.event('walk')}
    p.dodge=near?(x<st.x?-1:1)*(2.6-Math.abs(x-st.x)):lerp(p.dodge,0,ease(3,dt));if(Math.abs(p.dodge)<.02)p.dodge=0;
    p.x=x+p.dodge+far;p.z=z;
  });
}
// Change of street: 'link' moves on to the next crossing, 'flip' turns the picture by half a circle
// so that the avenue always runs toward -z. The frame before is dissolved over the new one.
function jump(){
  const flip=st.jump==='flip',to=flip?other(st.c):leads(st.c,st.dir),g=U.uTurn.value;
  for(let i=crossing.length;i--;)if(crossing[i].l!==st.c)crossing.splice(i,1);
  turners.length=0;
  if(flip){
    st.dir=-st.dir;st.x=-st.x;st.th+=Math.PI;st.cam+=Math.PI;g.x=-g.x;g.w=-g.w;
    for(const c of crossing){c.x=-c.x;c.d=-c.d;c.turn+=Math.PI;c.w=to-SIDE-(c.w-st.c+SIDE);c.l=to}
    // The traffic is turned round too. What ends up behind goes back to the far end, out of sight.
    for(const c of cars)Object.assign(c,{x:-c.x,tx:-c.tx,x0:-c.x0,v0:-c.v0,v:-c.v,z:-c.z,sig:c.sig?.6-c.sig:0,wait:0,served:-1,pass:0,goes:false});
    for(const c of cars)if(c.z>34){c.x=c.tx;c.sig=0;c.v=c.v0;c.z=Math.min(-60,...cars.filter(o=>o!==c&&o.z<=34&&(o.v0>0)===(c.v0>0)&&Math.abs(o.tx-c.tx)<2.3).map(o=>o.z-32))}
  }else{
    const dx=st.dir*D;st.x-=dx;g.y+=g.x*dx;
    for(let i=crossing.length;i--;){const c=crossing[i];c.x-=dx;c.w+=to-c.l;c.l=to;if(Math.abs(c.x)>185)crossing.splice(i,1)}
  }
  if(st.th>2){st.th-=2*Math.PI;st.cam-=2*Math.PI}
  st.c=to;st.s=mod(-(to-SIDE+st.dir*st.lat),L);st.jump='';game.jump();
}
const BIG=12,small=()=>st.own==='bus'?10:8; // radius of left and right turns
function bendIn(t,R,over){ // start an arc of a quarter circle, t = 1 right, -1 left
  const w=mod(-st.s,L),a={t,R,u:over/R,th:st.th,cx:st.x+Math.cos(st.th)*t*R,cw:w-Math.sin(st.th)*t*R,lat:st.lat,out:st.mode==='road'};
  if(a.out){st.c=st.next;st.dir=t;a.to=t*(w-R-(st.c-SIDE));Object.assign(U.uTurn.value,{x:1,y:0,z:st.c-SIDE})}else a.to=st.x+st.dir*R;
  st.arc=a;st.mode='turn';st.turn=0;
}
function drive(dt){ // moves the car along its street and returns the change of w
  let ds=st.v*dt;const w=-st.s;
  if(st.mode==='road'){
    if(st.turn){const c=st.next,R=st.turn>0?small():BIG,d=mod(w-(c-SIDE+(st.turn>0?R+2.4:9.6))+L/2,L)-L/2;if(d<=ds&&d>-3){st.s=mod(st.s+Math.max(d,0),L);bendIn(st.turn,R,ds-Math.max(d,0))}}
    if(st.mode==='road'){st.x=st.lat;st.s=mod(st.s+ds,L);if(U.uTurn.value.z&&wrap(st.c-SIDE+st.s)>60)U.uTurn.value.z=0}
  }else if(st.mode==='side'){
    const was=st.dir*st.x;
    if(st.turn){
      if(st.turn===st.dir){if(was<-24)st.jump='flip';else st.turn=0}
      else{const R=st.turn>0?small():BIG,x=(st.turn>0?4.95:1.75)-st.dir*R,d=(x-st.x)*st.dir;if(d<=ds&&d>-3){st.x=x;bendIn(st.turn,R,ds-d)}}
    }
    if(st.mode==='side'){
      st.x+=st.dir*ds;st.s=mod(-(st.c-SIDE+st.dir*st.lat),L);const now=st.dir*st.x;
      if(was<-10&&now>=-10&&st.v>2.5&&sideSignal(st.c,st.time)===2)game.event('red');
      if(now>=MID)st.jump='link';
    }
  }else st.arc.u+=ds/st.arc.R;
  if(st.mode==='turn'){
    const a=st.arc,u=Math.min(a.u,Math.PI/2);st.th=a.th-a.t*u;
    st.x=a.cx-Math.cos(st.th)*a.t*a.R;st.s=mod(-(a.cw+Math.sin(st.th)*a.t*a.R),L);
    const k=u/(Math.PI/2);st.lat=lerp(a.lat,a.to,k*k*(3-2*k));st.want=st.lat;
    if(a.u>=Math.PI/2){st.mode=a.out?'side':'road';if(!a.out){st.th=0;st.lat=st.want=st.x;st.cam=mod(st.cam+Math.PI,2*Math.PI)-Math.PI}else st.lat=st.want=st.dir*(mod(-st.s,L)-(st.c-SIDE))}
  }
  return wrap(w+st.s); // positive when the car moved toward -z
}
function step(dt){
  if(st.jump)jump();
  st.time+=dt;st.hitAge+=dt;st.calmHit-=dt;
  const w0=mod(-st.s,L),dry=within(w0,TUNNEL),my=GARAGE[st.own],goal=st.brake?0:st.turbo?(st.mode==='road'?my.top:Math.min(my.top,21)):st.mode==='road'?my.cruise:13;
  // Wet cobbles: hard braking, turbo and puddles loosen the steering.
  const pud=puddle(st.x-.8,-st.s)||puddle(st.x+.8,-st.s),loose=dry?0:clamp((st.brake&&st.v>14?.9:0)+(st.turbo&&st.v>24?.35:0)+(pud&&st.v>12?.55:0),0,1)*(.45+.55*st.rain);
  st.slip=lerp(st.slip,loose,ease(loose>st.slip?7:2.2,dt));
  if(pud&&!st.wet&&st.v>9){st.splash=clamp(st.v/30,.35,1);play('splash',st.splash)}st.wet=pud;st.splash*=Math.exp(-2.6*dt);
  const room=reach();if(st.mode==='side'&&st.dir*st.x>-6)st.turn=0;
  let cap=1e3;if(st.mode==='turn')cap=st.arc.R<BIG?8:9.5;else if(st.turn)cap=Math.sqrt((st.turn>0?64:90)+2*11*Math.max(room-3,0));
  // Wait for an oncoming vehicle that is already at the crossing.
  if(st.mode==='road'&&st.turn<0&&room<30&&cars.some(c=>{const d=wrap(st.next-SIDE-c.z+st.s),h=KINDS[c.kind].hl;return c.v0<0&&c.v<-1&&d>-8-h&&d<18+h}))cap=Math.sqrt(22*Math.max(room-2.5,0));
  // Coming out of a side street, let through whatever can no longer stop.
  if(st.mode==='side'&&st.turn&&st.turn!==st.dir){
    const hold=-st.dir*st.x-st.hl-9.8,zc=wrap(st.c-SIDE+st.s);
    if(hold>-1.5&&hold<30&&cars.some(c=>{const up=c.v0>0;if(!up&&st.turn>0)return false;const h=KINDS[c.kind].hl,d=up?c.z-zc:zc-c.z,v=Math.abs(c.v);return v>1.5&&d>-(9+st.hl+h)&&d<8+h+st.hl+v*1.5}))cap=Math.min(cap,Math.sqrt(22*Math.max(hold,0)));
  }
  st.v+=clamp(Math.min(goal,cap)-st.v,-(st.brake?17-4*st.slip:st.v>cap?20:6)*dt,(st.turbo?my.acc:my.acc*.58)*dt);
  const grip=Math.min(st.v/7,1);
  if(st.mode!=='turn')push(((st.right?1:0)-(st.left?1:0))*6.5*dt);
  if(st.mode==='side'&&st.turn)st.want=Math.min(st.want,2.4);
  const before=st.lat;if(st.mode!=='turn'){st.lat+=clamp((st.want-st.lat)*ease(lerp(5,2,st.slip),dt),-9*dt*grip,9*dt*grip)-(st.mode==='road'?curvature(w0)*st.v*st.v*(.12+.35*st.slip)*dt:0);st.lat=clamp(st.lat,-6,6)}
  const side=(st.lat-before)/Math.max(dt,.001);
  st.yaw=lerp(st.yaw,-Math.atan2(side*(1+st.slip),Math.max(st.v,8))+Math.sin(st.time*8)*.035*st.slip*grip,ease(9-4*st.slip,dt));
  const old=w0,road=st.mode==='road';st.dw=-drive(dt);
  if(road)for(const l of LIGHTS)if(signal(l,st.time)===2&&st.v>2.5){const a=wrap(old-st.hl-(l+4)),b=a-st.v*dt;if(a>0&&b<=0)game.event('red')}
  traffic(dt);pedestrians(dt);
  game.update(dt,mod(-st.s,L),st.mode==='road'?st.x:0,st.v);
  st.shake*=Math.exp(-4*dt);
  st.rain=lerp(st.rain,SKIES[cfg.sky].rain,ease(1.4,dt));
  st.flash*=Math.exp(-5*dt);
  if(cfg.sky==='temporale'&&(st.bolt-=dt)<0){st.bolt=5+Math.random()*8;st.flash=calm?.15:1;setTimeout(()=>play('thunder'),500+Math.random()*1400)}
}
const look=new T.Vector3(1.75,1,-14),eye=new T.Vector3(1.75,2.2,9);let fov=60;
const now3={a:null,b:null,amb:null,sun:null,fog:1};
function mood(dt){
  const h=HOURS[cfg.hour],k=SKIES[cfg.sky],e=now3.a?ease(1.5,dt):1,f=st.flash*(.6+.4*Math.sin(st.time*60)),foggy=cfg.sky==='nebbia'?1.25:1;
  for(const n of['a','b','amb','sun'])now3[n]=h[n].map((v,i)=>lerp(now3[n]?.[i]??0,v*k.dim*(n==='sun'&&k.rain?.45:1)*(n==='amb'?foggy:1),e));
  now3.fog=lerp(now3.fog,k.fog,e);
  U.uSkyA.value.fromArray(now3.a).addScalar(.35*f);U.uSkyB.value.fromArray(now3.b).add(P.set(.40,.44,.62).multiplyScalar(f));U.uAmb.value.fromArray(now3.amb).add(P.set(.26,.28,.38).multiplyScalar(f));U.uSun.value.fromArray(now3.sun);U.uFogK.value=now3.fog;
}
const text=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
function pose(dt){
  const V=clamp(st.v/47,0,1),tall=innerWidth<innerHeight,dry=within(mod(-st.s,L),TUNNEL);mood(dt);
  U.uS.value=st.s;U.uT.value=st.time%1000;U.uRain.value=st.rain;U.uV.value=st.v;U.uCar.value.set(st.x,V,st.brake&&st.v>.5?1:0,st.splash);
  if(U.uHit.value.w<3){U.uHit.value.w+=dt;U.uHit.value.y+=st.v*dt*.5}
  const mz=game.on?wrap(game.w+st.s):-900;U.uMark.value.set(4.95,mz,game.stage==='ride'?1:0,game.on&&mz>-330?1:0);
  U.uBox.value.set(st.own==='rider'?.12:st.hw,st.hl);uCol.value.w=st.brake?2:1;
  player.position.set(st.x,0,0);player.rotation.y=Math.PI+st.th+st.yaw;U.uHead.value=st.th;
  st.cam=lerp(st.cam,st.th,ease(4.5,dt));if(Math.abs(st.cam-st.th)<1e-4)st.cam=st.th;
  const arc=st.mode==='turn'?-st.arc.t*Math.min(st.v/8,1):0;turns();if(final.uniforms.uMix.value>0)final.uniforms.uMix.value=Math.max(final.uniforms.uMix.value-dt/.3,0);
  bodyG.rotation.z=(st.yaw+arc*.1)*.28;bodyG.rotation.x=(st.brake&&st.v>1?.014:st.turbo&&st.v<44?-.010:0);
  bodyG.position.y=calm?0:Math.sin(st.time*23)*.0022*V;sign.visible=game.on&&GARAGE[st.own].sign>0;sign.position.y=GARAGE[st.own].sign;
  for(const w of wheels){w.userData.spin.rotation.x+=st.v*dt/.375*(w.userData.flip?-1:1);if(w.userData.front)w.rotation.y=(w.userData.flip?Math.PI:0)+clamp(st.yaw*1.6+arc*.33,-.4,.4)}
  for(const f of fleets)f.n=0;
  for(const c of cars)put(c,c.z,c.v0>0,(c.brake>0?2:1)+c.sig);
  for(const c of crossing)put(c,wrap(c.w+st.s),false,c.joins&&c.x*c.d>-55&&c.x*c.d<-9?1.4:1);
  for(const t of turners)if(t.w!==undefined)put(t,wrap(t.w+st.s),false,1.4);
  // From a side street the far end shows the avenue it leads to, with the traffic that will be there.
  if(st.mode==='side'&&st.dir*st.x>0)for(const c of cars)if(Math.abs(c.z)<22)put({...c,x:c.x+st.dir*D},c.z,c.v0>0,(c.brake>0?2:1)+c.sig);
  for(const c of parked)put(c,mod(c.z+st.s+L-36,L)-(L-36),c.back,0);
  for(const f of fleets){f.m.count=f.n;f.m.instanceMatrix.needsUpdate=f.a.needsUpdate=true}
  for(const g of walkers){const a=g.attributes;people.forEach((p,i)=>{a.aPos.setXYZ(i,p.x,p.z<-800?-90:0,mod(p.z-st.s,L));a.aSize.setXYZ(i,1,1,p.d||1);a.aWalk.setX(i,p.go?1.5:0)});a.aPos.needsUpdate=a.aSize.needsUpdate=a.aWalk.needsUpdate=true}
  const j=calm?0:1,sx=Math.sin(st.time*31)*st.shake*.12*j,sy=Math.sin(st.time*47)*st.shake*.09*j,br=Math.sin(st.time*.9)*.03*j;
  const me=GARAGE[st.own],e=[[st.lat*.84,(tall?2.15:1.75)+br+me.up,(tall?8.4:6.3)+V*.9+me.back],[st.lat*.9+(tall?.9:2.1),.66,(tall?7.4:5.2)+me.back],[st.lat,1.30+me.up*.6,-.80],[st.own==='rider'?st.lat:st.lat-.36,1.10+me.eye,.24]][st.view];
  const t=[[st.lat*.9,(tall?1.15:.95)+me.up*.5,-12],[st.lat*.95-.3,.95,-9],[st.lat-Math.sin(st.yaw)*8,.9,-14],[st.lat-(st.own==='rider'?0:.30)-Math.sin(st.yaw)*8,(tall?.45:.35)+me.eye,-14]][st.view];
  let pan=0;
  if(!st.view&&st.mode==='road')for(const o of SIGHTS)if(o.z){const d=-(mod(o.z+st.s+L-110,L)-(L-110)),w=clamp((o.to-o.z+25-d)/35,0,1)*clamp((d-32)/45,0,1);pan+=w*clamp(Math.atan2(o.x+bend(-d,st.s),Math.max(d,1)),-1,1)*.62}
  if(st.view!==1&&st.mode==='road')pan+=bend(-60,st.s)/60*.8;
  st.pan=lerp(st.pan||0,clamp(pan,tall?-.095:-.25,tall?.095:.25),ease(1.6,dt));t[0]+=Math.tan(st.pan)*(e[2]+12);t[1]+=Math.abs(st.pan)*(st.view?0:4);
  const k=st.view>1?1:ease(7,dt);
  eye.x=lerp(eye.x,e[0],k);eye.y=lerp(eye.y,e[1],k);eye.z=lerp(eye.z,e[2],k);look.x=lerp(look.x,t[0],k);look.y=lerp(look.y,t[1],k);look.z=lerp(look.z,t[2],k);
  const hc=Math.cos(st.cam),hs=Math.sin(st.cam),up=(st.yaw*-.12-(st.mode==='road'?bend(-30,st.s)*.004*V:0))*j,at=(v,x,y,z)=>v.set(st.x+(x-st.lat)*hc+z*hs,y,z*hc-(x-st.lat)*hs);
  at(camera.position,eye.x+sx,eye.y+sy,eye.z);camera.up.set(up*hc,1,-up*hs);camera.lookAt(at(P,look.x,look.y,look.z));
  const f=(tall?62:46)+(calm?0:V*V*16)+(st.view===2?8:st.view===3?(tall?12:14):0);fov=lerp(fov,f,ease(4,dt));camera.fov=fov;camera.updateProjectionMatrix();
  bodyG.visible=st.view!==3&&!(st.view===2&&st.own!=='sport');$('speed').style.visibility=st.view===3&&st.own!=='rider'?'hidden':'';cabUpdate(V);
  final.uniforms.uV.value=calm?0:clamp((st.v-12)/35,0,1)*(st.view===3?.7:1);final.uniforms.uT.value=st.time%10;final.uniforms.uGlass.value=st.view===3&&!dry?st.rain:0;
  text('kmh',String(Math.round(st.v*3.6)));
  if((toastT-=dt)<0&&toastT>-1)$('toast').style.opacity=0;
  if(game.on){
    const d=Math.max(Math.round(game.dist/10)*10,0),q=clamp(game.time/game.max,0,1);
    text('jt',(game.stage==='fetch'?'Cliente: ':'Porta a: ')+game.place[0]);
    text('js',(Math.abs(game.dist)<30?'Fermati nel cerchio, a destra':d+' m')+' · '+Math.ceil(game.time)+' s · '+game.money+' €');
    $('jb').style.width=(q*100).toFixed(1)+'%';$('jb').classList.toggle('low',q<.25);
  }
  hear(dt,V,dry);
}
// The two turn buttons show where each street leads. In a taxi shift the quicker way is marked.
function turns(){
  const d=reach(),b=$('turns');b.hidden=!d||(st.mode==='side'&&d<12&&!st.turn);if(b.hidden)return;
  const c=st.mode==='road'?st.next:st.c,go=t=>st.mode==='road'?leads(c,t):t===-st.dir?c:other(c),w=mod(-st.s,L),stay=st.mode==='road'?game.after?.(w):1e9;
  const far=t=>game.after(go(t)-SIDE-10)+(st.mode==='road'?D*1.6:0),l=game.on?far(-1):0,r=game.on?far(1):0,m=Math.min(l,r);
  for(const[id,t,k]of[['tl',-1,l],['tr',1,r]]){text(id,t<0?'↰ '+LAND[go(t)]:LAND[go(t)]+' ↱');$(id).setAttribute('aria-pressed',st.turn===t);$(id).classList.toggle('fast',game.on&&k===m&&m<stay-60);$(id).ariaLabel=(t<0?'Gira a sinistra: ':'Gira a destra: ')+LAND[go(t)]}
}
// Keeps the last picture, to dissolve it over the next street.
function keep(){
  const g=renderer.domElement;if(!shot||shot.image.width!==g.width||shot.image.height!==g.height){shot?.dispose();shot=new T.FramebufferTexture(g.width,g.height)}
  renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(shot);final.uniforms.uOld.value=shot;final.uniforms.uMix.value=1;
}
// The cabin moves with the car and is drawn last.
const inner=new T.Scene(),cab=cabin(U,uCol);inner.add(cab.root);let navT=0;
function cabUpdate(V){
  if(st.view!==3)return;
  cab.root.position.copy(player.position);cab.root.position.y=GARAGE[st.own].eye;cab.root.visible=st.own!=='rider';cab.root.rotation.y=st.th+st.yaw;
  const arc=st.mode==='turn'?-st.arc.t*Math.min(st.v/8,1):0;st.wheel=lerp(st.wheel||0,clamp(st.yaw*7+arc*1.9,-2.2,2.2),.25);cab.wheel(st.wheel);
  st.needle=lerp(st.needle||0,st.revs||0,.3);cab.dash.set(clamp(st.v*3.6/200,0,1),.10+.76*st.needle,st.turn||(st.mode==='turn'?st.arc.t:0),st.brake?1:0);
  if(st.time-navT>.4||st.time<navT){navT=st.time;const t=st.turn||(st.mode==='turn'?st.arc.t:0);
    cab.screen(t<0?'↰':t>0?'↱':'↑',game.on?game.place[0]:'Roma',game.on?Math.max(Math.round(game.dist/10)*10,0)+' m · '+Math.ceil(game.time)+' s':'Guida libera')}
}
function draw(dt){
  composer.render(dt);
  if(st.view===3){renderer.setRenderTarget(null);renderer.autoClear=false;renderer.clearDepth();renderer.render(inner,camera);renderer.autoClear=true}
}
// Reads a few pixels back. The street is never black, so a black picture means this mode failed.
function black(){
  const g=renderer.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight,b=new Uint8Array(4);let top=0;
  renderer.setRenderTarget(null);
  for(let y=1;y<8;y++)for(let x=1;x<6;x++){g.readPixels(w*x/6|0,h*y/8|0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);top=Math.max(top,b[0],b[1],b[2])}
  return top<22;
}
let checks=[2,20,90],frames=0;
function verify(){
  if(++frames!==checks[0])return;
  checks.shift();
  if(!black())return;
  if(mode<2){mode++;build();resize();frames=0;checks=[2,20,90];return}
  const g=renderer.getContext();$('load').style.opacity=1;$('hint').hidden=true;
  $('load').textContent='Immagine nera su questo telefono (codice '+g.getError()+'-'+(renderer.info.programs||[]).filter(p=>p.diagnostics).length+'). Mandami uno screenshot.';
}
let last=0,slow=0,count=0,from=0;
function frame(now){
  requestAnimationFrame(frame);
  const raw=(now-last)/1000;last=now;const dt=clamp(raw,0,.05);
  if(!paused())step(dt);pose(dt);draw(dt);if(st.jump){keep();jump()}verify();
  if(!window.started){window.started=true;$('load').style.opacity=0;$('hint').hidden=false;from=now}
  // Drop the resolution in steps if the phone cannot hold about 40 frames a second.
  if(now-from>1500&&raw<.4){slow+=raw;if(++count===45){if(slow/count>.025&&scale>.8&&cfg.quality==='auto'&&!window.fixedScale){scale=Math.max(scale*.84,.75);resize();from=now-900}slow=count=0}}
}
window.scene3d={horn,hear,get snd(){return snd},set snd(v){snd=v},ask,near:reach,keep,jump,turners,uDent,knock,set:(k,v)=>{cfg[k]=v;apply(k)},earn:v=>{total=v;garage()},game,cfg,crossing,people,camera,scene,player,st,cars,step,pose,render:()=>draw(.016),info:()=>({scale,mode,black:black(),fleet:fleets.map(f=>[f.n,f.m.geometry.index.count/3|0].join('x')).join(' '),calls:renderer.info.render.calls,tris:renderer.info.render.triangles})};
if(!window.manual)requestAnimationFrame(t=>{last=t;frame(t)});
