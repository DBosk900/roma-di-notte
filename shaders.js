// All light here is computed analytically, so the scene needs no shadow maps or light objects.
// Scene space: the player's car stays near z = 0 and drives toward -z. uS is the distance driven,
// wrapped at L (see map.js). A point's place on the avenue is z - uS. Every repeat length divides L.

import {GLSL,GLSL_SIDE,GLSL_BEND} from './map.js';

export const COMMON = /* glsl */`
precision highp float;
uniform float uS,uT,uRain;
uniform sampler2D uN;
${GLSL}${GLSL_SIDE}
// Time of day and weather: horizon, zenith, ambient, glow of the low sun, fog density.
uniform vec3 uSkyA,uSkyB,uAmb,uSun;uniform float uFogK;
uniform vec4 uTurn; // ground and sky textures after a change of street: sign, offset x, offset z (0: off), sign for the sky
const vec3 LAMP=vec3(1.,.60,.29);
// pow() of a value a hair below zero is NaN on some phones, and unit() of zero too.
float spow(float x,float e){return pow(max(x,1e-5),e);}
vec3 unit(vec3 v){return v/sqrt(max(dot(v,v),1e-10));}
// Checks the exponent bits, because fast-math GPUs (Apple) optimise ordinary NaN tests away.
float ok(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u?0.:clamp(x,0.,14.);}
vec3 safe(vec3 c){return vec3(ok(c.r),ok(c.g),ok(c.b));}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030)+.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
// Offset to the nearest street lamp along the avenue. Lamps stand every 28 m, staggered.
float lampZ(float w,float o){return mod(w-o+14.,28.)-14.;}
vec3 lampLight(vec3 p,vec3 n){
  float w=p.z-uS,e=0.,sz=sideZ(w);
  if(abs(sz)<9.&&abs(p.x)>8.){ // lanterns hung across the side streets, 20.8 m apart
    vec3 l=vec3(10.4-mod(p.x,20.8),5.9-p.y,-sz);float d2=dot(l,l)+.5,d=sqrt(d2);
    e+=max(dot(n,l)/d,0.)*smoothstep(20.,24.,abs(twin(p.x,sz)))*smoothstep(-.3,.5,l.y/d)*.42/d2;
  }
  p.x=twin(p.x,sz);
  for(int i=0;i<2;i++){
    float sg=i==0?1.:-1.;
    vec3 l=vec3(sg*6.4-p.x,8.1-p.y,-lampZ(w,i==0?0.:14.));
    float d2=dot(l,l)+.4,d=sqrt(d2);
    e+=max(dot(n,l)/d,0.)*smoothstep(-.15,.75,l.y/d)/d2;
  }
  return LAMP*e*62.;
}
vec3 sky(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uSkyA,uSkyB,spow(min(h*1.6,1.),.42));
  c+=uSun*spow(max(dot(unit(d),vec3(-.24,.05,-.97)),0.),9.);
  float cl=texture2D(uN,d.xz*uTurn.w/(h+.25)*.12+uT*.0006).r;c+=uSkyA*uAmb.r*5.*smoothstep(.45,.75,cl)*h;
  return c*(.7+.6*cl);
}
vec3 fog(vec3 c,vec3 p){
  vec3 v=p-cameraPosition;float d=length(v);
  float f=1.-exp(-spow(d*mix(.0052,.0072,uRain)*uFogK,1.25));
  vec3 dir=v/d;dir.y=max(dir.y*.6,0.);
  c=mix(c,sky(dir),f);
  return safe(c); // bloom would spread one bad pixel over the whole image
}
// What a glossy surface at p sees in direction r: sky, passing lamps, lit facades, wet road.
vec3 env(vec3 p,vec3 r){
  vec3 c=sky(r);
  float w=p.z-uS;c*=1.-.8*tunnel(w);
  if(abs(r.x)>.02){
    float t=(sign(r.x)*12.5-p.x)/r.x;
    vec3 q=p+r*t;
    if(q.y>0.&&t>0.){
      float z=q.z-uS;
      vec4 a=texture2D(uN,vec2(z/32.,q.y/16.));
      float top=18.+30.*texture2D(uN,vec2(z/448.,.3)).g;
      float on=smoothstep(.54,.66,a.r)*step(4.6,q.y);
      vec3 wall=vec3(.03,.024,.022)*exp(-q.y/12.)*3.+mix(vec3(1.,.66,.36),vec3(.7,.85,1.),step(.55,a.b))*on*.42;
      vec3 shop=mix(vec3(1.,.7,.42),mix(vec3(.5,1.,.65),vec3(1.,.45,.3),step(.5,a.g)),step(.5,a.b))*1.1*smoothstep(.4,.6,a.g);
      wall=mix(wall,shop,step(q.y,3.6)*step(.5,q.y));
      c=mix(c,wall,step(q.y,top)*exp(-t*.012));
    }
  }
  if(r.y>.03&&p.y<8.){
    float t=(8.1-p.y)/r.y;vec3 q=p+r*t;float z=q.z-uS,k=.16+t*.012;
    float a=q.x-6.4,b=q.x+6.4,e=lampZ(z,0.),f=lampZ(z,14.);
    c+=LAMP*(exp(-(a*a*.7+e*e*2.2)*.6/k*.3)+exp(-(b*b*.7+f*f*2.2)*.6/k*.3))*9.*exp(-t*.025);
  }else if(r.y<0.)c=mix(c,vec3(.022,.017,.015),smoothstep(0.,-.15,r.y));
  return c;
}`;

const VERT=COMMON+GLSL_BEND;

// Instances fixed to the avenue: wraps their z so the street repeats without an end.
export const WRAP = /* glsl */`
float wrapZ(float z){float a=L-36.;return mod(z+uS+a,L)-a;}`;

