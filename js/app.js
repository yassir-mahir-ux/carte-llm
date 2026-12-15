function boot(payload){
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
const D=payload.models.map(m=>({id:m.id,n:m.name,co:m.provider,pa:m.country,ac:m.access,ca:m.category,dt:m.releaseLabel,cx:m.contextKTokens,pi:m.inputPricePer1M,po:m.outputPricePer1M,la:m.latency,us:m.bestFor,no:m.notes,st:m.status,vf:m.verifiedDate}));
const ASOF=payload.metadata&&payload.metadata.lastUpdated?' · données du '+payload.metadata.lastUpdated:'';
const LATN=["Très rapide","Rapide","Moyenne","Lente"];
D.forEach(m=>{
  m.acc=/^Poids ouverts/.test(m.ac)?'open':/^Embarqu/.test(m.ac)?'device':'closed';
  m.pays=m.pa.replace(/ \(.*\)$/,'');
  m.lat=/^(Très rapide|Extrême)/.test(m.la)?0:/^Rapide/.test(m.la)?1:/^Moyenne/.test(m.la)?2:3;
  m.old=/^Obsol/.test(m.st);m.key=norm([m.n,m.co,m.pa,m.ac,m.ca,m.us,m.no].join(' '));
});
const ACC={closed:"API propriétaire",open:"Poids ouverts",device:"Embarqué"};
const ACCCOL={closed:'var(--c-closed)',open:'var(--c-open)',device:'var(--c-device)'};
const LATCOL=['#7fd0ff','#4a8df0','#7a5be0','#52289f'];
const countries=[...new Set(D.map(m=>m.pays))].sort((a,b)=>a.localeCompare(b,'fr'));
const PCOL=d3.scaleOrdinal(countries,['#2f55d4','#8a4fd6','#5cc2ee','#b78cff','#3a3fb0','#7aa2ff','#a03fb8','#6a57d8','#4a86c8','#c9a8f5']);
const fmt=v=>v==null?'—':String(v);
const ctxTxt=m=>m.cx==null?'—':(m.cx>=1000?(Math.round(m.cx/10)/100)+' M tokens':m.cx+' K tokens');
const priceTxt=v=>v==null?'—':'$'+v+' / 1M tokens';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const state={q:'',acc:'',pays:'',lat:'',color:'acc',size:'cx',sel:null};
function colorOf(m){return state.color==='acc'?ACCCOL[m.acc]:state.color==='lat'?LATCOL[m.lat]:PCOL(m.pays)}
function radiusOf(m){
  if(state.size==='uni')return 9;
  if(state.size==='cx')return m.cx==null?5:6+9*(Math.log(m.cx)-Math.log(16))/(Math.log(10000)-Math.log(16));
  return m.po==null?5:6+9*(Math.log(m.po)-Math.log(0.14))/(Math.log(25)-Math.log(0.14));
}
/* Disposition : anneaux autour d'un centre par entreprise, puis empilement des grappes. */
const clusters=d3.groups(D,d=>d.co).map(([co,ms])=>{
  const rem=ms.slice();let k=0,last=0;
  while(rem.length){
    const R=52+k*48,cap=Math.max(1,Math.floor(2*Math.PI*R/44)),take=rem.splice(0,cap),off=k*0.6-Math.PI/2;
    take.forEach((m,i)=>{const a=off+2*Math.PI*i/take.length;m.dx=Math.cos(a)*R;m.dy=Math.sin(a)*R});
    last=R;k++;
  }
  const rc=last+40;
  return {co,ms,rc,r:rc+58,hubR:11+2*Math.sqrt(ms.length)};
});
d3.packSiblings(clusters);
const svg=d3.select('#svg'),view=svg.append('g');
const cl=view.selectAll('g.cl').data(clusters).join('g').attr('class','cl').attr('transform',c=>`translate(${c.x},${c.y})`);
cl.append('circle').attr('class','cluster').attr('r',c=>c.rc);
cl.append('text').attr('class','colabel').text(c=>c.co).attr('y',c=>-c.rc-8).on('click',(e,c)=>{e.stopPropagation();focusCluster(c)});
cl.each(function(c){c.g=d3.select(this)});
cl.append('g').selectAll('line').data(c=>c.ms).join('line').attr('class','link').attr('x2',m=>m.dx).attr('y2',m=>m.dy);
cl.append('circle').attr('class','hub').attr('r',c=>c.hubR).style('cursor','pointer').on('click',(e,c)=>{e.stopPropagation();focusCluster(c)});
const nodes=cl.append('g').selectAll('g.node').data(c=>c.ms).join('g').attr('class','node').attr('tabindex',0)
  .attr('transform',m=>`translate(${m.dx},${m.dy})`)
  .attr('role','button').attr('aria-label',m=>m.n+', '+m.co)
  .on('click',(e,m)=>{e.stopPropagation();selectModel(m)})
  .on('keydown',(e,m)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectModel(m)}})
  .on('mouseenter',(e,m)=>tip(e,m)).on('mousemove',(e,m)=>tip(e,m)).on('mouseleave',()=>{tipEl.style.display='none'});
