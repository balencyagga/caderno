/* Letra: melhora a escrita a mao (mesma letra, mais reta, lisa e regular) e le a escrita para texto, tudo neste aparelho.
   Traco = {t,c,pts:[x,y,raio,...]}. Nada aqui altera os tracos recebidos. */
window.Letra=(()=>{
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k;
const med=a=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
/* valor mais frequente, tolerante a pontos fora do grupo */
const mode=(a,w)=>{let b=a[0]||0,n=-1;for(const v of a){let k=0;for(const u of a){const d=(u-v)/w;if(d*d<9)k+=Math.exp(-d*d/2)}if(k>n){n=k;b=v}}let s=0,c=0;for(const u of a)if(Math.abs(u-b)<w*1.5){s+=u;c++}return c?s/c:b};
const meta=(s,i)=>{const p=s.pts;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(let j=0;j<p.length;j+=3){x0=Math.min(x0,p[j]);x1=Math.max(x1,p[j]);y0=Math.min(y0,p[j+1]);y1=Math.max(y1,p[j+1])}return{s,i,x0,x1,y0,y1,w:x1-x0,h:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2}};

/* separa escrita de desenho e agrupa em linhas e palavras */
function group(strokes){
  const all=strokes.map(meta).filter(m=>m.s.t!=='marker'),H=med(all.filter(m=>m.h>=5&&m.h<90).map(m=>m.h));
  if(!H)return{H:0,lines:[],out:all};
  const out=[],late=[],lines=[];
  for(const m of all){
    if(m.h>H*4.5||m.h<H*.5&&m.w>H*4||m.w>H*8&&turns(m,H).bot.length<4){out.push(m);continue}
    if(m.h<H*.45&&m.w<H*1.1){late.push(m);continue}
    let best=null,bd=H*.95;for(const l of lines){const n=[...l].sort((a,b)=>Math.abs(a.cx-m.cx)-Math.abs(b.cx-m.cx)).slice(0,4),d=Math.abs(n.reduce((a,q)=>a+q.cy,0)/n.length-m.cy);if(d<bd){bd=d;best=l}}
    best?best.push(m):lines.push([m])}
  /* junta pedacos da mesma linha que nasceram separados (caudas, letras altas) */
  const near=(l,m)=>{const n=[...l].sort((a,b)=>Math.abs(a.cx-m.cx)-Math.abs(b.cx-m.cx)).slice(0,5);return Math.abs(n.reduce((a,q)=>a+q.cy,0)/n.length-m.cy)};
  for(let go=true;go;){go=false;lines.sort((a,b)=>a.length-b.length);for(let i=0;i<lines.length&&!go;i++){let best=null,bd=H*1.3;for(let j=i+1;j<lines.length;j++){const d=med(lines[i].map(m=>near(lines[j],m)));if(d<bd){bd=d;best=lines[j]}}if(best){best.push(...lines[i]);lines.splice(i,1);go=true}}}
  for(const m of late){let best=null,bd=H*1.7;for(const l of lines)for(const q of l){if(q.late)continue;const dx=Math.max(q.x0-m.cx,m.cx-q.x1,0),dy=Math.max(q.y0-m.cy,m.cy-q.y1,0),d=dx+dy;if(d<bd){bd=d;best=l}}
    if(best){m.late=true;best.push(m)}else out.push(m)}
  const L=lines.map(l=>{l.sort((a,b)=>a.x0-b.x0);const g=[];let r=-1e9;for(const m of l){if(r>-1e9&&m.x0>r)g.push(m.x0-r);r=Math.max(r,m.x1)}
    const th=clamp(med(g)*2.1,H*.32,H*.75),words=[];r=-1e9;
    for(const m of l){if(m.x0-r>th||!words.length)words.push({m:[]});words[words.length-1].m.push(m);r=Math.max(r,m.x1)}
    for(const w of words){w.x0=Math.min(...w.m.map(m=>m.x0));w.x1=Math.max(...w.m.map(m=>m.x1))}return{words,cy:med(l.filter(m=>!m.late).map(m=>m.cy))}});
  return{H,lines:L.sort((a,b)=>a.cy-b.cy),out}}

/* pontos de virada: bases e topos das letras */
function turns(m,H){const p=m.s.pts,n=p.length/3,bot=[],top=[],e=H*.12;let dir=0,ex=p[1],xi=0;
  for(let i=1;i<n;i++){const y=p[i*3+1];
    if(dir>=0){if(y>=ex){ex=y;xi=i;if(y-p[1]>e||dir)dir=1}else if(ex-y>e){if(dir>0||xi===0)bot.push([p[xi*3],ex]);dir=-1;ex=y;xi=i}}
    else{if(y<=ex){ex=y;xi=i}else if(y-ex>e){top.push([p[xi*3],ex]);dir=1;ex=y;xi=i}}}
  if(dir>0){bot.push([p[xi*3],ex])}else if(dir<0)top.push([p[xi*3],ex]);
  if(p[4]-p[1]>0||dir>0&&!top.length)top.push([p[0],p[1]]);
  return{bot,top}}
const slantOf=ms=>{let a=0,b=0;for(const m of ms){const p=m.s.pts;for(let i=3;i+2<p.length;i+=3){const j=Math.max(0,i-9),dx=p[i]-p[j],dy=p[i+1]-p[j+1];if(Math.abs(dy)>1.1*Math.abs(dx)&&Math.abs(dy)>.5){a+=dx*dy;b+=dy*dy}}}return b>1?a/b:null};

/* altura da letra minuscula: onde a densidade de tinta cai, acima da base */
function inkXh(w,l,H){const q=H/14,n=40,d=new Array(n).fill(0);let len=0;
  for(const m of w.m){if(m.late)continue;const p=m.s.pts;for(let i=3;i<p.length;i+=3){const L=Math.hypot(p[i]-p[i-3],p[i+1]-p[i-2]),x=(p[i]+p[i-3])/2,y=(p[i+1]+p[i-2])/2,h=(l.a+l.b*x+w.off-y)/q;len+=L;if(h>=0&&h<n)d[Math.floor(h)]+=L}}
  if(len<H*4.5)return 0;const e=d.map((_,i)=>((d[i-1]??d[i])+2*d[i]+(d[i+1]??0))/4),core=med(e.slice(2,7));let i=6;while(i<n-1&&e[i]>core*.5)i++;
  return i>=n-1?0:(i-1+(e[i-1]-core*.5)/Math.max(e[i-1]-e[i],1e-6))*q+q/2}
function measure(G,ref){const H=G.H,xs=[],sl=[];
  for(const l of G.lines){const B=[];
    for(const w of l.words){w.bot=[];w.top=[];for(const m of w.m)if(!m.late){const t=turns(m,H);w.bot.push(...t.bot);w.top.push(...t.top)}B.push(...w.bot);w.sl=slantOf(w.m.filter(m=>!m.late))}
    const x0=l.words[0].x0,x1=l.words[l.words.length-1].x1;let b=0;
    if(B.length>=4&&x1-x0>H*4){const q=[],st=Math.max(1,Math.floor(B.length/60)),P=B.filter((_,i)=>i%st===0);for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const d=P[j][0]-P[i][0];if(Math.abs(d)>H*3)q.push((P[j][1]-P[i][1])/d)}b=q.length?clamp(med(q),-.3,.3):0}
    l.b=b;l.x0=x0;l.x1=x1;l.a=B.length?mode(B.map(p=>p[1]-b*p[0]),H*.14):l.cy+H/2-b*(x0+x1)/2;
    
    for(const w of l.words){const r=w.bot.map(p=>p[1]-l.a-b*p[0]).filter(v=>Math.abs(v)<H*.5);const far=w.bot.map(p=>p[1]-l.a-b*p[0]).filter(v=>Math.abs(v)<H);w.off=r.length?mode(r,H*.12):far.length?med(far):0;
      w.xh=inkXh(w,l,H);if(w.xh)xs.push(w.xh);if(w.sl!=null&&w.bot.length>1)sl.push(w.sl)}}
  /* maiusculas sao comparadas entre si, nao com as minusculas */
  const xh=ref?.xh||med(xs),up=xs.filter(v=>v>xh*1.38);return{xh,cap:up.length>1?med(up):0,sl:ref?.sl??med(sl)}}

/* tira o tremor sem encolher a letra e sem arredondar cantos */
function smooth(p,k,H){let n=p.length/3;if(n<4)return p;let len=0;const c=[0];for(let i=1;i<n;i++){len+=Math.hypot(p[i*3]-p[i*3-3],p[i*3+1]-p[i*3-2]);c.push(len)}if(len<H*.25)return p;
  const st=clamp(H/14,.8,2.2),N=clamp(Math.round(len/st),3,4000),x=[],y=[],r=[];let j=0;
  for(let i=0;i<=N;i++){const d=len*i/N;while(j<n-2&&c[j+1]<d)j++;const t=clamp((d-c[j])/(c[j+1]-c[j]||1),0,1);x.push(mix(p[j*3],p[j*3+3],t));y.push(mix(p[j*3+1],p[j*3+4],t));r.push(mix(p[j*3+2],p[j*3+5],t))}
  const w=x.map((_,i)=>{if(i<3||i>N-3)return 1;const ax=x[i]-x[i-3],ay=y[i]-y[i-3],bx=x[i+3]-x[i],by=y[i+3]-y[i],q=(ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by)||1);return q<-.2?.12:q<.35?.5:1});
  const ps=(v,f)=>{const o=v.slice();for(let i=1;i<N;i++)v[i]=o[i]+f*w[i]*((o[i-1]+o[i+1])/2-o[i])};
  for(let i=Math.round(3+9*k);i--;){ps(x,.5);ps(x,-.52);ps(y,.5);ps(y,-.52)}
  const o=[],R=med(r);for(let i=0;i<=N;i++){let s=0,q=0;for(let m=Math.max(0,i-4);m<=Math.min(N,i+4);m++){s+=r[m];q++}o.push(x[i],y[i],mix(r[i],mix(s/q,R,.3),k))}return o}