export const FACADE = {
vs: VERT + WRAP + /* glsl */`
attribute vec3 aPos,aSize;attribute float aSeed;
varying vec3 vP,vN,vQ;varying float vSeed,vH,vW;
void main(){
  vec3 q=position*aSize;vec3 p=q+vec3(aPos.x,aSize.y*.5,wrapZ(aPos.z));
  vP=p;vN=normal;vQ=vec3(q.x,p.y,q.z)+aSize*vec3(.5,0.,.5);vSeed=aSeed;vH=aSize.y;vW=abs(normal.x)>.5?aSize.z:aSize.x;
  gl_Position=p.z<-425.?vec4(2.,2.,2.,1.):proj(p);
}`,
fs: COMMON + /* glsl */`
varying vec3 vP,vN,vQ;varying float vSeed,vH,vW;
float band(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x);}
void main(){
  vec3 n=unit(vN),V=unit(vP-cameraPosition);
  if(n.y>.5){gl_FragColor=vec4(fog(vec3(.01),vP),1.);return;}
  bool side=abs(n.x)>.5;
  float u=side?vQ.z:vQ.x,v=vP.y,ty=floor(vSeed*3.),hue=fract(vSeed*17.3);
  vec3 tan=side?vec3(0,0,1):vec3(1,0,0);
  if(n.z>.5||(n.x>.5&&abs(vW-17.)<.01)){u=vW-u;tan=-tan;} // count bays from the left, so a house looks the same turned round
  vec3 rd=vec3(dot(V,tan),V.y,max(-dot(V,n),.02));
  vec4 g1=texture2D(uN,vec2(u/11.,v/11.)+vSeed),g2=texture2D(uN,vec2(u/1.9,v/1.9)+hue);
  // Roman plaster: ochre, terracotta, salmon, cream, dusty pink.
  vec3 alb=hue<.26?vec3(.52,.30,.105):hue<.48?vec3(.46,.17,.085):hue<.68?vec3(.52,.27,.16):hue<.86?vec3(.55,.42,.26):vec3(.46,.24,.19);
  vec3 stone=vec3(.47,.41,.32)*(.75+.4*g2.r);
  alb*=.62+.5*g1.r+.28*(g2.g-.5);
  float peel=smoothstep(.70,.78,g1.b*.7+g2.b*.3)*smoothstep(9.,5.,v);alb=mix(alb,vec3(.34,.27,.20)*(.7+.5*g2.r),peel);
  alb*=1.-.4*smoothstep(.45,.75,texture2D(uN,vec2(u/3.,v/40.)+vSeed).g)*smoothstep(0.,1.,v/vH);
  vec3 light=lampLight(vP,n)+LAMP*.20*exp(-v/13.)+vec3(.012,.014,.021)+uAmb*(.8+.35*n.z*step(30.,abs(sideZ(vP.z-uS))));
  // Quoins at the corners and string courses.
  float ay=fwidth(v),au=fwidth(u),qe=min(u,vW-u);
  float quoin=step(qe,.62+.22*step(.5,fract(v/.9)))*(1.-.35*(1.-band(fract(v/.45),.06,.94,ay/.45)));
  alb=mix(alb,stone*quoin,step(.01,quoin)*step(4.6,v));
  vec3 col=alb*light;
  float base=4.6;
  if(v>base&&v<vH-1.2){
    float bw=3.4,fh=3.9;
    vec2 c=vec2(u/bw,(v-base)/fh),id=floor(c),f=fract(c),a=fwidth(c);
    if((id.x+1.)*bw<=vW+.05){
    vec4 m=vec4(.345,.655,.14,.72);
    float far=clamp(max(a.x,a.y)*1.5-.3,0.,1.),wx=a.x*.7,wy=a.y*.7;
    float wr=band(f.x,m.x,m.y,wx)*band(f.y,m.z,m.w,wy);
    // Travertine surround, sill and little cornice over each window.
    float fr=band(f.x,m.x-.045,m.y+.045,wx)*band(f.y,m.z-.045,m.w+.035,wy);
    fr=max(fr,band(f.x,m.x-.085,m.y+.085,wx)*band(f.y,m.w+.06,m.w+.095,wy));
    fr=max(fr,band(f.x,m.x-.07,m.y+.07,wx)*band(f.y,m.z-.07,m.z-.035,wy));
    if(ty<1.){float px=abs(f.x-.5);fr=max(fr,band(f.y,m.w+.09,m.w+.19-px*.42,wy)*step(px,.24));}
    col=mix(col,stone*light*1.15,fr*(1.-far*.6));
    col*=1.-.45*band(f.x,m.x-.085,m.y+.085,wx)*band(f.y,m.w+.035,m.w+.06,wy)*(1.-far);
    float h=hash(id+vSeed*91.),h2=hash(id.yx+vSeed*47.),shut=ty<1.?0.:step(.60,hash(id*1.7+vSeed*13.));
    float lit=step(.60,h);
    vec3 p=vec3(f.x*bw,f.y*fh,0.),sz=vec3(bw,fh,4.);
    vec3 t3=vec3(((rd.x>0.?sz.x:0.)-p.x)/(abs(rd.x)<.001?.001:rd.x),((rd.y>0.?sz.y:0.)-p.y)/(abs(rd.y)<.001?.001:rd.y),sz.z/rd.z);
    float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+rd*t;
    vec3 tint=h2<.75?vec3(1.,.58,.26):vec3(1.,.76,.48);
    // Frescoed or beamed ceilings, as you glimpse from the street in Rome.
    vec3 wall=t==t3.y?(rd.y>0.?vec3(1.15)*(.6+.4*step(.25,fract(q.z*1.6))):vec3(.25,.18,.12)):t==t3.z?vec3(.75,.62,.5):vec3(.5,.42,.34);
    float dl=length(q-vec3(bw*.5,fh*.80,2.));
    vec3 room=tint*wall*(.30+1.6/(1.+dl*dl*.8));
    if(t==t3.z)room*=1.-.75*step(q.y,.9+1.4*hash(vec2(floor(q.x*1.7),h*50.)));
    room=mix(room,tint*(.34+.10*sin(p.x*24.)*clamp(1.-au*7.,0.,1.))*(1.1-.35*f.y),step(.62,h2));
    room=mix(room,tint*.45,far);
    vec3 glass=vec3(.004,.005,.007)+min(env(vP,reflect(V,n)),vec3(.5))*(.05+.6*pow(1.-max(-dot(V,n),0.),4.));
    glass=min(glass,vec3(.14,.12,.11));glass+=room*lit*mix(.25,.75,h)*.62;
    glass*=1.-.75*(1.-band(abs(f.x-.5),.008,.2,wx))*(1.-far);glass*=1.-.7*band(f.y,.50,.515,wy)*(1.-far);
    col=mix(col,glass,wr);
    // Louvred shutters, open flat against the wall or closed.
    if(ty>.5){
      vec3 sc=hue<.5?vec3(.035,.085,.055):hue<.75?vec3(.13,.07,.035):vec3(.10,.115,.115);
      float open=(band(f.x,m.x-.16,m.x-.01,wx)+band(f.x,m.y+.01,m.y+.16,wx))*(1.-shut),shy=band(f.y,m.z,m.w,wy);
      float louv=1.-.45*step(.5,fract(f.y*fh*11.))*(1.-clamp(ay*14.,0.,1.));
      col=mix(col,sc*louv*(light+.02)*1.5,clamp(open+wr*shut,0.,1.)*shy);
      if(shut>.5)col+=tint*lit*.045*wr*mix(1.,step(.5,fract(f.y*fh*11.))*2.,clamp(1.-ay*20.,0.,1.));
    }}
  }else if(v<=base){
    // Ground floor: rusticated travertine with arched shops and doorways.
    float bw=4.3;vec2 c=vec2(u/bw,v);float id=floor(c.x),fx=fract(c.x),ax=fwidth(c.x);
    float h=hash(vec2(id,vSeed*31.)),h2=hash(vec2(id,vSeed*83.+5.));
    float row=floor(v/.62),jx=band(fract(u/1.25+.5*mod(row,2.)),.02,.98,au/1.25),jy=band(fract(v/.62),.05,.95,ay/.62);
    vec3 rust=mix(stone,alb,.35)*mix(1.,mix(.55,1.,jx*jy),clamp(1.-ay*7.,0.,1.));
    col=mix(rust*light,col*.9,step(.62,hue));
    float dx=(fx-.5)*bw,whole=step((id+1.)*bw,vW+.05);
    float e=v<2.45?abs(dx)/1.42:length(vec2(dx/1.42,(v-2.45)/1.2));
    float w1=fwidth(e)+.001,wr=(1.-smoothstep(1.-w1,1.+w1,e))*smoothstep(.06-ay,.06+ay,v)*whole;
    float arch=(1.-smoothstep(1.17-w1,1.17+w1,e))*whole;
    col=mix(col,stone*1.15*light*mix(1.,.75,step(.92,fract(e*3.))),arch);
    float open=side?step(.34,h):0.;
    vec3 tint=h2<.72?vec3(1.,.66,.34):h2<.84?vec3(.95,.93,.86):h2<.93?vec3(.35,1.,.55):vec3(1.,.36,.30);
    vec3 p=vec3(fx*bw,v,0.),sz=vec3(bw,3.9,5.);
    vec3 t3=vec3(((rd.x>0.?sz.x:0.)-p.x)/(abs(rd.x)<.001?.001:rd.x),((rd.y>0.?sz.y:0.)-p.y)/(abs(rd.y)<.001?.001:rd.y),sz.z/rd.z);
    float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+rd*t;
    vec3 white=mix(tint,vec3(1.,.80,.56),.35);
    float kind=hash(vec2(id*3.,vSeed*17.));
    vec2 sc=kind<.6?vec2(4.6,2.1):vec2(1.3,.9);
    vec2 gi=floor(q.xy*sc),gf=fract(q.xy*sc);float gh=hash(gi+h*40.),gw=hash(gi.yx+h*13.);
    float item=step(.10,gf.x)*step(gf.x,.45+.35*gw)*step(.08,gf.y)*step(gf.y,.45+.4*gh);
    vec3 goods=mix(vec3(.45,.16,.09),mix(vec3(.10,.22,.12),vec3(.62,.46,.24),step(.5,gw)),step(.4,gh))*(.4+.9*gw);
    vec3 back=mix(white*(.30+.30*gf.y),goods*white*1.2,item*step(q.y,2.9));
    back*=1.-.65*step(gf.y,.06)*step(q.y,3.);
    float lamps=smoothstep(.32,.0,length((fract(q.xz*vec2(.77,.6))-.5)*vec2(1.3,1.6)));
    vec3 room=t==t3.y?(rd.y>0.?white*(.35+4.*lamps):white*(.10+.12*step(.5,fract(q.x*1.2)))):t==t3.z?back:white*.30;
    float tn=.9/rd.z;vec2 nq=p.xy+rd.xy*tn;float mx=abs(mod(nq.x,1.75)-.9);
    float fig=max(step(length(vec2(mx,(nq.y-1.68)*.85)),.11),step(mx,.19-.06*abs(nq.y-1.25))*step(nq.y,1.52)*step(.4,nq.y));
    room=mix(room,white*vec3(.10,.08,.07)+goods*.12,fig*step(.35,kind)*step(tn,t));
    room*=.45+.8/(1.+.12*t*t);
    float mull=max(1.-band(abs(abs(dx)-.62),.028,9.,ax*bw),1.-band(abs(v-2.45),.035,9.,ay));
    vec3 glass=room*.80*(1.-.92*mull)+min(env(vP,reflect(V,n)),vec3(.5))*(.05+.5*pow(1.-max(-dot(V,n),0.),4.));
    // Closed bays are big wooden doors with panels and a brass knocker.
    float pan=band(abs(dx),.18,1.1,ax*bw)*max(band(v,.35,1.15,ay),band(v,1.35,2.25,ay));
    vec3 wood=(hue<.5?vec3(.05,.085,.06):vec3(.13,.065,.035))*(1.+.5*pan)*(1.-.7*step(abs(dx),.02))*(light+.015);
    wood+=vec3(.5,.33,.1)*light*smoothstep(.07,.05,length(vec2(abs(dx)-.14,v-1.3)));
    col=mix(col,mix(wood,glass,open),wr);
    // A small lit board over some of the shops.
    float has=open*step(.55,fract(h*7.7))*whole,fas=band(dx,-1.25,1.25,ax*bw)*band(v,3.86,4.28,ay)*has;
    float letters=step(.42,texture2D(uN,vec2(u/2.2,.31+h)).g)*band(v,3.97,4.17,ay)*band(dx,-1.1,1.1,ax*bw);
    col=mix(col,mix(vec3(.02,.05,.035),vec3(.07,.02,.015),step(.5,h2))+tint*1.5*letters,fas);
  }
  gl_FragColor=vec4(fog(col,vP),1.);
}`};

