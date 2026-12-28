#!/usr/bin/env python3
"""Crea docs/, la versione di Roma di notte da installare sul telefono."""
import hashlib, json, pathlib, shutil
R = pathlib.Path(__file__).parent; A = R / 'docs'
if A.exists(): shutil.rmtree(A)
A.mkdir()
s = (R / 'index.html').read_text()
def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80])
    s = s.replace(a, b)
i = s.index('<meta name="claude:search"'); s = s[:i] + s[s.index('>', i) + 2:]
r('<style>', '''<meta name="theme-color" content="#07090e"><meta name="description" content="Guida per le strade di Roma, di notte e sotto la pioggia.">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Roma di notte"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta property="og:type" content="website"><meta property="og:title" content="Roma di notte"><meta property="og:description" content="Gioco di guida 3D gratuito. Apri il link per installarlo sul telefono."><meta property="og:url" content="https://dbosk900.github.io/roma-di-notte/"><meta property="og:image" content="https://dbosk900.github.io/roma-di-notte/anteprima.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" type="image/png" href="icon-192.png">
<style>''')
r('</style>', '''.avb{position:fixed;z-index:5;left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));top:calc(max(12px,env(safe-area-inset-top)) + 54px);max-width:420px;margin:0 auto;display:flex;align-items:center;gap:10px;background:#10141c;border:1px solid var(--line);border-radius:12px;padding:8px 8px 8px 14px;font-size:15px}.avb span{flex:1}.avb button{flex:none}
#guida{position:fixed;inset:0;z-index:9;background:#07090e url(guida.jpg) center -70px/100% auto no-repeat;overflow-y:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column}
#guida:before{content:"";flex:1 0 26vh;min-height:150px}
#guida>div{background:linear-gradient(transparent,#07090e 90px);padding:56px max(20px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}#guida>div>*{max-width:440px;margin-left:auto;margin-right:auto}
#guida h1{font-size:38px;line-height:1.05;margin-top:0;margin-bottom:6px;font-weight:600}#guida p{margin-top:0;margin-bottom:14px}
#guida ol{list-style:none;padding:0;margin-top:0;margin-bottom:14px;counter-reset:p}
#guida li{counter-increment:p;display:grid;grid-template-columns:30px 1fr auto;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--line)}
#guida li:before{content:counter(p);width:30px;height:30px;border-radius:50%;background:var(--gold);color:var(--dark);font-weight:600;display:grid;place-items:center}
#guida li small{display:block;font-size:14px;color:#c9c6bd}#guida svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#guida button{width:100%;min-height:50px}#guida #prova{background:none;border:0;font-weight:500;color:#c9c6bd;text-decoration:underline;text-underline-offset:3px;min-height:44px;display:block}
@media(orientation:landscape){#guida{background-size:auto 100%;background-position:left top}#guida:before{display:none}#guida>div{margin:0 0 auto auto;width:min(60%,520px);background:#07090e;min-height:100%;padding-top:24px}}
</style>''')
r('</body>', '''<div id="agg" class="avb" hidden><span role="status">C'è una nuova versione.</span><button class="main" id="aggb">Aggiorna ora</button></div>
<main id="guida" hidden><div><h1>Roma di notte</h1><p id="gt"></p><ol id="gl"></ol><button id="gi" class="main" hidden></button><button id="prova">Gioca nel browser senza installare</button></div></main>
<script>
{
  const E=i=>document.getElementById(i),ua=navigator.userAgent,app=navigator.standalone||matchMedia('(display-mode:standalone)').matches;
  const gioca=()=>{E('guida').hidden=true;import('./scene.js').catch(()=>{const l=E('load');l.style.opacity=1;l.textContent='Il gioco non si è caricato. Controlla la connessione e riapri la pagina.'})};
  if(app)gioca();else{
    const ios=/iPhone|iPad|iPod/.test(ua)||/Macintosh/.test(ua)&&navigator.maxTouchPoints>1,android=/Android/.test(ua),dentro=/FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|TikTok|musical_ly|Line[/]/.test(ua);
    const I={cond:'<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>',piu:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',punti:'<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.2"/>',casa:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M7.5 14h9l-1.4-4H8.9z"/>',fuori:'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'};
    const passi=l=>{E('gl').innerHTML=l.map(([t,d,i])=>`<li><span>${t}<small>${d}</small></span><svg viewBox="0 0 24 24" aria-hidden="true">${I[i]}</svg></li>`).join('')},tasto=(t,f)=>{const b=E('gi');b.textContent=t;b.onclick=f;b.hidden=false};
    const copia=()=>{const u=location.origin+location.pathname,ok=()=>{E('gi').textContent='Link copiato'},no=()=>{E('gi').textContent=u};navigator.clipboard?navigator.clipboard.writeText(u).then(ok,no):no()};
    E('guida').hidden=false;E('prova').onclick=gioca;
    if(dentro&&(ios||android)){const b=ios?'Safari':'Chrome';E('gt').textContent=`Per installarlo devi aprirlo in ${b}: da questa app non si può.`;passi([['Tocca il menu di questa app','Di solito è in alto a destra','punti'],[`Scegli Apri in ${b}`,'Può chiamarsi Apri nel browser','fuori'],['Segui i passaggi che vedrai lì','Oppure copia il link e incollalo tu','piu']]);tasto('Copia il link',copia)}
    else if(ios){E('gt').textContent='Installalo in tre tocchi: si apre a schermo intero e funziona anche senza connessione.';passi([['Tocca Condividi','Se non lo vedi, tocca prima i tre puntini','cond'],['Scegli Aggiungi alla schermata Home','Scorri in basso se serve, poi tocca Aggiungi','piu'],['Apri il gioco dalla nuova icona','Guadagni e veicoli si salvano lì','casa']])}
    else if(android){E('gt').textContent='Installalo: si apre a schermo intero e funziona anche senza connessione.';passi([['Tocca i tre puntini in alto','Sono nel menu di Chrome','punti'],['Scegli Installa app','Può chiamarsi Aggiungi a schermata Home','piu'],['Apri il gioco dalla nuova icona','Guadagni e veicoli si salvano lì','casa']])}
    else{E('gt').textContent='È pensato per il telefono: apri questo link da lì per installarlo. Dal computer puoi provarlo nel browser.';tasto('Copia il link',copia)}
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(dentro)return;E('gl').hidden=true;tasto('Installa',async()=>{e.prompt();if((await e.userChoice).outcome!=='accepted'){E('gi').hidden=true;E('gl').hidden=false}})});
    addEventListener('appinstalled',()=>{E('gl').hidden=E('gi').hidden=true;E('gt').textContent='Installato. Ora apri il gioco dalla sua icona.'});
  }
  E('cond').onclick=async()=>{const u=location.origin+location.pathname;try{if(navigator.share)await navigator.share({title:'Roma di notte',text:'Prova questo gioco di guida: apri il link e segui i passaggi per installarlo.',url:u});else{await navigator.clipboard.writeText(u);E('cond').textContent='Link copiato'}}catch{}};
  if('serviceWorker'in navigator&&location.protocol!=='file:'){
    const g=E('agg');let chiesto=false,ult=Date.now();
    navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(r=>{const v=()=>{if(r.waiting&&navigator.serviceWorker.controller)g.hidden=false};v();r.addEventListener('updatefound',()=>{const n=r.installing;n&&n.addEventListener('statechange',v)});
      E('aggb').onclick=()=>{chiesto=true;if(r.waiting)r.waiting.postMessage('attiva');else location.reload()};
      document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-ult>18e5){ult=Date.now();r.update().catch(()=>{})}})}).catch(()=>{});
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(chiesto)location.reload()});
    if(app&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  }
}
</script>
</body>''')
r('<script type="module" src="./scene.js"></script>\n', '')
r('  <button id="close" class="wide main">', '  <button id="cond" class="wide">Condividi il gioco</button>\n  <button id="close" class="wide main">')
(A / 'index.html').write_text(s)
for f in R.glob('*.js'): shutil.copy(f, A / f.name)
for d in ('lib', 'caratteri'): shutil.copytree(R / d, A / d)
for f in (R / 'icone').iterdir(): shutil.copy(f, A / f.name)
I = lambda n, z, **k: {'src': n, 'sizes': z, 'type': 'image/png', **k}
(A / 'manifest.webmanifest').write_text(json.dumps({'id': './', 'name': 'Roma di notte', 'short_name': 'Roma di notte', 'lang': 'it', 'description': 'Guida per le strade di Roma, di notte e sotto la pioggia.', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any', 'background_color': '#07090e', 'theme_color': '#07090e', 'categories': ['games'], 'icons': [I('icon-192.png', '192x192'), I('icon-512.png', '512x512'), I('icon-maskable.png', '512x512', purpose='maskable')]}, ensure_ascii=False))
l = sorted(str(f.relative_to(A)) for f in A.rglob('*') if f.is_file() and f.suffix != '.txt' and f.name != 'anteprima.jpg')
v = hashlib.sha256(b''.join(f.encode() + (A / f).read_bytes() for f in l)).hexdigest()[:10]
(A / 'sw.js').write_text("""// Salva il gioco sul dispositivo, così parte anche senza connessione.
const V='roma-app-%s',F=%s;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='attiva')self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('roma-app-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;const u=e.request.mode==='navigate'?'./':e.request;e.respondWith(caches.open(V).then(c=>c.match(u,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
""" % (v, json.dumps(['./'] + [f for f in l if f != 'index.html'])))
(A / '.nojekyll').write_text('')
print('versione', v, sum(f.stat().st_size for f in A.rglob('*') if f.is_file()) // 1024, 'KB')