/* opt: k forca 0..1; rule {y,h} pauta; width da folha; ref {xh,sl} e bases [{y,x0,x1}] do que ja foi melhorado */
function neat(strokes,opt={}){const k=opt.k??.8,G=group(strokes),H=G.H,res=[],bases=[];if(!H)return{res,bases,ref:opt.ref||null,ok:false};
  const M=measure(G,opt.ref),used=[],lefts=G.lines.filter(l=>l.words.length>1).map(l=>l.x0),left=lefts.length>1?med(lefts):null;
  for(const l of G.lines){const xm=(l.x0+l.x1)/2;let Y=l.a+l.b*xm;
    const near=(opt.bases||[]).filter(b=>Math.abs(b.y-Y)<H*.55&&l.x0<b.x1+H*12&&l.x1>b.x0-H*12)[0];
    if(near)Y=near.y;else if(opt.rule){const {y,h}=opt.rule,n=Math.round((Y-y)/h);if(!used.some(u=>u.n===n&&l.x0<u.x1&&l.x1>u.x0)){used.push({n,x0:l.x0,x1:l.x1});Y=y+n*h-1}}
    const gaps=l.words.slice(1).map((w,i)=>w.x0-l.words[i].x1).filter(g=>g>0),gm=med(gaps);let dx=0,pe=null,X=l.x0;if(left!=null&&Math.abs(l.x0-left)<H*1.3)X=left;
    const plan=l.words.map((w,i)=>{const s=!w.xh||!M.xh?1:w.xh>M.xh*1.38?(M.cap?clamp(M.cap/w.xh,.8,1.25):1):clamp(M.xh/w.xh,.72,1.38);let nx;if(i===0)nx=X;else{const g=w.x0-l.words[i-1].x1;nx=g>gm*3.5||g>H*5?Math.max(w.x0,pe+H*.4):pe+clamp(g,gm*.75,gm*1.25)}pe=nx+(w.x1-w.x0)*s;return{w,s,nx}});
    const fit=pe<=(opt.width||820)-10;
    l.words.forEach((w,i)=>{const {s,nx}=plan[i],sh=w.sl!=null&&w.bot.length>1?clamp(M.sl-w.sl,-.35,.35):0;
      for(const m of w.m){const q=smooth(m.s.pts,k,H),o=new Array(q.length),ux=fit?nx:w.x0,us=fit?s:Math.min(1,s);
        for(let j=0;j<q.length;j+=3){const x=q[j],y=q[j+1],rel=y-(l.a+l.b*x+w.off);o[j]=mix(x,ux+(x-w.x0)*us+sh*rel*us,k);o[j+1]=mix(y,Y+rel*s,k);o[j+2]=q[j+2]}
        res.push({old:m.s,pts:o})}});
    const all=l.words.flatMap(w=>w.m),y=mix(l.a+l.b*xm,Y,k);if(!near)bases.push({y,x0:l.x0,x1:l.x1});else{near.x0=Math.min(near.x0,l.x0);near.x1=Math.max(near.x1,l.x1)}}
  const n=G.lines.reduce((a,l)=>a+l.words.reduce((b,w)=>b+w.bot.length,0),0);
  return{res,bases,ref:M.xh?{xh:M.xh,sl:M.sl}:opt.ref||null,ok:n>=2&&res.length>=G.out.length}}