// Floodlit monuments. See rome.js for the meaning of kind.
export const MONUMENT = {
vs: VERT + /* glsl */`
attribute float kind;attribute vec3 aPos,aInfo; // aInfo: height, haze amount, 1 = fixed in the distance
varying vec3 vP,vN,vL,vI;varying vec2 vU;varying float vK;
void main(){
  vec3 p=position;float a=L-110.;
  p+=vec3(aPos.x,aPos.y,aInfo.z>.5?aPos.z:mod(aPos.z+uS+a,L)-a);
  vP=p;vN=normal;vL=position;vI=aInfo;vU=uv;vK=kind;
  if(aInfo.z>.5){p.x+=bd(-uS)*220.;vP=p;} // the far dome slides across the horizon as the road turns
  gl_Position=aInfo.z>.5?projectionMatrix*viewMatrix*vec4(p,1.):p.z<-560.?vec4(2.,2.,2.,1.):proj(p);
}`,
fs: COMMON + /* glsl */`
varying vec3 vP,vN,vL,vI;varying vec2 vU;varying float vK;
void main(){
  float k=floor(vK+.5);vec3 n=unit(vN),V=unit(vP-cameraPosition);if(dot(n,V)>0.)n=-n;
  float y=vL.y,H=vI.x;
  vec4 a=texture2D(uN,vU/vec2(k==1.?2.4:10.,10.)),b=texture2D(uN,vU/vec2(k==1.?.5:2.1,2.1)),c=texture2D(uN,vec2(vU.x/3.,vU.y/30.));
  vec3 alb=k==5.?vec3(.36,.19,.11):k==2.?vec3(.22,.26,.29):vec3(.50,.42,.31);
  alb*=.66+.30*a.r+.34*(b.g-.4);alb*=1.-.45*smoothstep(.5,.8,c.b);
  // Warm floodlights stand on the ground and rake upward.
  vec3 gold=vec3(1.,.66,.33);
  float up=mix(1.15,.42,clamp(y/H,0.,1.)),rake=.42+.58*max(dot(n,unit(vec3(sign(cameraPosition.x-vP.x)*.55,-.25,.75))),0.);
  if(n.y>.6)rake=.16;
  vec3 light=gold*up*rake*(.75+.5*texture2D(uN,vec2(vU.x/19.,.4)).g)*1.05+vec3(.012,.016,.028)+uAmb*(.8+.3*n.z);
  if(k==2.)light=mix(light,vec3(.75,.80,.88)*(.30+.65*rake),.65);
  vec3 col=alb*light;
  if(k==1.){
    float tier=7.6,i=floor(y/tier),v=y-i*tier,x=(fract(vU.x)-.5)*4.3,ax=fwidth(vU.x)*4.3,ay=fwidth(y),far=clamp(max(ax,ay)*.8-.2,0.,1.);
    vec3 tan=unit(vec3(-n.z,0.,n.x));float rx=dot(V,tan),rz=max(-dot(V,n),.04);
    if(dot(cross(vec3(0.,1.,0.),n),tan)<0.)rx=-rx;
    if(i<3.){
      float hw=1.32,e=v<3.7?abs(x)/hw:length(vec2(x,v-3.7))/hw,w=fwidth(e)+.001,op=(1.-smoothstep(1.-w,1.+w,e))*smoothstep(.25,.45,v);
      float ring=(1.-smoothstep(1.24-w,1.24+w,e))*step(2.6,v);
      col*=1.+.28*ring;
      // Engaged half-columns between the arches, then the entablature.
      float d=2.15-abs(x);if(d<.42&&v<6.3){float s=(d/.42);col*=.72+.75*sqrt(max(1.-s*s,0.));}else if(d<.62&&v<6.3)col*=.62;
      col*=v>6.3?1.12+.28*step(7.1,v)-.35*smoothstep(.10,.0,abs(v-6.36))-.3*smoothstep(.12,0.,abs(v-7.05)):1.;
      // Look into the arch: lit reveal, then the dim ambulatory with its own lamps.
      float tz=((rx>0.?hw:-hw)-x)/(abs(rx)<.01?.01:rx)*rz;
      vec3 deep=vec3(1.,.47,.15)*(.17*exp(-abs(v-.8)*.45)+.015)*(.5+.8*hash(vec2(floor(vU.x),i)));
      vec3 rev=alb*vec3(1.,.55,.22)*.80*(1.-.75*clamp(tz/4.,0.,1.))*mix(1.,.6,v/6.);
      col=mix(col,mix(tz<4.?rev:deep,vec3(.075,.036,.013),far),op);
    }else{
      float d=2.15-abs(x);col*=d<.3?1.22:d<.42?.72:1.;
      float w=step(.5,fract(vU.x*.5))*step(abs(x),.55)*step(abs(y-27.6),.75);col=mix(col,vec3(.05,.028,.014),w);
      col*=1.-.45*smoothstep(.12,0.,abs(y-31.6))+.2*step(31.7,y);
    }
  }
  if(k==3.){float s=vL.y+atan(n.z,n.x)*.1751*1.0;float g=fract(s/1.1);col*=.62+.55*smoothstep(.0,.12,g)*smoothstep(1.,.86,g)*(.55+.9*texture2D(uN,vec2(atan(n.z,n.x)*.9,s*.62)).r);}
  if(k==4.)col=vec3(.020,.013,.008)+gold*.05*max(1.-y/H,0.);
  if(k==5.){vec2 q=vec2(vU.x/.6,vU.y/.13);q.x+=.5*mod(floor(q.y),2.);vec2 w=fwidth(q);vec2 f=abs(fract(q)-.5);col*=1.-.4*max(smoothstep(.44-w.x,.47,f.x),smoothstep(.36-w.y,.42,f.y))*clamp(1.-max(w.x,w.y),0.,1.);}
  if(k==6.)col=vec3(1.,.66,.32)*.75;
  if(k==7.){ // tunnel lining: glazed tiles below, stained concrete above
    vec2 q=vec2(vL.z/.3,vU.y/.15);vec2 w=fwidth(q),f=abs(fract(q)-.5);float tile=step(y,3.1);
    vec3 al=mix(vec3(.17,.155,.135),vec3(.44,.42,.36)*(1.-.35*max(smoothstep(.42,.47,f.x),smoothstep(.36,.44,f.y))*clamp(1.-max(w.x,w.y),0.,1.)),tile);
    al*=.65+.5*b.r;al=mix(al,vec3(.20,.035,.02),step(abs(y-3.2),.12));
    vec3 pp=vP;pp.y=min(pp.y,7.2);
    col=al*(lampLight(pp,n)*1.25+LAMP*.16)+env(vec3(vP.x,min(vP.y,7.5),vP.z),reflect(V,n))*(.03+.25*spow(1.-max(-dot(V,n),0.),4.))*tile;
  }
  if(k==8.){float lf=texture2D(uN,vP.xz*.21).r*.6+texture2D(uN,vL.xy*.5).g*.4;col=vec3(.035,.06,.024)*(LAMP*.35*exp(-max(y-14.,0.)/5.)+vec3(.05,.06,.08)+uAmb)*(.3+1.6*smoothstep(.3,.75,lf));}
  col+=env(vP,reflect(V,n))*.03*step(vI.z,.5);
  vec3 hz=fog(col,vP);
  gl_FragColor=vec4(safe(mix(col,hz,vI.y)),1.);
}`};

