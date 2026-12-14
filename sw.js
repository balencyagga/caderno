/* Guarda o aplicativo no aparelho. __V__ muda a cada versao publicada. */
const V='caderno-305748b1',PURE='https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js',FONT='https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap';
const must=['./','offline.js','letra.js','manifest.webmanifest','icon-180.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(V);
  await c.addAll([...must.map(u=>new Request(u,{cache:'reload'})),PURE]);
  try{const r=await fetch(FONT),t=await r.clone().text();await c.put(FONT,r);await Promise.all([...new Set(t.match(/https:\/\/fonts\.gstatic\.com[^)]+/g)||[])].map(async u=>c.put(u,await fetch(u))))}catch{}
  await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('caderno-')&&k!==V)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET'||q.url.startsWith('https://api.github.com'))return;
  e.respondWith((async()=>{const c=await caches.open(V),m=await c.match(q.mode==='navigate'?'./':q,{ignoreVary:true})||(q.url.includes('/leitor/')&&await (await caches.open('leitor-1')).match(q,{ignoreVary:true}));return m||fetch(q)})())});
