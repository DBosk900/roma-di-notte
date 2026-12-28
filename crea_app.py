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
<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" type="image/png" href="icon-192.png">
<style>''')
r('</style>', '''.avb{position:fixed;z-index:5;left:max(14px,env(safe-area-inset-left));right:max(14px,env(safe-area-inset-right));top:calc(max(12px,env(safe-area-inset-top)) + 54px);max-width:420px;margin:0 auto;display:flex;align-items:center;gap:10px;background:#10141c;border:1px solid var(--line);border-radius:12px;padding:8px 8px 8px 14px;font-size:15px}.avb span{flex:1}.avb button{flex:none}
</style>''')
r('</body>', '''<div id="agg" class="avb" hidden><span role="status">C'è una nuova versione.</span><button class="main" id="aggb">Aggiorna ora</button></div>
<div id="ins" class="avb" hidden><span id="inst">Per installarla: tocca Condividi, poi Aggiungi alla schermata Home.</span><button id="insb">Ho capito</button></div>
<script>
if('serviceWorker'in navigator&&location.protocol!=='file:'){
  const E=i=>document.getElementById(i),g=E('agg'),app=navigator.standalone||matchMedia('(display-mode:standalone)').matches;let chiesto=false,ult=Date.now(),letto=false;try{letto=localStorage.getItem('roma-ins')}catch{}
  if(/Android/.test(navigator.userAgent))E('inst').textContent='Per installarla: apri il menu del browser, poi Installa app o Aggiungi a schermata Home.';
  navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(r=>{if(!app&&!letto)E('ins').hidden=false;const v=()=>{if(r.waiting&&navigator.serviceWorker.controller){E('ins').hidden=true;g.hidden=false}};v();r.addEventListener('updatefound',()=>{const n=r.installing;n&&n.addEventListener('statechange',v)});
    E('aggb').onclick=()=>{chiesto=true;if(r.waiting)r.waiting.postMessage('attiva');else location.reload()};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-ult>18e5){ult=Date.now();r.update().catch(()=>{})}})}).catch(()=>{});
  E('insb').onclick=()=>{E('ins').hidden=true;try{localStorage.setItem('roma-ins','1')}catch{}};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(chiesto)location.reload()});
  if(app&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
}
</script>
</body>''')
(A / 'index.html').write_text(s)
for f in R.glob('*.js'): shutil.copy(f, A / f.name)
for d in ('lib', 'caratteri'): shutil.copytree(R / d, A / d)
for f in (R / 'icone').iterdir(): shutil.copy(f, A / f.name)
I = lambda n, z, **k: {'src': n, 'sizes': z, 'type': 'image/png', **k}
(A / 'manifest.webmanifest').write_text(json.dumps({'id': './', 'name': 'Roma di notte', 'short_name': 'Roma di notte', 'lang': 'it', 'description': 'Guida per le strade di Roma, di notte e sotto la pioggia.', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'any', 'background_color': '#07090e', 'theme_color': '#07090e', 'categories': ['games'], 'icons': [I('icon-192.png', '192x192'), I('icon-512.png', '512x512'), I('icon-maskable.png', '512x512', purpose='maskable')]}, ensure_ascii=False))
l = sorted(str(f.relative_to(A)) for f in A.rglob('*') if f.is_file() and f.suffix != '.txt')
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