// Plain solid street furniture: ledges, balconies, lamp posts. aGlow marks lamp heads.
export const SOLID = {
vs: VERT + WRAP + /* glsl */`
attribute vec3 aPos,aSize,aCol;
#ifdef WALK
attribute vec2 aWalk;
#endif
#ifdef SIGNAL
attribute float aSig;
#endif
#ifdef GLOW
attribute float glow;
#endif
varying vec3 vP,vN,vC;varying float vG;
void main(){
  vec3 p=position*aSize;vN=normal*sign(aSize);
  #ifdef WALK
  p.z+=sin(uT*5.5*abs(aWalk.x)+aWalk.y)*sign(position.x)*max(.86-position.y,0.)*.42;
  #ifdef TURN
  p=vec3(p.z,p.y,p.x)+vec3(aPos.x,aPos.y,wrapZ(aPos.z));vN=vN.zyx;
  #else
  p+=vec3(aPos.x,aPos.y+abs(sin(uT*5.5*abs(aWalk.x)+aWalk.y))*.02,wrapZ(aPos.z+uT*aWalk.x));
  #endif
  #else
  p+=vec3(aPos.x,aPos.y,wrapZ(aPos.z));
  #endif
  vP=p;vC=aCol;vG=0.;
  #ifdef GLOW
  vG=glow;
  #endif
  #ifdef SIGNAL
  float sd=step(5000.,aSig),ph=mod(uT+mod((aSig-1e4*sd)*.37,25.),25.),lens=sd<.5?(ph<14.?2.:ph<16.5?3.:4.):(ph>17.&&ph<22.?2.:ph>=22.&&ph<24.2?3.:4.);
  if(glow>1.5&&abs(glow-lens)>.5)vG=5.;
  #endif
  gl_Position=p.z<-425.?vec4(2.,2.,2.,1.):proj(p);
}`,
fs: COMMON + /* glsl */`
varying vec3 vP,vN,vC;varying float vG;
void main(){
  vec3 n=unit(vN),V=unit(vP-cameraPosition);
  vec3 c=vC*(lampLight(vP,n)+LAMP*.13*exp(-vP.y/13.)+vec3(.01,.013,.02)+uAmb*(.75+.3*n.y+.2*n.z));
  c+=min(env(vP,reflect(V,n)),vec3(1.))*(.02+.25*spow(1.-max(-dot(V,n),0.),5.));
  if(n.y>.7&&vP.y<9.&&vG<.5)c*=.8;
  // Shop light from the facades catches people and poles on the pavement.
  c+=vC*vec3(1.,.7,.45)*max(n.x*sign(vP.x),0.)*smoothstep(4.5,2.,vP.y)*smoothstep(8.,11.,abs(vP.x))*.9;
  #ifdef LEAF
  float lf=texture2D(uN,vP.xz*.9+vP.y*.7).r*.6+texture2D(uN,vec2(vP.x+vP.z,vP.y*2.)*1.9).g*.4;
  c*=.25+1.7*smoothstep(.3,.75,lf);c+=vC*LAMP*.10*max(-n.y,0.);
  #endif
  c=mix(c,LAMP*vec3(1.,1.1,1.25)*13.,step(.5,vG));
  if(vG>1.5)c=vG<2.5?vec3(.05,1.,.42)*7.:vG<3.5?vec3(1.,.5,.04)*7.:vG<4.5?vec3(1.,.03,.015)*8.:vec3(.012);
  gl_FragColor=vec4(fog(c,vP),1.);
}`};

