// Roman landmarks and pines, built in code. Every monument is one geometry with
// uv (metres along the wall, or arch number for the Colosseum) and kind:
// 0 travertine, 1 Colosseum arcade, 2 lead dome, 3 carved column, 4 dark opening, 5 brick ruin, 6 lit lantern.
import * as T from 'three';

class Build{
  constructor(){this.p=[];this.n=[];this.u=[];this.k=[];this.i=[]}
  add(g,kind,x=0,y=0,z=0){
    const o=this.k.length,q=g.attributes.position,n=g.attributes.normal;
    for(let i=0;i<q.count;i++){const a=q.getX(i),b=q.getY(i),c=q.getZ(i);this.p.push(a+x,b+y,c+z);this.n.push(n.getX(i),n.getY(i),n.getZ(i));this.u.push(Math.abs(n.getX(i))>.5?c+z:a+x,b+y);this.k.push(kind)}
    if(g.index)for(const i of g.index.array)this.i.push(i+o);else for(let i=0;i<q.count;i++)this.i.push(i+o);return this;
  }
  box(kind,x,y,z,w,h,d){return this.add(new T.BoxGeometry(w,h,d),kind,x,y+h/2,z)}
  quad(kind,P,N,U){const o=this.k.length;P.forEach((p,i)=>{this.p.push(...p);this.n.push(...N[i]);this.u.push(...U[i]);this.k.push(kind)});this.i.push(o,o+1,o+2,o,o+2,o+3)}
  lathe(kind,pts,x,y,z,seg=40){return this.add(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),seg),kind,x,y,z)}
  column(x,y,z,h,r,kind=0,broken){
    this.box(kind,x,y,z,r*2.7,r*.5,r*2.7);
    this.lathe(kind,[[r*1.25,r*.5],[r*1.05,r*.9],[r,r*1.1],[r*.98,h*.35],[r*.84,h*(broken?1:.88)],...(broken?[[0,h*.97]]:[[r*.95,h*.9],[r*1.35,h*.975]])],x,y,z,16);
    if(!broken)this.box(kind,x,y+h*.965,z,r*2.7,h*.035,r*2.7);
  }
  pediment(kind,x,y,z,w,h,d,alongX){ // gable facing +z, or +x when alongX is false
    const s=new T.Shape([new T.Vector2(-w/2,0),new T.Vector2(w/2,0),new T.Vector2(0,h)]),g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});
    g.translate(0,0,-d/2);if(!alongX)g.rotateY(Math.PI/2);return this.add(g,kind,x,y,z);
  }
  // Drum with columns and windows, ribbed dome, lantern and cross.
  dome(x,y,z,r){
    const dh=r*.95;this.lathe(0,[[r*1.12,0],[r*1.12,r*.12],[r*.98,r*.14],[r*.98,dh*.86],[r*1.14,dh*.9],[r*1.14,dh],[r*1.02,dh*1.02],[r*1.02,dh*1.2],[r*1.05,dh*1.24]],x,y,z,48);
    for(let i=0;i<16;i++){const a=(i+.5)/16*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
      for(const e of[-.05,.05]){const q=a+e;this.lathe(0,[[r*.035,r*.14],[r*.03,dh*.86]],x+Math.cos(q)*r*1.07,y,z+Math.sin(q)*r*1.07,8)}
      const w=i/16*Math.PI*2,g=new T.PlaneGeometry(r*.17,dh*.46).rotateY(Math.PI/2-w);this.add(g,4,x+Math.cos(w)*r*.99,y+dh*.52,z+Math.sin(w)*r*.99)}
    const prof=[];for(let i=0;i<=16;i++){const t=i/16*1.43;prof.push([r*1.0*Math.cos(t),dh*1.22+r*1.22*Math.sin(t)])}this.lathe(2,prof,x,y,z,48);
    for(let i=0;i<16;i++){const a=(i+.5)/16*Math.PI*2;for(let k=0;k<15;k++){const[p,h]=prof[k],[p2,h2]=prof[k+1],w=r*.028*(1-k/22),c=Math.cos(a),s=Math.sin(a),e=1.02,P=[[p*e,h,w],[p*e,h,-w],[p2*e,h2,-w],[p2*e,h2,w]].map(([R,Y,W])=>[x+R*c-W*s,y+Y,z+R*s+W*c]);this.quad(0,P,Array(4).fill([c*.8,.6,s*.8]),Array(4).fill([a*r,h]))}}
    const t=dh*1.22+r*1.2;this.lathe(0,[[r*.24,t-.02*r],[r*.24,t+r*.05],[r*.14,t+r*.06],[r*.14,t+r*.38],[r*.2,t+r*.4],[r*.19,t+r*.44]],x,y,z,16);
    this.lathe(6,[[r*.145,t+r*.1],[r*.145,t+r*.34]],x,y,z,16);this.lathe(2,[[r*.17,t+r*.44],[r*.06,t+r*.6],[r*.03,t+r*.74],[0,t+r*.76]],x,y,z,12);
    this.box(0,x,y+t+r*.74,z,r*.025,r*.24,r*.025);this.box(0,x,y+t+r*.87,z,r*.13,r*.025,r*.025);return this;
  }
  geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('kind',new T.Float32BufferAttribute(this.k,1));g.setIndex(this.i);return g}
}

