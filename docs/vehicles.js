// Everyday vehicles, modelled in code. Each faces +z and stands on y = 0.
// cls is the part class read by the CAR shader: 0 paint, 1 dark gloss, 2 glass, 3 tail lamp, 4 headlamp,
// 5 metal, 6 rubber, 7 indicator, 8 lit passenger window, 9 lit sign, 10 amber LED, 11 number plate.
import * as T from 'three';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
const line=p=>z=>{if(z<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(z<=p[i][0])return lerp(p[i-1][1],p[i][1],(z-p[i-1][0])/(p[i][0]-p[i-1][0]));return p[p.length-1][1]};
const curve=(p,w=.09)=>{const f=line(p);return z=>(f(z-w)+f(z-w/2)+f(z)+f(z+w/2)+f(z+w))/5};

export class Mesh{
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
  add(g,c,m){
    if(m)g.applyMatrix4(m);const o=this.c.length,q=g.attributes.position;
    for(const v of q.array)this.p.push(v);for(const v of g.attributes.normal.array)this.n.push(v);
    for(let i=0;i<q.count;i++)this.c.push(typeof c==='function'?c(i):c);
    if(g.index)for(const i of g.index.array)this.i.push(i+o);else for(let i=0;i<q.count;i++)this.i.push(i+o);
  }
  box(c,x,y,z,w,h,d,both){for(const s of both?[1,-1]:[1])this.add(new T.BoxGeometry(w,h,d).translate(x*s,y,z),c)}
  // Grid of points with smooth normals. cell(i, k) gives the part class of one quad.
  grid(P,cell){
    const I=P.length,K=P[0].length,N=P.map((r,i)=>r.map((_,k)=>{
      const a=P[Math.min(i+1,I-1)][k],b=P[Math.max(i-1,0)][k],c=r[Math.min(k+1,K-1)],d=r[Math.max(k-1,0)];
      const u=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],v=[c[0]-d[0],c[1]-d[1],c[2]-d[2]];
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;return l<1e-9?[0,1,0]:n.map(x=>x/l)}));
    const seen=new Map(),at=(i,k,c)=>{const key=(i*K+k)*16+c;let v=seen.get(key);if(v===undefined){v=this.c.length;seen.set(key,v);this.p.push(...P[i][k]);this.n.push(...N[i][k]);this.c.push(c)}return v};
    for(let i=0;i<I-1;i++)for(let k=0;k<K-1;k++){const c=cell(i,k);if(c<0)continue;const a=at(i,k,c),b=at(i+1,k,c),d=at(i+1,k+1,c),e=at(i,k+1,c);this.i.push(a,b,d,a,d,e)}
  }
  wheel(x,z,r,w=.2){
    const s=Math.sign(x)||1,S=24,ring=(prof,cls)=>this.grid(Array.from({length:S+1},(_,i)=>{const a=i/S*Math.PI*2;return prof.map(([px,pr])=>[x+s*px,r+Math.sin(a)*pr*r,z+Math.cos(a)*pr*r])}),cls);
    ring([[-w/2,.7],[-w/2,.94],[-w/2+.03,1],[w/2-.03,1],[w/2,.94],[w/2+.004,.74]],()=>6);
    ring([[w/2+.004,.74],[w/2-.002,.69],[w/2-.03,.67]],()=>5);
    ring([[w/2-.02,.68],[w/2-.005,.42],[w/2,.2],[w/2+.008,0]],(i,k)=>k>1?5:i%4<2?5:6);
  }
  // Text built from 5 x 7 dots on the plane z, readable from side f (1 front, -1 rear).
  text(s,c,x,y,z,size,f,flat){
    const F={T:[31,4,4,4,4,4,4],A:[14,17,17,31,17,17,17],X:[17,17,10,4,10,17,17],I:[14,4,4,4,4,4,14],C:[14,17,16,16,16,17,14],E:[31,16,16,30,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],R:[30,17,17,30,20,18,17],O:[14,17,17,17,17,17,14],6:[14,16,16,30,17,17,14],4:[2,6,10,18,31,2,2],' ':[0,0,0,0,0,0,0]};
    const w=(s.length*6-1)*size;[...s].forEach((ch,n)=>F[ch].forEach((row,r)=>{if(flat){for(let k=0,j;k<5;k=j+1){j=k;while(j<5&&row&16>>j)j++;if(j>k)this.add(new T.PlaneGeometry((j-k)*size,size).rotateY(f>0?0:Math.PI).translate(x+f*(-w/2+(n*6+(k+j)/2)*size),y+(3-r)*size,z),c)}return}for(let k=0;k<5;k++)if(row&16>>k)this.box(c,x+f*(-w/2+(n*6+k+.5)*size)*1,y+(3-r)*size,z,size*.82,size*.82,.006)}));
  }
  rod(c,a,b,r){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r,r,d.length(),6,1);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize())).translate(...A.add(B).multiplyScalar(.5).toArray());this.add(g,c);
  }
  // Number plate on the plane z: blue bands at the ends and dark characters.
  plate(y,z,f){this.box(11,0,y,z,.5,.115,.015);for(const s of[1,-1])this.box(12,s*.235,y,z+f*.008,.03,.105,.004);this.text('EM 6O4 RT',6,0,y,z+f*.0105,.0078,f,1)}
  geometry(){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('cls',new T.Float32BufferAttribute(this.c,1));g.setIndex(this.i);return g;
  }
}