export const SIGN = {
vs: VERT + WRAP + /* glsl */`
attribute vec3 aPos,aSize;attribute float aSeed;varying vec2 vU;varying vec3 vP;varying float vI;
void main(){
  vec3 p=position*aSize+vec3(aPos.x,aPos.y,wrapZ(aPos.z));
  vP=p;vI=aSeed;vU=vec2((uv.x+aSeed)/8.,uv.y);gl_Position=proj(p);
}`,
fs: COMMON + /* glsl */`
uniform sampler2D uAtlas;varying vec2 vU;varying vec3 vP;varying float vI;
void main(){
  vec4 t=texture2D(uAtlas,vU);
  float fl=vI==3.?.75+.25*step(.12,fract(sin(floor(uT*11.))*43.7)):1.; // one tired neon tube
  gl_FragColor=vec4(fog(t.rgb*t.rgb*3.4*fl+.006,vP),1.);
}`};

export const CONE = {
vs: VERT + WRAP + /* glsl */`
attribute vec3 aPos;varying vec3 vP,vN;varying float vY;
void main(){vec3 p=position+vec3(aPos.x,aPos.y,wrapZ(aPos.z));vP=p;vN=normal;vY=uv.y;gl_Position=proj(p);}`,
fs: COMMON + /* glsl */`
varying vec3 vP,vN;varying float vY;
void main(){
  vec3 V=unit(vP-cameraPosition);
  float e=spow(abs(dot(unit(vec3(vN.x,0.,vN.z)),unit(vec3(V.x,0.,V.z)))),2.2);
  float d=distance(vP,cameraPosition);
  float n=.7+.6*texture2D(uN,vec2(vP.x*.05+uT*.01,vP.y*.06+uT*.16)).r;
  float a=e*spow(vY,1.7)*n*mix(.10,.17,uRain)*smoothstep(2.,12.,d)*exp(-d*.006);
  gl_FragColor=vec4(safe(LAMP*a),1.);
}`};