nodes.append('circle');
nodes.append('text').text(m=>m.n);
const tipEl=document.getElementById('tip'),stage=document.getElementById('stage');
function tip(e,m){
  const b=stage.getBoundingClientRect();
  tipEl.innerHTML=`<b>${esc(m.n)}</b><span>${esc(m.co)} · ${esc(m.la)}</span><span>${m.pi==null&&m.po==null?'Prix : —':'Prix : $'+fmt(m.pi)+' entrée / $'+fmt(m.po)+' sortie'}</span>`;
  tipEl.style.display='block';
  tipEl.style.left=Math.min(e.clientX-b.left+14,b.width-270)+'px';tipEl.style.top=(e.clientY-b.top+14)+'px';
}
/* Zoom et déplacement */
let K=1,fitT=d3.zoomIdentity;
const zoom=d3.zoom().on('zoom',e=>{
  view.attr('transform',e.transform);K=e.transform.k;
  svg.classed('labels',K>=2.2);
  cl.select('.colabel').style('font-size',(K<1?14:13)/K+'px').attr('y',c=>-c.rc-8/K);
  nodes.select('text').style('font-size',10.5/K+'px').attr('y',m=>radiusOf(m)+12/K);
});
function bounds(){
  const x0=d3.min(clusters,c=>c.x-c.r),x1=d3.max(clusters,c=>c.x+c.r),y0=d3.min(clusters,c=>c.y-c.r),y1=d3.max(clusters,c=>c.y+c.r);
  return {x0,x1,y0,y1};
}
function fit(animate){
  const w=svg.node().clientWidth,h=svg.node().clientHeight,b=bounds(),pad=30;
  const k=Math.min((w-2*pad)/(b.x1-b.x0),(h-2*pad)/(b.y1-b.y0));
  fitT=d3.zoomIdentity.translate(w/2-k*(b.x0+b.x1)/2,h/2-k*(b.y0+b.y1)/2).scale(k);
  zoom.scaleExtent([k*0.7,8]);
  (animate?svg.transition().duration(500):svg).call(zoom.transform,fitT);
}
svg.call(zoom).on('dblclick.zoom',null);
svg.on('click',()=>{state.sel=null;nodes.classed('sel',false);showHelp()});
function focusCluster(c){
  const w=svg.node().clientWidth,h=svg.node().clientHeight,k=Math.min(w,h)/(2*(c.rc+30));
  svg.transition().duration(550).call(zoom.transform,d3.zoomIdentity.translate(w/2-k*c.x,h/2-k*c.y).scale(k));
  showCluster(c);
}
document.getElementById('zin').onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,1.5);
document.getElementById('zout').onclick=()=>svg.transition().duration(250).call(zoom.scaleBy,1/1.5);
/* Filtres et rendu */
function match(m){
  if(state.acc&&m.acc!==state.acc)return false;
  if(state.pays&&m.pays!==state.pays)return false;
  if(state.lat!==''&&m.lat!==+state.lat)return false;
  if(state.q&&!state.qs.every(t=>m.key.includes(t)))return false;
  return true;
}
function legend(){
  let items,title;
  if(state.color==='acc'){title='Accès';items=Object.keys(ACC).map(k=>[ACC[k],ACCCOL[k]])}
  else if(state.color==='lat'){title='Latence';items=LATN.map((l,i)=>[l,LATCOL[i]])}
  else{title='Pays';items=countries.map(c=>[c,PCOL(c)])}
  const sz={cx:'Taille : fenêtre de contexte',po:'Taille : prix de sortie',uni:''}[state.size];
  document.getElementById('legend').innerHTML=`<div class="t">${title}</div>`+items.map(([l,c])=>`<div><i style="background:${c}"></i>${esc(l)}</div>`).join('')+(sz?`<div class="t" style="margin-top:4px">${sz}</div><div class="t">Cercle pointillé : donnée absente</div>`:'');
}
function update(){
  state.qs=norm(state.q).split(/\s+/).filter(Boolean);
  let n=0;const hitCo=new Set();
  nodes.each(function(m){
    m.hit=match(m);if(m.hit){n++;hitCo.add(m.co)}
    const s=d3.select(this);
    s.classed('old',m.old).classed('dim',!m.hit).classed('hit',m.hit&&!!state.q);
    s.select('circle').attr('r',radiusOf(m)).style('fill',colorOf(m)).classed('nodata',(state.size==='cx'&&m.cx==null)||(state.size==='po'&&m.po==null));
  });
  nodes.select('text').attr('y',m=>radiusOf(m)+12/K);
  cl.classed('dim',c=>!hitCo.has(c.co));
  document.getElementById('stats').textContent=`${n} modèle${n>1?'s':''} sur ${D.length} · ${hitCo.size} entreprise${hitCo.size>1?'s':''} · ${new Set(D.filter(m=>m.hit).map(m=>m.pays)).size} pays${ASOF}`;
  legend();
}
/* Panneau de détail */
const panel=document.getElementById('panel');
function showHelp(){
  panel.innerHTML=`<h2>Explorer la carte</h2><p class="sub">Chaque grappe est une entreprise ; chaque cercle autour est un de ses modèles.</p><ul class="help"><li>Molette ou boutons + / − pour zoomer, glisser pour déplacer.</li><li>Cliquez sur un modèle pour ses propriétés, ou sur un nom d'entreprise pour zoomer sur sa grappe.</li><li>Les filtres estompent ce qui ne correspond pas. Les noms des modèles apparaissent en zoomant.</li><li>Les prix sont des tarifs d'API indicatifs en dollars par million de tokens ; la latence est un niveau qualitatif. À vérifier avant toute décision.</li></ul>`;
}
function selectModel(m){
  state.sel=m;nodes.classed('sel',d=>d===m);
  panel.innerHTML=`<h2>${esc(m.n)}</h2><p class="sub">${esc(m.co)}</p>
  <div class="badges"><span class="badge"><i style="background:${ACCCOL[m.acc]}"></i>${esc(ACC[m.acc])}</span><span class="badge"><i style="background:${LATCOL[m.lat]}"></i>${esc(m.la)}</span><span class="badge">${esc(m.st)}</span></div>
  <dl><dt>Entreprise</dt><dd>${esc(m.co)}</dd><dt>Pays</dt><dd>${esc(m.pa)}</dd><dt>Accès</dt><dd>${esc(m.ac)}</dd><dt>Catégorie</dt><dd>${esc(m.ca)}</dd><dt>Sortie</dt><dd>${esc(m.dt)}</dd><dt>Contexte</dt><dd>${esc(ctxTxt(m))}</dd><dt>Prix d'entrée</dt><dd>${esc(priceTxt(m.pi))}</dd><dt>Prix de sortie</dt><dd>${esc(priceTxt(m.po))}</dd><dt>Latence</dt><dd>${esc(m.la)}</dd><dt>Meilleurs usages</dt><dd>${esc(m.us)}</dd><dt>Notes</dt><dd>${esc(m.no)}</dd><dt>Vérifié le</dt><dd>${esc(m.vf)}</dd></dl>
  <div class="list"><button type="button" id="goco">Voir la grappe ${esc(m.co)}</button></div>`;
  document.getElementById('goco').onclick=()=>focusCluster(clusters.find(c=>c.co===m.co));
}
function showCluster(c){
  state.sel=null;nodes.classed('sel',false);
  const ps=[...new Set(c.ms.map(m=>m.pa))].join(', ');
  panel.innerHTML=`<h2>${esc(c.co)}</h2><p class="sub">${c.ms.length} modèle${c.ms.length>1?'s':''} · ${esc(ps)}</p><div class="list">`+c.ms.map((m,i)=>`<button type="button" data-i="${i}"><span>${esc(m.n)}</span><small>${esc(ACC[m.acc])}</small></button>`).join('')+`</div>`;
  panel.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>selectModel(c.ms[+b.dataset.i]));
}
/* Commandes */
const fPays=document.getElementById('fPays');
countries.forEach(c=>{const o=document.createElement('option');o.value=c;o.textContent=c;fPays.appendChild(o)});
const bind=(id,key,ev)=>document.getElementById(id).addEventListener(ev||'change',e=>{state[key]=e.target.value;update()});
bind('q','q','input');bind('fAcc','acc');bind('fPays','pays');bind('fLat','lat');bind('cBy','color');bind('sBy','size');
document.getElementById('reset').onclick=()=>{
  Object.assign(state,{q:'',acc:'',pays:'',lat:'',color:'acc',size:'cx',sel:null});
  ['q','fAcc','fPays','fLat'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('cBy').value='acc';document.getElementById('sBy').value='cx';
  nodes.classed('sel',false);update();showHelp();fit(true);
};
window.addEventListener('resize',()=>fit(false));
update();showHelp();fit(false);

/* Tampons du logo : disposition décalée, angles et tailles variables, graine fixe */
function stamps(){
  const box=document.getElementById('stamps');if(!box)return;
  box.innerHTML='';
  let s=20261215;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const w=stage.clientWidth,h=stage.clientHeight,sw=Math.max(150,Math.min(230,w/5)),sh=sw/5.62,gx=sw*1.55,gy=sh*3.4;
  for(let r=-1,y=0;y<h+gy;r++,y=r*gy){
    for(let x=(r%2?-gx/2:0)-gx/3;x<w+gx;x+=gx){
      const el=document.createElement('div');el.className='stamp';
      const k=0.75+rnd()*0.6,z=0.85+rnd()*0.35;
      el.style.cssText=`width:${(sw*z).toFixed(0)}px;height:${(sh*z).toFixed(0)}px;left:${(x+(rnd()-.5)*gx*.3).toFixed(0)}px;top:${(y+(rnd()-.5)*gy*.35).toFixed(0)}px;transform:rotate(${((rnd()-.5)*44).toFixed(1)}deg);--k:${k.toFixed(2)}`;
      box.appendChild(el);
    }
  }
}
stamps();
new ResizeObserver(()=>stamps()).observe(stage);
}