/* ---------- leitura ---------- */
const DIR='leitor/',CK='leitor-1',FILES=['ort.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm','rec.onnx','letras.json'];let eng=null;
const has=async()=>{try{const c=await caches.open(CK);for(const f of FILES)if(!await c.match(DIR+f))return false;return true}catch{return false}};
async function fetchAll(){const c=await caches.open(CK);for(const f of FILES)if(!await c.match(DIR+f)){const r=await fetch(DIR+f);if(!r.ok)throw Error(f);await c.put(DIR+f,r)}}
const file=async f=>{try{const m=await (await caches.open(CK)).match(DIR+f);if(m)return m}catch{}const r=await fetch(DIR+f);if(!r.ok)throw{code:'reader_missing'};return r};
function engine(){return eng||(eng=(async()=>{
    if(!window.ort)await new Promise((r,j)=>{const s=document.createElement('script');s.src=DIR+'ort.js';s.onload=r;s.onerror=()=>j({code:'reader_missing'});document.head.append(s)});
    ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths={mjs:new URL(DIR+FILES[1],location.href).href};ort.env.wasm.wasmBinary=await (await file(FILES[2])).arrayBuffer();
    const set=await (await file('letras.json')).json(),s=await ort.InferenceSession.create(await (await file('rec.onnx')).arrayBuffer(),{executionProviders:['wasm']});return{s,set}})().catch(e=>{eng=null;throw e}))}
