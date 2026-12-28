// Taxi shift: collect a passenger at the kerb, reach the destination in time, earn fare and tips.
import {L,mod} from './map.js';
export const PLACES=[['Vittoriano',1625],['Via del Traforo',1476],['Castel Sant’Angelo',1136],['Hotel del Ponte',862],['Chiesa dell’Obelisco',704],['Foro Romano',508],['Colosseo',300]];
export function createGame(say,done,ring=()=>{}){
  const g={on:false,stage:'',place:null,w:0,time:0,max:1,money:0,trips:0,tips:0,fines:0,hold:0,late:false,dist:0};
  const ahead=(w,to)=>mod(w-to,L);
  function next(w,min,max){
    const l=PLACES.map(p=>({p,d:ahead(w,p[1])})).filter(o=>o.d>min&&o.d<max&&o.p!==g.place).sort((a,b)=>a.d-b.d);
    return l[g.stage==='ride'?Math.floor(Math.random()*l.length):0]||{p:PLACES[0],d:ahead(w,PLACES[0][1])};
  }
  const go=(stage,w,min,max,slack,pace)=>{g.stage=stage;const n=next(w,min,max);g.place=n.p;g.w=n.p[1];g.trip=g.dist=n.d;g.max=g.time=n.d/pace+slack;g.late=false;g.hold=0;g.tips=g.fines=0;g.seen=g.turned=false};
  g.jump=()=>{g.seen=false;if(g.on&&!g.turned){g.turned=true;g.time+=8}}; // the car changed avenue
  g.after=w=>{const d=mod(w-g.w,L);return g.seen&&d>L-300?0:d};
  g.start=w=>{Object.assign(g,{on:true,money:0,trips:0,place:null});go('fetch',w,90,900,22,13);say('Raggiungi il cliente')};
  g.stop=why=>{if(!g.on)return;g.on=false;done(why,g.money,g.trips)};
  g.event=(kind)=>{
    if(!g.on)return kind==='hit'?0:null;
    if(kind==='near'&&g.stage==='ride'){g.tips+=1;say('Sorpasso al pelo! +1 €')}
    if(kind==='hit'){g.fines+=2;g.time-=2;say('Botta! −2 € e −2 secondi')}
    if(kind==='red'){g.fines+=3;say('Rosso! Multa di 3 €');ring('bad')}
    if(kind==='walk'){g.fines+=5;say('Attento ai pedoni! −5 €')}
  };
  g.update=(dt,w,x,v)=>{
    if(!g.on)return;
    let d=mod(w-g.w,L);if(d<60)g.seen=true;if(g.seen&&d>L-300)d-=L; // negative once driven past
    g.dist=d;g.time-=dt;
    if(d<-26){
      if(g.stage==='fetch'){say('Cliente perso, ce n’è un altro più avanti');const t=g.time;go('fetch',w,90,900,16,13);g.time=Math.max(g.time*.8,t);return}
      g.w=mod(w-150,L);g.late=true;g.seen=false;say('Destinazione superata: accosta più avanti');return;
    }
    if(g.time<=0){g.stop(g.stage==='ride'?'Tempo scaduto: il cliente è sceso.':'Tempo scaduto: il cliente ha preso un altro taxi.');return}
    if(Math.abs(d)<11&&x>2.2&&v<1.6){
      if((g.hold+=dt)>.9){
        if(g.stage==='fetch'){const f=g.fines;ring('door');go('ride',w,330,1500,17,14+Math.min(g.trips,10)*.6);g.fines=f;say('A bordo! Si va: '+g.place[0])}
        else{const fare=Math.round((4+g.trip/90)*(g.late?.6:1)),tip=Math.round(Math.max(g.time,0)/4*(g.bonus||1))+g.tips,sum=Math.max(fare+tip-g.fines,0);g.money+=sum;g.trips++;ring('door');ring('cash');say(`+${sum} € (corsa ${fare}, mancia ${tip}${g.fines?', multe −'+g.fines:''})`);
          go('fetch',w,90,900,Math.max(20-g.trips,12),13)}
      }
    }else g.hold=0;
  };
  return g;
}