/* Chargement du JSON (d3.json). Si le navigateur refuse (fichier ouvert en local), on propose un sélecteur de fichier. */
async function loadLandscape(url="data/llm_landscape.json"){
  let payload;
  try{payload=await d3.json(url)}catch(err){showLoadError(err);return}
  boot(payload);
}
function showLoadError(err){
  const stage=document.getElementById('stage');
  const box=document.createElement('div');box.className='loaderr';box.setAttribute('role','alert');
  box.innerHTML='<b>Impossible de charger les données.</b><p>Le navigateur bloque la lecture du fichier JSON quand la page est ouverte directement depuis le disque. Lancez un petit serveur local (<code>python -m http.server</code> dans le dossier) ou choisissez le fichier à la main.</p><label for="pick">Fichier JSON des modèles</label><input id="pick" type="file" accept=".json,application/json">';
  stage.appendChild(box);
  box.querySelector('#pick').addEventListener('change',e=>{
    const f=e.target.files[0];if(!f)return;
    const rd=new FileReader();
    rd.onload=()=>{try{const data=JSON.parse(rd.result);box.remove();boot(data)}catch(x){box.querySelector('p').textContent='Ce fichier n\'est pas un JSON valide : '+x.message}};
    rd.readAsText(f);
  });
}
loadLandscape();
