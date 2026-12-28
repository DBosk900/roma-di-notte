// The driver's cabin: dashboard, instruments, steering wheel, pillars. Drawn over the finished picture,
// so rain on the windscreen and speed blur stay outside. Car space here: -z is ahead, the driver sits on the left.
import * as T from 'three';
import {Mesh} from './vehicles.js';
import {COMMON} from './shaders.js';
// cls: 0 leather, 1 satin metal, 2 paint, 3 instruments, 4 screen, 5 gloss black, 6 mirror
export const CAB={
vs:`attribute float cls;varying vec3 vP,vN,vL;varying vec2 vU;varying float vK;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vL=position;vU=uv;vK=cls;gl_Position=projectionMatrix*viewMatrix*p;}`,
fs:COMMON+`
uniform sampler2D uFace,uNav;uniform vec4 uDash,uCol;varying vec3 vP,vN,vL;varying vec2 vU;varying float vK; // uDash: speed 0..1, revs 0..1, indicator -1..1, brake
float dial(vec2 p,float v){ // a needle with a glowing tip
  float a=radians(225.-270.*v);vec2 d=vec2(cos(a),sin(a));float l=dot(p,d),s=abs(dot(p,vec2(-d.y,d.x)));
  return smoothstep(.030,.012,s+.012*l)*step(-.06,l)*step(l,.80);}
void main(){
  float k=floor(vK+.5);vec3 n=unit(vN),V=unit(vP-cameraPosition);if(dot(n,V)>0.)n=-n;
  float dry=tunnel(vP.z-uS);
  vec3 li=lampLight(vP,n)*.55+LAMP*(.045+.10*dry)+vec3(.012,.016,.026)+uAmb*(.55+.4*n.y);
  float g=texture2D(uN,vL.xz*3.1+vL.y*2.3).g;
  vec3 alb=k<.5?vec3(.030,.028,.028)*(.75+.5*g):k<1.5?vec3(.24):k<2.5?uCol.rgb*.8:k<5.5?vec3(.006):vec3(.02);
  float c=max(-dot(V,n),0.),f=spow(1.-c,4.);
  vec3 r=reflect(V,n),col=alb*li+min(env(vP+vec3(0.,1.,0.),r),vec3(.7))*(k<.5?.012+.05*f:k<1.5?.30:k<2.5?.06+.3*f:k<5.5?.05+.4*f:.5);
  // The instruments light the wheel and the lap a little.
  vec3 q=vL-vec3(-.36,.79,-.56);col+=alb*vec3(1.,.72,.42)*.05/(.02+dot(q,q));
  if(k==3.){
    vec3 t=texture2D(uFace,vU).rgb;vec2 p=(vU-.5)*vec2(4.6,2.);vec3 w=vec3(1.,.86,.66);
    col=w*t.r*1.1+vec3(.02,.022,.026)*(1.-smoothstep(.85,.9,min(length(p-vec2(-1.22,0.)),length(p-vec2(1.22,0.)))));
    float red=dial(p-vec2(-1.22,0.),uDash.x)+dial(p-vec2(1.22,0.),uDash.y);
    col=mix(col,vec3(1.,.10,.03)*2.2,min(red,1.));
    float bl=step(.5,fract(uT*1.5));col+=vec3(.08,1.,.25)*(t.g*step(.5,-uDash.z)+t.b*step(.5,uDash.z))*bl*1.6;
  }
  if(k==4.)col=texture2D(uNav,vU).rgb*.75+vec3(.004);
  col=ok(col.r+col.g+col.b)>0.?col:vec3(0.);col*=1.38;
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(clamp(col,.00001,1.),vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),.35);
  gl_FragColor=vec4(col,1.);
}`};
function rod(m,c,a,b,r,r2=r,flat=1){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r2,r,d.length(),14).scale(1,1,flat);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize())).translate(...A.add(B).multiplyScalar(.5).toArray());m.add(g,c);
}
const plane=(w,h,cls,x,y,z,tilt)=>{const g=new T.PlaneGeometry(w,h).rotateX(tilt).translate(x,y,z);g.setAttribute('cls',new T.Float32BufferAttribute([cls,cls,cls,cls],1));return g};
function face(){ // red: scales and figures, green and blue: indicator arrows
  const c=document.createElement('canvas');c.width=1178;c.height=512;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,1178,512);
  const dial=(cx,n,step,name,red)=>{
    g.strokeStyle=g.fillStyle='#f00';g.textAlign='center';g.textBaseline='middle';g.lineWidth=5;g.beginPath();g.arc(cx,256,232,0,7);g.stroke();
    for(let i=0;i<=n*4;i++){const a=(225-270*i/(n*4))*Math.PI/180,k=i%4===0,p=(r)=>[cx+Math.cos(a)*r,256-Math.sin(a)*r];g.lineWidth=k?8:3;g.beginPath();g.moveTo(...p(218));g.lineTo(...p(k?184:200));g.stroke();
      if(k){g.font='600 38px "Strada Notte","Arial Narrow",sans-serif';g.fillText(i/4*step,...p(150))}}
    g.font='500 26px "Strada Notte","Arial Narrow",sans-serif';g.fillText(name,cx,356)};
  dial(277,10,20,'km/h');dial(901,8,1,'x1000 giri');
  for(const[s,col]of[[-1,'#0f0'],[1,'#00f']]){const x=589+s*30;g.fillStyle=col;g.beginPath();g.moveTo(x+s*42,96);g.lineTo(x,60);g.lineTo(x,82);g.lineTo(x-s*16,82);g.lineTo(x-s*16,110);g.lineTo(x,110);g.lineTo(x,132);g.fill()}
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
export function cabin(U,uCol){
  const cv=document.createElement('canvas');cv.width=512;cv.height=288;const g=cv.getContext('2d'),nav=new T.CanvasTexture(cv),dash={value:new T.Vector4()};
  const m=new T.ShaderMaterial({vertexShader:CAB.vs,fragmentShader:CAB.fs,side:T.DoubleSide,uniforms:{...U,uCol,uDash:dash,uFace:{value:face()},uNav:{value:nav}}});
  const root=new T.Group(),mesh=(g,p=root)=>{const o=new T.Mesh(g,m);o.frustumCulled=false;p.add(o);return o};
  const b=new Mesh(),xs=Array.from({length:33},(_,i)=>-.86+i*.05375);
  // Dashboard, swept across the car, with a hood raised over the instruments
  const prof=[[-1.35,.86],[-1.05,.905],[-.80,.905],[-.66,.90],[-.60,.885],[-.575,.86],[-.575,.80],[-.60,.72],[-.55,.66],[-.47,.62],[-.45,.55],[-.52,.30]];
  b.grid(xs.map(x=>{const u=Math.min(Math.abs(x+.36)/.235,1),h=.045*Math.pow(1-u*u,.6),e=Math.abs(x)*.05;return prof.map(([z,y],j)=>{const o=j>1&&j<6?h*[0,0,.6,1,1,.95][j]:0,cut=0;return[x,y+o,z+e+(j===4||j===5?h*1.6:0)+cut]})}),(i,k)=>k===7?5:0);
  b.box(2,.28,.70,-.545,.95,.012,.012);b.box(1,-.36,.655,-.50,.50,.006,.02);
  // Air vents, centre screen, console
  for(const x of[-.72,-.04,.10,.72]){b.box(1,x,.80,-.572,.105,.062,.02);b.box(5,x,.80,-.566,.093,.05,.02);for(let i=-1;i<2;i++)b.box(0,x,.80+i*.014,-.555,.088,.004,.012)}
  b.box(5,.02,.925,-.565,.27,.165,.022);b.box(0,.06,.45,-.15,.24,.30,1.0);b.box(1,.06,.605,-.22,.05,.02,.07);b.box(0,.06,.65,-.22,.035,.09,.04);
  for(const x of[-.02,.03,.08])b.add(new T.CylinderGeometry(.018,.02,.02,16).rotateX(Math.PI/2).translate(x,.655,-.50),1);
  // Pillars, roof edge, doors, visors, mirror
  for(const s of[1,-1]){rod(b,0,[s*.83,.86,-1.12],[s*.60,1.42,-.20],.045,.040,.6);rod(b,0,[s*.60,1.42,-.20],[s*.60,1.44,.7],.045);b.box(0,s*.86,.62,-.1,.10,.52,1.7);b.box(1,s*.80,.74,-.25,.02,.012,.6);b.box(0,s*.80,.88,-.1,.06,.03,1.7);b.box(5,s*1.0,.96,-.72,.20,.13,.05);b.box(6,s*1.0,.96,-.69,.18,.11,.01)}
  rod(b,0,[-.62,1.43,-.20],[.62,1.43,-.20],.04);b.box(0,0,1.47,.3,1.25,.04,1.0);for(const s of[1,-1])b.box(0,s*.32,1.425,-.13,.44,.014,.16);
  b.box(5,.0,1.345,-.36,.25,.075,.03);b.box(6,.0,1.345,-.343,.235,.062,.004);rod(b,5,[0,1.38,-.36],[0,1.43,-.25],.008);
  mesh(b.geometry());mesh(plane(.46,.20,3,-.36,.815,-.520,-.22));mesh(plane(.245,.138,4,.02,.925,-.5525,0));
  // Steering wheel and column
  const col=new T.Group(),w=new Mesh(),R=.182;col.position.set(-.36,.785,-.235);col.rotation.x=-.42;
  w.add(new T.TorusGeometry(R,.0165,14,64).scale(1,.96,1),0);w.add(new T.CylinderGeometry(.052,.060,.045,28).rotateX(Math.PI/2),0);w.add(new T.TorusGeometry(.050,.003,8,32).translate(0,0,.024),1);w.box(2,0,0,.026,.03,.016,.004);
  for(const[a,c]of[[0,1],[Math.PI,1],[-Math.PI/2,1]]){const p=(r,e)=>[Math.cos(a)*r,Math.sin(a)*r,-.012*e];rod(w,0,p(.04,0),p(R,1),.019,.013,.45);rod(w,c,p(.07,-1),p(R-.03,-.6),.006,.004)}
  w.box(2,0,R*.96,0,.018,.034,.034);
  mesh(w.geometry(),col);root.add(col);const s=new Mesh();rod(s,0,[-.36,.785,-.25],[-.36,.66,-.55],.045,.055);for(const e of[1,-1])rod(s,0,[-.36+e*.03,.76,-.29],[-.36+e*.17,.80,-.30],.009,.012);mesh(s.geometry());
  let shown='';
  return{root,wheel:a=>{col.children[0].rotation.z=a},dash:dash.value,screen(a,t,u){ // arrow, headline, small line
    const k=a+t+u;if(k===shown)return;shown=k;g.fillStyle='#0a1119';g.fillRect(0,0,512,288);g.fillStyle='#ffc24d';g.textAlign='center';g.font='600 120px sans-serif';g.fillText(a,256,122);
    g.fillStyle='#f3f1ea';let z=54;do g.font=`600 ${z}px "Strada Notte","Arial Narrow",sans-serif`;while(g.measureText(t).width>480&&(z-=2)>20);g.fillText(t,256,196);g.font='500 38px "Strada Notte","Arial Narrow",sans-serif';g.fillStyle='#b9c3cf';g.fillText(u,256,250);nav.needsUpdate=true}};
}