// Body shell: a cross-section swept along the length, with wheel arches, window line and pillars.
function shell(m,o){
  const h=o.len/2,ra=o.r+.06,st=new Set();
  for(let i=0;i<=o.steps;i++)st.add(-h+o.len*i/o.steps);
  for(const e of[.03,.07,.13,.2])st.add(h-e).add(e-h);
  for(const w of o.wheels)for(let i=0;i<=14;i++)st.add(w-ra*Math.cos(i/14*Math.PI));
  for(const a of[...o.glass.flat(),...o.screens.flat()])st.add(a);
  for(const s of o.seams)st.add(s).add(s+.014);
  const zs=[...st].filter(z=>z>=-h&&z<=h).sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.004);
  const low=z=>{let y=o.base;for(const w of o.wheels){const d=Math.abs(z-w);if(d<ra)y=Math.max(y,o.r+Math.sqrt(ra*ra-d*d))}return y};
  const half=z=>{
    const e=clamp((Math.abs(z)-(h-o.round))/o.round,0,1),W=o.w/2*(1-o.nose*(1-Math.sqrt(1-e*e*.98))),H=o.belt(z),R=Math.max(o.roof(z)-(o.edge||0)*(1-Math.sqrt(1-e*e*.98)),H+.02);
    const g=clamp((R-H)/.32,0,1),X=lerp(W*.90,W*o.top,g),y0=low(z),r=[];
    [[0,.95],[.12,.985],[.42,1],[.8,.985],[1,.955]].forEach(([t,x])=>r.push([W*x,lerp(y0,H,t),z]));
    [.07,.88,.97].forEach(s=>r.push([lerp(W*.955,X,s),lerp(H,R,s),z]));
    [.9,.5,0].forEach(f=>r.push([X*f,R+o.crown*(1-f*f)*lerp(.6,1,g),z]));return r;
  };
  const P=zs.map(z=>{const a=half(z);return[...a,...a.slice(0,-1).reverse().map(([x,y,q])=>[-x,y,q])]}),K=P[0].length-1;
  m.grid(P,(i,k)=>{
    const z=(zs[i]+zs[i+1])/2,j=Math.min(k,K-1-k),inside=l=>l.some(([a,b])=>z>a&&z<b);
    if(j>=7)return inside(o.screens)?2:0;
    if(j===5&&inside(o.glass))return o.window||2;
    if(j===4||j===6||j===5)return inside(o.trim||[])?1:0;
    if(j===0&&o.skirt)return 1;
    return o.seams.some(s=>Math.abs(z-s-.007)<.006)?1:0;
  });
  for(const e of[0,P.length-1]){const r=P[e],n=(K>>1)+1,G=[];for(let k=0;k<n;k++){const a=r[k],b=r[K-k];G.push([a,[a[0]*.5,a[1],a[2]+(e?.012:-.012)],[b[0]*.5,b[1],b[2]+(e?.012:-.012)],b])}
    const at=m.n.length;m.grid(G,()=>0);for(let i=at;i<m.n.length;i+=3){m.n[i]*=.4;m.n[i+1]=.06;m.n[i+2]=e?1:-1}}
  const top=Math.max(...o.wheels.map(()=>o.r*2+.12));
  m.box(6,0,(o.base+top)/2,0,o.w-.5,top-o.base,o.len-.24);
  for(const z of o.wheels)for(const s of[1,-1])m.wheel(s*(o.w/2-.125),z,o.r,o.tyre||.21);
}