/* desenha uma linha ja regularizada em 48 px de altura */
function strip(items){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of items)for(let i=0;i<p.length;i+=3){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])}
  const h=48,pad=5,z=Math.min((h-pad*2)/Math.max(y1-y0,1),3.2),w=Math.ceil((x1-x0)*z+pad*4),c=document.createElement('canvas');c.width=Math.max(w,160);c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,c.width,h);
  g.strokeStyle=g.fillStyle='#111';g.lineCap=g.lineJoin='round';g.lineWidth=2.3;const oy=(h-(y1-y0)*z)/2;
  for(const p of items){g.beginPath();for(let i=0;i<p.length;i+=3)g.lineTo((p[i]-x0)*z+pad*2,(p[i+1]-y0)*z+oy);if(p.length<6||p.length/3<5&&Math.hypot(p[0]-p[p.length-3],p[1]-p[p.length-2])*z<2){g.beginPath();g.arc((p[0]-x0)*z+pad*2,(p[1]-y0)*z+oy,1.7,0,7);g.fill()}else g.stroke()}return c}
const tidy=s=>s.replace(/(\p{Ll})(\p{Lu}+)(?=\p{Ll}|\b)/gu,(_,a,b)=>a+b.toLowerCase()).replace(/(\p{Ll}[\p{Ll},]* )([EOA])(?= \p{Ll})/gu,(_,a,b)=>a+b.toLowerCase());
async function readStrip(c,E){const w=c.width,h=48,d=c.getContext('2d').getImageData(0,0,w,h).data,f=new Float32Array(3*h*w);for(let i=0;i<w*h;i++)for(let k=0;k<3;k++)f[k*w*h+i]=(d[i*4+2-k]/255-.5)/.5;
  const o=await E.s.run({[E.s.inputNames[0]]:new ort.Tensor('float32',f,[1,3,h,w])}),t=o[E.s.outputNames[0]],[,T,C]=t.dims,v=t.data;let s='',last=0,sum=0,n=0;
  for(let i=0;i<T;i++){let b=0,m=-1;for(let j=0;j<C;j++)if(v[i*C+j]>m){m=v[i*C+j];b=j}if(b&&b!==last){s+=E.set[b-1]??' ';sum+=m;n++}last=b}return{text:tidy(s.replace(/\s+/g,' ').trim()),conf:n?sum/n:0}}
async function read(strokes,on){const E=await engine(),G=group(strokes),R=new Map(neat(strokes,{k:1,width:1e6}).res.map(r=>[r.old,r.pts])),out=[],used=[],ys=[];let i=0,py=null;
  for(const l of G.lines){on?.(++i,G.lines.length);const it=l.words.flatMap(w=>w.m.map(m=>R.get(m.s)||m.s.pts)),r=await readStrip(strip(it),E);
    if(/[\p{L}\p{N}]/u.test(r.text)){used.push(...l.words.flatMap(w=>w.m.map(m=>m.s)));if(py!=null&&l.cy-py<G.H*.6)out[out.length-1]+=' '+r.text;else{out.push(r.text);ys.push(Math.round(l.cy))}py=l.cy}await new Promise(r=>setTimeout(r))}
  return{text:out.join('\n'),used,ys}}
return{neat,group,measure,read,readStrip,strip,engine,has,fetchAll}})();