// One material for every car. Part classes: 0 paint, 1 dark gloss, 2 glass, 3 tail lamp,
// 4 headlamp, 5 metal, 6 rubber and interior, 7 indicator, 8 lit passenger window, 9 lit sign,
// 10 amber LED, 11 number plate.
export const CAR = {
vs: VERT + WRAP + /* glsl */`
attribute float cls;
#ifdef INST
attribute vec4 aCol; // rgb paint, w: 0 parked, 1 running, 2 braking
#endif
uniform vec4 uCol;
varying vec3 vP,vN,vC,vL;varying float vK,vG;
#ifdef DENT
uniform vec4 uDent[5]; // x, z of the blow on the body, depth
#endif
void main(){
  vec4 col=uCol;mat4 m=modelMatrix;vec3 q=position,nn=normal;
  #ifdef DENT
  for(int i=0;i<5;i++){
    vec4 d=uDent[i];vec3 o=position-vec3(d.x,.62,d.y);float e=exp(-dot(o,o)*5.)*d.z;
    float c=sin(position.z*21.+position.x*9.)*sin(position.y*17.+position.x*13.);
    q+=vec3(-d.x,-.12,-d.y*.55)/(length(vec2(d.x,d.y*.55))+.01)*e*(.8+.35*c);nn+=vec3(c,sin(position.y*23.+position.z*11.),sin(position.z*17.))*e*2.6;
  }
  #endif
  #ifdef INST
  col=aCol;m=modelMatrix*instanceMatrix;
  #endif
  vec4 p=m*vec4(q,1.);
  #ifdef STATIC
  p.z=wrapZ(p.z);
  #endif
  vP=p.xyz;vL=position;vN=mat3(m)*nn;vC=col.rgb;vG=col.w;vK=cls;
  gl_Position=proj(p.xyz);
}`,
fs: COMMON + /* glsl */`
varying vec3 vP,vN,vC,vL;varying float vK,vG;
void main(){
  float k=floor(vK+.5);
  vec3 n=unit(vN),V=unit(vP-cameraPosition);
  if(dot(n,V)>0.)n=unit(n-V*dot(n,V)*1.02);
  float c=max(-dot(V,n),0.),f=spow(1.-c,5.);
  vec3 r=reflect(V,n);
  vec3 alb=k<.5?vC:k<1.5?vec3(.012):k<2.5?vec3(.004):k<3.5?vec3(.12,.004,.004):k<4.5?vec3(.2):k<5.5?vec3(.10,.10,.11):k<6.5?vec3(.018):k<7.5?vec3(.16,.06,.01):k<8.5?vec3(.004):k<9.5?vec3(.4,.38,.33):k<10.5?vec3(.05,.03,.01):k<11.5?vec3(.45):vec3(.01,.05,.28);
  float F=k<1.5?.075+.925*f:k<2.5?.07+.6*f:k<4.5?.06+.6*f:k<5.5?.42+.5*f:k>7.5&&k<8.5?.05+.8*f:.012+.07*f;
  float ao=mix(.35,1.,smoothstep(.05,.75,vP.y));
  vec3 li=lampLight(vP,n)+LAMP*.10+vec3(.012,.016,.026)+uAmb*(.8+.35*n.y);
  vec3 col=alb*li*ao+env(vP,r)*F*mix(ao,1.,.5);
  // Beads of water catching the light on upward panels.
  if(k<2.5){float b=texture2D(uN,vP.xz*2.3+n.xz).g;col+=LAMP*step(.80,b)*max(n.y,0.)*.05*uRain;}
  // The fraction of the light flag carries the indicator: .2 left, .4 right.
  float bl=fract(vG);if(k==7.&&bl>.1&&(bl<.3?vL.x>0.:vL.x<0.))col+=vec3(1.,.38,.03)*7.*step(.5,fract(uT*1.5));
  if(k==3.&&vG>.5)col+=vec3(1.,.012,.008)*(vG>1.7?7.:2.4);
  if(k==4.&&vG>.5)col+=vec3(.92,.96,1.)*9.*max(-V.z*sign(1.),.25);
  if(k==8.){ // bus interior: ceiling light strips, seats and passengers
    float along=abs(vN.x)>.5||abs(vL.x)>1.1?vL.z:vL.x*1.3+40.;
    vec2 g=vec2(along/.74,0.);float id=floor(g.x),fx=(fract(g.x)-.5)*.74,h=hash(vec2(id,vC.r*90.+3.));
    float head=1.72+.10*h,y=vL.y;
    vec3 in_=mix(vec3(.30,.27,.22),vec3(.95,.93,.82),smoothstep(1.2,2.7,y))*(.75+.25*step(.12,fract(along/1.5)));
    float man=max(step(length(vec2(fx*1.15,y-head)),.115),step(abs(fx),.21-.10*smoothstep(head-.32,head-.12,y))*step(y,head-.12));
    float seat=step(abs(fx),.26)*step(y,1.48);
    in_=mix(in_,vec3(.05,.10,.20),seat*.8);in_=mix(in_,vec3(.07,.055,.05)*(1.+h),man*step(.42,h));
    col+=in_*mix(.03,.34,step(.5,vG));
  }
  if(k==9.)col+=vec3(1.,.90,.66)*mix(.0,.85,step(.5,vG));
  if(k==10.)col+=vec3(1.,.42,.04)*mix(.0,4.5,step(.5,vG));
  if(k==11.)col+=vec3(.10,.10,.09)*step(.5,vG);
  gl_FragColor=vec4(fog(col,vP),1.);
}`};