function car(kind){
  const m=new Mesh(),sedan=kind!=='hatch';
  if(sedan){
    shell(m,{len:4.7,w:1.86,steps:34,base:.20,r:.335,wheels:[-1.40,1.42],round:.55,nose:.20,top:.70,crown:.045,skirt:1,
      belt:curve([[-2.35,.93],[-1.9,.99],[-.2,.95],[1,.93],[1.7,.84],[2.2,.72],[2.35,.66]]),
      roof:curve([[-2.35,.96],[-1.72,1.05],[-.95,1.39],[-.25,1.455],[.3,1.42],[1.12,.97],[1.7,.87],[2.35,.69]]),
      glass:[[-1.3,-.19],[-.09,.9]],screens:[[-1.66,-.98],[.38,1.1]],trim:[[-.19,-.09]],seams:[-1.0,-.14,.86]});
    m.box(3,.62,.80,-2.32,.44,.13,.10,1);m.box(3,0,.815,-2.355,.9,.035,.03);m.box(7,.62,.70,-2.325,.36,.035,.09,1);
    m.box(1,0,.33,-2.34,1.36,.2,.07);m.plate(.62,-2.37,-1);m.box(5,.5,.27,-2.38,.14,.05,.05,1);
    m.box(4,.62,.645,2.27,.36,.09,.14,1);m.box(1,0,.52,2.35,1.0,.2,.05);m.box(1,0,.31,2.33,1.3,.14,.07);m.plate(.42,2.385,1);
    m.box(0,.98,1.0,.78,.17,.12,.09,1);m.box(1,.98,1.0,.732,.15,.10,.01,1);
    for(const z of[-.72,.14])m.box(5,.945,.80,z,.02,.028,.17,1);m.box(6,0,.70,2.36,.9,.05,.03);for(let i=0;i<4;i++)m.box(5,0,.46+i*.04,2.38,.92,.008,.01);m.box(6,.35,1.0,1.02,.5,.012,.02,1);
    // Chrome round the grille and windows, fog lamps, light strips, wipers, rear lip, aerial
    for(const y of[.445,.60])m.box(5,0,y,2.378,.96,.014,.02);for(const e of[1,-1]){m.box(5,e*.48,.52,2.375,.014,.165,.02);m.box(4,e*.60,.735,2.225,.30,.018,.10);m.box(1,e*.72,.36,2.27,.26,.13,.08);m.box(4,e*.72,.36,2.315,.075,.055,.02);m.box(7,e*1.045,1.02,.815,.05,.02,.04);
      m.rod(5,[e*.925,.965,-1.25],[e*.925,.955,.55],.007);m.box(3,e*.80,.40,-2.345,.16,.035,.03);m.box(1,e*.934,.33,0,.02,.07,1.9)}
    m.rod(6,[.10,1.0,1.10],[.62,1.24,.74],.009);m.rod(6,[-.46,1.0,1.10],[.05,1.25,.74],.009);m.rod(5,[-.42,.995,-2.27],[.42,.995,-2.27],.008);m.box(0,0,1.475,-.86,.045,.07,.16);m.box(5,0,.90,-2.345,.10,.045,.02);
    if(kind==='taxi'){m.box(6,0,1.515,-.02,.5,.03,.16);m.box(9,0,1.625,-.02,.66,.21,.13);for(const f of[1,-1])m.text('TAXI',6,0,1.625,-.02+f*.068,.0235,f);m.box(1,.935,.62,-.15,.012,.05,1.5,1)}
  }else{
    shell(m,{len:3.95,w:1.76,steps:30,base:.20,r:.315,wheels:[-1.24,1.24],round:.5,nose:.20,top:.74,crown:.045,skirt:1,
      belt:curve([[-1.98,.98],[-1.2,.99],[.2,.94],[.9,.90],[1.45,.82],[1.85,.70],[1.98,.63]]),
      roof:curve([[-1.98,1.03],[-1.86,1.12],[-1.5,1.43],[-.5,1.51],[.15,1.47],[1.0,.95],[1.98,.66]],.06),
      glass:[[-1.45,-.95],[-.88,-.17],[-.08,.78]],screens:[[-1.86,-1.52],[.24,.95]],trim:[[-.95,-.88],[-.17,-.08]],seams:[-.9,-.13,.76]});
    m.box(3,.66,.86,-1.92,.2,.26,.12,1);m.box(7,.66,.70,-1.93,.18,.05,.11,1);m.box(1,0,.34,-1.97,1.26,.22,.07);m.plate(.66,-2.0,-1);
    m.box(4,.58,.63,1.89,.28,.15,.14,1);m.box(1,0,.50,1.975,.85,.17,.05);m.box(1,0,.31,1.96,1.2,.13,.07);m.plate(.41,2.01,1);
    m.box(5,.892,.82,.0,.02,.028,.16,1);m.box(6,.12,1.17,-1.80,.44,.014,.02);for(let i=0;i<3;i++)m.box(5,0,.45+i*.045,2.004,.78,.008,.01);
    m.box(0,.93,.99,.66,.16,.12,.09,1);
    for(const e of[1,-1]){m.box(1,e*.70,.36,1.90,.24,.13,.08);m.box(4,e*.70,.36,1.945,.07,.055,.02);m.box(7,e*1.0,1.01,.70,.04,.02,.04);m.box(3,e*.74,.42,-1.965,.15,.035,.03);m.box(1,e*.884,.33,0,.02,.07,1.6);m.box(4,e*.58,.725,1.83,.26,.016,.10);m.box(5,e*.42,.50,1.99,.012,.15,.02)}
    m.rod(6,[.08,.985,.98],[.56,1.23,.58],.009);m.rod(6,[-.44,.985,.98],[.02,1.24,.58],.009);m.box(0,0,1.515,-1.62,1.2,.03,.22);m.rod(6,[0,1.52,-1.3],[0,1.78,-1.48],.006);m.box(5,0,.86,-1.995,.10,.05,.02);m.box(5,.42,.27,-1.98,.12,.045,.05);
  }
  return m.geometry();
}
function van(){
  const m=new Mesh();
  shell(m,{len:5.5,w:2.02,steps:38,base:.26,r:.35,wheels:[-1.72,1.78],round:.3,nose:.10,edge:.08,top:.88,crown:.05,skirt:1,
    belt:curve([[-2.75,1.24],[1.2,1.22],[1.9,1.12],[2.5,.96],[2.75,.78]]),
    roof:curve([[-2.75,2.32],[.6,2.36],[1.05,2.27],[1.98,1.17],[2.75,.82]],.07),
    glass:[[.42,1.62]],screens:[[1.14,1.95]],trim:[],seams:[-1.0,.32,1.5]});
  for(const s of[1,-1]){m.box(2,s*.43,1.68,-2.765,.68,.56,.02);m.box(5,s*.1,1.12,-2.78,.03,.22,.03)}
  m.box(1,0,1.3,-2.763,.014,1.9,.02);m.box(3,.90,1.22,-2.72,.12,.52,.12,1);m.box(7,.90,.91,-2.72,.12,.09,.12,1);
  m.box(1,0,.40,-2.76,1.75,.20,.12);m.plate(.78,-2.785,-1);
  m.box(4,.68,.78,2.66,.36,.20,.16,1);m.box(1,0,.66,2.75,.92,.24,.05);m.box(1,0,.38,2.72,1.5,.2,.1);m.plate(.42,2.785,1);
  m.box(5,1.02,1.08,.52,.025,.03,.18,1);m.box(5,0,1.12,-2.79,.03,.03,.03);for(let i=0;i<4;i++)m.box(5,0,.58+i*.05,2.78,.86,.01,.01);
  m.box(1,1.13,1.38,1.52,.2,.3,.1,1);for(const y of[.72])m.box(1,1.005,y,-.7,.02,.07,2.0,1);
  // Sliding door rail, roof bars, wipers, chrome grille, high brake light, steps
  for(const e of[1,-1]){m.box(1,e*1.012,1.30,-1.5,.012,.035,1.9);m.rod(5,[e*.80,2.43,-2.2],[e*.80,2.43,.4],.018);m.box(1,e*.86,.42,2.70,.24,.13,.08);m.box(4,e*.86,.42,2.745,.075,.055,.02);m.box(7,e*1.235,1.30,1.575,.02,.05,.03);m.box(5,e*.43,1.33,-2.785,.30,.012,.02);m.box(1,e*1.0,.31,.95,.05,.05,1.0)}
  for(const z of[-1.9,-.8,.2])m.rod(5,[-.80,2.44,z],[.80,2.44,z],.018);m.rod(6,[.12,1.23,1.94],[.74,1.52,1.65],.011);m.rod(6,[-.60,1.23,1.94],[.02,1.52,1.65],.011);m.box(3,0,2.27,-2.76,.42,.035,.03);m.box(5,0,.80,2.765,.94,.016,.02);m.box(5,0,.68,2.785,.12,.07,.012);
  return m.geometry();
}
function bus(){
  const m=new Mesh(),win=[];for(let z=-5.1;z<4.3;z+=1.36)win.push([z,Math.min(z+1.27,4.35)]);
  shell(m,{len:11.2,w:2.52,steps:46,base:.30,r:.48,wheels:[-2.75,2.95],round:.3,nose:.07,edge:.12,top:.95,crown:.05,skirt:1,tyre:.28,
    belt:()=>1.12,roof:()=>2.98,glass:win,window:8,screens:[],trim:[[-5.2,4.4]],seams:[-4.2,-1.4,1.0]});
  m.box(1,0,3.14,-1.6,1.7,.22,3.2);m.box(1,0,3.12,2.4,1.4,.17,1.8);
  // Rear: lit window, line number, lamps, engine grille
  m.box(1,0,2.12,-5.615,2.2,1.5,.02);m.box(8,0,1.86,-5.63,1.96,.84,.015);m.text('64',10,0,2.56,-5.635,.05,-1);
  m.box(1,0,.92,-5.62,1.5,.42,.02);for(let i=0;i<5;i++)m.box(6,0,.76+i*.08,-5.635,1.4,.03,.01);
  for(const y of[.86,1.06])m.box(3,1.0,y,-5.6,.17,.15,.07,1);m.box(7,1.0,1.26,-5.6,.17,.12,.07,1);m.box(3,.95,2.84,-5.56,.18,.06,.08,1);m.box(1,0,.42,-5.62,2.2,.2,.06);m.plate(.60,-5.64,-1);
  // Front: windscreen, destination, doors on the right-hand side
  m.box(1,0,2.0,5.615,2.24,1.72,.02);m.box(2,0,1.82,5.63,2.1,1.2,.015);m.text('64 TERMINI',10,0,2.66,5.635,.032,1);
  // Split windscreen, wipers, driver, running lights, fog lamps, side number, bumper bar, roof hatches
  m.box(1,0,1.82,5.642,.025,1.2,.01);for(const e of[1,-1]){m.rod(6,[e*.10,1.24,5.655],[e*.62,1.86,5.655],.014);m.box(4,e*.86,.86,5.60,.38,.025,.09);m.box(4,e*.88,.45,5.648,.11,.07,.01);m.box(7,e*1.09,.72,5.575,.09,.16,.09);m.rod(1,[e*1.24,2.62,5.45],[e*1.40,2.30,5.52],.022)}
  m.box(5,0,.965,5.632,1.1,.02,.012);m.box(5,0,.34,5.645,2.0,.03,.02);for(const e of[1,-1]){m.box(5,e*1.262,.60,.2,.01,.03,8.6);m.box(1,e*1.262,2.80,.2,.01,.05,10.0);for(const z of[-4.6,-1.3,1.7,4.3])m.box(7,e*1.262,1.03,z,.012,.04,.08)}
  m.box(4,.86,.72,5.58,.36,.18,.1,1);m.box(1,0,.45,5.61,2.1,.2,.07);m.plate(.62,5.635,1);m.box(1,1.38,2.1,5.5,.12,.42,.14,1);
  for(const z of[4.55,.3,-3.95]){m.box(1,-1.255,1.62,z,.02,2.3,1.16);for(const s of[1,-1])m.box(8,-1.266,1.72,z+s*.28,.012,1.9,.48)}
  return m.geometry();
}
function scooter(rider){
  const m=new Mesh(),ball=(c,x,y,z,a,b,d,tilt=0)=>m.add(new T.SphereGeometry(1,rider?14:9,rider?10:6).scale(a,b,d).rotateX(tilt).translate(x,y,z),c),rod=(c,a,b,r)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r*.9,r,d.length(),6);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());m.add(g,c)};
  for(const z of[-.60,.64])for(const s of[.004,-.004])m.wheel(s,z,.235,.10);
  ball(0,.13,.50,-.50,.13,.21,.40);ball(0,-.13,.50,-.50,.13,.21,.40);m.box(0,0,.52,-.48,.22,.34,.62);ball(6,0,.78,-.34,.15,.065,.40);
  m.box(0,0,.27,.10,.32,.05,.56);m.add(new T.BoxGeometry(.40,.62,.035).rotateX(-.22).translate(0,.60,.44),0);ball(0,0,.42,.64,.075,.11,.24);
  rod(5,[0,.30,.64],[0,1.0,.40],.03);m.box(0,0,1.02,.40,.20,.15,.17);rod(6,[-.33,1.03,.36],[.33,1.03,.36],.02);ball(4,0,1.03,.485,.065,.065,.03);
  ball(3,0,.62,-.90,.06,.045,.03);m.box(11,0,.46,-.93,.16,.13,.012);for(const s of[1,-1]){rod(5,[s*.25,1.03,.36],[s*.33,1.24,.34],.007);ball(1,s*.34,1.27,.34,.055,.04,.012)}
  if(rider){
    ball(6,0,1.13,-.22,.20,.34,.15,.12);ball(6,0,.88,-.26,.19,.13,.19);ball(0,0,1.60,-.15,.135,.15,.155);ball(2,0,1.59,-.055,.105,.075,.07);
    for(const s of[1,-1]){rod(6,[s*.10,.86,-.2],[s*.15,.80,.18],.075);rod(6,[s*.15,.80,.18],[s*.12,.32,.14],.055);rod(6,[s*.19,1.34,-.17],[s*.27,1.12,.08],.05);rod(6,[s*.27,1.12,.08],[s*.28,1.04,.33],.04)}
  }
  return m.geometry();
}
export function taxiSign(){const m=new Mesh();m.box(6,0,-.03,0,.4,.05,.14);m.box(9,0,.075,0,.60,.19,.13);for(const f of[1,-1])m.text('TAXI',6,0,.075,f*.068,.0215,f);return m.geometry()}
// hl: half length, hw: half width, used for spacing and contact.
export const KINDS={
  vespa:{hl:.9,hw:.36,make:()=>scooter(false),max:80},rider:{hl:.95,hw:.36,make:()=>scooter(true),max:6},
  sport:{hl:2.1,hw:.98},
  sedan:{hl:2.35,hw:.93,make:()=>car('sedan'),max:34},taxi:{hl:2.35,hw:.93,make:()=>car('taxi'),max:20},
  hatch:{hl:1.98,hw:.88,make:()=>car('hatch'),max:34},van:{hl:2.75,hw:1.01,make:van,max:22},bus:{hl:5.6,hw:1.26,make:bus,max:6}
};
