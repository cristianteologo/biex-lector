// Constelación de estudio. La interfaz se carga al abrir el mapa.
(function(){
'use strict';
const FIRMA_LEMAS=1208768970;
// El índice es de consulta. Ninguna nota modifica los datos del lector.
const num=n=>Number(n).toLocaleString('es-CO');
const tipo={l:'Lema',b:'Libro',v:'Verso',n:'Nota'};
const plural={l:'Lemas',b:'Libros',v:'Versos',n:'Notas'};
const chars={α:'a',β:'b',γ:'g',δ:'d',ε:'e',ζ:'z',η:'e',θ:'th',ι:'i',κ:'k',λ:'l',μ:'m',ν:'n',ξ:'x',ο:'o',π:'p',ρ:'r',σ:'s',ς:'s',τ:'t',υ:'u',φ:'f',χ:'j',ψ:'ps',ω:'o'};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[α-ω]/g,c=>chars[c]||c).replace(/[^a-z0-9]+/g,' ').trim();
const categorias={V:'Verbo',N:'Sustantivo',A:'Adjetivo',ADV:'Adverbio',T:'Artículo',CONJ:'Conjunción',PR:'Pronombre',PREP:'Preposición',PRT:'Partícula',INJ:'Interjección'};
const pref=['l508','l1475','l378','l667','l82','l1270','l122','l64'];
const uniq=a=>[...new Set(a)];
const aliases=['mt','mc','lc','jn','hch','ro','1co','2co','gl','ef','flp','col','1ts','2ts','1ti','2ti','tit','flm','heb','stg','1pe','2pe','1jn','2jn','3jn','jud','ap'];
const short=['Mt','Mc','Lc','Jn','Hch','Ro','1 Co','2 Co','Gá','Ef','Flp','Col','1 Ts','2 Ts','1 Ti','2 Ti','Tit','Flm','Heb','Stg','1 Pe','2 Pe','1 Jn','2 Jn','3 Jn','Jud','Ap'];
// Comparte la lógica de construcción entre la prueba y el arranque cooperativo.
function* construir(data,stream,db){
 const {words:W,books:B}=data;
 const V=[], byRef=new Map(), byL=W.map(()=>[]), byB=B.map(()=>[]), bookSets=B.map(()=>new Map()), fam=new Map();
 const lm=[];
 for(let i=0;i<W.length;i++){
   const w=W[i];
   if(!fam.has(w[1]))fam.set(w[1],[]);
   fam.get(w[1]).push('l'+i);
   if(i%256===255)yield;
 }
 function* preparar(){
   while(lm.length<W.length){
     const i=lm.length;
     const w=W[i],key=w[3].toLowerCase().replace(/^g0*/,'g'),g=norm(w[5]);
     lm.push([norm(w[0].split(',')[0]),norm(w[0]+' '+w[4]),g,key,key.replace(/[a-z]+$/,''),' '+g+' ']);
     if(i%128===127)yield;
   }
 }
 for(const group of fam.values())group.sort((a,b)=>W[+b.slice(1)][2]-W[+a.slice(1)][2]);
 for(let i=0;i<stream.length;){
   const k=stream[i++],b=k>>8,c=k%256,v=stream[i++],len=stream[i++],idx=V.length;
   if(idx%128===127)yield;
   const ls=stream.subarray(i,i+len);i+=len;
   V.push({b,c,v,ls});byB[b].push(idx);byRef.set(b+'.'+c+'.'+v,'v'+idx);
   for(const j of ls){
     const a=byL[j];if(a[a.length-1]!==idx)a.push(idx);
     const m=bookSets[b];m.set(j,(m.get(j)||0)+1);
   }
 }
 const ranked=[];
 for(const m of bookSets){ranked.push([...m].sort((a,b)=>b[1]-a[1]).map(x=>x[0]));yield}
 const note=id=>db.notes.find(n=>n.id===id);
 function valid(id){
   if(typeof id!=='string')return false;
   if(id[0]==='n')return !!note(id);
   return /^[lvb](0|[1-9]\d*)$/.test(id)&&!!({l:W,b:B,v:V}[id[0]]?.[+id.slice(1)]);
 }
 function name(id,full=false){
   const i=+id.slice(1);
   if(id[0]==='n')return note(id)?.title||'Nota eliminada';
   if(id[0]==='l')return full?W[i][0]:W[i][0].split(',')[0];
   if(id[0]==='b')return B[i][1]+(full?' ['+B[i][2]+']':'');
   const {b,c,v}=V[i];return (full?name('b'+b,true):short[b])+' '+c+':'+v;
 }
 function url(id){
   if(!valid(id)||id[0]==='n')return '';
   const i=+id.slice(1),v=V[i];
   return 'https://bibliaexacta.pages.dev/#/'+(id[0]==='l'?'lema/'+i:id[0]==='b'?B[i][0]+'/1':B[v.b][0]+'/'+v.c+'/a/'+v.v);
 }
 const libros=i=>bookSets.map((m,b)=>[b,m.get(i)||0]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
 const family=i=>fam.get(W[i][1]).filter(x=>x!=='l'+i);
 const related=id=>db.notes.filter(n=>n.links.includes(id)).map(n=>n.id);
 function info(id){
   const i=+id.slice(1);
   switch(id[0]){
    case 'l':return (categorias[W[i][6]]||'Lema')+' · '+num(W[i][2])+(W[i][2]===1?' aparición':' apariciones');
    case 'b':return B[i][5].length+(B[i][5].length===1?' capítulo':' capítulos')+' · '+num(byB[i].length)+' versos';
    case 'v':return num(V[i].ls.length)+' palabras en griego';
    case 'n':return note(id).text.slice(0,75)||'Nota personal';
   }
 }
 const links=id=>uniq([...(note(id)?.links||[]),...related(id)]).filter(valid);
 const idxBook=B.map((b,i)=>[b[0],b[1],b[2],aliases[i],short[i],['mateo','marcos','lucas','yohanan','hechos','rom'][i]||''].map(x=>norm(x).replace(/ /g,'')).filter(Boolean));
 let formas;
 function* prepareForms(pairs){
   formas=new Map();
   let j=0;
   for(const [word,i] of pairs){if(++j%128===0)yield;const k=norm(word);if(!formas.has(k))formas.set(k,new Set());formas.get(k).add('l'+i)}
 }
 function indexForms(pairs){for(const step of prepareForms(pairs)){}}
 function search(term,n=32){
   const q=norm(term),out=[],put=(id,score)=>out.push([id,score]);
   if(!q)return uniq([...db.pins,...db.recent,...pref,'b3','v'+byB[3][0]]).filter(valid).slice(0,n);
   if(lm.length<W.length)for(const step of preparar()){}
   const match=q.match(/^((?:[123] *)?[a-z ]+?) *(\d+)(?: +(\d+))?$/);
   const stem=(match?match[1]:q).replace(/ /g,'');
   idxBook.forEach((ks,b)=>{
     if(!stem||!ks.some(k=>k.startsWith(stem)))return;
     if(match){
       const c=+match[2],v=+match[3];
       if(v){const id=byRef.get(b+'.'+c+'.'+v);if(id)put(id,ks.includes(stem)?-3:-1)}
       else for(const vi of byB[b])if(V[vi].c===c)put('v'+vi,0);
     }else put('b'+b,ks.includes(stem)?0:3);
   });
   const code=q.replace(/^g?0*(\d+)$/,'g$1');
   for(let i=0;i<W.length;i++){
     const [s,t,g,h]=lm[i];
     const value=q===s||q===t||h===code||W[i][3].toLowerCase()===q?0:s.startsWith(q)?3:g===q||lm[i][4]===code?1:lm[i][5].includes(' '+q+' ')?2:g.includes(q)?5:t.includes(q)?6:10;
     if(value<10)put('l'+i,value);
   }
   if(formas?.has(q))for(const id of formas.get(q))put(id,1);
   for(const n of db.notes)if(norm(n.title+' '+n.text).includes(q))put(n.id,norm(n.title)===q?0:2);
   return uniq(out.sort((a,b)=>a[1]-b[1]).map(x=>x[0])).slice(0,n);
 }
 function reason(a,b){
   if(a[0]==='n'||b[0]==='n')return note(a)?.links.includes(b)?'Enlace de la nota':'Nota que enlaza aquí';
   if(a[0]===b[0])return 'Misma familia léxica en BiEx';
   const x={};x[a[0]]=+a.slice(1);x[b[0]]=+b.slice(1);
   if('l'in x){
     const ct='b'in x?bookSets[x.b].get(x.l):V[x.v].ls.reduce((s,k)=>s+(k===x.l),0);
     return num(ct)+(ct===1?' aparición':' apariciones')+('b'in x?' en el libro':' en el verso');
   }
   return 'Verso del libro';
 }
 function choices(id){
   const i=+id.slice(1),o={l:[],b:[],v:[],n:links(id).filter(k=>k[0]==='n')};
   if(id[0]==='l'){
     o.b=libros(i).map(([b])=>'b'+b);o.l=family(i);
     const hits=byL[i],set=new Set(hits);
     // Citas destacadas si realmente contienen el lema. Luego se alternan libros.
     const featured=['3.1.1','22.1.1','26.19.13','3.1.14','3.1.4','22.4.8','6.13.4','5.8.23','20.2.5'].map(k=>byRef.get(k)).filter(k=>k&&set.has(+k.slice(1)));
     const bs=new Set(),first=hits.filter(j=>{if(bs.has(V[j].b))return false;bs.add(V[j].b);return true});
     o.v=uniq([...featured,...first.map(j=>'v'+j),...hits.map(j=>'v'+j)]);
   }else if(id[0]==='b'){
     o.l=ranked[i].filter(j=>['N','V','A'].includes(W[j][6])).map(j=>'l'+j);
     o.v=uniq([...byB[i].filter(j=>V[j].v===1),...byB[i]]).map(j=>'v'+j);
   }else if(id[0]==='v'){
     const v=V[i];o.b=['b'+v.b];o.l=uniq([...v.ls]).sort((a,b)=>(['N','V','A'].includes(W[b][6])|0)-(['N','V','A'].includes(W[a][6])|0)).map(j=>'l'+j);
   }else for(const k of links(id))if(k[0]!=='n')o[k[0]].push(k);
   return o;
 }
 // Un entorno estable con un presupuesto de dibujo independiente del tamaño del índice.
 function network(root,filters,small=false,light=false){
   const used=new Set([root]),nodes=[{id:root,tier:0}],edges=[],C=choices(root), primary=[];
   const take=(ty)=>{const id=C[ty].shift();if(!id||used.has(id)||!filters[ty])return;used.add(id);primary.push(id)};
   const order=root[0]==='l'?'nbvlbvlbvnbvl':root[0]==='n'?'nlvb':'nlvlbvl';
   const cap=small?6:9;
   for(let r=0;r<cap&&primary.length<cap;r++)for(const type of order){if(primary.length>=cap)break;take(type)}
   primary.forEach((id,p)=>{nodes.push({id,tier:1,group:p});edges.push([0,p+1])});
   const limit=light?6:small?9:15;
   primary.forEach((id,p)=>{
     const i=+id.slice(1),kids=[];
     function pick(k){if(filters[k[0]]&&!used.has(k)&&kids.length<limit){used.add(k);kids.push(k)}}
     for(const n of links(id))pick(n);
     if(id[0]==='b'){
       for(const n of ranked[i]){if(kids.length>=limit)break;if(['N','V','A'].includes(W[n][6]))pick('l'+n)}
       for(const j of byB[i]){if(kids.length>=limit)break;pick('v'+j)}
     }else if(id[0]==='v'){
       for(const n of V[i].ls)pick('l'+n);pick('b'+V[i].b);
     }else if(id[0]==='l'){
       for(const j of byL[i]){if(kids.length>=limit)break;pick('v'+j)}
       for(const [b] of libros(i))pick('b'+b);
     }
     kids.forEach((k,j)=>{edges.push([p+1,nodes.length]);nodes.push({id:k,tier:2,group:p,j,m:kids.length})});
   });
   // Enlaces secundarios comprobables. Sin física de pares en cada cuadro.
   const pos=new Map(nodes.map((n,i)=>[n.id,i]));
   nodes.forEach(({id,tier,group},i)=>{
     if(tier!==2||id[0]!=='v')return;
     const v=V[+id.slice(1)];
     const other=['b'+v.b,...[...v.ls].map(x=>'l'+x)].map(k=>pos.get(k)).filter(k=>k>0&&nodes[k].group!==group);
     for(const j of uniq(other).slice(0,2))edges.push([i,j,1]);
   });
   return {nodes,edges,count:primary.length};
 }
 function common(a,b){
   if(!a||!b||a[0]!=='l'||b[0]!=='l'||a===b)return [];
   const x=+a.slice(1),y=+b.slice(1);
   return byL[x].filter(j=>V[j].ls.includes(y)).map(j=>'v'+j);
 }
 function route(a,b,personal=true){
   if(!valid(a)||!valid(b))return [];
   if(a===b)return [a];
   const shared=common(a,b);if(shared.length)return [a,shared[0],b];
   const prev=new Map([[a,null]]),q=[a],reverse=new Map();
   if(personal)for(const n of db.notes)for(const k of n.links){
     if(!reverse.has(k))reverse.set(k,[]);reverse.get(k).push(n.id);
   }
   const booksNeeded=[a[0],b[0]].some(t=>t==='b'||t==='n');
   for(let j=0;j<q.length&&!prev.has(b);j++){
     const x=q[j],i=+x.slice(1);
     const add=k=>{if(!prev.has(k)){prev.set(k,x);q.push(k)}};
     if(personal){for(const k of reverse.get(x)||[])add(k);if(x[0]==='n')for(const k of note(x).links)add(k)}
     if(x[0]==='l'){
       if(booksNeeded)for(const [bi] of libros(i))if('b'+bi===b||reverse.has('b'+bi))add('b'+bi);
       for(const vi of byL[i])add('v'+vi);
     }else if(x[0]==='v'){
       const v=V[i];for(const li of v.ls)add('l'+li);if(booksNeeded)add('b'+v.b);
     }else if(x[0]==='b'){
       for(const li of ranked[i])add('l'+li);for(const vi of byB[i])add('v'+vi);
     }
   }
   if(!prev.has(b))return [];
   const path=[];for(let x=b;x;x=prev.get(x))path.unshift(x);return path;
 }
 return {W,B,V,byL,byB,bookSets,byRef,ranked,libros,links,related,family,note,name,url,info,reason,valid,search,indexForms,prepareForms,preparar,choices,network,route,common,...data};
}

function crear(...params){
 const steps=construir(...params);let part;
 do{part=steps.next()}while(!part.done);return part.value;
}
async function porPartes(iter,vigente){
 let start=performance.now();
 while(!vigente||vigente()){
   const item=iter.next();if(item.done)return item.value;
   if(performance.now()-start>7){
     if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
     else await new Promise(resolve=>setTimeout(resolve,0));
     start=performance.now();
   }
 }
}
const iniciar=(...params)=>porPartes(construir(...params));
// Se usa el texto de la edición abierta. El archivo auxiliar solo contiene posiciones, nunca etiquetas.
function* datosDeEstudio(c,buf){
 const {T,LX,D,AV_NOMBRES,LIBROS_REF}=c;
 let firma=2166136261;
 const anotar=n=>{firma=Math.imul(firma^n,16777619)>>>0};
 function cadena(s){for(const letra of s)anotar(letra.codePointAt(0));anotar(0)}
 for(const lema of T.L)cadena(lema);
 if(firma!==FIRMA_LEMAS)throw Error('Cambió la numeración de los lemas');
 for(const lista of [T.F,T.M])for(const s of lista)cadena(s);
 const words=[], equivalencias=[], flexiones=[], pares=[];
 const books=D.libros.map(b=>[b.c,b.t,b.n,0,b.pct,b.caps.map(k=>[k.c,k.total])]);
 for(let i=0;i<T.L.length;i++){
   const rows=T.LP[i],glosa=rows.find(x=>x[3]);
   words.push([T.L[i],LX.F[i],T.LN[i],LX.S[i],T.LT[i],glosa?T.TR[glosa[3]]:'',rows.length?T.MC[rows[0][1]]:'']);
   let prior=-1;
   for(const [fi,mi] of rows.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])){
     const key=fi*65536+mi;
     if(prior===key)continue;
     anotar(i);anotar(fi);anotar(mi);prior=key;
     equivalencias.push(i);pares.push([fi,mi]);
     if(T.F[fi]!==T.L[i].split(',')[0])flexiones.push([T.F[fi],i]);
   }
   if(i%256===255)yield
 }
 const posiciones=buf&&buf.byteLength>=4&&!(buf.byteLength%2)&&new DataView(buf).getUint32(0,true)===firma?new Uint16Array(buf,4):null;
 const data={books,words,morph:T.MD,av:AV_NOMBRES.map((n,i)=>[LIBROS_REF[i],n[2],n[1]])};
 return {data,flexiones,posiciones,equivalencias,pares}
}
function* desenrollar({posiciones:p,equivalencias:eq,data},T){
 const tokens=new Uint16Array(p.length),frecuencia=new Uint32Array(T.L.length);
 let versos=0;
 for(let i=0;i<p.length;){
   const b=p[i]>>8,n=p[i+2],libro=data.books[b];
   if(!libro||!p[i+1]||!n||i+n+3>p.length)throw Error('Índice incompleto');
   tokens[i]=p[i];tokens[i+1]=p[i+1];tokens[i+2]=n;i+=3;
   libro[3]+=n;
   for(let j=0;j<n;j++,i++){
     if(p[i]>=eq.length)throw Error('Posición fuera del vocabulario');
     tokens[i]=eq[p[i]];frecuencia[tokens[i]]++
   }
   if(++versos%256===0)yield
 }
 if(versos!==7942||frecuencia.some((n,i)=>n!==T.LN[i]))throw Error('Índice de otra edición');
 return tokens
}
async function edicion(c,buf,vigente){
 const base=await porPartes(datosDeEstudio(c,buf));
 let stream;
 if(base.posiciones)stream=await porPartes(desenrollar(base,c.T));
 else{
   // Otra edición o primera visita sin red. Las tablas de análisis también están en la descarga completa.
   const seq=[],pos=[],mapas=c.T.L.map(()=>new Map());
   base.pares.forEach(([fi,mi],i)=>mapas[base.equivalencias[i]].set(fi*65536+mi,i));
   for(const [i,b] of base.data.books.entries()){
     if(!vigente())return null;
     const a=await c.analisis(b[0]);
     for(const [cap,vs] of Object.entries(a.caps))for(const [v,lista] of vs){
       seq.push(i*256+Number(cap),v,lista.length);b[3]+=lista.length;
       pos.push(i*256+Number(cap),v,lista.length);
       for(const token of lista){
         const clave=mapas[token[1]].get(token[0]*65536+token[2]);
         if(clave==null)throw Error('La forma no figura en el índice del lector');
         seq.push(token[1]);pos.push(clave)
       }
     }
   }
   stream=new Uint16Array(seq);base.posiciones=new Uint16Array(pos)
 }
 return {data:base.data,stream,flexiones:base.flexiones,pares:base.pares,posiciones:base.posiciones}
}
async function capitulo(c,M,v){
 const libro=M.B[v.b][0];
 const [a,r]=await Promise.all([c.analisis(libro),c.refsDe(libro)]);
 const tokens=a.caps[v.c].find(x=>x[0]===v.v)?.[1];
 if(!tokens||tokens.length!==v.ls.length||tokens.some((t,i)=>t[1]!==v.ls[i]))throw Error('El texto cambió. Vuelve a abrir el lector.');
 const formas=tokens.map(t=>[c.T.F[t[0]]+String(t[4]||'').replace(/¶/g,''),t[2],c.T.TR[t[3]||0]||'']);
 const refs=r.c[v.c]?.[v.v]||[],pares=[];
 for(let j=0;j<refs.length;j+=6)pares.push(refs.slice(j,j+4));
 return [formas,pares]
}
function* agruparFormas(c,M,modelo,id){
 const {T}=c,formas=new Map();
 const pares=modelo.pares;
 let cursor=0;
 for(let k=0;k<M.V.length;k++){
   const v=M.V[k];cursor+=3;
   for(let i=0;i<v.ls.length;i++){
     if(v.ls[i]!==id)continue;
     const [fi,mi]=pares[modelo.posiciones[cursor+i]],clave=fi*65536+mi;
     if(!formas.has(clave))formas.set(clave,[T.F[fi],mi,0,[]]);
     const item=formas.get(clave);item[2]++;
     if(item[3][item[3].length-1]!==k)item[3].push(k)
   }
   cursor+=v.ls.length;
   if(k%1024===0)yield
 }
 return [...formas.values()].sort((a,b)=>b[2]-a[2])
}
// El lector ya describe la flexión. Separar los grupos que conocemos sin interpretar códigos.
function rasgos(descripcion){
 const [clase,...resto]=descripcion.split(' · ');
 const salida=[['clase','Clase',clase]];
 for(const s of resto){
   const nominal=/^(nominativo|vocativo|acusativo|genitivo|dativo) (singular|plural)(?: (masculino|femenino|neutro))?$/.exec(s);
   const persona=/^([123]\.ª) (?:persona|pers\. (singular|plural))$/.exec(s);
   if(nominal){
     salida.push(['caso','Caso',nominal[1]],['numero','Número',nominal[2]]);
     if(nominal[3])salida.push(['genero','Género',nominal[3]]);
   }else if(persona){
     salida.push(['persona','Persona',persona[1]]);
     if(persona[2])salida.push(['numero','Número',persona[2]]);
   }else if(/^(?:presente|imperfecto|futuro|aoristo|perfecto|pluscuamperfecto)(?: 2\.º)?$/.test(s))salida.push(['tiempo','Tiempo',s]);
   else if(/^(?:activa|media|pasiva|media o pasiva)(?: \(deponente\))?$/.test(s))salida.push(['voz','Voz',s]);
   else if(/^(?:indicativo|imperativo|optativo|subjuntivo)$/.test(s))salida.push(['modo','Modo',s]);
   else if(s==='participio'||s==='infinitivo')salida.push(['modo','Forma no personal',s]);
   else if(s==='superlativo'||s==='comparativo')salida.push(['grado','Grado',s]);
   else salida.push(['detalle','Detalle',s]);
 }
 return salida
}
const shapes={
 layers:'<path d="m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
 graph:'<path d="m6 6 5 5m3 0 4-5m-4 8 4 4m-8-4-4 4M4 8v8"/><circle cx="4" cy="5" r="2.2"/><circle cx="12" cy="12" r="3"/><circle cx="20" cy="4" r="2"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="20" r="2"/>',
 notes:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 8h3m-3 8h3m6-8h5m-5 4h4"/>',
 shelf:'<path d="M4 4v16M8 4v16m3-14v14m3-15 6 14M3 20h10"/>',
 book:'<path d="M12 6c-2-2-7-2.5-10-1v14c3-1.5 8-1 10 1 2-2 7-2.5 10-1V5c-3-1.5-8-1-10 1v14Z"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5 5"/>',
 settings:'<path d="M3 7h3m4 0h11M3 17h10m4 0h4"/><circle cx="8" cy="7" r="2.7"/><circle cx="15.5" cy="17" r="2.7"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 focus:'<circle cx="12" cy="12" r="7.6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="2"/>',
 expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
 help:'<circle cx="12" cy="12" r="9.4"/><path d="M9.4 9a2.7 2.7 0 1 1 4 2.4c-.9.5-1.4.9-1.4 2.1m0 3v.25"/>',
 orbit:'<circle cx="12" cy="12" r="7.5"/><ellipse cx="12" cy="12" rx="12" ry="3.8" transform="rotate(-30 12 12)"/>',
 panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 save:'<path d="M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z"/>',
 edit:'<path d="M14 4 4 14l-1 6 6-1L20 8a2 2 0 0 0 0-3l-1-1a3 3 0 0 0-5 0ZM13 6l5 5M14 20h7"/>',
 route:'<circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="6" r="2.5"/><path d="M8 18h10a3 3 0 1 0 0-6H6a3 3 0 1 1 0-6h10"/>',
 link:'<path d="m10 14 4-4M8 10l-3 3a4.3 4.3 0 1 0 6 6l3-3m2-2 3-3a4.3 4.3 0 1 0-6-6l-3 3"/>',
 left:'<path d="m14.5 5-7 7 7 7"/>',right:'<path d="m9.5 5 7 7-7 7"/>',
 check:'<path d="m4 12 5 5L20 6"/>',up:'<path d="m5 15 7-7 7 7"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
 leaf:'<path d="M6 17C2 7 14 4 21 3c-.5 9-5 18-15 14Zm-3 4L15 9"/>',
 trash:'<path d="M3 6h18m-12 0V3h6v3M5 6l1 15h12l1-15m-9 4v6m4-6v6"/>',
 file:'<path d="M5 3h9l5 5v13H5Zm9 0v5h5M8 12h8m-8 4h7"/>'
};
const ico=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[k]||'')+'</svg>';
window.BiExConstelacion.abrir=async function(host,lector,buffer){
 const zona=host.attachShadow({mode:'open'});
 const estilos=document.createElement('style');
 estilos.textContent=`.cielo{color-scheme:dark;--nav:74px;--pad:clamp(20px,2.7vw,54px);--w:clamp(310px,24vw,366px);--gold:#e9c483;--gold2:#ffe5ae;--ink:#f5f3ee;--sub:#afb9ce;--line:#b9c6e328;--tint:#afc4fe0d;--base:#070c16;--paper:linear-gradient(125deg,#10192afa,#0b111fee 65%,#0d1422f5);--sans:"BiEx Interfaz","BiEx Texto",sans-serif;--serif:"BiEx Texto",Georgia,serif;--l:#f7c977;--b:#68dcf1;--v:#be9bff;--n:#ff997d}
*{box-sizing:border-box}
[hidden]{display:none!important}
.cielo{margin:0;background:var(--base);color:var(--ink);font:400 calc(var(--u)*1)/1.4 var(--sans);overflow:hidden;-webkit-tap-highlight-color:transparent}
button,a,input,textarea,select{font:inherit;color:inherit}
button,a{cursor:pointer;touch-action:manipulation;display:inline-flex;align-items:center;justify-content:center;gap:9px;min-width:0;border:0;background:none;padding:0;text-decoration:none;transition:background-color .16s,color .16s}
button:disabled{opacity:.38;cursor:default}
button:focus-visible,a:focus-visible,canvas:focus-visible,summary:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
button:hover,a:hover{color:var(--gold2)}
svg,i[data-icon]{width:20px;height:20px;flex-shrink:0;display:block}
header,nav,.brand,.row,.pair,.actions,.top,.subhead,.chips,#tools,#switch,#legend,.stat,.path,#trail{display:flex;align-items:center}
header{height:var(--nav);background:linear-gradient(110deg,#0b1120,#080e1a 58%,#090e19);border-bottom:1px solid #c0ccea2b;padding:0 var(--pad);gap:24px;color:#d0d5e1;position:relative;z-index:5}
.brand{font:600 calc(var(--u)*2.12)/1 "BiEx Titular",serif;color:#f2d9a8;gap:10px;letter-spacing:-1px}
.brand img{width:44px;height:44px}
nav{height:100%;gap:clamp(16px,2.4vw,50px);margin-left:clamp(12px,2.4vw,54px)}
nav button{height:100%;position:relative;font-weight:450;letter-spacing:.012em}
nav button[aria-current]{color:var(--gold2)}
nav button[aria-current]:after{content:'';height:2px;border-radius:3px;background:var(--gold);box-shadow:0 -2px 16px #ffd58573;position:absolute;inset:auto 0 0}
nav svg{width:19px}
#search{margin-left:auto;min-width:0;flex:0 1 330px;height:40px;border:1px solid #d3e1ff29;border-radius:11px;background:#ffffff08;color:#b9c1d1;justify-content:start;padding:0 11px 0 14px;font-size:calc(var(--u)*.94)}
#search span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#search:hover{border-color:#e9c48380}
kbd{font:inherit;font-size:calc(var(--u)*.85);border-radius:5px;border:1px solid #a5b1ce42;background:#ffffff04;padding:0 6px;margin-left:auto}
.ico{width:38px;height:38px;flex-shrink:0;border-radius:50%}
.ico:hover{background-color:var(--tint)}
#main{height:calc(100vh - var(--nav));height:calc(100dvh - var(--nav));position:relative;isolation:isolate}
#universe,#other{position:absolute;inset:0;overflow:hidden}
#universe{color:#f7f5f0;background:#040914 var(--fondo) center center/cover}
#universe:before{content:'';position:absolute;inset:0;background:linear-gradient(180deg,#03081361,transparent 24%,transparent 70%,#030917ab),radial-gradient(ellipse at 41% 45%,#10295646,transparent 64%)}
#viewport{position:absolute;inset:0;outline:none;--cx:50%;--cy:50%}
#sky,#glows{display:block;position:absolute;inset:0;touch-action:none;outline-offset:-4px;width:100%;height:100%}
#sky{cursor:grab}
#glows,#point,#key,.head{pointer-events:none;user-select:none}
#glows{overflow:hidden}
.spark,.ring{position:absolute;left:0;top:0;border-radius:50%;color:var(--tone)}
.spark{width:4px;height:4px;background:white;box-shadow:0 0 5px currentColor,0 0 12px 2px currentColor;animation:run var(--dur) infinite linear;animation-delay:var(--delay)}
.ring{width:var(--d);height:var(--d);border:1px solid;animation:ripple 4.6s ease-out infinite}
.ring.alt{animation-delay:-2.3s}
@keyframes ripple{from{transform:translate(-50%,-50%) scale(.6);opacity:.65}to{transform:translate(-50%,-50%) scale(1.6);opacity:0}}
@keyframes run{0%{transform:translate(var(--x),var(--y));opacity:0}17%,68%{opacity:.94}100%{transform:translate(var(--ex),var(--ey));opacity:0}}
#point,#key,#toast{position:absolute;background:#0c1527fa;border:1px solid #9faccb4d;color:#f7f6f1;padding:9px 14px;border-radius:12px;max-width:min(86vw,310px);overflow-wrap:anywhere;font-size:calc(var(--u)*.95);box-shadow:0 8px 20px #0003;z-index:3}
#point small{display:block;color:#bbc8dd}
#key:empty{display:none}
#key,#toast{left:50%;bottom:90px;transform:translateX(-50%)}
#toast{position:fixed;text-align:center;z-index:12;bottom:26px;width:max-content;max-width:min(90vw,480px)}
.head{position:absolute;left:var(--pad);top:clamp(22px,4vh,48px)}
h1,h2,h3,p{margin:0}
h1,.big{font:500 clamp(calc(var(--u)*2.3),3.3vw,calc(var(--u)*3.9))/1.12 "BiEx Titular",Georgia,serif;letter-spacing:-.025em}
.head h1{color:#fbf6e9;text-shadow:0 1px 10px #040918}
#summary{margin-top:7px;color:#bac7db;display:flex;align-items:center;gap:12px;font-size:calc(var(--u)*.96)}
#summary i{width:3px;height:3px;border-radius:50%;background:#c6a772}
.glass{background:var(--paper);color:var(--ink);border:1px solid #b6c5e236;border-radius:18px;box-shadow:0 18px 64px #0004,inset 0 1px 0 #fff04a04}
#tools,#switch,#help,#reopen,#trail{position:absolute;color:#dee5f1;background:#0c1424de;border:1px solid #adbcd135;box-shadow:0 4px 20px #02050c4d}
#tools{left:var(--pad);top:50%;transform:translateY(-50%);border-radius:16px;flex-direction:column;overflow:hidden}
#tools button{width:45px;height:45px;position:relative}
#tools button+button:before{content:'';width:24px;height:1px;background:#adbcdb29;position:absolute;top:0}
#tools button:hover,#help:hover,#reopen:hover{background-color:#19243b}
#switch{left:calc((100% - var(--w) - var(--pad))/2 + 20px);transform:translateX(-50%);bottom:26px;border-radius:30px;padding:4px;gap:2px}
#switch button,#reopen{padding:10px 18px;font-size:calc(var(--u)*.94);border-radius:22px;white-space:nowrap}
#switch button[aria-pressed=true]{background:#ecce8d22;color:#ffdb95;box-shadow:inset 0 0 0 1px #edc47a44}
#switch svg{width:18px}
#help{right:var(--pad);bottom:30px;border-radius:50%}
#reopen{right:var(--pad);top:30px}
#legend{position:absolute;left:var(--pad);bottom:34px;gap:18px}
#legend button{font-size:calc(var(--u)*.94);min-height:36px;color:#dde3ee}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex-shrink:0;background:var(--dot);box-shadow:0 0 11px color-mix(in srgb,var(--dot) 60%,transparent)}
#legend button[aria-pressed=false]{color:#8993a6;text-decoration:line-through}
#legend button[aria-pressed=false] .dot{background:transparent;border:1px solid var(--dot);box-shadow:none}
#panel{position:absolute;right:var(--pad);top:50%;transform:translateY(-50%);width:var(--w);max-height:calc(100% - 128px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#7c879650 transparent;border-radius:21px;border-color:#afbad441;box-shadow:0 12px 65px #0005,inset 0 1px 1px #fff1}
#detail{padding:20px 23px 23px;color:var(--ink);overflow-wrap:anywhere}
#handle,.compact,.mob{display:none}
.top,.pair,.subhead{justify-content:space-between;gap:10px}
.top{min-height:31px;gap:3px}
.top .ico{width:31px;height:31px;color:var(--sub)}
.top .ico:hover,.ico.on{color:var(--gold)!important}
.ico.on svg{fill:currentColor}
.top .ico svg{width:19px}
.eyebrow{display:flex;align-items:center;gap:10px;font-size:calc(var(--u)*.78);font-weight:550;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);margin-right:auto}
.top .eyebrow{margin-left:1px}
.serif{font-family:var(--serif);font-weight:400}
#detail h2{font:400 calc(var(--u)*2)/1.16 var(--serif);margin:12px 0 4px}
#detail h2.lema{font-size:calc(var(--u)*3.25);letter-spacing:-.02em;margin:8px 0 3px}
.intro{color:var(--sub);display:flex;gap:11px;align-items:center;flex-wrap:wrap;font-size:calc(var(--u)*1)}
.intro b{font:400 calc(var(--u)*1.16) var(--serif);color:var(--gold2)}
.intro small{padding:1px 7px;background:var(--tint);border:1px solid var(--line);border-radius:6px;font-size:calc(var(--u)*.8)}
.sub{color:var(--sub)}
.muted,small{font-size:calc(var(--u)*.89);color:var(--sub)}
.gloss{font:400 calc(var(--u)*1.18)/1.35 var(--serif);margin-top:9px;color:var(--ink)}
.hr{height:1px;background:var(--line);margin:18px 0}
.stat{gap:0;justify-content:space-between;margin:19px 0 15px}
.stat button{align-items:start;flex-flow:column;gap:1px;padding:0 14px;border-left:1px solid var(--line)}
.stat button:first-child{padding-left:0;border-left:none}
.stat button:last-child{padding-right:0}
.stat strong{font:400 calc(var(--u)*1.62)/1.2 var(--serif);color:var(--ink)}
.stat small{font-size:calc(var(--u)*.88)}
h3,.subhead{font:500 calc(var(--u)*1.05)/1.3 var(--sans)}
.subhead{margin:0 0 10px}
.subhead button,.textbtn{color:var(--gold);font-size:calc(var(--u)*.92);font-weight:450}
.textbtn:hover,.subhead button:hover{text-decoration:underline}
.bar{display:grid;grid-template-columns:minmax(70px,1.4fr) 1fr 26px;width:100%;text-align:left;gap:10px;font-size:calc(var(--u)*1);min-height:32px}
.bar span:first-child{font:calc(var(--u)*1.065) var(--serif);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bar span:last-child{text-align:right;color:var(--sub);font-variant-numeric:tabular-nums}
.bar i{height:4px;border-radius:5px;background:var(--line);overflow:hidden}
.bar i b{height:100%;display:block;background:linear-gradient(90deg,#b28b50,var(--gold2));border-radius:5px}
.actions{gap:9px;margin-top:19px;flex-wrap:wrap}
.btn{font-weight:500;font-size:calc(var(--u)*.96);gap:7px;padding:10px 14px;border:1px solid var(--line);background-color:var(--tint);border-radius:11px;min-height:43px}
.actions .btn{flex:auto;padding:10px 8px;white-space:nowrap}
.btn svg{width:18px;height:18px}
.btn.gold{color:#211b11;background:linear-gradient(105deg,#f5dcaa,#e2b972);border-color:#f3dba6;box-shadow:0 3px 14px #b4883b14}
.btn.gold:hover{background:#ffe4ab}
.all{display:flex;width:100%;justify-content:center;margin-top:15px}
.all svg{width:17px}
#loading{position:absolute;left:40%;top:50%;transform:translate(-50%,-50%);max-width:90%;text-align:center}
#trail{left:var(--pad);top:calc(4vh + 96px);border-radius:22px;max-width:calc(100% - var(--w) - 3 * var(--pad));padding:0 6px;gap:2px}
#trail span{padding:0 5px;max-width:155px;text-overflow:ellipsis;white-space:nowrap;overflow:hidden;font-family:var(--serif)}
.free #switch{left:50%}
.solo header,.solo #legend,.solo #help,.solo #switch,.solo .head,.solo #trail,.solo #panel,.solo #reopen{display:none!important}
.solo{--nav:0px}
.solo #tools{opacity:.76}
dialog{width:min(528px,calc(100% - 24px));padding:0;overflow:auto;max-height:88vh;max-height:88dvh;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#8d98b773 transparent}
dialog.glass{background:var(--base);border-color:var(--line)}
dialog::backdrop{background:#020612ba}
dialog .top{position:sticky;top:0;z-index:2;background:var(--base);padding:20px 24px 12px;gap:10px}
dialog h2{font:600 calc(var(--u)*1.85)/1.15 "BiEx Titular",serif;overflow-wrap:anywhere}
.box{padding:5px 24px 24px}
.box p{margin:calc(var(--u)*.6) 0}
.box h3{margin:20px 0 10px}
.box a:not(.btn){display:inline;color:var(--gold);text-decoration:underline;text-underline-offset:3px}
.box small{display:block}
.box strong{font-weight:550}
input:not([type=checkbox]),textarea,select{width:100%;border-radius:10px;background:var(--tint);border:1px solid var(--line);color:var(--ink);padding:11px 12px;outline:none;min-width:0}
input:focus,textarea:focus{border-color:var(--gold)!important}
input[type=checkbox]{accent-color:var(--gold);height:18px;width:18px}
textarea{resize:vertical;min-height:120px}
label{display:block;margin:14px 0 6px}
label.pair{margin:15px 0}
.row{padding:11px 2px;gap:13px;text-align:left;width:100%;justify-content:start;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.row:last-child{border:none}
.row span:not(.dot){display:block;min-width:0}
.row small,.row b{display:block}
.row b{font:normal calc(var(--u)*1.16)/1.3 var(--serif)}
.row svg{width:17px;margin-left:auto;color:var(--sub)}
.row:hover,.row:focus-visible{background-color:var(--tint)}
.chips{gap:7px;flex-wrap:wrap}
.chips button,.chip{background:var(--tint);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-size:calc(var(--u)*.94);overflow-wrap:anywhere}
.chips button[aria-pressed=true],.chips button:hover{color:var(--gold2);border-color:var(--gold)}
.chips svg{width:15px;height:15px}
.glosa-verso,.traduccion{margin:2px 0 16px;padding:10px 14px;background:var(--tint);border-inline-start:3px solid var(--gold);border-radius:2px 12px 12px 2px;overflow-wrap:anywhere}
.glosa-verso .subhead,.traduccion .subhead{color:var(--gold);margin:0 0 4px;font-size:calc(var(--u)*.83)}
.glosa-verso p,.traduccion p{font:calc(var(--u)*1.24)/1.46 var(--serif);margin:0;text-wrap:pretty}
.traduccion{margin-top:16px}
.traduccion p{font-size:calc(var(--u)*1.12)}
.traduccion .tk,.traduccion .ta{color:var(--sub)}
.traduccion .it{font-style:italic}
.traduccion .ng{font-weight:700}
.traduccion .gr{color:var(--gold)}
#detail a[data-lector]{display:inline-block;color:var(--gold);text-underline-offset:3px;padding-block:5px}
.verse{font:calc(var(--u)*1.35)/1.55 var(--serif);text-wrap:pretty}
.verse button{display:inline;font:inherit;border-radius:4px;padding-inline:1px}
.verse button:hover,.verse button.hit{color:var(--gold2);background:#bf955928;box-shadow:inset 0 -1px 0 #daad66}
#detail .verse{font-size:calc(var(--u)*1.2);max-height:9.5em;overflow-y:auto;scrollbar-width:thin}
#detail .row{padding:8px 1px}
#detail .row b{font-size:calc(var(--u)*1.05)}
.pre{white-space:pre-wrap;overflow-wrap:anywhere}
.why{font-size:calc(var(--u)*.92);color:var(--sub);margin-top:10px}
.why button{display:inline;font-family:var(--serif);color:var(--gold)}
#detail .pre{max-height:10em;overflow:auto}
#detail .chips{margin-top:12px}
#detail .chips button{font-family:var(--serif);font-size:calc(var(--u)*1.05)}
.path{flex-direction:column;align-items:stretch}
.path small{padding:6px 12px;border-left:1px dashed var(--gold);margin-left:6px}
.path .row{border:none}
.path .row b{font-size:calc(var(--u)*1.05)}
.path .row.active{color:var(--gold)}
#results{min-height:100px}
#results:empty,.empty{padding:24px 4px;color:var(--sub)}
#modal .notice{background:var(--tint);border-left:2px solid var(--gold);padding:10px 13px;margin-top:14px;overflow-wrap:anywhere}
#modal .error{color:#fa9f85}
#other{overflow-y:auto;background:radial-gradient(ellipse at top,#14233a55,transparent 68%),var(--base);padding:clamp(22px,5vh,74px) var(--pad) 80px}
.wrap{max-width:1250px;margin:auto}
.wrap>.pair{margin:16px 0;flex-wrap:wrap}
.wrap p.sub{max-width:670px}
.shelf{display:flex;justify-content:center;align-items:end;min-height:275px;margin:52px auto 20px;position:relative;padding:0 24px;isolation:isolate}
.shelf:after{content:'';position:absolute;bottom:-11px;left:0;right:0;height:12px;border-top:2px solid #c7a674;background:linear-gradient(#8d704a,#3a2a20 42%,#24190e 90%,#966939);box-shadow:0 13px 22px #0009;z-index:-1}
.spine{position:relative;flex:var(--grow) 0 28px;max-width:82px;height:var(--h);justify-content:space-between;flex-direction:column;border:1px solid #060a1199;border-radius:5px 5px 2px 2px;box-shadow:inset 0 0 0 2px #ead18b24,inset -4px 2px 12px #0004,1px 0 3px #0005;background:linear-gradient(90deg,#0008,transparent 8%,#ffffff16 26%,#0000 51%,#0001 80%,#0007),var(--jewel);color:#ffdf9c;transform-origin:bottom;transition:transform .24s;gap:5px;padding:11px 0 17px}
.spine:hover,.spine:focus-visible{transform:translateY(-14px);color:#ffefc8}
.spine strong{writing-mode:vertical-rl;font:400 calc(var(--u)*1.12)/1 var(--serif);white-space:nowrap}
.spine small{font:400 calc(var(--u)*.84)/1 var(--serif);color:inherit}
.spine:before,.spine:after{content:'';display:block;border-block:1px solid #d2a764ba;width:94%;height:5px}
.spine i{position:absolute;inset:auto 2px 3px;background:#21181099;height:5px}
.spine i:after{display:block;height:100%;width:var(--pct);content:'';background:#efc579}
.bookgrid,.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,245px),1fr));gap:4px 26px;margin-top:30px}
.cards{gap:14px}
.cards button{flex-direction:column;align-items:start;justify-content:start;text-align:left;padding:20px;overflow-wrap:anywhere;border-radius:15px;border:1px solid var(--line);background:var(--tint)}
.cards b{font:calc(var(--u)*1.3) var(--serif)}
.cards small{margin-top:auto}
.dys{--sans:"BiEx Dislexia","BiEx Texto",sans-serif}
.dys header,.dys #detail,.dys #legend,.dys #switch{font-size:calc(var(--u)*.9)}
.dys #detail .actions .btn{white-space:normal}
.light{--base:#fcf7ec;--ink:#282437;--sub:#5e5967;--gold:#845818;--gold2:#714616;--line:#43395133;--tint:#392b1110;--paper:linear-gradient(130deg,#fffdf5,#eee4d3);color-scheme:light}
.light .brand,.light nav button[aria-current],.light header button:hover,.light #tools button:hover,.light #reopen:hover{color:#fae1b2}
.light #other{background:var(--base)}
.light #panel .dot,.light #other .dot,.light dialog .dot{outline:1px solid #0003}
.light .bar i b{background:linear-gradient(90deg,#956827,#b08132)}
.light .head,.light #legend,.light #switch,.light #tools,.light #help,header,.light #reopen{--gold:#e9c483;--gold2:#ffe5ae}
@media(max-width:1210px){
 #legend{gap:11px}#legend button{gap:7px;font-size:calc(var(--u)*.87)}
 #switch{left:auto;right:calc(var(--w) + var(--pad) + 25px);transform:none}
 .free #switch{left:auto;right:100px}
 header{gap:18px}nav{margin-left:10px}
}
@media(max-width:980px){
 .cielo{--pad:19px;--nav:64px;--w:287px}
 .brand img{width:37px;height:37px}.brand{font-size:calc(var(--u)*1.9)}
 header{gap:14px}
 nav{gap:18px}
 #detail{padding:15px 18px 18px}
 #search{flex:0 0 38px;padding:8px;border:none;background:none}
 #search span,kbd{display:none}#switch button{padding:8px 12px}
 #tools button{width:40px;height:41px}
 #legend{bottom:24px}
 #panel{max-height:calc(100% - 100px)}
 #help{bottom:10px}
 #switch{bottom:17px}
}
@media(max-width:800px),(max-width:930px) and (orientation:portrait){
 .cielo{--nav:60px;--pad:17px;--peek:86px}
 header{gap:8px;justify-content:space-between;padding:0 10px 0 var(--pad)}
 .brand{font-size:calc(var(--u)*1.7);gap:5px}.brand img{width:35px;height:35px}
 nav{margin:auto;gap:3px}
 nav button{width:42px;gap:0}nav button span{display:none}nav svg{width:21px}
 #search{margin-left:0;flex-basis:36px}
 #help{right:var(--pad);top:20px;bottom:auto}
 #panel{position:absolute;inset:auto 10px max(9px,env(safe-area-inset-bottom)) 10px;transform:none;width:auto;max-height:76%;border-radius:20px;scrollbar-width:none;background:var(--paper)}
 #panel:not(.open){height:var(--peek);overflow:hidden}
 #handle{display:flex;position:sticky;top:0;width:100%;height:19px;background:var(--base);z-index:1;touch-action:none}
 #handle span{display:block;width:38px;height:4px;background:var(--line);border-radius:4px}
 #panel:not(.open) #detail>.wide,#panel.open .compact{display:none}
 #detail{padding:0 18px 18px}
 #panel:not(.open) #detail{padding:0 14px 9px}
 .compact{display:flex;align-items:center;gap:10px;justify-content:space-between;height:54px}
 .mob{display:inline-flex}
 .brief{flex-direction:column;gap:1px;align-items:start;justify-content:center;flex:1;overflow:hidden}
 .brief b,.brief small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
 .brief b{font:400 calc(var(--u)*1.55)/1.2 var(--serif)}
 .brief small{font-size:calc(var(--u)*.89)}
 .compact .btn{padding:8px 11px;min-height:41px}
 .head{top:20px}
 .head h1{font-size:clamp(calc(var(--u)*1.85),8.4vw,calc(var(--u)*2.4))}
 #summary{font-size:calc(var(--u)*.89);gap:8px;margin-top:3px}
 #legend{left:var(--pad);gap:14px;bottom:calc(var(--peek) + 16px + env(safe-area-inset-bottom))}
 #legend button{font-size:calc(var(--u)*.89);gap:6px}
 #switch,.free #switch{inset:18px 64px auto auto;transform:none;padding:3px;border-radius:15px}
 #switch button{font-size:0;padding:8px;gap:0;border-radius:12px}
 #switch svg{width:20px}
 #tools{left:10px;top:47%;border-radius:13px}
 #tools button{width:36px;height:39px}
 #tools svg{width:18px}
 #trail{top:96px;max-width:90%;left:var(--pad)}
 #trail span{max-width:100px}
 #loading{left:50%;width:max-content}
 #point{max-width:72vw}
 #key{bottom:154px}
 #panel.open #detail{padding:0 20px 22px}
 #detail .verse{max-height:none}
 #reopen{bottom:12px;top:auto}
 .free #legend{bottom:10px}
 .box{padding:4px 18px 18px}
 dialog .top{padding:16px 17px 10px}
 .shelf{padding:0 3px;margin-top:26px;justify-content:start;overflow:auto;padding-top:20px;border-bottom:8px double #ae8a56;scrollbar-width:thin}
 .shelf:after{display:none}.spine{flex-basis:41px}
 .wrap>.pair{gap:12px}
 #other .btn{min-height:41px}
}
@media(max-width:460px){
 #switch,.free #switch{inset:auto 12px calc(var(--peek) + 14px + env(safe-area-inset-bottom)) auto}
 #switch button{display:none}#switch button[aria-pressed=false]{display:flex}
 #legend{gap:clamp(9px,3vw,15px);bottom:calc(var(--peek) + 13px + env(safe-area-inset-bottom))}
 .free #switch{bottom:auto;top:16px;right:68px}
 .free #reopen{top:90px;bottom:auto}
}
@media(max-width:380px){
 .cielo{--pad:12px}
 header{gap:2px;padding:0 6px 0 10px}nav button{width:36px}
 .brand{font-size:calc(var(--u)*1.5)}.brand img{width:31px}
 .compact{gap:6px}.compact .btn{font-size:calc(var(--u)*.89);padding:7px 8px}
 #legend{gap:9px}#legend button{font-size:calc(var(--u)*.84);gap:4px}
 #summary{font-size:calc(var(--u)*.85);gap:6px}
 .compact .btn svg{display:none}
}
@media(max-width:336px){
 .brand span{display:none}
 #help{height:32px;width:32px}
 #legend{gap:6px}#legend button{font-size:calc(var(--u)*.77)}
 #legend .dot{width:6px;height:6px}
 #summary{font-size:calc(var(--u)*.8)}
 .compact>.ico{display:none}
 .brief small{font-size:calc(var(--u)*.8)}
}
@media(max-height:630px) and (orientation:landscape){
 .cielo{--nav:50px;--pad:14px;--w:260px}
 .head{top:11px}.head h1{font-size:calc(var(--u)*1.8)}
 #summary{display:none}#help{right:10px;top:6px;bottom:auto;height:34px;width:34px}
 #tools{flex-direction:row;top:auto;bottom:10px;transform:none}
 #tools button{width:36px;height:34px}#tools button+button:before{display:none}
 #panel{inset:12px 12px 12px auto;width:var(--w);transform:none;max-height:100%}
 #legend{display:none}
 #handle,.compact{display:none}
 #panel:not(.open){height:auto;overflow:auto}
 #panel:not(.open) #detail>.wide{display:block}
 #panel:not(.open) #detail,#panel.open #detail{padding:14px}
 #switch,.free #switch{inset:auto auto 8px 176px;transform:none}
 #switch button{font-size:0;gap:0;padding:5px 8px}
 #trail{top:50px}
 #reopen{bottom:12px;top:auto}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
.quiet *{animation:none!important;transition:none!important}
@media (min-width:981px){#help{bottom:17px}}
@media(max-height:820px) and (min-width:931px){
 #detail{padding:16px 22px 18px}
 #detail h2.lema{font-size:calc(var(--u)*2.9);margin-top:4px}
 #detail .stat{margin-top:13px;margin-bottom:11px}
 #detail .hr{margin:13px 0}
 #detail .actions{margin-top:14px}
 #detail .all{margin-top:11px}
}
@media(max-height:630px) and (orientation:landscape){
 #help{right:calc(var(--w) + 25px);top:8px}
 #reopen{bottom:12px;top:auto}
 .free #help{right:18px}
 #panel .stat button{padding-inline:6px}
 #panel .top{position:sticky;top:0;background:var(--base);z-index:1}
}
@media(orientation:portrait){
 #universe{background:#040814;isolation:isolate}
 #universe:after{content:'';position:absolute;z-index:-2;left:50%;top:50%;width:calc(100vh - var(--nav));width:calc(100dvh - var(--nav));height:100vw;transform:translate(-50%,-50%) rotate(90deg);background:#040814 var(--fondo) center/cover}
 #universe:before{z-index:-1;background:linear-gradient(#070d1e5c,transparent 24%,transparent 70%,#060d1bbb)}
}
.spine{background-image:linear-gradient(90deg,#04080c88,transparent 9%,#ffffff17 26%,transparent 53%,#0002 84%,#0007),repeating-linear-gradient(83deg,#fff1 0,transparent .55px,transparent 3px),linear-gradient(transparent 13%,#0c02091c 14%,#f2bd7926 14.7%,transparent 15%,transparent 84%,#18040640 85%,#e8bb7228 85.7%,transparent 86%)}
.spine strong{text-shadow:0 1px #130d0a,0 0 5px #e8b75629}
.spine small{letter-spacing:.04em;color:#fbe5ae}
@media(min-width:801px) and (max-width:910px){.shelf{padding:0 2px}.spine{flex-basis:24px}}
.inline{display:inline;color:var(--gold);text-decoration:underline dotted;text-underline-offset:3px;font-family:var(--serif)}
@media(max-width:370px){#trail .ico{width:30px}#trail .btn{font-size:calc(var(--u)*.86);padding-inline:7px}#trail{max-width:calc(100% - 2 * var(--pad))}}
.shapes{margin-top:10px;white-space:nowrap}
.gloss{min-width:0;max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(min-width:801px) and (min-height:631px) and (max-height:760px){#detail .bar{min-height:28px}#detail .stat{margin:9px 0}#detail .actions{margin-top:12px}#panel{max-height:calc(100% - 110px)}#help{bottom:10px}}
@media(max-width:800px),(max-width:930px) and (orientation:portrait){
 #universe.reading #switch,#universe.reading #legend,#universe.reading #tools{display:none}
 #panel.open{background:var(--base)}
 #panel.open #detail .stat button{padding-inline:8px}
 #panel.open #detail .stat button:first-child{padding-left:0}
 #panel.open #detail .stat button:last-child{padding-right:0}
}
@media(max-height:630px) and (orientation:landscape){
 #universe.reading #tools,#universe.reading #switch{display:flex}
}

/* Los rótulos conservan su significado sin depender del color. */
.analisis{--c1:#efcc8e;--c2:#88d9f7;--c3:#82e2bd;--c4:#caaaff;--c5:#ffa695;--c6:#a5baff;--c7:#ffc3df;display:flex;gap:9px;flex-wrap:wrap;margin:8px 0 17px;line-height:1.25}
.light .analisis{--c1:#855104;--c2:#11627f;--c3:#146449;--c4:#694394;--c5:#9c3825;--c6:#304f98;--c7:#893660}
.analisis>*{--tono:var(--c1)}
.analisis .caso{--tono:var(--c2)}
.analisis .numero{--tono:var(--c3)}
.analisis .genero{--tono:var(--c4)}
.analisis .voz{--tono:var(--c5)}
.analisis .tiempo{--tono:var(--c6)}
.analisis .modo{--tono:var(--c7)}
.analisis .persona{--tono:var(--c2)}
.analisis :is(.detalle,.grado){--tono:var(--sub)}
.analisis>div{display:flex;flex-direction:column;flex:1 1 104px;gap:4px;padding:10px 12px 12px;min-width:0;overflow-wrap:anywhere;background:var(--tint);background:color-mix(in srgb,var(--tono) 6%,transparent);border:1px solid var(--line);border-top:2px solid var(--tono);border-radius:5px 5px 11px 11px}
.analisis .clase{flex-basis:100%}
.analisis .detalle,.analisis .larga{flex-basis:45%}
.analisis dt{font-size:calc(var(--u)*.83);letter-spacing:.035em;color:var(--tono);font-weight:500}
.analisis dd{margin:0;color:var(--ink);font-size:calc(var(--u)*1.09);font-weight:450}
.analisis .clase dd{font:normal calc(var(--u)*1.45)/1.1 var(--serif)}
.row .analisis.mini{display:flex;gap:4px;margin:5px 0 0}
.row .analisis.mini span{background:var(--tint);color:var(--tono);border-radius:5px;padding:3px 6px;font-size:calc(var(--u)*.88);line-height:1.25;overflow-wrap:anywhere}
.row .analisis.mini .clase{flex-basis:auto}
.row .forma-titulo{width:100%;display:flex;justify-content:space-between;gap:8px;align-items:center}
@media (max-width:420px){.analisis{gap:7px}.analisis>div{flex-basis:87px;padding:8px 8px 10px}.analisis dd{font-size:calc(var(--u)*1)}}
@media (max-width:360px){.analisis>div{flex-basis:42%}}
/* Un mismo plano para el mapa, sus luces y las etiquetas. Dos ciclos independientes. */
#inclinacion,#plano,#deriva{position:absolute;inset:0}
@media (prefers-reduced-motion:no-preference){
 #deriva{animation:flotar 9.6s ease-in-out infinite}
 #plano{animation:balanceo 14.8s ease-in-out infinite}
 #viewport.fijo :is(#deriva,#plano),.velado :is(#deriva,#plano,.spark,.ring){animation-play-state:paused}
}
@keyframes flotar{0%,100%{transform:translate3d(0,0,0)}32%{transform:translate3d(0,-6px,0)}76%{transform:translate3d(0,5px,0)}}
@keyframes balanceo{0%,100%{transform:translate3d(0,0,0)}37%{transform:translate3d(5px,0,0)}80%{transform:translate3d(-4px,0,0)}}
:host{display:block;isolation:isolate}
.cielo{height:100%;word-spacing:normal;text-align:left;--u:clamp(15px,1rem,17px)}
.cielo #main{height:calc(100% - var(--nav))}
.cielo .brand{font:500 calc(var(--u)*1) var(--sans);letter-spacing:0;gap:7px;color:#f0d29a}
.cielo .brand svg{width:24px;height:24px}
.cielo .brand:hover{color:var(--gold2)}
.cielo nav{margin-left:0}
.cielo .acceso{display:inline-flex;gap:6px;align-items:center;color:var(--gold);font-weight:500}
.cielo header{gap:clamp(10px,2vw,32px)}
.cielo .row .analisis.mini{display:flex}
.cielo .row .forma-titulo{display:flex}
.cielo .analisis .clase{flex-basis:100%}
.cielo .analisis.mini .clase{flex-basis:auto}
.cielo .solo{--nav:0px}
.cielo.solo{--nav:0px}
.cielo dialog{font:400 calc(var(--u)*1)/1.4 var(--sans);word-spacing:normal}
.cielo .row small{font-size:calc(var(--u)*.90)}
.cielo .marca-clasica{color:var(--gold);border:1px solid var(--line);padding:8px 10px;border-radius:10px;font-size:calc(var(--u)*.96)}
.cielo .acciones-red{display:flex;gap:calc(var(--u)*.6);flex-wrap:wrap;margin:0 0 16px}
@media(max-width:980px){.cielo .brand span{display:none}.cielo nav{gap:16px}}
@media(max-width:610px){.cielo header{gap:9px}.cielo .brand{width:36px;height:38px}.cielo nav{flex:1;justify-content:space-evenly;gap:6px}}
@media(max-width:400px){.cielo header{gap:4px;padding-inline:8px}.cielo nav{gap:3px}}
@media(max-height:660px) and (orientation:landscape){.cielo header{gap:10px}.cielo .brand span{display:none}}
@media(max-height:525px) and (orientation:portrait){.cielo #summary{display:none}.cielo .head{top:10px}.cielo #legend{display:none}}
/* Dejar libres las esquinas que usa el lector para la sala y sus accesos. */
@media(min-width:931px) and (min-height:631px),(min-width:801px) and (orientation:landscape) and (min-height:631px){
 .cielo #legend{left:max(var(--pad),68px);gap:12px}
 .cielo #help{right:max(68px,var(--pad));bottom:10px}
 .cielo #panel{right:max(54px,var(--pad));max-height:calc(100% - 120px)}
 .cielo #switch{right:calc(var(--w) + max(54px,var(--pad)) + 20px);left:auto;transform:none}
 .cielo.free #switch{right:126px}
}
@media(min-width:801px) and (max-width:1100px) and (orientation:landscape) and (min-height:631px),(min-width:931px) and (max-width:1100px) and (min-height:631px){
 .cielo #switch button{font-size:0;gap:0;padding:9px 11px}
 .cielo #legend{gap:9px}
}
@media(min-width:801px) and (max-width:921px) and (orientation:landscape) and (min-height:631px){
 .cielo #legend{left:56px;gap:7px}
 .cielo #legend button{font-size:calc(var(--u)*.83);gap:4px}
}
@media(max-width:800px) and (orientation:portrait),(max-width:930px) and (orientation:portrait),(max-width:800px) and (min-height:631px){
 .cielo #panel{left:16px;right:16px}
 .cielo #panel .compact{gap:6px}
 .cielo #legend{left:18px}
}
@media(max-height:630px) and (orientation:landscape){
 .cielo #panel{right:20px}
 .cielo #tools{left:20px}
 .cielo #switch{left:178px}
}
@media(max-width:350px){
 .cielo #detail .compact .btn{padding-inline:7px;gap:5px}
 .cielo #detail .compact .btn svg{display:none}
 .cielo #legend{left:10px;gap:5px}
 .cielo #legend button{gap:3px}
 .cielo #switch{right:5px}
}
@media(prefers-reduced-motion:no-preference){
 #deriva{animation-delay:-1.1s}
 #plano{animation-delay:-1.7s}
}
/* La fuente de apoyo a la lectura necesita más ancho entre caracteres. */
@media(max-width:660px) and (orientation:portrait){
 .cielo.dys .head{right:160px}
 .cielo.dys #summary{flex-wrap:wrap;font-size:12px;gap:3px 6px}
}
@media(max-width:460px) and (orientation:portrait){
 .cielo.dys .head{right:56px}
 .cielo.dys #legend{gap:7px;left:12px;max-width:calc(100% - 73px)}
 .cielo.dys #legend button{font-size:12px;flex-direction:column;gap:4px;line-height:1.35}
}
@media(max-width:358px) and (orientation:portrait){
 .cielo.dys #legend{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}
 .cielo.dys #legend button{justify-content:start;flex-direction:row;min-height:25px}
 .cielo.dys #panel:not(.open) #detail{padding-inline:7px}
 .cielo.dys .compact .btn{font-size:12px}
}
@media(min-width:801px) and (max-width:930px) and (orientation:landscape) and (min-height:631px){
 .cielo.dys #legend button{flex-direction:column;gap:4px;font-size:12px}
 .cielo.dys #legend{gap:7px}
}
`;
 const cuerpo=document.createElement('div');cuerpo.className='cielo';
 cuerpo.style.setProperty('--fondo','url("'+new URL(lector.origen+'img/constelacion.webp',document.baseURI).href+'")');
 cuerpo.innerHTML=`<header>
  <button class="brand" data-a="capas" title="Capas del léxico, referencias y marcadores" aria-label="Capas del léxico, referencias y marcadores"><i data-icon="layers"></i><span>Capas</span></button>
  <nav aria-label="Secciones">
    <button data-a="map" aria-current="page" aria-label="Constelación"><i data-icon="graph"></i><span>Constelación</span></button>
    <button data-a="books" aria-label="Biblioteca"><i data-icon="shelf"></i><span>Biblioteca</span></button>
    <button data-a="notes" aria-label="Mis notas"><i data-icon="notes"></i><span>Mis notas</span></button>
  </nav>
  <button data-a="search" id="search" aria-label="Buscar en la constelación"><i data-icon="search"></i><span>Buscar palabra, verso o nota</span><kbd>/</kbd></button>
  <button data-a="prefs" class="ico" aria-label="Ajustes de lectura y movimiento" title="Ajustes"><i data-icon="settings"></i></button>
</header>
<div id="main">
 <section id="universe" aria-label="Mapa de estudio">
   <div id="viewport">
     <div id="inclinacion"><div id="plano"><div id="deriva">
     <canvas id="sky" aria-label="Explorar la red. Usa las flechas para elegir un nodo y Enter para abrirlo." tabindex="0"></canvas>
     <div id="glows" aria-hidden="true"></div>
     <div id="point" hidden></div>
     </div></div></div>
     <div id="key" role="status"></div>
   </div>
   <div class="head">
     <h1>Constelación</h1>
     <div id="summary"></div>
   </div>
   <div id="tools" class="glass" role="group" aria-label="Controles del mapa">
     <button data-a="in" aria-label="Acercar" title="Acercar"><i data-icon="plus"></i></button>
     <button data-a="out" aria-label="Alejar" title="Alejar"><i data-icon="minus"></i></button>
     <button data-a="fit" aria-label="Centrar y ajustar" title="Centrar y ajustar"><i data-icon="focus"></i></button>
     <button data-a="full" aria-label="Ver solo el mapa" title="Ver solo el mapa"><i data-icon="expand"></i></button>
   </div>
   <button id="help" class="glass ico" data-a="help" aria-label="Guía y fuentes" title="Guía y fuentes"><i data-icon="help"></i></button>
   <div id="legend" aria-label="Tipos de conexión visibles"></div>
   <div id="switch" class="glass">
     <button data-a="flat" aria-label="Red plana" aria-pressed="true"><i data-icon="graph"></i>Red</button>
     <button data-a="orbit" aria-label="Órbita 3D" aria-pressed="false"><i data-icon="orbit"></i>Órbita 3D</button>
   </div>
   <button id="reopen" data-a="show" class="glass" hidden><i data-icon="panel"></i>Ficha</button>
   <div id="trail" hidden></div>
   <aside id="panel" aria-label="Ficha de estudio" class="glass">
     <button id="handle" data-a="expand" aria-label="Ampliar o recoger ficha"><span></span></button>
     <div id="detail"></div>
   </aside>
   <div id="loading" role="status">Trazando la constelación…</div>
 </section>
 <section id="other" hidden></section>
</div>
<dialog id="modal" class="glass" aria-labelledby="mt"></dialog>
<div id="toast" role="status" hidden></div>`;
 zona.append(estilos,cuerpo);
 const modelo=await edicion(lector,buffer,lector.vigente);
 if(!modelo||!lector.vigente())return;
 const PALETTE={l:'#ffce78',b:'#67e5fb',v:'#c09aff',n:'#ff9278'};
const TAU=Math.PI*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const slot=[[-.73,-.28],[-.28,-.67],[.18,-.78],[.67,-.47],[.79,.13],[.47,.63],[.03,.78],[-.5,.62],[-.82,.22]];
const portrait=[[-.53,-.56],[.38,-.79],[.72,-.09],[.55,.59],[-.25,.77],[-.66,.17]];
const hash=x=>{const f=Math.sin(x*317.19+5.2)*17431.55;return f-Math.floor(f)};
function halo(color){
 const c=document.createElement('canvas');c.width=c.height=192;
 const g=c.getContext('2d'),p=g.createRadialGradient(96,96,0,96,96,96);
 for(const [a,v] of [[0,'ff'],[.08,'fa'],[.18,'8c'],[.34,'46'],[.62,'15'],[1,'00']])p.addColorStop(a,color+v);
 g.fillStyle=p;g.fillRect(0,0,192,192);return c;
}
function mapa(M,handlers){
 const $=id=>zona.getElementById(id),canvas=$('sky'),ctx=canvas.getContext('2d',{alpha:true}),fx=$('glows'),hint=$('point');
 const sprites=Object.fromEntries(Object.entries(PALETTE).map(([k,c])=>[k,halo(c)]));
 const small=matchMedia('(max-width:800px),(max-width:930px) and (orientation:portrait)'),land=matchMedia('(max-height:630px) and (orientation:landscape)');
 const reduce=matchMedia('(prefers-reduced-motion:reduce)');
 const modest=(navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=3||navigator.connection?.saveData;
 let w=0,h=0,dpr=1,cx=0,cy=0,rx=0,ry=0,stageWidth=0,mobile=false,polar=false;
 let id='l508',graph,filter={l:true,b:true,v:true,n:true},turn=0,tilt=0,z=1,x=0,y=0,orbit=false;
 let active=true,over=-1,keyboard=-1,frame=0,press=null,oldDist=0,slow=0,begin=0,low=false;
 let kbVisible=false,mode='auto',lastBudget='',marker='',performanceInfo={draws:0,ms:[],maxPixels:0};
 const quiet=()=>reduce.matches||cuerpo.classList.contains('quiet');
 const pointers=new Map();
 const arena=$('viewport');
 function hold(){arena.classList.toggle('fijo',!!pointers.size||over>=0)}
 // La escena utiliza el sensor compartido del lector y conserva el lienzo al inclinar.
 const estrato=$('inclinacion'),ventana=$('modal'),ficha=$('panel');
 const cubierto=()=>ventana.open||document.documentElement.classList.contains('con-modal')||
   (small.matches&&!land.matches&&!ficha.hidden&&ficha.classList.contains('open')&&!cuerpo.classList.contains('solo'));
 const pausa=()=>!active||!visible||document.hidden||cubierto();
 let visible=true,soltar=null,ultimoX=0,ultimoY=0;
 function inclinar(x,y){
   if(pointers.size||over>=0||pausa()||quiet())return;
   const dx=Math.round(x*80)/10,dy=Math.round(y*60)/10;
   if(dx===ultimoX&&dy===ultimoY)return;
   ultimoX=dx;ultimoY=dy;
   estrato.style.transform='translate3d('+dx+'px,'+dy+'px,0)';
 }
 function sensor(){
   const usar=!pausa()&&!quiet();
   if(usar&&!soltar&&window.BiEx25D)soltar=window.BiEx25D.suscribir(inclinar);
   if(!usar&&soltar){soltar();soltar=null}
   if(quiet()&&(ultimoX||ultimoY)){ultimoX=ultimoY=0;estrato.style.transform=''}
 }
 const dialogo=new MutationObserver(suspension);
 dialogo.observe(ventana,{attributes:true,attributeFilter:['open']});
 dialogo.observe(ficha,{attributes:true,attributeFilter:['class','hidden']});
 dialogo.observe(cuerpo,{attributes:true,attributeFilter:['class']});
 dialogo.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 function suspension(){
   const antes=arena.classList.contains('velado'),ahora=pausa();
   sensor();arena.classList.toggle('velado',ahora);
   if(!visible||document.hidden||!active){stop();return}
   if(ahora){begin=0;fx.replaceChildren()}
   if(antes!==ahora||quiet())invalidate()
 }
 const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(rows=>{
   const now=rows[rows.length-1].isIntersecting;
   if(visible!==now){visible=now;suspension()}
 }):null;
 observer?.observe(arena);
 const arc=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,TAU)};
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;begin=0;fx.replaceChildren();hint.hidden=true}
 function invalidate(){if(!frame&&active&&visible&&!document.hidden)frame=requestAnimationFrame(draw)}
 function budget(){
   const light=mode==='low'||mode==='auto'&&(modest||low);
   return {light,max:light?1100000:2100000,d:light?1.32:2};
 }
 function resize(restore=false){
   const r=canvas.getBoundingClientRect();
   if(r.width<1||r.height<1)return;
   w=r.width;h=r.height;mobile=small.matches&&!land.matches;
   const solo=cuerpo.classList.contains('solo');
   const panel=!$('panel').hidden&&!solo&&!mobile;
   stageWidth=panel?$('panel').getBoundingClientRect().left:w;
   const left=solo?12:mobile?32:land.matches?0:54,top=solo?4:mobile?($('trail').hidden?87:114):land.matches?38:64,bottom=solo?6:mobile?($('panel').hidden?54:144):land.matches?72:87;
   cx=(stageWidth+left)*.5;cy=(h+top-bottom)*.5;
   rx=Math.max(72,(stageWidth-left-15)*.5);ry=Math.max(65,(h-top-bottom)*.5);
   polar=mobile||stageWidth<550||land.matches;
   const q=budget();
   dpr=Math.min(devicePixelRatio||1,q.d,Math.sqrt(q.max/(w*h)));
   if(canvas.width!==Math.floor(w*dpr))canvas.width=Math.max(1,Math.floor(w*dpr));
   if(canvas.height!==Math.floor(h*dpr))canvas.height=Math.max(1,Math.floor(h*dpr));
   performanceInfo.maxPixels=Math.max(performanceInfo.maxPixels,canvas.width*canvas.height);
   if(!restore){x=0;y=0}
   layout();invalidate();
 }
 function layout(){
   if(!w)return;
   const light=budget().light;
   const code=[id,polar,light,Object.values(filter).join(''),marker].join('|');
   if(!graph||lastBudget!==code){
     graph=handlers.personal?.(light?5:polar?6:12)||(handlers.path?.()?.length>1?pathGraph(handlers.path()):M.network(id,filter,polar,light));
     lastBudget=code;over=keyboard=-1;hold();hint.hidden=true;
   }
   const {nodes:N,count:k}=graph,base=polar?portrait:slot;
   N.forEach((n,i)=>{
     n.name=M.name(n.id);n.color=(n.id[0]==='n'&&M.note(n.id)?.color)||PALETTE[n.id[0]];n.t=n.id[0];n.depth=0;
     if(graph.personal&&k===1){
       const angle=TAU*(i-1)/Math.max(1,N.length-1)-.65;
       n.u=i?.63*Math.cos(angle):0;n.v=i?.65*Math.sin(angle):0;
       n.depth=i?(hash(i+19)-.5)*.55:0;n.tier=i?1:0;
     }else if(graph.personal&&n.tier===1){
       const angle=TAU*i/k-.7;
       n.u=k>1?.65*Math.cos(angle):0;n.v=k>1?.64*Math.sin(angle):0;n.depth=hash(i)*.48;
     }else if(graph.shared){
       const end=i===1?1:-1;
       if(i<2){n.u=polar?0:end*.69;n.v=polar?end*.71:0}
       else{
         const j=i-2,m=N.length-2,rad=(j-(m-1)*.5)*1.31/Math.max(m-1,1);
         n.u=polar?rad:0;n.v=polar?0:rad;n.depth=.04*(j-1);
       }
       n.tier=n.id===id?0:1;
     }else if(graph.path){
       const a=i/(N.length-1);n.u=polar?.34*Math.sin(a*TAU):1.53*(a-.5);n.v=polar?1.45*(a-.5):.34*Math.sin(a*TAU);
       n.tier=n.id===id?0:1;
     }else if(!n.tier)n.u=n.v=0;
     else if(n.tier===1){
       const s=k===1?(polar?[.48,-.61]:[.65,-.22]):base[Math.floor(n.group*base.length/k)];
       n.u=s[0];n.v=s[1];n.depth=(hash(i+17)-.5)*.72;
     }else{
       const parent=N[(graph.personal?0:1)+n.group],angle=n.j*2.4+hash(n.group)*6,rad=.24+Math.sqrt((n.j+1)/n.m)*.76;
       const scale=(.68+hash(i+33)*.56)*rad;
       n.u=parent.u+Math.cos(angle)*scale*(polar?.32:.22);
       n.v=parent.v+Math.sin(angle)*scale*(polar?.25:.32);
       n.depth=parent.depth+(hash(i)-.5)*.67;
     }
   });
 }
 function pathGraph(path){
   const common=handlers.shared?.()||[];
   if(common.length>1){
     const show=common.slice(0,polar?4:7);
     if(!show.includes(path[1]))show[show.length-1]=path[1];
     return {nodes:[path[0],path[2],...show].map((id,i)=>({id,group:i,tier:1})),path:true,shared:true,count:show.length+2,edges:show.flatMap((v,i)=>[[0,i+2],[i+2,1]])}
   }
   return {nodes:path.map((id,i)=>({id,tier:1,group:i})),edges:path.slice(1).map((_,i)=>[i,i+1]),path:true,count:path.length};
 }
 function project(a){
   const ca=Math.cos(turn),sa=Math.sin(turn),ct=Math.cos(tilt),st=Math.sin(tilt);
   graph.nodes.forEach((n,i)=>{
     const u=n.u*rx,v=n.v*ry,d=n.depth*Math.min(rx,ry);
     const xx=orbit?u*ca-d*sa:u,zz=u*sa+d*ca,yy=orbit?v*ct-zz*st:v;
     const persp=orbit?2.9/(2.9+(zz*ct+v*st)/Math.max(100,rx,ry)):1;
     n.x=cx+x+xx*z*persp*a;n.y=cy+y+yy*z*persp*a;
     n.r=(n.tier===0?(polar?12:16):n.tier===1?(polar?5.7:7.2)+hash(i)*2:1.45+hash(i)*2.05)*clamp(Math.sqrt(z*persp),.65,1.75);
     n.off=n.x<-45||n.y<-45||n.x>w+45||n.y>h+45;
     n.label=null;
   });
 }
 function strokeNet(){
   const {nodes:N,edges:E}=graph;
   ctx.lineCap='round';
   const emphasized=new Set([over]);
   for(const [a,b,side] of E){
     const u=N[a],v=N[b];
     if(u.off&&v.off&&((u.x<0&&v.x<0)||(u.x>w&&v.x>w)||(u.y<0&&v.y<0)||(u.y>h&&v.y>h)))continue;
     const hl=a===over||b===over;
     if(hl){emphasized.add(a);emphasized.add(b)}
     const main=graph.path||(!graph.personal&&a===0)||graph.personal&&v.tier===1;
     const color=main?v.color:u.color;
     ctx.lineWidth=hl?1.75:main?(polar?1:1.2):side?.55:.8;
     ctx.globalAlpha=hl?.98:over>=0?.14:main?.72:side?.21:.45;
     if(main){
       const g=ctx.createLinearGradient(u.x,u.y,v.x,v.y);g.addColorStop(0,u.color);g.addColorStop(.48,color+'bd');g.addColorStop(1,color);ctx.strokeStyle=g;
     }else ctx.strokeStyle=color;
     ctx.beginPath();ctx.moveTo(u.x,u.y);
     if(side){
       ctx.quadraticCurveTo((u.x+v.x)/2+(v.y-u.y)*.07,(u.y+v.y)/2-(v.x-u.x)*.07,v.x,v.y);
     }else ctx.lineTo(v.x,v.y);
     ctx.stroke();
     if(main&&(!graph.path||graph.shared)){
       ctx.globalAlpha*=.38;ctx.lineWidth=.62;ctx.beginPath();ctx.moveTo(u.x,u.y);
       ctx.quadraticCurveTo((u.x+v.x)/2+(v.y-u.y)*.09,(u.y+v.y)/2-(v.x-u.x)*.09,v.x,v.y);ctx.stroke();
     }
   }
   ctx.globalAlpha=1;return emphasized;
 }
 function nucleus(n){
   const r=n.r;
   ctx.save();ctx.translate(n.x,n.y);ctx.strokeStyle=ctx.fillStyle=n.color;
   for(const [size,opacity,ds,width] of [[1.43,.85,[],.8],[1.84,.42,[],.65],[2.45,.73,[.65,3.7],1.4],[3.2,.32,[],.7]]){
     ctx.globalAlpha=opacity;ctx.lineWidth=width;ctx.setLineDash(ds);arc(0,0,r*size);ctx.stroke();
   }
   ctx.setLineDash([]);
   for(const [theta,wide,slim] of [[-.37,4.6,1.05],[-.58,4.15,2.33],[.42,3.75,1.65]]){
     ctx.beginPath();ctx.ellipse(0,0,r*wide,r*slim,theta,0,TAU);ctx.lineWidth=.8;ctx.globalAlpha=.56;ctx.stroke();
   }
   for(let j=0;j<60;j++){
     const t=hash(j)*TAU,dist=(2+hash(j+213)*2.7)*r;
     ctx.globalAlpha=.35+hash(j+55)*.65;arc(Math.cos(t)*dist,Math.sin(t)*dist*.79,hash(j+19)*1.04+.24);ctx.fill();
   }
   ctx.restore();
 }
 function point(n,focus,dim){
   if(n.off)return;
   const {x,y,r,color,t,tier}=n;
   const R=r*(tier===0?7.8:tier===1?6:3.7);
   ctx.globalAlpha=dim?.45:1;
   if(!sprites[color])sprites[color]=color===PALETTE[t]?sprites[t]:halo(color);
   ctx.drawImage(sprites[color],x-R,y-R,R*2,R*2);
   if(!tier)nucleus(n);
   ctx.strokeStyle=color;
   if(focus||tier===1){
     ctx.lineWidth=focus?1.7:.75;ctx.globalAlpha=focus?.92:dim?.2:.68;arc(x,y,r+4);ctx.stroke();
     if(tier===1){ctx.globalAlpha=dim?.1:.29;arc(x,y,r+9);ctx.stroke()}
   }
   ctx.globalAlpha=dim?.6:1;
   if(tier<2){
     const gr=ctx.createRadialGradient(x-r*.2,y-r*.26,0,x,y,r);gr.addColorStop(0,'#fff');gr.addColorStop(.46,'#fffbea');gr.addColorStop(1,color);ctx.fillStyle=gr;
   }else ctx.fillStyle=color;
   arc(x,y,r);ctx.fill();
   if(tier<2){ctx.lineWidth=1;ctx.strokeStyle='#fff8d8';ctx.stroke()}
   ctx.globalAlpha=1;
 }
 function labels(N){
   const occupied=[],fontSize=polar?16:19;
   ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
   for(const n of N){
     const main=!n.tier;
     if(n.off||n.tier===2&&((z<1.62&&!(graph.personal&&N.length<=18))||occupied.length>25))continue;
     const fs=main?(polar?graph.shared?20:land.matches?22:27:graph.shared?27:36):n.tier===1?fontSize:14;
     ctx.font='400 '+fs+'px "BiEx Texto", Georgia, serif';
     if(!n.measured||n.measured.fs!==fs){
     let name=n.name;
     const maxW=main?(polar?135:216):(polar?108:154);
     if(name.length>32)name=name.slice(0,31)+'…';
     if(ctx.measureText(name).width>maxW){while(name.length>2&&ctx.measureText(name+'…').width>maxW)name=name.slice(0,-1);name+='…'}
     n.measured={fs,name,tw:ctx.measureText(name).width+10};
     }
     const {tw,name}=n.measured,th=fs*1.3,gap=n.r+(main?polar?land.matches?22:37:52:n.tier===1?9:3);
     const pos=[[0,gap+th/2],[0,-gap-th/2],[tw/2+n.r+9,0],[-tw/2-n.r-9,0]];
     if(graph.shared&&n.group>1){
         if(polar&&n.group%2)pos.unshift(pos[1]);
         if(!polar)pos.unshift(pos[n.group%2?2:3])
       }
       for(let [dx,dy] of pos){
       let px=n.x+dx,py=n.y+dy;
       if(n.tier<2)px=clamp(px,6+tw/2,stageWidth-5-tw/2);
       const a=px-tw/2,b=py-th/2,c=a+tw,d=b+th;
       if(a<0||c>stageWidth||b<0||d>h||Math.abs(px-n.x)>tw+22)continue;
       if(!cuerpo.classList.contains('solo')&&z===1&&!orbit){
         if(mobile&&d>h-($('panel').hidden?53:140)||land.matches&&d>h-45&&a<270)continue;
         if(!land.matches&&a<(mobile?49:79)&&b<h*.5+85&&d>h*.5-100)continue
       }
       if(occupied.some(v=>a<v.c+3&&c+3>v.a&&b<v.d+3&&d+3>v.b))continue;
       if(!main&&N.some(m=>m!==n&&m.tier<2&&m.x+m.r+6>a&&m.x-m.r-6<c&&m.y+m.r+6>b&&m.y-m.r-6<d))continue;
       if(!main&&n.tier===2&&occupied.length>25)continue;
       n.label={a,b,c,d};occupied.push(n.label);
       ctx.strokeStyle='#050a15dc';ctx.lineWidth=main?6:4;ctx.strokeText(name,px,py);
       ctx.fillStyle=main?(n.t==='l'?'#ffedbd':n.color):n.tier===1?'#f3f5ff':'#cad6e9';ctx.fillText(name,px,py);
       break;
     }
   }
 }
 function ambient(){
   if(quiet()||pausa()||pointers.size>0||over!==-1||begin){fx.replaceChildren();return}
   const {nodes:N,edges:E}=graph,center=N.find(n=>n.tier===0);
   if(!center&&!graph.personal)return;
   let reused=0;
   function part(){
     let el=fx.children[reused++];
     if(!el){el=document.createElement('b');fx.append(el)}
     return el
   }
   if(center&&!center.off)for(let j=0;j<2;j++){
     const tag=part();
     tag.className='ring'+(j?' alt':'');
     tag.style.cssText='left:'+center.x+'px;top:'+center.y+'px;--tone:'+center.color+';--d:'+center.r*5+'px';

   }
   for(const [i,j] of E.slice(0,Math.min(graph.path?E.length:graph.count,budget().light?3:polar?5:9))){
     const a=N[i],b=N[j];if(a.off||b.off)continue;
     const el=part();el.className='spark';
     el.style.cssText='--tone:'+b.color+';--x:'+(a.x-2)+'px;--y:'+(a.y-2)+'px;--ex:'+(b.x-2)+'px;--ey:'+(b.y-2)+'px;--dur:'+(4+hash(j)*5)+'s;--delay:-'+(hash(j*7)*6)+'s';

   }
   while(fx.children.length>reused)fx.lastChild.remove();
 }
 function draw(now){
   frame=0;
   if(!active||!w||!graph||document.hidden)return;
   const start=performance.now(),t=begin?clamp((now-begin)/350,0,1):1;
   if(t>=1||quiet())begin=0;
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   project(begin?1-.19*Math.pow(1-t,3):1);
   const hot=strokeNet(),N=graph.nodes;
   for(let i=N.length-1;i>=0;i--)point(N[i],i===over,over!==-1&&!hot.has(i));
   labels(N);
   if(begin)invalidate();else ambient();
   const ms=performance.now()-start;
   performanceInfo.draws++;if(performanceInfo.ms.length<400)performanceInfo.ms.push(ms);
   if(ms>19&&mode==='auto'&&!budget().light&&++slow>=4){low=true;resize(true)}
 }
 function reset(){z=1;x=y=0;tilt=orbit?.21:0;turn=orbit?-.29:0;over=keyboard=-1;hold();hint.hidden=true;$('key').textContent='';invalidate()}
 function zoom(k,px=cx,py=cy){
   const next=clamp(z*k,.42,5.6);
   x=(x+cx-px)*next/z+px-cx;y=(y+cy-py)*next/z+py-cy;z=next;invalidate();
 }
 function nearest(px,py,touch){
   if(!graph)return -1;
   let d=1e6,id=-1;
   graph.nodes.forEach((n,i)=>{
     const l=n.label;
     if(l&&px>=l.a&&px<=l.c&&py>=l.b&&py<=l.d){d=-1000;id=i;return}
     const r=Math.hypot(n.x-px,n.y-py),q=r-n.r;
     if(q<d&&r<=Math.max(n.r+10,touch?22:10)){id=i;d=q}
   });return id;
 }
 function hover(i){
   if(i===over)return;
   over=i;hold();canvas.style.cursor=i<0?'grab':'pointer';invalidate();
   if(i<0){hint.hidden=true;return}
   const n=graph.nodes[i],a=document.createElement('small');
   a.textContent=n.tier===0||graph.personal?M.info(n.id):graph.path?tipo[n.t]:M.reason(n.tier===1?id:graph.nodes[n.group+1].id,n.id);
   hint.replaceChildren(document.createTextNode(M.name(n.id,true)),a);hint.hidden=false;
   hint.style.left=clamp(n.x-80,5,Math.max(6,stageWidth-295))+'px';hint.style.top=(n.y<105?n.y+50:n.y-87)+'px';
 }
 function coords(e){return [e.offsetX,e.offsetY]}
 canvas.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();hover(-1);zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0019),...coords(e))},{passive:false});
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||!graph)return;
   hover(-1);begin=0;fx.replaceChildren();canvas.setPointerCapture(e.pointerId);
   const p=coords(e);pointers.set(e.pointerId,p);hold();press=pointers.size===1?{p,drag:false}:null;
   oldDist=0;canvas.style.cursor='grabbing';$('key').textContent='';
 });
 canvas.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId)){if(e.pointerType==='mouse')hover(nearest(...coords(e),false));return}
   const p=coords(e),last=pointers.get(e.pointerId);pointers.set(e.pointerId,p);
   if(pointers.size>1){
     const [a,b]=[...pointers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
     if(oldDist>3)zoom(d/oldDist,(a[0]+b[0])/2,(a[1]+b[1])/2);oldDist=d;return;
   }
   const dx=p[0]-last[0],dy=p[1]-last[1];
   if(press&&!press.drag&&Math.hypot(p[0]-press.p[0],p[1]-press.p[1])<5)return;
   if(press)press.drag=true;
   if(orbit&&!e.shiftKey){turn+=dx*.009;tilt=clamp(tilt+dy*.009,-1.48,1.48)}
   else {x=clamp(x+dx,-rx*z,rx*z);y=clamp(y+dy,-ry*z,ry*z)}
   invalidate();
 });
 function end(e){
   if(!pointers.has(e.pointerId))return;
   const click=press&&!press.drag&&pointers.size===1&&e.type==='pointerup';
   pointers.delete(e.pointerId);hold();press=null;canvas.style.cursor='grab';
   if(click){const i=nearest(...coords(e),e.pointerType!=='mouse');if(i>=0){handlers.go(graph.nodes[i].id);return}handlers.blank()}
   invalidate();
 }
 for(const key of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(key,end);
 canvas.onpointerleave=()=>{if(!pointers.size)hover(-1)};
 canvas.onkeydown=e=>{
   if(!graph)return;
   const N=graph.nodes;
   if(e.key.startsWith('Arrow')){
     e.preventDefault();const step=['ArrowRight','ArrowDown'].includes(e.key)?1:-1;
     keyboard=keyboard<0?0:(keyboard+step+N.length)%N.length;hover(keyboard);
     $('key').textContent=M.name(N[keyboard].id,true)+' · Enter para abrir';kbVisible=true;
   }else if(e.key==='Enter'&&keyboard>=0)handlers.go(N[keyboard].id);
   else if(e.key==='+')zoom(1.3);else if(e.key==='-')zoom(1/1.3);else if(e.key==='0')reset()
 };
 canvas.onblur=()=>{if(kbVisible){kbVisible=false;hover(-1);$('key').textContent=''}};
 const resizeObserver=new ResizeObserver(()=>{resize(true);suspension()});resizeObserver.observe(canvas);
 document.addEventListener('visibilitychange',suspension);
 reduce.addEventListener?.('change',suspension);
 document.fonts.ready.then(()=>{if(graph)graph.nodes.forEach(n=>n.measured=null);invalidate()});
 return {
   view(root,F,pref,animate=true){
     active=true;suspension();id=root;filter=F;mode=pref;marker=String(performance.now());lastBudget='';stop();reset();resize();
     if(animate&&!pausa()&&!quiet()&&!budget().light)begin=performance.now();
   },
   stop(){active=false;suspension()},
   destroy(){active=false;sensor();dialogo.disconnect();stop();observer?.disconnect();resizeObserver.disconnect();document.removeEventListener('visibilitychange',suspension);reduce.removeEventListener?.('change',suspension)},resize:()=>resize(),reset,zoom,
   camara:()=>({x,y,z,turn,tilt,orbit}),
   restaurar(c){
     if(!c||![c.x,c.y,c.z,c.turn,c.tilt].every(Number.isFinite))return;
     orbit=!!c.orbit;turn=c.turn;tilt=clamp(c.tilt,-1.48,1.48);z=clamp(c.z,.42,5.6);
     x=c.x;y=c.y;begin=0;invalidate()
   },
   setOrbit(v){orbit=v;reset()},nodes:()=>graph.nodes,
   stats:()=>({...performanceInfo,budget:budget(),w,h,dpr,count:graph.nodes.length})
 };
}
const $=s=>zona.getElementById(s),dlg=$('modal'),panel=$('panel');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const btn=(a,text,icon='',cls='btn',attrs='')=>'<button type="button" data-a="'+a+'" class="'+cls+'" '+attrs+'>'+(icon?ico(icon):'')+esc(text)+'</button>';
const ic=(a,name,text,cls='')=>btn(a,'',name,'ico '+cls,'aria-label="'+esc(text)+'" title="'+esc(text)+'"');
const dot=(t,color)=>'<span class="dot" style="--dot:'+(color||'var(--'+t+')')+'"></span>';
const chips=s=>'<div class="chips">'+s+'</div>';
const labelled=(t,b='')=>'<div class="subhead">'+esc(t)+b+'</div>';
const hr='<div class="hr"></div>';
// Los enlaces del lector conservan la pestaña, el origen y el marco actuales.
// Las direcciones completas se reservan para los archivos que se comparten.
const link=(url,text)=>url.startsWith('https://bibliaexacta.pages.dev/#/')?
 '<a data-lector href="'+esc(url.slice(url.indexOf('#')))+'">'+esc(text)+'</a>':
 '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+'</a>';