export const ROAD = {
name:'Road',
uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},uS:{value:0},uT:{value:0},uRain:{value:1},uN:{value:null},uCar:{value:null},uHead:{value:0},uBox:{value:null},uSkyA:{value:null},uSkyB:{value:null},uAmb:{value:null},uSun:{value:null},uFogK:{value:1},uTurn:{value:null}},
vertexShader: VERT + /* glsl */`
uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vP;
void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vR=textureMatrix*vec4(position.x+bend(p.z),position.yz,1.);gl_Position=proj(p.xyz);}`,
fragmentShader: COMMON + /* glsl */`
uniform sampler2D tDiffuse;uniform vec4 uCar;uniform vec2 uBox;uniform float uHead; // x, speed 0..1, brake, unused; heading
varying vec4 vR;varying vec3 vP;
float line(float x,float w,float a){return 1.-smoothstep(w-a,w+a,abs(x));}
// Expanding rings where drops hit standing water.
vec2 ring(vec2 q,float k){
  vec2 i=floor(q),f=fract(q)-.5;i.y=mod(i.y,L*k);float h=hash(i),t=fract(uT*1.3+h*7.);
  f-=(vec2(hash(i+3.1),hash(i+7.7))-.5)*.4;float d=length(f)+1e-4;
  return f/d*sin((d-t*.42)*46.)*smoothstep(.09,0.,abs(d-t*.42))*(1.-t);
}
void main(){
  vec2 q=vec2(vP.x,vP.z-uS);float sz=sideZ(q.y),qx=twin(q.x,sz),ax=abs(qx);
  vec2 nq=uTurn.z>.5&&abs(sz)<26.?vec2(q.x,sz)*uTurn.x+uTurn.yz:q;
  vec3 to=vP-cameraPosition;float D=length(to);vec3 V=to/D;
  vec4 a=texture2D(uN,nq/8.),b=texture2D(uN,nq/64.),m=texture2D(uN,nq/2.),m2=texture2D(uN,nq*2.);
  float crs=clamp(cross_(q.y),0.,1.),riv=river(q.y),tun=tunnel(q.y);
  float near=exp(-D*.035),walk=smoothstep(8.78,8.82,ax)*(1.-crs);
  vec3 alb=vec3(.050,.050,.053)*(.55+.55*m.r+.5*m2.g)*(.75+.5*b.b);
  // Tyre tracks polish the lanes; repaired patches and tar seams break the surface.
  float lane=abs(mod(ax,3.3)-1.65);alb*=1.-.22*smoothstep(.35,.0,abs(lane-.8));
  float pat=step(.62,texture2D(uN,floor(nq/vec2(3.3,7.))*.37).r);alb*=1.-.28*pat;
  // Sampietrini: small basalt setts laid in offset rows, darker wet joints between them.
  vec2 sq=nq*vec2(7.4,7.142857);sq.x+=.5*mod(floor(sq.y),2.);sq.x+=.16*(m.b-.5);
  vec2 si=floor(sq),sf=fract(sq)-.5,sw=fwidth(q*7.3);si.y=mod(si.y,L*7.142857);
  float sd=clamp(1.25-max(sw.x,sw.y)*1.3,0.,1.),sh2=hash(si);
  float joint=smoothstep(.36,.49,max(abs(sf.x),abs(sf.y))+.06*(sh2-.5));
  alb*=mix(1.,(.72+.62*sh2)*(1.-.62*joint),sd);
  vec2 dome=sf*(1.-joint)*sd+(vec2(sh2,hash(si+9.))-.5)*.35*sd;
  // Paint
  float px=fwidth(q.x)+.004,pz=fwidth(q.y)+.004,mk=0.;
  mk=max(mk,line(ax-.13,.055,px));
  mk=max(mk,line(ax-3.3,.06,px)*smoothstep(0.,pz,mod(q.y,7.))*(1.-smoothstep(3.,3.+pz,mod(q.y,7.))));
  mk=max(mk,line(ax-6.6,.06,px));
  float cz=mod(q.y+56.,112.)-56.;
  float zebra=line(cz,1.7,pz)*step(ax,6.4)*smoothstep(-px,px,abs(mod(qx,1.)-.5)-.25);
  mk=mk*(1.-line(cz,3.,pz));
  mk=max(mk,zebra);mk=max(mk,line(cz-3.9,.2,pz)*step(ax,6.5)*step(0.,qx));mk*=1.-crs;
  alb=mix(alb,vec3(.42,.41,.38),mk*smoothstep(.22,.5,m.g*.6+a.r*.5));
  // Pavement slabs and kerb
  vec2 sl=abs(fract(q/.8)-.5);float gr=max(smoothstep(.485-px,.49,sl.x),smoothstep(.485-pz,.49,sl.y))*near;
  vec3 pav=vec3(.115,.108,.10)*(.6+.5*m.r+.3*a.g)*(1.-.5*gr);
  float sq2=max(smoothstep(12.45,12.55,ax),crs*step(8.8,ax));alb=mix(alb,pav,walk*(1.-sq2));alb*=1.+.35*sq2;
  alb=mix(alb,vec3(.20,.19,.18)*(.7+.5*m.g),line(ax-8.9,.1,px)*(1.-crs));
  float gutter=smoothstep(8.1,8.75,ax)*(1.-walk);
  float wet=mix(.55,1.,uRain);
  float pud=smoothstep(.50,.60,b.r*.62+a.g*.38+gutter*.22-walk*.05-(1.-uRain)*.045);
  float water=riv*step(13.3,ax);pud=mix(pud*(1.-tun),1.,water);alb=mix(alb,vec3(.012,.018,.016),water);wet=mix(wet*(1.-.55*tun),1.,water);
  alb*=mix(1.,.62,wet*(1.-pud))*(1.-.7*pud);
  // Light on the road
  vec3 li=lampLight(vP,vec3(0,1,0))+vec3(.012,.014,.022)+uAmb*(1.-.9*tunnel(q.y))+LAMP*.02;
  vec4 s=texture2D(uN,vec2(q.y/32.,.12+step(0.,q.x)*.5),1.);
  li+=mix(vec3(1.,.62,.34),mix(vec3(.5,1.,.65),vec3(1.,.4,.3),step(.5,s.g)),step(.5,s.b))*smoothstep(.42,.6,s.g)*smoothstep(6.5,12.5,ax)*step(ax,13.5)*.45*(1.-crs)*(1.-riv)*(1.-tun);li+=vec3(1.,.62,.30)*.10*sq2;
  vec2 rl=vP.xz-vec2(uCar.x,0.);float hc=cos(uHead),hs=sin(uHead),lz=rl.x*hs+rl.y*hc;
  float dz=-lz-uBox.y-.1,lx=rl.x*hc-rl.y*hs,wd=1.15+max(dz,0.)*.11;
  float beam=(exp(-(lx-.7)*(lx-.7)/(wd*wd))+exp(-(lx+.7)*(lx+.7)/(wd*wd)))*smoothstep(0.,4.5,dz)*exp(-dz/19.);
  li+=vec3(.86,.93,1.)*beam*2.6;
  float back=lz-2.;
  li+=vec3(1.,.04,.02)*exp(-lx*lx*.6)*smoothstep(-.2,.5,back)*exp(-max(back,0.)*.8)*(.35+1.5*uCar.z);
  vec2 sh=vec2(lx/(uBox.x+.17),lz/(uBox.y+.15));li*=1.-.93*(1.-smoothstep(.55,1.15,max(abs(sh.x),abs(sh.y))));
  vec3 col=alb*li;
  // Reflection: mirrored render, bent by the surface and smeared vertically where it is rough.
  vec2 nr=((m.rg-.5)*.7+(m2.rg-.5)*.4+dome*1.15*(1.-walk*(1.-sq2)))*(1.-.9*pud)*near;
  nr+=(ring(nq*3.,3.)+ring(nq*2.+7.3,2.)*.8)*(.10+.5*pud)*uRain*(1.-tun)*smoothstep(26.,4.,D);
  vec2 wv=vec2(texture2D(uN,q/16.+vec2(uT*.02,uT*.013)).r,texture2D(uN,q/8.-vec2(uT*.017,uT*.03)).g)-.5;nr=mix(nr,wv*2.6*exp(-D*.008),water);
  vec2 uv=vR.xy/vR.w+nr*vec2(.022,.05);
  float bl=mix(.030,.0035,pud)*(1.+walk)*mix(1.,.45,smoothstep(20.,120.,D));
  float j=(hash(gl_FragCoord.xy)-.5);
  vec3 rf=vec3(0.);float W=0.;
  for(int i=-3;i<=3;i++){float o=float(i)+j,w=exp(-o*o*.16);rf+=min(texture2D(tDiffuse,uv+vec2(o*bl*.12,o*bl)).rgb,vec3(9.))*w;W+=w;}
  rf/=W;
  float F=.022+.978*spow(1.-max(-V.y,0.),5.);
  col+=rf*mix(F*.85+.055,F+.09,pud)*wet*(1.-.35*walk);
  gl_FragColor=vec4(fog(col,vP),1.);
}`};

export const RAIN = {
vs: VERT + /* glsl */`
attribute vec4 aR;uniform float uV,uHead;varying float vA; // aR: xyz seed, w end of streak
void main(){
  vec3 fw=vec3(-sin(uHead),0.,-cos(uHead)),box=abs(fw.x)>.7?vec3(22.,9.,16.):vec3(16.,9.,22.);
  float fall=8.5+aR.x*2.;
  vec3 p=vec3(aR.x*box.x,aR.y*box.y-uT*fall,aR.z*box.z+uS);
  vec3 c=cameraPosition+fw*9.;
  p=mod(p-c+box*.5,box)+c-box*.5;
  p+=(vec3(.012,1.,0.)+fw*uV/fall)*aR.w*.016*fall;
  vec3 l=lampLight(p,vec3(0,1,0));
  vA=min(.10+dot(l,vec3(.33))*.34,.55)*smoothstep(.6,2.5,distance(p,cameraPosition))*uRain*(1.-tunnel(p.z-uS));
  gl_Position=proj(p);
}`,
fs:`precision highp float;varying float vA;void main(){gl_FragColor=vec4(vec3(1.,.84,.70)*clamp(vA,0.,1.)*.38,1.);}`};

