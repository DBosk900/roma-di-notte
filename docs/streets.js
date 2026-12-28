// Five kinds of side street. A theme is laid out with a (metres from the avenue) and z (across), for a street that
// leaves the avenue toward +x; turned by half a circle it serves a street toward -x. See themeOf in map.js.
const RED=[.34,.03,.025],CREAM=[.50,.43,.31],WOOD=[.16,.085,.04],STONE=[.40,.35,.27],IRON=[.03,.03,.032],CLAY=[.30,.12,.06],GREEN=[.05,.09,.03],WHITE=[.5,.49,.46];
export function themes(rnd){
  const list=[];let t;
  const put=(kind,a,y,z,sx,sy,sz,c,extra)=>t.push({kind,a,y,z,s:[sx,sy,sz],c,extra});
  const box=(...v)=>put('box',...v),cyl=(...v)=>put('cyl',...v),ball=(...v)=>put('ball',...v),bulb=(a,y,z,r=.05)=>put('glow',a,y,z,r,r,r,[1,1,1]);
  const pot=(a,z,k=1)=>{cyl(a,.2*k,z,.2*k,.4*k,.2*k,CLAY);put('leaf',a,.72*k,z,.36*k,.42*k,.36*k,GREEN)};
  const person=(a,z,d=1)=>put('man',a,0,z,1,1,d,[[.05,.05,.06],[.16,.12,.08],[.05,.07,.13],[.2,.19,.17]][Math.floor(rnd()*4)]);
  const table=(a,z,cloth=RED)=>{cyl(a,.74,z,.44,.04,.44,cloth);cyl(a,.60,z,.40,.24,.40,cloth.map(v=>v*.8));cyl(a,.3,z,.04,.6,.04,IRON);bulb(a,.83,z,.028);for(const e of[-1,1]){box(a+e*.72,.45,z,.38,.04,.38,WOOD);box(a+e*.90,.70,z,.035,.46,.38,WOOD);for(const f of[-.16,.16])box(a+e*.72,.22,z+f,.36,.44,.03,WOOD)}};
  const parasol=(a,z,c)=>{cyl(a,1.25,z,.028,2.5,.028,WOOD);put('cone',a,2.55,z,1.45,.5,1.45,c)};
  // 0: trattoria with tables outside
  t=[];for(let i=0;i<5;i++)table(43.5+i*2.75,6.0);for(const a of[44.9,50.4])parasol(a,6.1,CREAM);for(const a of[41.8,56.2]){box(a,.28,5.9,.45,.56,1.7,WOOD);put('leaf',a,.80,5.9,.36,.42,.9,GREEN)}
  for(let i=0;i<=22;i++)bulb(42+i*.65,3.35-.35*Math.sin(i/22*Math.PI*2)**2,5.0);person(48.9,5.3);person(47.1,6.9,-1);put('sign',41,4.7,6.75,.72,3,1,[6]);
  for(let i=0;i<2;i++)table(66+i*2.7,-6.0,[.04,.12,.07]);parasol(67.3,-6.1,[.05,.16,.09]);put('sign',64,4.5,-6.75,.62,2.5,1,[1]);pot(70.6,-6.3);pot(38.5,-6.3,1.2);list.push(t);
  // 1: washing hung between the houses
  t=[];const CL=[WHITE,WHITE,[.12,.20,.36],[.42,.10,.08],[.45,.34,.10],[.10,.24,.20],[.36,.22,.26]];
  for(const[a,y]of[[37,8.8],[42,10.4],[47.5,8.4],[56.5,9.6],[63,8.6],[68.5,10.8]]){cyl(a,y,0,.012,.02,.012,IRON);box(a,y,0,.014,.014,14.1,WHITE);for(let z=-5.8;z<5.6;){const w=.5+rnd()*.9,h=.6+rnd()*.9;if(rnd()<.84)box(a+.02,y-h/2-.02,z+w/2,.03,h,w,CL[Math.floor(rnd()*CL.length)]);z+=w+.14}}
  for(const[a,z]of[[40,6.4],[41,6.45],[53,6.4],[65,6.4],[45,-6.4],[62,-6.45],[63,-6.4],[72,-6.4]])pot(a,z,.8+rnd()*.5);person(50,5.6);person(50.9,5.9,-1);box(54.5,.45,-6.5,2,.08,.5,WOOD);for(const e of[-.8,.8])box(54.5+e,.2,-6.5,.08,.42,.45,STONE);list.push(t);
  // 2: a wall fountain
  t=[];box(48,2.3,-6.85,5.0,4.6,.5,STONE);box(48,4.8,-6.75,5.6,.4,.8,STONE);box(48,5.3,-6.8,3.2,.7,.6,STONE);box(48,5.8,-6.75,3.7,.25,.75,STONE);for(const e of[-1,1]){cyl(48+e*2.0,2.45,-6.45,.24,4.3,.24,STONE);box(48+e*2.0,.2,-6.45,.65,.4,.65,STONE);box(48+e*2.0,4.5,-6.45,.65,.22,.65,STONE)}
  cyl(48,.33,-6.5,1.75,.66,1.45,STONE);cyl(48,.67,-6.5,1.9,.12,1.6,STONE);cyl(48,.72,-6.5,1.62,.06,1.32,[.05,.13,.15]);box(48,2.4,-6.58,1.5,2.2,.06,[.05,.042,.032]);ball(48,3.5,-6.58,.75,.75,.05,[.05,.042,.032]);put('man',48,1.38,-6.36,1,1,1,[.46,.41,.33]);cyl(48,1.35,-6.35,.62,.10,.50,STONE);cyl(48,1.05,-6.35,.14,.6,.14,STONE);
  for(const e of[-.5,0,.5])cyl(48+e,1.05,-5.95,.022,.62,.022,[.55,.62,.68]);for(const e of[-.9,.9])bulb(48+e,.86,-6.2,.07);for(const e of[-1.35,1.35])bulb(48+e,3.4,-6.4,.09);
  person(51.3,-5.6);person(45.2,-5.7,-1);for(const a of[44,52]){box(a,.45,6.4,2,.08,.5,STONE);for(const e of[-.7,.7])box(a+e,.2,6.4,.25,.42,.42,STONE)}pot(48,6.4,1.4);pot(41,-6.4);pot(55,-6.4);list.push(t);
  // 3: evening market
  t=[];[[40,RED],[45.2,[.05,.20,.10]],[50.4,[.42,.26,.04]]].forEach(([a,c])=>{for(const e of[-1.6,1.6])for(const f of[5.0,6.9])cyl(a+e,1.2,f,.03,2.4,.03,WOOD);for(let i=0;i<9;i++){box(a-1.78+i*.445,2.45,5.95,.445,.05,2.3,i%2?WHITE:c);box(a-1.78+i*.445,2.30,4.82,.445,.3,.03,i%2?WHITE:c)}
    box(a,.42,5.9,3.3,.84,1.0,WOOD);const F=[[.50,.20,.02],[.40,.03,.02],[.16,.28,.04],[.46,.36,.05]];for(let i=0;i<6;i++){const f=F[Math.floor(rnd()*4)];box(a-1.35+i*.54,.90,5.75,.5,.12,.8,[.24,.14,.06]);for(let j=0;j<6;j++)ball(a-1.48+i*.54+(j%2)*.24,1.0,5.5+(j>>1)*.24,.115,.10,.115,f)}bulb(a-.8,2.15,5.6,.07);bulb(a+.8,2.15,5.6,.07);person(a+.3,6.65,-1)});
  person(42.7,5.0);person(47.9,4.95);put('sign',64,4.5,-6.75,.72,3,1,[5]);pot(61,-6.4);pot(67,-6.4);for(let i=0;i<3;i++)box(54+i*.7,.2+(i===1?.36:0),6.3,.6,.36,.42,[.24,.14,.06]);list.push(t);
  // 4: buttress arches and ivy
  t=[];for(const a of[39.5,62]){for(let i=0;i<=20;i++){const u=i/20*Math.PI,z=6.9*Math.cos(u),y=4.7+2.5*Math.sin(u);box(a,y+.45,z,1.1,1.0,1.15,i%2?STONE:STONE.map(v=>v*.88))}box(a,8.15,0,1.25,.35,14.1,STONE);for(const s of[1,-1]){box(a,2.4,s*6.85,1.3,4.8,.6,STONE);box(a,7.2,s*5.7,1.0,1.7,2.6,STONE)}}
  for(let i=0;i<74;i++){const s=i%2?1:-1,a=43+rnd()*15.5,y=.4+rnd()*rnd()*9;put('leaf',a,y,s*7.0,.45+rnd()*.6,.4+rnd()*.55,.22+rnd()*.16,GREEN.map(v=>v*(.7+rnd()*.7)))}
  for(const s of[1,-1])for(const e of[45.5,56])bulb(e,3.3,s*6.7,.09);for(const[a,z]of[[42,6.4],[65,-6.4],[66,6.4],[67,6.45]])pot(a,z,1.1);person(53,-5.7);list.push(t);
  return list;
}
