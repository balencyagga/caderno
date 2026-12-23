/* Versao instalada: guarda tudo neste aparelho (IndexedDB) e, se a pessoa conectar, sincroniza com um repositorio privado do GitHub. */
(()=>{
if(window.claude)return;
const rq=q=>new Promise((r,j)=>{q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const done=t=>new Promise((r,j)=>{t.oncomplete=()=>r();t.onerror=t.onabort=()=>{const q=t.error?.name==='QuotaExceededError';if(!q)con=null;j({code:q?'quota_exceeded':'unavailable',message:String(t.error)})}});
/* o iOS derruba a conexao com o banco em segundo plano: aqui ela e reaberta quando preciso */
let con=null;const conn=()=>con??=new Promise((r,j)=>{const q=indexedDB.open('caderno-dados',1);q.onupgradeneeded=()=>{for(const s of ['docs','dirty','meta'])q.result.createObjectStore(s)};q.onsuccess=()=>{q.result.onclose=()=>{con=null};r(q.result)};q.onerror=()=>{con=null;j(q.error)}});
const tx=async(s,m='readonly')=>{try{return (await conn()).transaction(s,m)}catch(e){con=null;return (await conn()).transaction(s,m)}};
const key=p=>{const i=p.lastIndexOf('/');return [p.slice(0,i),p.slice(i+1)]};
const L=new Map(),on=(k,f)=>{L.has(k)||L.set(k,new Set());L.get(k).add(f);return()=>L.get(k).delete(f)},tell=p=>{for(const k of ['d:'+p,'c:'+key(p)[0]])for(const f of L.get(k)||[])f()};
const snap=(id,d)=>({id,exists:d!==undefined,data:()=>d,metadata:{fromCache:false,hasPendingWrites:false}});
const rd=async(s,k)=>rq((await tx(s)).objectStore(s).get(k));
const readCol=async c=>{const o=(await tx('docs')).objectStore('docs'),R=IDBKeyRange.bound([c,''],[c,'\uffff']),[k,v]=await Promise.all([rq(o.getAllKeys(R)),rq(o.getAll(R))]);return k.map((x,i)=>snap(x[1],v[i]))};
/* grava documento e marca para envio na mesma transacao */
async function write(p,d,mark){const t=(await tx(['docs','dirty'],'readwrite')),o=t.objectStore('docs'),m=t.objectStore('dirty');d===undefined?o.delete(key(p)):o.put(d,key(p));mark===null?m.delete(p):m.put(mark,p);await done(t);tell(p)}
/* grava so se nada mudou aqui desde a leitura; senao devolve false */
async function writeIf(p,d,was,mark){const t=await tx(['docs','dirty'],'readwrite'),o=t.objectStore('docs'),m=t.objectStore('dirty');let ok=true;const q=m.get(p);q.onsuccess=()=>{if(q.result!==was){ok=false;return}d===undefined?o.delete(key(p)):o.put(d,key(p));mark===null?m.delete(p):m.put(mark,p)};await done(t);if(ok)tell(p);return ok}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const live=(k,get)=>(next,err)=>{let off=false,n=0;const f=async()=>{const me=++n;try{const v=await get();if(!off&&me===n)next(v)}catch(e){err?.({code:'unavailable',message:String(e)})}},u=on(k,f);f();return()=>{off=true;u()}};
const doc=p=>{const g=async()=>snap(key(p)[1],await rd('docs',key(p)));return{id:key(p)[1],path:p,get:g,set:async d=>{await write(p,d,d.n||uid());later()},delete:async()=>{await write(p,undefined,'del:'+uid());later()},onSnapshot:live('d:'+p,g)}};
const collection=c=>{const g=async()=>({docs:await readCol(c),metadata:{fromCache:false}});return{get:g,onSnapshot:live('c:'+c,g)}};

/* ---------- sincronizacao ---------- */
let cfg=null,st=null,run=null,timer=0,msg='',last=0;const subs=new Set(),say=m=>{msg=m;subs.forEach(f=>f())};
const meta=async(k,v)=>{const t=(await tx('meta','readwrite'));t.objectStore('meta').put(v,k);await done(t)};
const boot=(async()=>{cfg=await rd('meta','cfg')||null;st=await rd('meta','st')||{head:'',files:{}};last=await rd('meta','last')||0;if(cfg)sync()})();
const later=(ms=8000)=>{if(!cfg)return;clearTimeout(timer);timer=setTimeout(sync,ms)};
async function api(path,method='GET',body){
  let r;try{r=await fetch('https://api.github.com/repos/'+cfg.repo+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+cfg.key,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body&&JSON.stringify(body)})}catch{throw{off:true,text:'Sem internet. Sincronizo quando ela voltar.'}}
  if(r.ok)return r.status===204?null:r.json();
  const lim=r.status===403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0'),code=lim?429:r.status;
  throw{status:code,text:{401:'A chave foi recusada ou venceu.',403:'O GitHub recusou o acesso. Confira a permissão da chave.',404:'Repositório não encontrado. Confira o nome e a permissão da chave.',429:'O GitHub pediu uma pausa. Tento de novo depois.'}[code]||'O GitHub respondeu com erro '+r.status+'.'}}
const enc=s=>new TextEncoder().encode(s),un64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s)};
const sha=async b=>{const h=enc('blob '+b.length+'\0'),a=new Uint8Array(h.length+b.length);a.set(h);a.set(b,h.length);return [...new Uint8Array(await crypto.subtle.digest('SHA-1',a))].map(x=>x.toString(16).padStart(2,'0')).join('')};
const D='dados/',R='leitura/',file=p=>D+p+'.json',path=f=>f.slice(D.length,-5);
/* entrada/*.txt: anotacoes enviadas de fora do app (Atalhos). O id vem do nome do arquivo, para dois aparelhos nao duplicarem a mesma nota */
const X='entrada/',xid=f=>'e'+f.slice(X.length).replace(/\W/g,'').toLowerCase().slice(0,60);
async function entrada(){const ok=[];for(const f of Object.keys(st.files)){if(!f.startsWith(X)||!/\.(txt|md)$/i.test(f))continue;const id=xid(f)+st.files[f].slice(0,10);
    if(await rd('docs',['pages',id])===undefined){const t=un64((await api('/git/blobs/'+st.files[f])).content).replace(/\r\n?/g,'\n').trim();
      if(t){const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),links=[],u=Date.now(),n=uid();
        const html=t.split('\n').filter(x=>x.trim()).map(x=>'<p>'+x.split(/(https?:\/\/[^\s<>"]+)/).map((y,i)=>i%2?(links.push({u:y.slice(0,1000),t:y.slice(0,200)}),'<a href="'+esc(y)+'">'+esc(y)+'</a>'):esc(y)).join('')+'</p>').join('');
        await write('pages/'+id+'/body/main',{html,u,n},n);await write('pages/'+id,{sec:'notas',inb:1,title:t.split('\n')[0].trim().slice(0,100),text:t.slice(0,60000),links:links.slice(0,200),paper:'liso',order:u,u,n},n)}}
    ok.push(f)}return ok}
async function dirty(){const o=(await tx('dirty')).objectStore('dirty'),[k,v]=await Promise.all([rq(o.getAllKeys()),rq(o.getAll())]);return new Map(k.map((x,i)=>[x,v[i]]))}
function sync(){clearTimeout(timer);if(!cfg)return Promise.resolve();return run??=(async()=>{say('Sincronizando…');
  try{for(let i=0;;i++){try{await once();break}catch(e){if((e.status===422||e.status===409)&&i<3)continue;throw e}}last=Date.now();await meta('last',last);say('')}
  catch(e){if(!cfg)return say('');console.warn('sync',e);say(e.text||'Não consegui sincronizar agora.');if(!e.off&&![401,403,404].includes(e.status))later(60000)}})().finally(()=>{run=null})}
async function once(){
  let head;try{head=(await api('/git/ref/heads/'+cfg.branch)).object.sha}catch(e){if(e.status!==404&&e.status!==409)throw e;
    await api('/contents/LEIA-ME.md','PUT',{message:'Início',content:b64(enc('# Notas do Meu caderno\n\nCópia sincronizada pelo aplicativo.\n\n- `leitura/INDICE.md`: lista de tudo, boa para começar.\n- `leitura/*.md` e `*.png`: cada página em texto e as imagens do manuscrito.\n- `dados/`: formato interno do aplicativo.\n'))});head=(await api('/git/ref/heads/'+cfg.branch)).object.sha}
  const root=(await api('/git/commits/'+head)).tree.sha;
  if(head!==st.head){const t=await api('/git/trees/'+root+'?recursive=1');if(t.truncated)throw{text:'O repositório ficou grande demais para sincronizar.'};
    const now={};for(const f of t.tree)if(f.type==='blob')now[f.path]=f.sha;
    const get=Object.keys(now).filter(f=>f.startsWith(D)&&f.endsWith('.json')&&now[f]!==st.files[f]),gone=Object.keys(st.files).filter(f=>f.startsWith(D)&&!now[f]);
    for(let i=0;i<get.length;i+=6){const g=get.slice(i,i+6),v=await Promise.all(g.map(f=>api('/git/blobs/'+now[f])));for(let j=0;j<g.length;j++)await merge(path(g[j]),JSON.parse(un64(v[j].content)))}
    const dd=await dirty();for(const f of gone)if(!dd.has(path(f)))await writeIf(path(f),undefined,undefined,null);
    st={head,files:now};await meta('st',st)}
  const vindas=await entrada(),dd=await dirty();if(!dd.size&&!vindas.length)return;
  const tree=[],files={...st.files},pg=new Map();
  const add=async(f,txt)=>{const s=await sha(enc(txt));if(files[f]===s)return;tree.push({path:f,mode:'100644',type:'blob',content:txt});files[f]=s};
  const rm=f=>{if(files[f]){tree.push({path:f,mode:'100644',type:'blob',sha:null});delete files[f]}};
  vindas.forEach(rm);
  for(const [p] of dd){const d=await rd('docs',key(p));d===undefined?rm(file(p)):await add(file(p),JSON.stringify(d));const m=/^pages\/([^/]+)(\/ink\/)?/.exec(p);if(m)pg.set(m[1],pg.get(m[1])||!!m[2])}
  const C=async c=>new Map((await readCol(c)).map(s=>[s.id,s.data()])),N=await C('notebooks'),S=await C('sections'),P=await C('pages');
  const where=p=>{if(p.sec==='notas')return'Notas';const s=S.get(p.sec),n=N.get(s?.nb);return !s||s.trash||!n||n.trash?null:n.name+' / '+s.name},when=u=>new Date(u||0).toLocaleString('pt-BR');
  for(const [id,ink] of pg){const p=P.get(id),w=p&&!p.trash&&where(p),pics=()=>Object.keys(files).filter(f=>f.startsWith(R+id+'-'));
    if(!w){pics().forEach(rm);rm(R+id+'.md');continue}
    if(ink){const im=await window.cadernoApp.shots(id),keep=new Set();for(let i=0;i<im.length;i++){const b=new Uint8Array(await im[i].arrayBuffer()),f=R+id+'-'+(i+1)+'.png',s=await sha(b);keep.add(f);if(files[f]!==s){const r=await api('/git/blobs','POST',{content:b64(b),encoding:'base64'});tree.push({path:f,mode:'100644',type:'blob',sha:r.sha});files[f]=r.sha}}pics().filter(f=>!keep.has(f)).forEach(rm)}
    await add(R+id+'.md','# '+(p.title||'Sem título')+'\n\nOnde: '+w+'  \nAtualizada: '+when(p.u)+'\n\n'+(p.text||'')+'\n'+(p.links?.length?'\n## Links\n\n'+p.links.map(l=>'- '+l.t+' '+l.u).join('\n')+'\n':'')+(p.inkText?'\n## Manuscrito transcrito\n\n'+p.inkText+'\n':'')+(pics().length?'\n## Manuscrito\n\n'+pics().sort().map(f=>'![Manuscrito]('+f.slice(R.length)+')').join('\n')+'\n':''))}
  await add(R+'INDICE.md','# Índice\n\n'+[...P].filter(([,p])=>!p.trash&&where(p)).map(([id,p])=>'- '+where(p)+': ['+(p.title||'Sem título').replace(/[\[\]]/g,'')+']('+id+'.md)').sort().join('\n')+'\n');
  if(tree.length){const t=await api('/git/trees','POST',{base_tree:root,tree}),c=await api('/git/commits','POST',{message:'Notas atualizadas',tree:t.sha,parents:[head]});await api('/git/refs/heads/'+cfg.branch,'PATCH',{sha:c.sha,force:false});st={head:c.sha,files};await meta('st',st)}
  const t=(await tx('dirty','readwrite')),o=t.objectStore('dirty');for(const [p,v] of dd){const q=o.get(p);q.onsuccess=()=>{if(q.result===v)o.delete(p)}}await done(t);
  if((await dirty()).size)later();
}
/* junta o que veio de outro aparelho sem perder o que mudou aqui */
async function merge(p,r){
  const again=async ok=>ok?undefined:merge(p,r),mine=(await dirty()).get(p),l=await rd('docs',key(p));
  if(!mine||mine.startsWith('del:')||l===undefined||l.n===r.n)return again(await writeIf(p,r,mine,null));
  if(p.includes('/ink/')){const n=uid();return again(await writeIf(p,{...l,s:[...new Set([...(r.s||[]),...(l.s||[])])],u:Date.now(),n},mine,n))}
  const newer=(l.u||0)>=(r.u||0);
  if(p.endsWith('/body/main')&&l.html!==r.html){const old=newer?r:l,n=uid(),pid=p.split('/')[1],id='v'+pid+(old.n||old.u||''),pg=await rd('docs',['pages',pid])||{sec:'notas'};
    /* id fixo: repetir a sincronizacao depois de uma queda nao cria outra copia */
    if(await rd('docs',['pages',id])===undefined){const x=new DOMParser().parseFromString(old.html||'','text/html').body;x.querySelectorAll('p,li,h1,h2,blockquote').forEach(e=>e.append('\n'));
    await write('pages/'+id+'/body/main',{html:old.html,u:Date.now(),n},n);await write('pages/'+id,{sec:pg.sec,paper:pg.paper,title:(pg.title||'Sem título')+' (outra versão)',text:x.textContent.trim().slice(0,60000),links:[],order:Date.now(),u:Date.now(),n},n)}}
  return newer?undefined:again(await writeIf(p,r,mine,null))}
async function connect(repo,k){repo=repo.trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$|\/+$/g,'');if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw{text:'Escreva o repositório como usuario/nome.'};
  const old=cfg;cfg={repo,key:k.trim(),branch:'main'};try{const r=await api('');if(!r.private)throw{text:'Este repositório é público. Torne-o privado antes de conectar.'};cfg.branch=r.default_branch||'main'}catch(e){cfg=old;throw e}
  await meta('cfg',cfg);st={head:'',files:{}};await meta('st',st);
  const t=(await tx(['docs','dirty'],'readwrite')),o=t.objectStore('docs').openCursor(),m=t.objectStore('dirty');o.onsuccess=()=>{const c=o.result;if(c){m.put(c.value.n||'x',c.key.join('/'));c.continue()}};await done(t);await sync();if(msg)throw{text:msg}}
async function disconnect(){cfg=null;clearTimeout(timer);const t=(await tx('meta','readwrite'));t.objectStore('meta').delete('cfg');await done(t);say('')}
addEventListener('online',()=>later(500));document.addEventListener('visibilitychange',()=>later(document.hidden?300:800));
const isIOS='standalone' in navigator&&navigator.maxTouchPoints>0;
window.cadernoLocal={
  use:async n=>({db:{doc,collection},assets:{upload:b=>new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r({local:f.result});f.onerror=j;f.readAsDataURL(b)})},
    downloads:{save:async({filename,data})=>{const f=new File([data],filename,{type:data.type});if(isIOS&&navigator.canShare?.({files:[f]}))return navigator.share({files:[f]});const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}}})[n]||null,
  sync,connect,disconnect,boot,onChange:f=>subs.add(f),info:async()=>({on:!!cfg,repo:cfg?.repo,msg,last,wait:(await dirty()).size}),get msg(){return msg},get on(){return !!cfg},needsInstall:isIOS&&!navigator.standalone};
navigator.storage?.persist?.().catch(()=>{});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(e=>console.warn('sw',e));
})();