export const SPRAY = {
vs: VERT + /* glsl */`
attribute vec3 aR;uniform vec4 uCar;uniform vec2 uBox;uniform float uPx,uHead;varying float vA,vS;varying vec3 vL;
void main(){
  float t=fract(aR.x+uT*(1.1+aR.y*.8)),sg=aR.z>.5?1.:-1.;
  vec3 p=vec3(uCar.x+sg*(uBox.x-.03+t*.35+(aR.y-.5)*.3),.12+t*(.35+aR.y*.7)*uCar.y,uBox.y-.5+t*(1.+uCar.y*5.));
  vS=aR.y;p.x+=sg*t*uCar.w*2.2;p.y+=uCar.w*(1.2*t-1.1*t*t)*(.5+aR.y);p.z-=uCar.w*1.6;vA=(1.-t)*smoothstep(0.,.12,t)*(uCar.y*uRain*(1.-tunnel(-uS))+uCar.w*2.4);
  float hc=cos(uHead),hs=sin(uHead);p.x-=uCar.x;p=vec3(uCar.x+p.x*hc+p.z*hs,p.y,p.z*hc-p.x*hs);vL=lampLight(p,vec3(0,1,0))+vec3(.5,.02,.01)*(1.-t);
  p.x+=bend(p.z);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*(.35+t*1.5)/max(-m.z,.5);
}`,
fs: COMMON + /* glsl */`
varying float vA,vS;varying vec3 vL;
void main(){vec2 c=gl_PointCoord-.5;float n=texture2D(uN,gl_PointCoord*.5+vS).r;
float a=smoothstep(.5,.05,length(c))*smoothstep(.25,.75,n)*vA;gl_FragColor=vec4(safe((vL*vec3(.30,.36,.42)+.02)*a*.20),1.);}`};

export const SKY = {
vs:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
fs: COMMON + `varying vec3 vD;void main(){vec3 d=unit(vD);d.y=max(d.y,0.);gl_FragColor=vec4(safe(sky(d)),1.);}`};

// Final image: speed blur, tone curve, colour grade, vignette and grain.
export const FINAL = {
uniforms:{tDiffuse:{value:null},uV:{value:0},uT:{value:0},uA:{value:1},uGlass:{value:0},uOld:{value:null},uMix:{value:0}},
vertexShader:`varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`,
fragmentShader:/* glsl */`
precision highp float;uniform sampler2D tDiffuse,uOld;uniform float uV,uT,uA,uGlass,uMix;varying vec2 vU;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 U0=vU;float blade=0.;
  if(uGlass>.01){ // drops on the windscreen bend the picture until the wiper sweeps them away
    vec2 pv=(vU-vec2(.5,-.28))*vec2(uA,1.);float pr=length(pv),an=clamp(atan(pv.x,pv.y)/(.25+.75*min(uA,1.3))*.5+.5,0.,1.);
    float ph=fract(uT/2.)*2.,since=ph<1.?(an<ph?ph-an:ph+an):(an>2.-ph?ph-2.+an:ph-an),at=ph<1.?ph:2.-ph;
    float cover=smoothstep(.02,1.1,since)*uGlass;vec2 off=vec2(0.);
    for(int k=0;k<2;k++){float z=k==0?11.:19.;vec2 g=vU*vec2(uA,1.)*z,i=floor(g),f=fract(g)-.5;float a=h(i+float(k)*7.),b2=h(i+3.7),life=fract(uT*.2+a);
      vec2 d=f-(vec2(a,b2)-.5)*.55;d.y*=.82;float rad=.10+.20*b2,m=smoothstep(rad,rad*.45,length(d))*step(.35,h(i+9.1))*(1.-life);off-=d/z*m*3.;}
    U0+=off*cover;blade=smoothstep(.007,.003,abs(an-at)*pr)*step(.2,pr)*step(pr,1.2)*uGlass;
  }
  vec2 c=U0-vec2(.5,.52);float r=length(c*vec2(min(uA,1.),1./max(uA,1.)));
  float k=uV*.085*smoothstep(.16,.62,r),j=h(gl_FragCoord.xy+fract(uT)*61.);
  vec3 col=vec3(0.);
  for(int i=0;i<6;i++){float s=1.-k*(float(i)+j)/6.;col+=texture2D(tDiffuse,c*s+vec2(.5,.52)).rgb;}
  col/=6.;
  float ca=.0008*r;
  col.r=mix(col.r,texture2D(tDiffuse,U0+c*ca*2.).r,.5);col.b=mix(col.b,texture2D(tDiffuse,U0-c*ca*2.).b,.5);
  col*=1.-.88*blade;col*=1.38;
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,.00001,1.),vec3(1./2.2));
  col=mix(col,col*col*(3.-2.*col),.35);
  float l=dot(col,vec3(.3,.59,.11));
  col=mix(col,col*vec3(.93,1.,1.07),(1.-l)*.6);
  col*=1.-.42*smoothstep(.3,.85,r);
  col+=(j-.5)*.018;
  if(uMix>.001)col=mix(col,texture2D(uOld,vU).rgb,uMix); // dissolve between two streets
  gl_FragColor=vec4(col,1.);
}`};

// Pick-up marker of the taxi game, and sparks from a collision.
export const MARK = {
vs: VERT + `uniform vec4 uMark;varying float vY;varying vec3 vP;void main(){vec3 p=position+vec3(uMark.x,0.,uMark.y);vP=p;vY=uv.y;gl_Position=proj(p);}`,
fs: COMMON + `uniform vec4 uMark;varying float vY;varying vec3 vP;void main(){float a=spow(1.-vY,2.2)*(.75+.25*sin(uT*4.-vY*9.))*uMark.w;
vec3 c=mix(vec3(1.,.72,.12),vec3(.15,1.,.55),uMark.z);gl_FragColor=vec4(safe(c*a*1.1*exp(-distance(vP,cameraPosition)*.003)),1.);}`};
export const SPARK = {
vs: VERT + `attribute vec3 aR;uniform vec4 uHit;uniform float uPx;varying float vA;void main(){float t=uHit.w*(.7+aR.x*.6);
vec3 p=vec3(uHit.x,.55,uHit.y)+vec3((aR.x-.5)*6.,aR.y*4.,(aR.z-.3)*7.)*t;p.y=max(p.y-4.9*t*t,.02);p.x+=bend(p.z);vA=max(1.-t/.9,0.)*step(.001,uHit.w);
vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*.035/max(-m.z,.5)*(.5+aR.y);}`,
fs:`precision highp float;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.55,.16)*6.*vA*smoothstep(.5,.1,d),1.);}`};