const store='biex.constelacion.079c5fb.v1',defaultData=()=>({notes:[],pins:[],recent:[],prefs:{mode:'auto',quiet:false,light:false,dys:false}});
let db=defaultData(),M,G,canSave=true,root='l508',page='map',trail=[],pointer=-1,path=[],shared=[],oldRoot='',orb=false,tab='all',activeNote=null,loadedForms,toastTimer,seq=0;
let personal=-1;
let filters={l:true,b:true,v:true,n:true};
let stateBefore=null;
const cache=new Map(),colors=['#ff997d','#ecc476','#7edbbb','#68dcf1','#9bb7ff','#c7a1ff','#f3a2d4','#d4d6e4','#d8e18f','#f88888','#89b59e','#bd976f'];
zona.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=ico(x.dataset.icon));
const cached=libro=>lector.cargarAV(libro);
const forzarPausa=()=>document.documentElement.dataset.mov==='no';
const detalleMapa=()=>document.documentElement.dataset.ligero==='si'&&db.prefs.mode==='auto'?'low':db.prefs.mode;
function toast(s){clearTimeout(toastTimer);$('toast').textContent=s;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3600)}
function persist(){
 try{
   if(!canSave)throw Error();
   const current=localStorage.getItem(store);
   if(current!==stateBefore){
     const ext=current?verify(JSON.parse(current)):defaultData();
     const last=stateBefore?JSON.parse(stateBefore):defaultData();
     if(JSON.stringify(ext.notes)!==JSON.stringify(last.notes)||JSON.stringify(ext.pins)!==JSON.stringify(last.pins)){
       canSave=false;toast('Hay cambios en otra pestaña. Exporta tu copia antes de recargar.');return false;
     }
   }
   const next=JSON.stringify(db);localStorage.setItem(store,next);stateBefore=next;return true;
 }
 catch{toast('Solo en esta sesión. Exporta tus notas desde Mis notas.');return false}
}
function prefs(){
 for(const k of ['quiet','light','dys'])cuerpo.classList.toggle(k,!!db.prefs[k]||k==="quiet"&&forzarPausa());
}
function modal(title,body,back=''){
 dlg.innerHTML='<div class="top">'+(back?ic(back,'left','Volver'):'')+'<h2 id="mt">'+esc(title)+'</h2>'+ic('close','close','Cerrar')+'</div><div class="box">'+body+'</div>';
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
function close(){if(dlg.open)dlg.close();activeNote=null}
dlg.addEventListener('cancel',e=>{if(activeNote){e.preventDefault();askClose()}});
dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)askClose()});
function askClose(){
 if(activeNote&&$('nt')&&($('nt').value!==activeNote.prior.title||$('bodyNote').value!==activeNote.prior.text||activeNote.changed)){
   $('warn').innerHTML='Tienes cambios sin guardar. '+btn('discard','Descartar cambios','','textbtn');return
 }
 close();
}
function row(k,extra='',a='go'){
 return '<button type="button" class="row" data-a="'+a+'" data-k="'+k+'">'+dot(k[0],M.note(k)?.color)+'<span><b>'+esc(M.name(k,true))+'</b><small>'+esc(extra||M.info(k))+'</small></span>'+ico('right')+'</button>';
}
function chip(k,a='go'){return btn(a,M.name(k),'','','data-k="'+k+'" title="'+esc(M.name(k,true))+'"')}
function analisisVisual(mi,mini=false){
 const desc=M.morph[mi],campos=rasgos(desc);
 if(mini)return '<span class="analisis mini" aria-label="'+esc(desc)+'">'+campos.map(([cl,et,v])=>'<span class="'+cl+'" title="'+et+'">'+esc(cl==='persona'?v+' persona':v)+'</span>').join('')+'</span>';
 return '<dl class="analisis" aria-label="Morfología">'+campos.map(([cl,et,v])=>'<div class="'+cl+(v.length>14||et.length>10?' larga':'')+'"><dt>'+et+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'
}
async function formsView(r){
 const id=+root.slice(1),ticket=seq;
 const forms=await porPartes(agruparFormas(lector,M,modelo,id));
 if(ticket!==seq)return;
 if(r!=null){
   const [name,mi,n,vs]=forms[r];
   modal(name,analisisVisual(mi)+'<p class="muted">'+num(n)+' apariciones · '+num(vs.length)+' versos</p><div id="formsList"></div>','forms');
   let max=0;
   function pageForms(){
     max+=35;$('formsList').innerHTML=vs.slice(0,max).map(j=>row('v'+j,name)).join('')+(vs.length>max?btn('moreshapes','Mostrar más','','btn all'):'');
     const b=dlg.querySelector('[data-a=moreshapes]');if(b)b.onclick=pageForms;
   }
   pageForms();return
 }
 const w=M.W[id];
 modal(w[0]+' · formas', (w[5]?'<p class="muted">Glosa frecuente en el índice de BiEx</p><p class="serif">'+esc(w[5])+'</p>'+hr:'')+'<p class="muted">Según la forma escrita y su análisis en cada verso. Se conserva la acentuación del texto.</p>'+
 forms.map(([f,mi,n],j)=>'<button data-a="form" data-k="'+j+'" class="row"><span style="width:100%"><span class="forma-titulo"><b lang="grc">'+esc(f)+'</b><small>'+num(n)+(n===1?' aparición':' apariciones')+'</small></span>'+analisisVisual(mi,true)+'</span></button>').join('')+hr+link(M.url(root),'Abrir en el lector de BiEx'));
}
function chapter(v){return capitulo(lector,M,v)}
function isMobile(){return getComputedStyle($('handle')).display!=='none'}
function togglePanel(open){
 panel.classList.toggle('open',open);$('universe').classList.toggle('reading',open);panel.scrollTop=0;
 $('handle').setAttribute('aria-expanded',String(open));
}
function visibility(visible){
 panel.hidden=!visible;$('reopen').hidden=visible;cuerpo.classList.toggle('free',!visible);G?.resize()
}
function focus(k,o={}){
 if(!M.valid(k))return;
 close();if(page!=='map')select('map');
 if(!o.path){path=[];shared=[]}
 personal=-1;
 if(!o.history&&trail[pointer]!==k){trail.splice(pointer+1);trail.push(k);if(trail.length>120)trail.shift();pointer=trail.length-1}
 oldRoot=o.retorno?o.anterior:(root!==k?root:'');root=k;
 if(!o.init){db.recent=[k,...db.recent.filter(a=>a!==k)].slice(0,16);if(!o.defer)persist()}
 if(k[0]!=='n'){try{
   const routeId=path.length&&path.every(v=>v[0]!=='n')?path[0]+'~'+path[path.length-1]:k;
   if(!o.init)lector.guardar(routeId)
 }catch{}}
 else try{lector.guardar('')}catch{}
 visibility(true);togglePanel(!!o.open);
 renderTrail();const lista=detail();
 G.view(root,filters,detalleMapa(),!o.retorno&&(!o.init||!db.prefs.quiet));
 return lista
}
function personalNet(limit){
 if(personal<0)return null;
 // Paginar sin excluir ninguna nota. Cada arista está respaldada por un enlace guardado.
 const start=personal*8,notes=db.notes.slice(start,start+8),groups=notes.length;
 const nodes=notes.map((n,j)=>({id:n.id,group:j,tier:1}));
 const edges=[],seen=new Set(),index=new Map(nodes.map((n,j)=>[n.id,j]));
 notes.forEach((n,j)=>{
   const extras=[];
   for(const k of M.links(n.id)){
     if(!index.has(k)){
       if(extras.length>=limit)continue;
       index.set(k,nodes.length);
       const node={id:k,group:j,tier:2,j:extras.length};extras.push(node);nodes.push(node)
     }
     const other=index.get(k),key=[j,other].sort().join('/');
     if(!seen.has(key)){edges.push([j,other]);seen.add(key)}
   }
   extras.forEach(node=>node.m=extras.length)
 });
 return {personal:true,nodes,edges,count:groups};
}
function personalView(n){
 if(!db.notes.length)return;
 select('map');path=[];shared=[];personal=n;visibility(false);$('reopen').hidden=true;
 $('legend').hidden=true;$('trail').hidden=false;
 const pages=Math.ceil(db.notes.length/8);
 $('trail').innerHTML=btn('notes','Mis notas','notes','btn')+(pages>1?btn('prevset','','left','ico','aria-label="Notas anteriores" '+(n===0?'disabled':''))+'<span>'+(n+1)+' / '+pages+'</span>'+btn('nextset','','right','ico','aria-label="Notas siguientes" '+(n+1>=pages?'disabled':'')):'')+ic('exitset','close','Volver al mapa');
 $('summary').textContent='Mi red · '+db.notes.length+(db.notes.length===1?' nota':' notas')+' · '+colorsInUse()+(colorsInUse()===1?' color':' colores');
 G.view(root,filters,detalleMapa(),true);
}
function colorsInUse(){return new Set(db.notes.map(n=>n.color)).size}
function renderTrail(){
 $('legend').hidden=false;
 $('summary').innerHTML=['5.386 lemas','7.942 versos','27 libros'].join('<i></i>');
 $('trail').hidden=trail.length<2&&!path.length;
 $('trail').innerHTML=path.length?btn('endroute','Salir de la ruta','close','btn'):btn('back','','left','ico','aria-label="Atrás" '+(pointer<1?'disabled':''))+'<span>'+esc(M.name(root))+'</span>'+btn('next','','right','ico','aria-label="Adelante" '+(pointer>=trail.length-1?'disabled':''));
}
function select(to){
 page=to;close();if(to==='books')lector.guardar('biblioteca');else if(to==='map'&&root[0]!=='n')lector.guardar(path.length&&path.every(k=>k[0]!=='n')?path[0]+'~'+path[path.length-1]:root);cuerpo.classList.remove('solo');
 zona.querySelectorAll('nav button').forEach(b=>{if(b.dataset.a===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 $('universe').hidden=to!=='map';$('other').hidden=to==='map';$('other').scrollTop=0;
 if(to==='map'){if(G)G.view(root,filters,detalleMapa(),false)}
 else{G.stop();if(to==='books')library();else notebook()}
}
function legend(){
 $('legend').innerHTML=Object.keys(filters).map(k=>'<button data-a="filter" data-k="'+k+'" aria-pressed="'+filters[k]+'">'+dot(k)+plural[k]+'</button>').join('');
}
function tabular(i,n=4){
 const list=M.libros(i);
 return list.slice(0,n).map(([b,x])=>'<button class="bar" data-a="inbook" data-k="'+b+'" title="'+esc(M.name('b'+b,true))+'"><span>'+esc(M.B[b][1])+'</span><i><b style="width:'+100*x/list[0][1]+'%"></b></i><span>'+num(x)+'</span></button>').join('');
}
// El verso sigue las opciones de Lectura. La ficha usa el dato de esa aparición en Análisis.
const zonaLectura='<div class="traduccion" role="status">Cargando la lectura…</div>';
async function lecturaBiex(i,caja){
 const v=M.V[i],bloque=caja.querySelector('.traduccion');
 try{
   const libro=await lector.lectura(M.B[v.b][0]);
   if(!bloque.isConnected)return;
   const L=libro.caps[v.c]?.find(x=>x.v===v.v);
   if(!L)throw Error();
   const texto=lector.txtVersoL(L),parrafo=document.createElement('p');
   parrafo.lang='es';parrafo.append(texto);
   bloque.innerHTML=labelled(L.n==='base'?'BiEx · Texto base':'BiEx · Lectura');
   bloque.append(parrafo);
 }catch{
   if(!bloque.isConnected)return;
   bloque.innerHTML='<span class="muted">Lectura de BiEx no disponible.</span> '+btn('leer','Reintentar','','textbtn','data-k="'+i+'"')
 }
}
function verseTokens(vi,forms){
 const v=M.V[vi],highlight=new Set([oldRoot,...path].filter(x=>x[0]==='l'));
 return '<div class="verse" lang="grc">'+forms.map(([f,mi],j)=>btn('token',f,'',highlight.has('l'+v.ls[j])?'hit':'','data-vi="'+vi+'" data-k="'+j+'" title="'+esc(M.morph[mi])+'"')).join(' ')+'</div>';
}
function referenceList(vi,refs,max=6){
 const available=refs.map(([li,c,v,end],j)=>{
  const b=li<39?M.av[li]:M.B[li-39],ref=li>=39?M.byRef.get((li-39)+'.'+c+'.'+v):null;
  if(!b||li>=39&&!ref)return '';
  const suffix=end>0?'–'+end:end<0?'–'+Math.floor(-end/1000)+':'+(-end%1000):'';
  return '<button class="row" data-a="'+(li<39?'av':'readref')+'" data-k="'+j+'" data-vi="'+vi+'">'+dot('v')+'<span><b>'+esc(b[1])+' '+c+':'+v+suffix+'</b><small>'+esc(b[2])+' · '+(li<39?'Antigua':'Nueva')+' Voluntad</small></span>'+ico('book')+'</button>'
 }).filter(Boolean);
 return available.slice(0,max).join('')||'<p class="muted">Sin otros textos disponibles para este verso.</p>';
}
async function readRef(vi,j){
 const ref=(await chapter(M.V[vi]))[1][j],[li,c,v,end]=ref,b=li<39?M.av[li]:M.B[li-39],stopC=end<0?Math.floor(-end/1000):c,stopV=end<0?-end%1000:end||v;
 const title=b[1]+' '+c+':'+v+(end?'–'+(stopC!==c?stopC+':':'')+stopV:'');
 if(li>=39){
   const items=M.byB[li-39].filter(k=>{const z=M.V[k];return z.c*1000+z.v>=c*1000+v&&z.c*1000+z.v<=stopC*1000+stopV});
   if(items.length===1){focus('v'+items[0],{open:true});return}
   modal(title,'<p class="muted">Pasaje enlazado desde '+esc(M.name('v'+vi))+'</p>'+items.map(k=>row('v'+k)).join(''),'refs');return
 }
 const d=await cached(b[0]);let paras='';
 for(let k=c;k<=stopC;k++){
   const vs=d.c[k]||[];let moved=false;
   for(let u=k===c?v:1;u<=(k===stopC?stopV:vs.length)&&u<=vs.length;u++)if(vs[u-1]){
     const code=d.u?.[k]?.[u];if(code)moved=true;
     paras+='<p class="serif"><sup>'+(k===c?'':k+':')+u+'</sup> '+(code?' <small>'+esc(code.join(' y '))+' en la UNAM</small>':'')+esc(vs[u-1])+'</p>';
   }
   if(moved&&d.n?.[k])paras+='<p class="notice">'+esc(d.n[k])+'</p>';
 }
 modal(title,'<p class="muted">['+esc(b[2])+'] · Antigua Voluntad · Jünemann</p>'+(paras||'El pasaje no consta en esta edición.')+hr+'<small>Versión de Jünemann según la edición del lector. Corpus GIL-UNAM, CC0.</small>','refs');
}
function pathContent(){
 return '<div class="path">'+path.map((k,j)=>(j?'<small>'+esc(M.reason(path[j-1],k))+'</small>':'')+'<button data-a="step" class="row '+(root===k?'active':'')+'" data-k="'+k+'">'+dot(k[0])+'<b>'+esc(M.name(k))+'</b>'+ico('right')+'</button>').join('')+'</div>';
}
function detail(){
 let carga;
 const ticket=++seq,id=root,t=id[0],i=+id.slice(1),saved=db.pins.includes(id),isNote=t==='n';
 const bookmark=ic('pin','save',saved?'Quitar de guardados':'Guardar en Mis notas',saved?'on':'');
 const title=esc(M.name(id)),label={l:'Lema griego',v:'Verso',b:'Libro',n:'Nota personal'}[t];
 const stat=(a,n,t)=>'<button data-a="'+a+'"><strong>'+num(n)+'</strong><small>'+t+'</small></button>';
 const brief=t==='l'?num(M.W[i][2])+(M.W[i][2]===1?' aparición':' apariciones'):t==='b'?num(M.byB[i].length)+' versos':t==='n'?M.links(id).length+' enlaces':M.info(id);
 const compact='<div class="compact">'+dot(t,M.note(id)?.color)+'<button class="brief" data-a="expand"><b>'+title+'</b><small>'+esc(path.length?'Ver ruta · '+path.length+' pasos':brief)+'</small></button>'+ic(isNote?'edit':'new','edit',isNote?'Editar':'Anotar')+btn(path.length?'expand':'route',path.length?'Ver ruta':'Trazar ruta','route','btn gold')+'</div>';
 let s='<div class="top"><div class="eyebrow">'+dot(t,M.note(id)?.color)+label+'</div>'+bookmark+ic('hide','close','Cerrar ficha')+'</div>';
 s+='<h2 class="'+(t==='l'?'lema':'')+'">'+title+'</h2>';
 const actions='<div class="actions">'+btn('route','Trazar ruta','route','btn gold')+btn(isNote?'edit':'new',isNote?'Editar':'Anotar','edit')+'</div>';
 const linked=M.related(id);
 const jumps=linked.length?hr+labelled('Notas que enlazan aquí')+linked.map(k=>row(k)).join(''):'';
 if(path.length){
   s+=pathContent();
   if(shared.length>1)s+=btn('shared','Ver los '+num(shared.length)+' versos en común','list','all textbtn');
   s+=btn('endroute','Terminar ruta','close','all textbtn')+hr;
 }
 if(t==='l'){
   const w=M.W[i],books=M.libros(i);
   s+='<div class="intro"><b>'+esc(w[4].split(',')[0])+'</b><span>'+esc(M.info(id).split(' · ')[0])+'</span><small>'+esc(w[3].replace(/^G0*/,'G'))+'</small></div>';
   s+='<div class="pair">'+(w[5]?'<p class="gloss" title="Glosa frecuente en BiEx">'+esc(w[5].split(' [')[0].slice(0,80))+'</p>':'')+btn('forms','Ver formas','','textbtn shapes')+'</div>';
   s+='<div class="stat">'+stat('hits',w[2],w[2]===1?'Aparición':'Apariciones')+stat('hits',M.byL[i].length,M.byL[i].length===1?'Verso':'Versos')+stat('allbooks',books.length,books.length===1?'Libro':'Libros')+'</div>';
   s+=hr+labelled('Por libro',btn('allbooks','Ver todos','','textbtn'))+tabular(i)+actions+btn('links','Explorar conexiones','graph','textbtn all')+jumps;
 }else if(t==='b'){
   const a=M.B[i];
   s+='<p class="sub">['+esc(a[2])+']</p><div class="stat">'+stat('chapters',a[5].length,'Cap.')+stat('chapters',M.byB[i].length,'Versos')+stat('links',M.ranked[i].length,'Lemas')+'</div>'+hr+labelled('Capítulos',btn('chapters','Ver todos','','textbtn'))+chips(a[5].slice(0,10).map(([c])=>btn('cap',c,'','','data-k="'+c+'"')).join(''))+actions+btn('links','Explorar conexiones','graph','textbtn all')+jumps;
 }else if(t==='v'){
   const v=M.V[i];
   s+='<div class="muted">'+esc(M.name('b'+v.b,true))+'</div>'+hr+'<div id="greek">Cargando el griego…</div>'+zonaLectura+link(M.url(id),'Ver el análisis del verso en BiEx')+actions+btn('refs','Referencias cruzadas','link','all textbtn')+btn('links','Explorar lemas','graph','all textbtn')+jumps;
   carga=chapter(v).then(([forms])=>{if(seq===ticket)$('greek').innerHTML=verseTokens(i,forms)+'<div class="why">Toca una forma para ver su análisis.</div>'}).catch(()=>{if(seq===ticket)$('greek').innerHTML=btn('retry','Reintentar carga del verso')})
 }else{
   const n=M.note(id);
   s+='<p class="pre">'+inlineNote(n)+'</p>'+actions+hr+labelled('Enlaces de esta nota')+(n.links.map(k=>row(k)).join('')||'<p class="muted">Al editar, añade una palabra, un verso u otra nota.</p>')+jumps+btn('new','Crear nota vinculada','edit','all textbtn');
 }
 if(oldRoot&&M.valid(oldRoot)&&!path.length&&oldRoot!==root){
   if(M.choices(oldRoot)[t]?.includes(id))s+='<div class="why">'+esc(M.reason(id,oldRoot))+' · '+chip(oldRoot)+'</div>';
 }
 $('detail').innerHTML=compact+'<div class="wide">'+s+'</div>';
 if(t==='v')return Promise.all([carga,lecturaBiex(i,$('detail'))])
}
function openLinks(){
 const i=+root.slice(1),t=root[0];
 let c=M.choices(root);
 if(t==='b')c.l=M.ranked[i].map(i=>'l'+i);
 if(t==='l')c.v=M.byL[i].map(j=>'v'+j);
 const keys=Object.keys(c).filter(k=>c[k].length);
 let cat=keys[0],max=30;
 modal(M.name(root)+' · conexiones',chips(keys.map(k=>btn('cat',plural[k]+' · '+num(c[k].length),'','','data-k="'+k+'"')).join(''))+'<div id="links"></div>'+(M.url(root)?hr+link(M.url(root),'Abrir en el lector de BiEx'):''));
 function paint(){
   const items=c[cat]||[];
   dlg.querySelectorAll('[data-a=cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.k===cat)));
   $('links').innerHTML=(t==='l'&&cat==='l'?'<p class="muted">Familia según el índice de BiEx. Una misma familia puede reunir sentidos distintos.</p>':'')+items.slice(0,max).map(k=>row(k,M.reason(root,k))).join('')+(items.length>max?btn('more','Mostrar más','','btn all'):'');
   const more=dlg.querySelector('[data-a=more]');if(more)more.onclick=()=>{max+=40;paint()};
 }
 dlg.querySelectorAll('[data-a=cat]').forEach(b=>b.onclick=()=>{cat=b.dataset.k;max=30;paint()});paint();
}
function hits(b){
 const i=+root.slice(1),ids=M.byL[i].filter(j=>b==null||M.V[j].b===b);
 modal(M.name(root)+(b!=null?' · '+M.B[b][1]:''),'<p class="muted">'+num(ids.length)+' versos con este lema</p><div id="hits"></div>',b==null?'':'allbooks');
 let max=0;
 function more(){
   max+=35;$('hits').innerHTML=ids.slice(0,max).map(j=>row('v'+j,M.reason(root,'v'+j))).join('')+(ids.length>max?btn('loadmore','Mostrar más','','btn all'):'');
   const b=dlg.querySelector('[data-a=loadmore]');if(b)b.onclick=more;
 }more()
}
function chapters(c){
 const i=+root.slice(1),a=M.B[i];
 modal(M.name(root,true),'<h3>Capítulos</h3>'+chips(a[5].map(([n])=>btn('cap',n,'','','data-k="'+n+'" aria-pressed="'+(n===c)+'"')).join(''))+(c?'<h3>Versos del capítulo '+c+'</h3>'+chips(M.byB[i].filter(j=>M.V[j].c===c).map(j=>btn('go',M.V[j].v,'','','data-k="v'+j+'"')).join('')):'')+hr+link(M.url(root),'Abrir en el lector de BiEx'));
}
function lookup(input,box,a,exclude=[]){
 let max=24;
 const paint=()=>{
   if(!input.isConnected)return;
   const items=M.search(input.value,max+exclude.length+1).filter(x=>!exclude.includes(x));
   box.innerHTML=items.slice(0,max).map(k=>row(k,'',a)).join('')+(items.length>max?btn('showmore','Más resultados','','btn all'):'')||'<p class="empty">Sin coincidencias. Prueba con «logos» o «Jn 1:1».</p>';
   const b=box.querySelector('[data-a=showmore]');if(b)b.onclick=()=>{max+=40;paint()};
 };
 input.oninput=()=>{max=24;paint()};
 input.onkeydown=e=>{if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();const b=box.querySelector('button');if(e.key==='Enter')b?.click();else b?.focus()}};
 paint();input.focus();
 if(!loadedForms)loadedForms=porPartes(M.prepareForms(modelo.flexiones)).catch(()=>{loadedForms=null;toast('La búsqueda por forma flexionada no está disponible.')});
 loadedForms.then(paint);
}
function search(route=false){
 modal(route?'Ruta desde '+M.name(root):'Buscar en la constelación','<input id="query" type="search" autocomplete="off" placeholder="λόγος, logos, G3056, Juan 1:1…" aria-label="Palabra, verso, libro o nota">'+(route?'<p class="muted">Elige el segundo punto. La ruta más corta utiliza apariciones en versos, libros y tus enlaces.</p><label class="pair">Incluir mis enlaces <input id="mine" type="checkbox" checked '+(root[0]==='n'?'disabled':'')+'></label>':'<p class="muted">Busca por lema, forma griega, glosa, Strong, cita o texto de tus notas.</p>')+'<div id="results"></div>');
 lookup($('query'),$('results'),route?'travel':'go',route?[root]:[]);
}
function editor(k){
 const n=k?M.note(k):{title:'',text:'',links:[root],color:colors[0]};
 activeNote={id:k,prior:n,links:n.links.slice(),color:n.color};
 modal(k?'Editar nota':'Nueva nota','<label for="nt">Título</label><input id="nt" maxlength="100" value="'+esc(n.title)+'" placeholder="Ponle nombre a la idea"><label for="bodyNote">Tu idea</label><textarea id="bodyNote" maxlength="18000" placeholder="Escribe aquí. Enlaza con [[λόγος]] o [[Jn 1:1]].">'+esc(n.text)+'</textarea><div id="colors" class="chips"></div><label for="add">Enlaces</label><div id="selected" class="chips"></div><input style="margin-top:10px" id="add" placeholder="Vincular otra palabra, verso, libro o nota" autocomplete="off"><div id="suggest"></div><p class="muted">Se guarda en este navegador. Puedes exportarla desde Mis notas.</p><div id="warn" role="alert"></div><div class="actions">'+btn('save','Guardar nota','check','btn gold')+(k?btn('delete','Eliminar','trash'):'')+'</div>');
 paintEd();$('nt').focus()
}
function paintEd(){
 const n=activeNote;
 $('colors').innerHTML=colors.map((c,i)=>'<button data-a="color" aria-label="Color '+(i+1)+'" data-k="'+i+'" aria-pressed="'+(c===n.color)+'" style="width:29px;height:32px;padding:0">'+dot('n',c)+'</button>').join('');
 $('selected').innerHTML=n.links.map(k=>btn('unlink',M.name(k),'close','','data-k="'+k+'" aria-label="Desvincular '+esc(M.name(k))+'"')).join('');
 $('add').oninput=()=>{
   if(!$('add').value.trim()){$('suggest').replaceChildren();return}
   $('suggest').innerHTML=M.search($('add').value,10).filter(k=>k!==n.id&&!n.links.includes(k)).slice(0,4).map(k=>row(k,'','attach')).join('')||'<p class="muted">Sin enlaces nuevos.</p>';
 };
 $('add').onkeydown=e=>{if(e.key==='Enter')$('suggest').querySelector('button')?.click()};
}
function resolveLink(q,self){
 const x=norm(q);
 const found=M.search(q,16).filter(k=>k!==self&&(norm(M.name(k))===x||norm(M.name(k,true))===x||(k[0]==='v'&&/\d+:\d+$/.test(q))||k[0]==='b'&&norm(M.B[+k.slice(1)][2])===x));
 return found.length===1?found[0]:null;
}
function inlineNote(n){
 let built='',end=0;
 for(const m of n.text.matchAll(/\[\[([^\[\]\n]+)\]\]/g)){
   const q=m[1].trim(),k=n.inline?.find(p=>p[0]===q)?.[1];
   built+=esc(n.text.slice(end,m.index));
   built+=k&&n.links.includes(k)&&M.valid(k)?btn('go',q,'','inline','data-k="'+k+'"'):esc(m[0]);
   end=m.index+m[0].length;
 }
 return built+esc(n.text.slice(end));
}
function saveNote(){
 const n=activeNote,title=$('nt').value.trim(),text=$('bodyNote').value.trim();
 if(!title){$('warn').textContent='Escribe un título para encontrar tu idea.';$('nt').focus();return}
 const links=new Set(n.links),inline=[];let missed=0;
 for(const match of text.matchAll(/\[\[([^\[\]\n]+)\]\]/g)){
   const q=match[1].trim(),found=resolveLink(q,n.id);
   if(found){links.add(found);inline.push([q,found])}else missed++;
 }
 const k=n.id||'n'+crypto.getRandomValues(new Uint32Array(2)).join('');
 db.notes=[{id:k,title,text,inline,links:[...links],color:n.color},...db.notes.filter(a=>a.id!==k)];
 filters.n=true;legend();focus(k,{open:true,defer:true});
 if(persist())toast(missed?'Nota guardada. Revisa los enlaces entre corchetes sin coincidencia única.':'Nota guardada en este navegador.')
}
function removeNote(){
 const k=activeNote.id;
 db.notes=db.notes.filter(x=>x.id!==k);
 for(const n of db.notes)n.links=n.links.filter(x=>x!==k);
 db.pins=db.pins.filter(x=>x!==k);db.recent=db.recent.filter(x=>x!==k);trail=trail.filter(x=>x!==k);pointer=trail.length-1;
 focus(db.recent[0]||'l508');select('notes')
}
function download(md){
 const s=md?db.notes.map(n=>'## '+n.title+'\n\n'+n.text+'\n\n'+n.links.map(k=>M.url(k)?'['+M.name(k)+']('+M.url(k)+')':'[['+M.name(k)+']]').join(' · ')).join('\n\n') : JSON.stringify({version:1,base:'079c5fb',notes:db.notes,pins:db.pins},null,2);
 const a=document.createElement('a');a.download='BiEx-notas.'+(md?'md':'json');a.href=URL.createObjectURL(new Blob([s],{type:md?'text/markdown':'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function verify(data){
 const ids=new Set();
 if(!Array.isArray(data.notes)||!Array.isArray(data.pins))throw Error();
 for(const n of data.notes){
   if(!/^n\d{1,32}$/.test(n.id)||ids.has(n.id)||typeof n.title!=='string'||!n.title.trim()||n.title.length>100||typeof n.text!=='string'||n.text.length>18000||!colors.includes(n.color)||!Array.isArray(n.links))throw Error();
   if(n.inline!=null&&(!Array.isArray(n.inline)||n.inline.some(p=>!Array.isArray(p)||typeof p[0]!=='string'||typeof p[1]!=='string')))throw Error();
   ids.add(n.id)
 }
 const ok=k=>typeof k==='string'&&(k[0]==='n'?ids.has(k):M.valid(k));
 if(!data.pins.every(ok)||data.notes.some(n=>n.links.some(k=>!ok(k)||k===n.id)))throw Error();
 return data;
}
async function restore(file){
 try{
   if(!file||file.size>6000000)throw Error();
   const d=verify(JSON.parse(await file.text()));if(d.version!==1||d.base!=='079c5fb')throw Error();
   const extra=d.notes.filter(n=>!M.note(n.id));
   const conflict=d.notes.filter(n=>M.note(n.id)&&JSON.stringify(n)!==JSON.stringify(M.note(n.id)));
   if(conflict.length){toast('Hay versiones distintas de una misma nota. La copia actual sigue intacta.');return}
   const prior=db.notes,oldPins=db.pins;
   db.notes=[...extra,...db.notes];db.pins=[...new Set([...db.pins,...d.pins])];
   if(!persist()){db.notes=prior;db.pins=oldPins;return}
   notebook();toast('Notas añadidas · '+extra.length)
 }catch{toast('Esta copia no es compatible. Tus notas siguen intactas.')}
}
function notebook(){
 const sel=tab==='saved'?db.pins:tab==='recent'?db.recent:db.notes.map(n=>n.id);
 $('other').innerHTML='<div class="wrap"><div class="pair"><h1>Mis notas</h1><div class="chips">'+(db.notes.length?btn('personal','Mi red','graph','btn'):'')+btn('new','Nueva nota','edit','btn gold')+'</div>'+'</div><p class="sub">'+(canSave?'En este navegador.':'Almacenamiento no disponible. Exporta antes de salir.')+' Cada nota nueva se enlaza inicialmente con '+esc(M.name(root))+'.</p>'+hr+chips([['all','Notas',db.notes],['saved','Guardados',db.pins],['recent','Recientes',db.recent]].map(([k,t,arr])=>btn('tab',t+' · '+arr.length,'','','data-k="'+k+'" aria-pressed="'+(tab===k)+'"')).join(''))+'<div class="cards">'+sel.map(k=>'<button data-a="go" data-k="'+k+'">'+dot(k[0],M.note(k)?.color)+'<b>'+esc(M.name(k,true))+'</b><span>'+esc(M.info(k))+'</span><small>'+M.links(k).length+' enlaces personales</small></button>').join('')+'</div>'+(!sel.length?'<p class="empty">'+(tab==='all'?'Anota una idea y conéctala con otra nota, una palabra o un verso.':'Aún no hay elementos en esta sección.')+'</p>':'')+hr+'<div class="actions">'+btn('json','Exportar copia','file')+btn('md','Markdown','notes','btn',db.notes.length?'':'disabled')+btn('import','Importar copia','link')+'</div><input type="file" accept=".json" id="file" hidden><p class="muted" style="margin-top:12px">La copia JSON conserva las notas, los enlaces y los guardados de esta vista. Importar añade las notas nuevas. Markdown sirve para llevarlas a otro cuaderno.</p></div>';
 $('file').onchange=e=>{if(e.target.files[0])restore(e.target.files[0])}
}
function library(){
 const jewels=['#184254','#364461','#553657','#324966','#713e35','#235247','#505079','#733c45','#2b5e63'];
 $('other').innerHTML='<div class="wrap"><div class="pair"><h1>Biblioteca</h1>'+btn('search','Buscar','search')+'</div><p class="sub">Los 27 libros de la Nueva Voluntad. El grosor de cada lomo refleja la cantidad de palabras griegas. La línea de oro muestra el avance de traducción registrado en BiEx.</p><div class="shelf">'+M.B.map((b,i)=>'<button class="spine" data-a="go" data-k="b'+i+'" aria-label="'+esc(M.name('b'+i,true))+'" title="'+esc(M.name('b'+i,true)+' · '+num(b[3])+' palabras')+'" style="--grow:'+Math.sqrt(b[3])+';--h:'+(206+Math.sqrt(b[3])*.64)+'px;--pct:'+b[4]+'%;--jewel:'+jewels[i%9]+'"><small>'+(i+1)+'</small><strong>'+esc(b[1])+'</strong><i></i></button>').join('')+'</div><div class="bookgrid">'+M.B.map((b,i)=>row('b'+i,num(b[3])+' palabras · '+num(b[4])+' %')).join('')+'</div></div>';
}
function settings(){
 modal('Ajustes',labelled('Detalle del cielo')+chips([['auto','Automático'],['low','Ligero'],['max','Alto']].map(([k,t])=>btn('mode',t,'','','data-k="'+k+'" aria-pressed="'+(db.prefs.mode===k)+'"')).join(''))+'<p class="muted">Ligero reduce la resolución y las estrellas secundarias. Las consultas conservan el índice completo.</p>'+hr+[['quiet','Sin animaciones'],['light','Pergamino en las fichas'],['dys','Letra para dislexia en los controles']].map(([k,t])=>'<label class="pair">'+t+'<input type="checkbox" data-pref="'+k+'" '+(db.prefs[k]?'checked':'')+'></label>').join('')+hr+btn('help','Guía y fuentes','help'));
 dlg.querySelectorAll('[data-pref]').forEach(b=>b.onchange=()=>{db.prefs[b.dataset.pref]=b.checked;prefs();persist();if(page==='map')G.view(root,filters,detalleMapa(),false)});
}
function help(){
 modal('Cómo explorar','<p>Toca una estrella para centrarla. Tócala de nuevo para ver su ficha. El nombre abre el mismo punto. Arrastra y usa dos dedos para acercarte. En Órbita 3D, arrastra para girar.</p><p>En el móvil toca la ficha inferior o deslízala hacia arriba para ver los detalles. Toca los colores para filtrar la red.</p><h3>Qué significa cada línea</h3><p>Cada línea une dos elementos según el índice de BiEx. Puede indicar la misma familia léxica, la aparición de un lema, un verso de un libro o un enlace que creaste. La distancia entre puntos sirve para ordenar la vista.</p><p>El mapa selecciona una parte del entorno. Usa «Explorar conexiones» o busca para acceder a todo el índice. Las referencias cruzadas se consultan desde cada verso.</p><h3>Trazar una ruta</h3><p>Elige dos puntos para ver una ruta corta. Si dos lemas coinciden en varios versos, puedes abrir la lista completa. Entre lemas, se priorizan apariciones en versos y se evitan atajos por el título de un libro. Una coincidencia textual por sí sola no establece identidad de sentido.</p><h3>Estudio personal</h3><p>Guarda un punto con el marcador o crea una nota. Puedes añadir conexiones en su editor. En la ficha de cada elemento enlazado aparecerá la nota de origen. Desde Mis notas, «Mi red» agrupa hasta ocho notas por vista y muestra una selección de sus vínculos. Toca una nota para abrir la lista completa.</p><p>Estas notas se guardan en este navegador, por separado de los marcadores de tu cuenta. Para consultar los marcadores, abre Capas. Exporta una copia para conservarlas si cambias de navegador o borras sus datos.</p><h3>Teclado</h3><p>Usa / para buscar. Con el mapa enfocado, recorre los puntos con las flechas y ábrelos con Enter. Pulsa 0 para centrar o Esc para volver.</p>'+hr+'<h3>Fuentes y créditos</h3><p>'+link('https://bibliaexacta.pages.dev/#/constelacion?capa=lexico','BiEx – Biblia Exacta ©™ · Familias del léxico')+'</p><p class="muted">Las glosas se toman de las tablas del lector. Las referencias y los análisis se muestran según esa edición, sujeta a revisión.</p><p class="muted">Texto griego del Center for New Testament Restoration (CC BY-SA 4.0). Códigos extendidos de STEPBible-Data, TAGNT (CC BY 4.0). Familias de BiEx y derivación de Strong, Open Scriptures (CC BY-SA). Índice derivado bajo '+link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0')+'. Referencias de '+link('https://www.openbible.info/labs/cross-references/','OpenBible.info')+' (CC BY). Antigua Voluntad en Jünemann, GIL-UNAM (CC0).</p><p class="muted">Tipografías BiEx basadas en Gentium, Cormorant Garamond, Cinzel Decorative y Jost. OpenDyslexic. Licencias SIL OFL 1.1.</p>')
}
function enter(k,sky=false){
 if(cuerpo.classList.contains('solo'))cuerpo.classList.remove('solo');
 if(personal>=0){focus(k,{open:true});return}
 if(shared.includes(k)){path[1]=k;focus(k,{path:true,open:true})}
 else if(path.includes(k))focus(k,{path:true,open:true});else if(k===root&&page==='map'&&!dlg.open){visibility(true);togglePanel(true);G.reset()}else focus(k,{open:!sky})
}
// Solo datos de navegación en la entrada de historial de este mapa. Nunca se guarda HTML ni texto personal.
const consultas={token:'v',refs:'v',forms:'l',allbooks:'l',cap:'b',chapters:'b',links:'lvb'};
let consulta=null;
function alLector(enlace){
 const regreso={hash:location.hash,root,oldRoot,path,trail,pointer,filters,camara:G.camara(),
   abierta:panel.classList.contains('open'),panel:panel.scrollTop,griego:$('greek')?.querySelector('.verse')?.scrollTop,
   consulta:dlg.open?consulta:null,alto:dlg.scrollTop};
 try{history.replaceState({...history.state,cnEstudio:regreso},'')}catch{}
 close();location.hash=enlace.getAttribute('href')
}
async function volver(r){
 path=Array.isArray(r.path)&&r.path.every(M.valid)?r.path:[];
 shared=M.common(path[0],path[path.length-1]);
 if(Array.isArray(r.trail)&&r.trail.every(M.valid)&&r.trail[r.pointer]===r.root){
   trail=r.trail;pointer=r.pointer
 }else{trail=[r.root];pointer=0}
 for(const k of Object.keys(filters))if(typeof r.filters?.[k]==='boolean')filters[k]=r.filters[k];
 legend();orb=!!r.camara?.orbit;
 for(const b of $('switch').children)b.setAttribute('aria-pressed',String(b.dataset.a===(orb?'orbit':'flat')));
 const carga=focus(r.root,{init:true,path:true,history:true,open:r.abierta,retorno:true,anterior:M.valid(r.oldRoot)?r.oldRoot:''});
 G.restaurar(r.camara);
 const ticket=seq,actual=()=>ticket===seq&&lector.vigente();
 const q=r.consulta;
 if(q&&Object.prototype.hasOwnProperty.call(consultas,q.a)&&consultas[q.a].includes(root[0])){
   const token=q.a==='token';
   if(!token||('v'+q.vi===root&&Number.isInteger(+q.k)&&M.V[q.vi].ls[+q.k]!=null)){
     try{await operate(q.a,q.k,{dataset:{vi:q.vi}})}catch{if(actual())toast('Vuelve a abrir la ficha para consultar los datos.')}
   }
 }
 await carga;
 if(!actual())return;
 const recolocar=()=>{
   if(!actual())return;
   panel.scrollTop=r.panel||0;
   const griego=$('greek')?.querySelector('.verse');
   if(griego)griego.scrollTop=r.griego||0;
   if(dlg.open)dlg.scrollTop=r.alto||0
 };
 recolocar();
 if(document.fonts.status==='loading')document.fonts.ready.then(recolocar)
}
async function operate(a,k,b){
 if(!M)return;
 if(Object.prototype.hasOwnProperty.call(consultas,a))consulta={a,k,vi:b?.dataset.vi};
 switch(a){
 case 'go':case 'step':enter(k);break;
 case 'capas':{
   const actual=root[0]==='l'?'&lema='+root.slice(1):'';
   const enlace=(q,t)=>'<a class="marca-clasica" href="#/constelacion?capa='+q+'">'+t+'</a>';
   modal('Capas del lector','<p class="muted">Abre un mapa especializado o vuelve al punto de partida.</p><div class="acciones-red">'+enlace('lexico'+actual,'Familias del léxico')+enlace('refs','Referencias cruzadas')+enlace('notas','Mis marcadores del lector')+btn('start','Centrar en λόγος','focus')+'</div>');
   break
 }
 case 'start':filters={l:true,b:true,v:true,n:true};legend();focus('l508');break;
 case 'map':if(personal>=0)focus(root);else select(a);break;
 case 'books':case 'notes':select(a);break;
 case 'personal':personalView(0);break;
 case 'exitset':focus(root);break;
 case 'prevset':personalView(personal-1);break;
 case 'nextset':personalView(personal+1);break;
 case 'tab':tab=k;notebook();break;
 case 'json':case 'md':download(a==='md');break;
 case 'import':$('file').click();break;
 case 'search':search();break;
 case 'route':search(true);break;
 case 'travel':{
   shared=M.common(root,k);path=M.route(root,k,$('mine').checked);
   if(!path.length){modal('Sin ruta','<p>Estos dos puntos todavía no están conectados. Puedes vincularlos en una nota.</p>'+btn('route','Probar otro punto'));return}
   focus(root,{path:true,open:false});break
 }
 case 'endroute':focus(root);break;
 case 'shared':{
   modal(M.name(path[0])+' · '+M.name(path[path.length-1]),'<p class="muted">'+num(shared.length)+' versos que contienen ambos lemas. Toca uno para ver las formas griegas.</p><div id="both"></div>');
   let count=0;
   const paint=()=>{count+=35;$('both').innerHTML=shared.slice(0,count).map(k=>row(k,'Ambos lemas en el mismo verso','step')).join('')+(shared.length>count?btn('morepairs','Mostrar más','','btn all'):'');const b=dlg.querySelector('[data-a=morepairs]');if(b)b.onclick=paint};paint();break
 }
 case 'pin':{
   const had=db.pins.includes(root);db.pins=had?db.pins.filter(x=>x!==root):[root,...db.pins];
   if(persist())toast(had?'Quitado de guardados':'Guardado en Mis notas');detail();break
 }
 case 'new':editor();break;
 case 'edit':editor(root);break;
 case 'save':saveNote();break;
 case 'delete':$('warn').innerHTML='También se quitarán los enlaces que llevan a esta nota. '+btn('remove','Confirmar eliminación','','textbtn');break;
 case 'remove':removeNote();break;
 case 'attach':activeNote.links.push(k);activeNote.changed=true;$('suggest').replaceChildren();$('add').value='';paintEd();break;
 case 'unlink':{
   for(const [name,id] of activeNote.prior.inline||[])if(id===k)$('bodyNote').value=$('bodyNote').value.split('[['+name+']]').join(name);
   activeNote.links=activeNote.links.filter(j=>j!==k);activeNote.changed=true;paintEd();break
 }
 case 'color':activeNote.color=colors[+k];activeNote.changed=true;paintEd();break;
 case 'allbooks':modal(M.name(root)+' · por libro',tabular(+root.slice(1),27)+hr+link(M.url(root),'Ver concordancia en BiEx'));break;
 case 'forms':await formsView();break;
 case 'form':await formsView(+k);break;
 case 'hits':hits();break;
 case 'inbook':hits(+k);break;
 case 'chapters':chapters();break;
 case 'cap':chapters(+k);break;
 case 'links':openLinks();break;
 case 'refs':{
   const i=+root.slice(1),s=seq,d=await chapter(M.V[i]);if(seq!==s)break;
   modal('Referencias de '+M.name(root),verseTokens(i,d[0])+zonaLectura+hr+referenceList(i,d[1],Infinity)+hr+link(M.url(root),'Abrir el verso en BiEx'));
   await lecturaBiex(i,dlg);break;
 }
 case 'av':case 'readref':await readRef(+b.dataset.vi,+k);break;
 case 'token':{
   const vi=+b.dataset.vi,n=M.V[vi],s=seq,d=await chapter(n);if(seq!==s)break;
   const [f,mi,tr]=d[0][+k],li=n.ls[+k];
   const traduccion='<div class="glosa-verso">'+labelled('BiEx · '+M.name('v'+vi))+'<p lang="es">'+esc(tr||'Sin traducción fijada')+'</p></div>';
   modal(f,traduccion+analisisVisual(mi)+hr+labelled('Lema')+row('l'+li)+hr+link(M.url('v'+vi),'Ver el análisis del verso en BiEx'));break
 }
 case 'leer':await lecturaBiex(+k,b.closest('.box,#detail'));break;
 case 'retry':detail();break;
 case 'help':help();break;
 case 'prefs':settings();break;
 case 'mode':db.prefs.mode=k;persist();if(page==='map')G.view(root,filters,detalleMapa(),false);settings();break;
 case 'back':case 'next':pointer+=a==='back'?-1:1;focus(trail[pointer],{history:true});break;
 case 'flat':case 'orbit':orb=a==='orbit';G.setOrbit(orb);for(const button of $('switch').children)button.setAttribute('aria-pressed',String(button.dataset.a===a));if(orb)toast('Arrastra el cielo para girar la red');break;
 case 'in':case 'out':G.zoom(a==='in'?1.32:1/1.32);break;
 case 'fit':G.reset();break;
 case 'full':cuerpo.classList.toggle('solo');G.resize();break;
 case 'hide':if(isMobile())togglePanel(false);else visibility(false);break;
 case 'show':visibility(true);break;
 case 'expand':if(b.id==='handle'&&swipeEnd&&performance.now()-swipeEnd<220)break;togglePanel(!panel.classList.contains('open'));break;
 case 'filter':{
   if(path.length){toast('Termina la ruta para filtrar el entorno.');break}
   if(k==='n'&&!db.notes.length){editor();return}
   if(filters[k]&&Object.values(filters).filter(Boolean).length===1){toast('Conserva al menos una capa visible.');break}
   filters[k]=!filters[k];legend();G.view(root,filters,detalleMapa(),false);
   if(G.nodes().length===1)toast('Sin enlaces visibles. Activa otro color para ver más.');break
 }
 case 'close':askClose();break;
 case 'discard':close();break;
 }
}
zona.addEventListener('click',e=>{
 const enlace=e.target.closest('a[data-lector]');
 if(enlace&&!e.defaultPrevented&&!e.button&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
   e.preventDefault();alLector(enlace);return
 }
 const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;
 operate(b.dataset.a,b.dataset.k,b).catch(error=>{console.error(error);if(dlg.open)dlg.querySelector('.box').insertAdjacentHTML('afterbegin','<p class="error">No se pudo completar la consulta. Inténtalo de nuevo.</p>');else toast('La consulta falló. Vuelve a intentarlo.')});
});
let sy=0,swipeEnd=0;
$('handle').addEventListener('pointerdown',e=>{sy=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)});
$('handle').addEventListener('pointerup',e=>{if(Math.abs(sy-e.clientY)>14){togglePanel(e.clientY<sy);swipeEnd=performance.now()}});
zona.addEventListener('keydown',e=>{
 if(dlg.open){e.stopPropagation();return}
 if(!M||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='/'){e.preventDefault();search()}
 if(e.key==='Escape'){
   if(cuerpo.classList.contains('solo'))operate('full');
   else if(page!=='map')select('map');
   else if(isMobile()&&panel.classList.contains('open'))togglePanel(false);
   else if(path.length||personal>=0)focus(root);
   else visibility(!panel.hidden);
 }
});
async function init(){
 M=await iniciar(modelo.data,modelo.stream,db);
 if(!lector.vigente())return;
 if(M.V.length!==7942||M.W.length!==5386)throw Error('Índice incompleto');
 db.prefs.light=document.documentElement.dataset.theme==='light';
 db.prefs.dys=document.documentElement.dataset.letra==='dislexia';
 try{
   const d=localStorage.getItem(store);stateBefore=d;
   if(d){const v=verify(JSON.parse(d));db.notes=v.notes;db.pins=v.pins;db.recent=v.recent.filter(M.valid);Object.assign(db.prefs,v.prefs)}
 }catch{canSave=false;toast('No se pudo abrir el almacenamiento. Los datos anteriores se conservan.')}
 prefs();
 $('summary').innerHTML=['5.386 lemas','7.942 versos','27 libros'].join('<i></i>');
 $('loading').hidden=true;
 G=mapa(M,{go:k=>{if(isMobile()&&panel.classList.contains('open'))togglePanel(false);else enter(k,true)},blank:()=>togglePanel(false),path:()=>path,shared:()=>shared,personal:personalNet});
 legend();
 const contenedor=host.parentNode;
 const salir=new MutationObserver(()=>{
   if(host.isConnected)return;
   salir.disconnect();ajustes.disconnect();G.destroy();clearTimeout(toastTimer);seq++;
 });
 salir.observe(contenedor,{childList:true});
 const ajustes=new MutationObserver(cambios=>{
   for(const cambio of cambios){
     if(cambio.attributeName==='data-theme')db.prefs.light=document.documentElement.dataset.theme==='light';
     if(cambio.attributeName==='data-letra')db.prefs.dys=document.documentElement.dataset.letra==='dislexia';
   }
   prefs();if(page==='map')G.view(root,filters,detalleMapa(),false)
 });
 ajustes.observe(document.documentElement,{attributes:true,attributeFilter:['data-mov','data-ligero','data-theme','data-letra']});
 const k=lector.punto,[from,to]=k.split('~'),regreso=history.state?.cnEstudio;
 if(regreso?.hash===location.hash&&M.valid(regreso.root)){
   try{history.replaceState({...history.state,cnEstudio:null},'')}catch{}
   await volver(regreso)
 }else if(M.valid(from)&&M.valid(to)&&from!==to){
   path=M.route(from,to,false);shared=M.common(from,to);focus(from,{init:true,path:true});
 }else{
   focus(M.valid(k)?k:'l508',{init:true});
   if(k==='biblioteca')select('books');
 }
 requestAnimationFrame(()=>setTimeout(()=>porPartes(M.preparar(),()=>lector.vigente()&&!document.hidden),0));
}
await init();
};
})();
