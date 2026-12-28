// The avenue as numbers, shared by scene, shaders and game. Places are measured by w, which runs
// from 0 to L and falls as you drive. The player is at w = -s.
export const L=1792;
export const RIVER=[1000,1104],TUNNEL=[1280,1400];
// Openings in the rows of buildings. z and x say where the camera turns its head.
export const SIGHTS=[{side:-1,from:128,to:340,z:182,x:-60,back:136},{side:1,from:404,to:514,z:462,x:22,back:62},{side:-1,from:600,to:738,z:634,x:-30,back:88},
  {side:-1,from:900,to:1104,z:946,x:-54,back:0},{side:1,from:1000,to:1104,z:0,x:0,back:0},{side:-1,from:1516,to:1700,z:1590,x:-40,back:108}];
// Traffic lights stand at zebra crossings, which come every 112 m. A side street follows some of them.
export const CROSS=[112,560,784,1232,1456],LIGHTS=[112,336,560,784,896,1232,1456,1680],STOPS=[40,470,830,1180,1640];
export const CYCLE=25,GREEN=14,AMBER=16.5;
// Side streets run D metres to a twin of the avenue. Halfway along, the car is moved to the side street
// of another crossing. Within 24 m of its middle every crossing is the same, also when turned by half a circle,
// so nothing in sight changes at that moment. Lamps, lights, passers-by and corner houses all keep to this.
export const D=166.4,MID=D/2,SIDE=21,LAND={1456:'Galleria',1232:'Castel Sant’Angelo',784:'Chiesa dell’Obelisco',560:'Foro Romano',112:'Vittoriano'};
export const leads=(c,dir)=>CROSS[(CROSS.indexOf(c)+(dir>0?2:3))%CROSS.length];
// Turning the picture round swaps a crossing with its partner. Partners have the same two streets, on opposite sides,
// so the view ahead and the view behind both stay as they were. The last crossing is its own partner.
const PAIR=[1,0,3,2,4],EAST=[0,3,2,1,4];
export const other=c=>CROSS[PAIR[CROSS.indexOf(c)]],themeOf=(c,s)=>{const i=CROSS.indexOf(c);return EAST[s>0?i:PAIR[i]]};
// Side street lights: green only while the avenue has red.
export const sideSignal=(w,time)=>{const t=phase(w,time);return t>17&&t<22?0:t>=22&&t<24.2?1:2};
export const mod=(a,n)=>((a%n)+n)%n;
export const lag=w=>CROSS.includes(w)?0:mod(w*.37,CYCLE);
export const phase=(w,time)=>mod(time+lag(w),CYCLE);
export const signal=(w,time)=>{const t=phase(w,time);return t<GREEN?0:t<AMBER?1:2}; // green, amber, red
export const inCross=(w,pad=0)=>CROSS.some(c=>Math.abs(w-c+SIDE)<7+pad);
export const within=(w,[a,b],pad=0)=>w>a-pad&&w<b+pad;
export const open=(side,w,pad=3)=>SIGHTS.some(o=>o.side===side&&w>o.from-pad&&w<o.to+pad)||within(w,TUNNEL,pad+4)||inCross(w,pad-3);
// Sideways sweep of the road. Everything is simulated on a straight road and bent only when drawn.
const A=14,K=2*Math.PI/448,X=w=>-A*Math.cos(K*(w-230)),DX=w=>A*K*Math.sin(K*(w-230));
export const curvature=w=>A*K*K*Math.cos(K*(w-230));
export const bend=(z,s)=>X(z-s)-X(-s)-DX(-s)*z;
const f=v=>v.toFixed(6);
export const GLSL=`
const float L=${L}.;
float inside(float w,float a,float b){w=mod(w,L);return step(a,w)*step(w,b);}
float river(float w){return inside(w,${RIVER[0]}.,${RIVER[1]}.);}
float tunnel(float w){return inside(w,${TUNNEL[0]}.,${TUNNEL[1]}.);}
float cross_(float w){return ${CROSS.map(c=>`inside(w,${c-SIDE-7}.,${c-SIDE+7}.)`).join('+')};}
`;
export const GLSL_SIDE=`
const float D=${D};
// Distance along the avenue to the middle of the nearest side street.
float sideZ(float w){w=mod(w,L);float d=99.,e;${CROSS.map(c=>`e=w-${c-SIDE}.;d=abs(e)<abs(d)?e:d;`).join('')}return d;}
float twin(float x,float sz){return abs(sz)<26.&&abs(x)>D*.5?x-sign(x)*D:x;}
`;
export const GLSL_BEND=`
float bx(float w){return -${f(A)}*cos(${f(K)}*(w-230.));}
float bd(float w){return ${f(A*K)}*sin(${f(K)}*(w-230.));}
float bend(float z){return bx(z-uS)-bx(-uS)-bd(-uS)*z;}
vec4 proj(vec3 p){p.x+=bend(p.z);return projectionMatrix*viewMatrix*vec4(p,1.);}
`;