export const ARCHES=64,TIER=7.6;
export function colosseum(){
  const m=new Build(),B=40,A=47,at=(t,k)=>[B*k*Math.cos(t),A*k*Math.sin(t)],nor=t=>{const x=Math.cos(t)/B,z=Math.sin(t)/A,l=Math.hypot(x,z);return[x/l,0,z/l]};
  const ring=(k,h,kind)=>{const S=ARCHES*4;for(let i=0;i<S;i++){
    const a=i/S*Math.PI*2-Math.PI,b=(i+1)/S*Math.PI*2-Math.PI,ha=h(a),hb=h(b);if(ha<.1&&hb<.1)continue;
    const[p,q]=at(a,k),[r,s]=at(b,k),n=nor(a),o=nor(b),[p2,q2]=at(a,k-.07),[r2,s2]=at(b,k-.07),neg=v=>v.map(x=>-x),up=[0,1,0],u=i/4,u2=(i+1)/4;
    m.quad(kind,[[p,0,q],[r,0,s],[r,hb,s],[p,ha,q]],[n,o,o,n],[[u,0],[u2,0],[u2,hb],[u,ha]]);
    m.quad(5,[[p2,0,q2],[r2,0,s2],[r2,hb,s2],[p2,ha,q2]],[neg(n),neg(o),neg(o),neg(n)],[[u*4.3,0],[u2*4.3,0],[u2*4.3,hb],[u*4.3,ha]]);
    m.quad(5,[[p,ha,q],[r,hb,s],[r2,hb,s2],[p2,ha,q2]],[up,up,up,up],[[p,q],[r,s],[r2,s2],[p2,q2]]);
  }};
  // The tall outer wall survives on the side facing the road; elsewhere the lower inner ring shows.
  const D=Math.PI/180;
  ring(1,t=>{const d=t/D;if(d>=-125&&d<=48)return 33.5;if(d>48&&d<66)return 33.5-(d-48)/18*18.3;if(d<-125&&d>-138)return 33.5-(-125-d)/13*18.3;return 0},1);
  ring(.86,t=>17.6+Math.sin(t*9)*.7+Math.sin(t*23+1)*.5,1);
  ring(.62,t=>10+Math.sin(t*13)*1.1+Math.sin(t*31)*.6,5);
  return m.geometry();
}
export function forum(){ // temple front with a broken flank, podium, Trajan-like column, scattered drums
  const m=new Build();
  m.box(5,18,0,0,17,2.4,24);for(let i=0;i<6;i++)m.box(0,9-i*.42,0,0,.44,2.2-i*.37,17);
  for(let i=0;i<6;i++)m.column(11,2.4,-9+i*3.6,11,.72);
  m.box(0,11,13.4,0,2.1,1.5,20.4);m.box(0,11,14.9,0,2.6,.35,21);m.pediment(0,11,15.2,0,21,3.6,1.8,false);
  [[14.6,11],[18.2,11],[21.8,6.4],[25.4,3.1]].forEach(([x,h])=>m.column(x,2.4,-9,h,.72,0,h<11));
  [[14.6,11],[18.2,4.4],[21.8,8.2]].forEach(([x,h])=>m.column(x,2.4,9,h,.72,0,h<11));
  m.box(0,14.6,13.4,-9,8.8,1.4,2);
  m.box(0,8,0,-36,5.4,5.2,5.4);m.box(0,8,5.2,-36,6,.5,6);m.lathe(3,[[1.95,0],[1.85,.8],[1.78,22],[1.9,22.6]],8,5.7,-36,32);m.box(0,8,28.3,-36,4.6,.9,4.6);m.lathe(0,[[.9,0],[.8,1.6],[.35,2],[.42,3.6],[.2,4.6],[0,4.9]],8,29.2,-36,12);
  [[6,30,4.2],[10,33,7.5],[14,36,2.6],[10,39.5,8.8],[6,42,3.4]].forEach(([x,z,h])=>m.column(x,.3,z,h,.55,0,true));
  for(let i=0;i<9;i++){const g=new T.CylinderGeometry(.6,.62,1.1+i%3*.5,14).rotateZ(Math.PI/2).rotateY(i*1.3);m.add(g,0,4.5+i*7.7%13,.6,20+i*4.9%26)}
  m.box(5,30,0,20,2,9,30);m.box(5,29,0,36,2,5.5,14);m.box(4,28.96,0,18,.1,5,3.4);m.box(4,28.96,0,27,.1,5,3.4);
  return m.geometry();
}
export function church(){ // facade toward +x (the road), dome behind, obelisk in the square
  const m=new Build();
  m.box(0,-14,0,0,30,17,24);m.box(0,2,0,0,2.4,17,27);m.box(0,2.2,16.6,0,3.2,1.3,28.4);m.box(0,2,17.9,0,2,9,15);m.box(0,2.2,26.6,0,3,1,16.6);m.pediment(0,2.2,27.6,0,16.6,3.4,2.2,false);
  for(const z of[-12,-7.6,-3.6,3.6,7.6,12])m.column(3.8,.8,z,15.6,.72);for(const z of[-6.2,-2.9,2.9,6.2])m.column(3.5,18,z,8.5,.5);
  m.box(0,3.6,0,0,4,.8,28);m.box(0,5.4,0,0,1.6,.4,28.6);
  m.box(4,3.22,.9,0,.06,7.6,3.6);for(const z of[-9.7,9.7])m.box(4,3.22,.9,z,.06,5,2.2);m.box(6,3.06,19.6,0,.06,4.8,2.6);for(const z of[-9.7,9.7])m.box(4,3.22,9.4,z,.06,3.2,1.8);
  m.dome(-15,17,0,8.6);
  m.box(0,28,0,0,6,.5,6);m.box(0,28,.5,0,4.4,.5,4.4);m.box(0,28,1,0,3,3.4,3);m.box(0,28,4.4,0,3.5,.4,3.5);
  m.add(new T.CylinderGeometry(.85,1.35,16,4).rotateY(Math.PI/4).toNonIndexed(),3,28,12.8,0);m.add(new T.ConeGeometry(.86,1.7,4).rotateY(Math.PI/4).toNonIndexed(),0,28,21.6,0);m.box(0,28,22.3,0,.12,1.5,.12);m.box(0,28,23.1,0,.12,.12,.8);
  return m.geometry();
}
export function basilica(){ // the great dome that closes the avenue, facing +z
  const m=new Build();
  m.box(0,0,0,-14,116,40,26);m.box(0,0,38,-.4,118,2.2,3);m.box(0,0,40,-1.4,116,9,3);m.box(0,0,48.6,-.6,118,1.4,3.6);
  for(const x of[-50,-40,-27,-15,-7.5,7.5,15,27,40,50])m.lathe(0,[[1.9,0],[1.55,1.6],[1.45,30],[2.1,33],[2.1,38]],x,0,1.1,16);
  m.pediment(0,0,40,1.4,34,7,3,true);
  for(const x of[-45,-33.5,-21,0,21,33.5,45]){m.box(4,x,1,-.94,x?5.4:7,x?11:15,.12);m.box(6,x,21,-.94,4.2,8.4,.12);m.box(4,x,42,.16,3,3.6,.12)}
  for(let i=0;i<13;i++)m.lathe(0,[[.9,0],[.75,2.6],[1,3.4],[.4,4.6],[.45,5.4],[0,5.9]],-54+i*9,50,-.4,8);
  m.dome(0,44,-52,23);for(const s of[-1,1])m.dome(s*34,40,-34,8);
  return m.geometry();
}
export function castle(){ // Castel Sant'Angelo: square base, great drum, crenellations, angel on top
  const m=new Build();m.box(5,0,0,0,66,10,66);m.box(0,0,10,0,67,.7,67);
  for(const x of[-31,31])for(const z of[-31,31]){m.lathe(5,[[6.6,0],[6.3,11.5],[7,12],[7,13.4]],x,0,z,20);for(let i=0;i<10;i++){const a=i/10*6.283;m.box(5,x+Math.cos(a)*6.6,13.4,z+Math.sin(a)*6.6,1.5,1.4,1.5)}}
  m.lathe(5,[[29,10],[28.4,12],[28,27],[28.9,28],[29.4,29.6],[29.4,31]],0,0,0,72);m.lathe(0,[[29,14],[28.7,14.6]],0,0,0,72);
  for(let i=0;i<44;i++){const a=i/44*6.283;m.add(new T.BoxGeometry(1.1,1.9,2.3).rotateY(-a),5,Math.cos(a)*28.8,31.8,Math.sin(a)*28.8)}
  for(let i=0;i<30;i++){const a=(i+.5)/30*6.283;m.add(new T.PlaneGeometry(1.1,2).rotateY(Math.PI/2-a),i%3?4:6,Math.cos(a)*28.45,22.5,Math.sin(a)*28.45)}
  m.box(0,0,31,0,26,9,22);m.box(0,0,40,0,27.4,.8,23.4);for(let i=-3;i<4;i++)m.box(i%2?6:4,i*3.4,33.5,11.02,1.3,3.2,.08);
  m.box(5,0,40.8,0,11,6.5,10);m.box(0,0,47.3,0,12,.7,11);statue(m,0,48,0,1.9,true);return m.geometry();
}
function statue(m,x,y,z,k=1,wings){
  m.box(0,x,y,z,1.3*k,.4*k,1.3*k);m.lathe(0,[[.42,.4],[.5,.6],[.34,1.5],[.4,2.2],[.3,2.6],[.12,2.75],[.17,2.95],[.13,3.2],[0,3.28]].map(p=>p.map(v=>v*k)),x,y,z,14);
  if(wings)for(const s of[1,-1])m.add(new T.SphereGeometry(1,10,8).scale(.12*k,.85*k,.4*k).rotateZ(s*.5).translate(s*.62*k,2.35*k,-.25*k),0,x,y,z);
}
export function bridge(){ // parapets of the river crossing with angels on pedestals, embankment walls
  const m=new Build(),H=52;
  for(const s of[1,-1]){
    m.box(0,s*13,0,0,.5,.3,H*2);m.box(0,s*13,.98,0,.6,.18,H*2);
    for(let z=-H+.5;z<H;z+=.62)m.lathe(0,[[.09,.3],[.14,.5],[.06,.8],[.1,.98]],s*13,0,z,6);
    for(let i=0;i<8;i++){const z=-H+4+i*13.7;m.box(0,s*13,0,z,1.7,2.3,1.7);m.box(0,s*13,2.3,z,2,.25,2);statue(m,s*13,2.5,z,1,true)}
    for(const e of[-H,H])m.box(0,s*77,0,e,127,1.1,.8);
  }
  return m.geometry();
}
export function tunnelHill(len){ // vaulted road tunnel under a planted hill
  const m=new Build(),h=len/2,N=28,arc=i=>{const a=i/N*Math.PI;return[-12.5*Math.cos(a),10.8*Math.pow(Math.sin(a),.8)]};
  const H=h+1.45;for(let j=0;j<20;j++)for(let i=0;i<N;i++){const[a,b]=arc(i),[c,d]=arc(i+1),z=-H+j*H/10,q=z+H/10,n=(x,y)=>{const l=Math.hypot(x/156,y/117)||1;return[-x/156/l,-y/117/l,0]};
    m.quad(7,[[a,b,z],[c,d,z],[c,d,q],[a,b,q]],[n(a,b),n(c,d),n(c,d),n(a,b)],[[a,b],[c,d],[c,d],[a,b]])}
  const s=new T.Shape([[-34,0],[34,0],[34,14],[-34,14]].map(p=>new T.Vector2(...p))),o=new T.Path(Array.from({length:N+1},(_,i)=>new T.Vector2(...arc(i).map(v=>v*1.03))));s.holes.push(o);
  for(const e of[1,-1]){m.add(new T.ExtrudeGeometry(s,{depth:2.4,bevelEnabled:false}),0,0,0,e>0?h-1.2:-h-1.2);m.box(0,0,14,e*h,69,.8,3.4);
    for(let i=0;i<N;i++){const[a,b]=arc(i),[c,d]=arc(i+1),k=1.09;m.quad(0,[[a,b,e*(h+1.5)],[c,d,e*(h+1.5)],[c*k,d*k,e*(h+1.5)],[a*k,b*k,e*(h+1.5)]],Array(4).fill([0,0,e]),[[a,b],[c,d],[c,d],[a,b]])}
    for(const x of[-17,17])m.box(0,x,0,e*(h+1.4),2.2,14,1.2);statue(m,-17,14.8,e*h,1.3,true);statue(m,17,14.8,e*h,1.3,true)}
  for(let z=-h+10;z<h;z+=14)for(const x of[-6.4,6.4])m.box(6,x,8.72,z,.35,.12,2.6);
  const g=new T.SphereGeometry(1,40,16,0,6.2832,0,1.5708).scale(58,17,h-2);m.add(g,8,0,12.6,0);
  for(const x of[-34,34])m.box(5,x,0,0,1.2,14,len);return m.geometry();
}
export function vittoriano(){ // white marble monument with a long colonnade, facing +z
  const m=new Build();
  for(let i=0;i<12;i++)m.box(0,0,i*.55,26-i*1.1,30-i*.5,.56,1.4);m.box(0,0,0,4,84,7,22);m.box(0,0,7,4,85,.6,23);
  m.box(0,0,7,-3,80,9,12);m.box(0,0,16,-3,81,.8,13);
  for(const s of[1,-1]){m.box(0,s*34,16.8,-3,12,13.6,12);m.box(0,s*34,30.4,-3,13,1,13);m.pediment(0,s*34,31.4,2.6,12.6,2.6,1.4,true);m.box(4,s*34,17.6,3.02,4,8,.08);for(const x of[-4.6,-2.9,2.9,4.6])m.column(s*34+x,16.8,3.9,13,.55);
    m.box(0,s*34,31.4,-4,7,1.6,6);for(const x of[-2,-.7,.7,2])m.add(new T.SphereGeometry(1,10,8).scale(.45,.9,1.5),0,s*34+x,34.4,-2.6);m.add(new T.SphereGeometry(1,10,8).scale(1.2,1,1.2),0,s*34,34.4,-5);statue(m,s*34,34.6,-5,1.3,true)}
  for(let i=0;i<16;i++){const x=-26.2+i*3.5;m.column(x,16.8,1.2-Math.cos(x/28*1.4)*2.6,12.4,.68)}
  m.box(0,0,16.8,-7,56,13,3);m.box(0,0,29.2,-3,58,2.6,9.6);m.box(0,0,31.8,-3,59,.7,10.4);for(let i=0;i<16;i++)statue(m,-26.2+i*3.5,32.4,1,.62);
  for(let i=0;i<15;i++)m.box(4,-24.5+i*3.5,17.4,-5.44,1.5,6.4,.08);
  m.box(0,0,7,11,9,6,9);m.box(0,0,13,11,6,4.4,6.4);m.add(new T.SphereGeometry(1,14,10).scale(1,1.25,2.5),0,0,20.4,11);for(const x of[-.6,.6])for(const z of[-1.6,1.6])m.box(0,x,17.4,11+z,.45,2.6,.5);m.add(new T.SphereGeometry(1,10,8).scale(.55,1.3,.7).rotateX(.5),0,0,22.3,13.3);m.lathe(0,[[.55,0],[.7,1],[.5,1.9],[.25,2.1],[.33,2.5],[0,2.9]],0,21.2,10.6,12);
  for(const s of[1,-1]){statue(m,s*17,7.6,14,1.7,true);statue(m,s*30,7.6,13,1.5)}
  return m.geometry();
}
const blob=(r,s,seed)=>{const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.10*Math.sin(x*7+seed)*Math.sin(z*8+seed*2)+.07*Math.sin(y*13+x*11+seed);p.setXYZ(i,x*k*r,Math.max(y,-.35)*k*r*s,z*k*r)}g.computeVertexNormals();return g};
export function pine(){ // Pinus pinea: bare trunk, flat umbrella crown
  const t=[[new T.CylinderGeometry(.17,.30,8.4,9).translate(0,4.2,0),0]];
  for(let i=0;i<6;i++){const a=i*1.05,g=new T.CylinderGeometry(.05,.11,3.6,5).translate(0,1.8,0).rotateZ(-.85).rotateY(a).translate(0,8,0);t.push([g,0])}
  const c=[[0,10.9,0,3],[2.3,10.5,.6,2.2],[-2.2,10.4,-.5,2.3],[.5,10.4,2.4,2.1],[-.6,10.5,-2.4,2.2],[1.6,10.7,-1.9,1.9],[-1.7,10.6,1.9,1.9]].map(([x,y,z,r],i)=>[blob(r,.42,i*2.1).translate(x,y,z),0]);
  return{trunk:t,crown:c};
}
export function roof(){ // hipped tile roof on a unit footprint, height 1
  const g=new T.BufferGeometry(),a=[-.5,0,.5],b=[.5,0,.5],c=[.5,0,-.5],d=[-.5,0,-.5],e=[0,1,.24],f=[0,1,-.24];
  g.setAttribute('position',new T.Float32BufferAttribute([a,b,e, b,c,f,b,f,e, c,d,f, d,a,e,d,e,f].flat(),3));g.computeVertexNormals();return g.setIndex([...Array(18).keys()]);
}
