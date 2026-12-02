'use strict';
const $=s=>document.querySelector(s);
const KEY='presupuesto.v1';
const DEF={budget:0,cur:'ARS',theme:'',cats:[
 {id:'c1',n:'Alimentación',c:'#d9822b'},{id:'c2',n:'Transporte',c:'#3b7dd8'},{id:'c3',n:'Hogar',c:'#1f6f5c'},
 {id:'c4',n:'Ocio',c:'#8b5cd6'},{id:'c5',n:'Salud',c:'#d64545'},{id:'c6',n:'Otros',c:'#6b7a72'}],exp:[],inc:[],cards:[],rem:[],pin:'',lockMin:5};
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sum=a=>a.reduce((t,e)=>t+e.amount,0);
const HEX=/^#[0-9a-f]{6}$/i, DATE=/^\d{4}-\d{2}-\d{2}$/;
let S=load(), M=ymd(new Date()).slice(0,7);

function load(){
  let p=null;try{p=JSON.parse(localStorage.getItem(KEY))}catch{}
  return clean(p)||structuredClone(DEF);
}
function clean(p){
  if(!p||typeof p!=='object'||!Array.isArray(p.exp))return null;
  const cats=(Array.isArray(p.cats)?p.cats:[]).filter(c=>c&&c.id&&c.n).map(c=>({id:String(c.id),n:String(c.n).slice(0,30),c:HEX.test(c.c)?c.c:'#6b7a72',b:Math.max(0,Number(c.b)||0)}));
  const exp=p.exp.filter(e=>e&&DATE.test(e.date)&&Number(e.amount)>0).map(e=>({id:String(e.id||uid()),date:e.date,desc:String(e.desc||'').slice(0,80),cat:String(e.cat||''),amount:Number(e.amount),card:String(e.card||'').slice(0,30),grp:String(e.grp||'')}));
  const inc=(Array.isArray(p.inc)?p.inc:[]).filter(e=>e&&DATE.test(e.date)&&Number(e.amount)>0).map(e=>({id:String(e.id||uid()),date:e.date,desc:String(e.desc||'').slice(0,80),cat:String(e.cat||'').slice(0,30),amount:Number(e.amount),obs:String(e.obs||'').slice(0,200)}));
  const cards=(Array.isArray(p.cards)?p.cards:[]).map(x=>String(x).slice(0,30)).filter(Boolean);
  const rem=(Array.isArray(p.rem)?p.rem:[]).filter(r=>r&&r.n&&DATE.test(r.date)).map(r=>({id:String(r.id||uid()),n:String(r.n).slice(0,40),date:r.date,freq:['once','monthly','yearly'].includes(r.freq)?r.freq:'monthly',amount:Math.max(0,Number(r.amount)||0)}));
  return {budget:Math.max(0,Number(p.budget)||0),cur:/^[A-Z]{3}$/.test(p.cur)?p.cur:'ARS',theme:p.theme==='dark'||p.theme==='light'?p.theme:'',cats,exp,inc,cards,rem,pin:String(p.pin||''),lockMin:[1,5,15,30].includes(Number(p.lockMin))?Number(p.lockMin):5};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{toast('No se pudo guardar: almacenamiento lleno o bloqueado')}}
const money=n=>{try{return new Intl.NumberFormat('es-AR',{style:'currency',currency:S.cur}).format(n||0)}catch{return '$'+(n||0).toFixed(2)}};
const cat=id=>S.cats.find(c=>c.id===id)||{id:'',n:'Sin categoría',c:'#94a3b8'};
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}

/* ---- Tema ---- */
function theme(){
  const d=S.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  document.documentElement.dataset.theme=d;
  document.querySelector('meta[name=theme-color]').content=d==='dark'?'#0d1511':'#1f6f5c';
}
$('#themeBtn').onclick=()=>{S.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';save();theme()};

/* ---- Render ---- */
const monthList=()=>S.exp.filter(e=>e.date.startsWith(M));
function render(){
  const [y,m]=M.split('-').map(Number);
  $('#monthLabel').textContent=new Date(y,m-1,1).toLocaleDateString('es-AR',{month:'long',year:'numeric'});
  const list=monthList(),sp=sum(list),b=S.budget,rem=b-sp,pct=b>0?sp/b*100:0;
  $('#spent').textContent=money(sp);$('#budget').textContent=money(b);
  const r=$('#remain');r.textContent=money(rem);r.classList.toggle('neg',b>0&&rem<0);
  $('#pct').textContent=b>0?pct.toFixed(1).replace('.0','')+'%':'—';
  $('#spentTxt').textContent=b>0?`Gastaste ${money(sp)} de ${money(b)} (${pct.toFixed(0)}%)`:'Definí tu presupuesto mensual en Ajustes';
  const lvl=b>0?(pct>=100?'danger':pct>=80?'warn':''):'info';
  const bar=$('#bar');bar.style.width=Math.min(pct,100)+'%';bar.className='fill '+(lvl==='info'?'':lvl);
  const a=$('#alert');a.hidden=!lvl;a.className='alert '+lvl;
  a.textContent=lvl==='danger'?`Superaste el presupuesto por ${money(sp-b)}.`:lvl==='warn'?`Llevás usado el ${pct.toFixed(0)}% del presupuesto.`:'Todavía no definiste un presupuesto mensual. Abrí Ajustes para cargarlo.';
  donut(list);line(list,y,m);renderList();extra();
}
function donut(list){
  const tot=sum(list),by={};list.forEach(e=>by[e.cat]=(by[e.cat]||0)+e.amount);
  if(!tot){$('#donut').innerHTML='<p class="empty">Todavía no hay gastos este mes.</p>';return}
  const it=Object.entries(by).map(([id,v])=>({...cat(id),v})).sort((a,b)=>b.v-a.v);
  let off=0,arcs='';
  it.forEach(i=>{const p=i.v/tot*100;arcs+=`<circle r="15.915" cx="21" cy="21" fill="none" stroke="${i.c}" stroke-width="6" stroke-dasharray="${p.toFixed(2)} ${(100-p).toFixed(2)}" stroke-dashoffset="${(25-off).toFixed(2)}"/>`;off+=p});
  $('#donut').innerHTML=`<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Gasto por categoría"><circle r="15.915" cx="21" cy="21" fill="none" stroke="var(--line)" stroke-width="6"/>${arcs}<text x="21" y="22" text-anchor="middle" class="dt">${it.length} categ.</text></svg><ul class="legend">${it.map(i=>`<li><i style="background:${i.c}"></i><span>${esc(i.n)}</span><b>${money(i.v)}</b><em>${(i.v/tot*100).toFixed(0)}%</em></li>`).join('')}</ul>`;
}
function line(list,y,m){
  const n=new Date(y,m,0).getDate(),t=new Date(),cur=M===ymd(t).slice(0,7),last=cur?t.getDate():n;
  const d=Array(n+1).fill(0);list.forEach(e=>d[+e.date.slice(8,10)]+=e.amount);
  if(!sum(list)){$('#line').innerHTML='<p class="empty">Registrá un gasto para ver la evolución.</p>';return}
  let c=0;const pts=[];for(let i=1;i<=last;i++){c+=d[i];pts.push(c)}
  const mx=Math.max(c,S.budget,1),W=320,H=160,L=6,B=20,X=i=>L+(i-1)/(n-1||1)*(W-2*L),Y=v=>H-B-v/mx*(H-B-14);
  const path=pts.map((v,i)=>`${i?'L':'M'}${X(i+1).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  const area=`${path}L${X(last).toFixed(1)} ${Y(0)}L${X(1).toFixed(1)} ${Y(0)}Z`;
  const bud=S.budget>0?`<line x1="${L}" x2="${W-L}" y1="${Y(S.budget)}" y2="${Y(S.budget)}" stroke="var(--bad)" stroke-dasharray="4 3" stroke-width="1"/><text x="${W-L}" y="${Y(S.budget)-3}" text-anchor="end">Presupuesto</text>`:'';
  $('#line').innerHTML=`<svg class="lineSvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto acumulado del mes"><path d="${area}" fill="var(--pri)" opacity=".14"/><path d="${path}" fill="none" stroke="var(--pri)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(last).toFixed(1)}" cy="${Y(c).toFixed(1)}" r="3.5" fill="var(--pri)"/>${bud}<line x1="${L}" x2="${W-L}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/><text x="${L}" y="${H-5}">1</text><text x="${W/2}" y="${H-5}" text-anchor="middle">${Math.ceil(n/2)}</text><text x="${W-L}" y="${H-5}" text-anchor="end">${n}</text><text x="${X(last).toFixed(1)}" y="${Math.max(Y(c)-8,10)}" text-anchor="${last>n*.7?'end':'start'}">${money(c)}</text></svg>`;
}
function filtered(src=S.exp,inc=false){
  const c=$('#fCat').value,f=$('#fFrom').value,t=$('#fTo').value,q=$('#fQ').value.trim().toLowerCase();
  return src.filter(e=>(!c||(!inc&&e.cat===c))&&((f||t)?(!f||e.date>=f)&&(!t||e.date<=t):e.date.startsWith(M))&&(!q||e.desc.toLowerCase().includes(q)))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
}
function renderList(){
  const g=filtered(),i=filtered(S.inc,true),f=$('#fFrom').value||$('#fTo').value;
  const l=[...g.map(e=>({...e,t:'g'})),...i.map(e=>({...e,t:'i'}))].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
  $('#listInfo').textContent=`${l.length} movimientos · Gastos ${money(sum(g))} · Ingresos ${money(sum(i))}${f?'':' (mes seleccionado)'}`;
  $('#list').innerHTML=l.length?l.map(e=>{const c=e.t==='i'?{n:e.cat||'Ingreso',c:'#3fb592'}:cat(e.cat),dt=new Date(e.date+'T00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short'});
    return `<li class="item"><span class="dot" style="background:${c.c}"></span><div>${esc(e.desc||'(sin descripción)')}<small>${esc(c.n)} · ${dt}${e.card?' · 💳 '+esc(e.card):''}${e.obs?' · '+esc(e.obs):''}</small></div><span class="amt ${e.t==='i'?'pos':''}">${e.t==='i'?'+':''}${money(e.amount)}</span><div class="acts"><button class="ic" data-edit="${e.id}" data-t="${e.t}" aria-label="Editar">✎</button><button class="ic" data-del="${e.id}" data-t="${e.t}" aria-label="Eliminar">✕</button></div></li>`}).join(''):'<li class="empty">No hay movimientos con estos filtros.</li>';
}
function catOptions(){
  const v=$('#fCat').value;
  $('#fCat').innerHTML='<option value="">Todas las categorías</option>'+S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join('');
  $('#fCat').value=S.cats.some(c=>c.id===v)?v:'';
}

/* ---- Gastos ---- */
const expDlg=$('#expDlg');
function openExp(id,inc){
  const e=(inc?S.inc:S.exp).find(x=>x.id===id),today=ymd(new Date());
  $('#xId').value=id||'';
  $('#xTitle').textContent=e?'Editar movimiento':'Nuevo movimiento';
  $('#xTipo').value=inc?'i':'g';$('#xTipoL').hidden=!!e;
  $('#xDate').value=e?e.date:(today.startsWith(M)?today:M+'-01');
  $('#xDesc').value=e?e.desc:'';$('#xAmt').value=e?e.amount:'';
  $('#xCat').innerHTML=S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join('')+(e&&!inc&&!S.cats.some(c=>c.id===e.cat)?'<option value="">Sin categoría</option>':'');
  $('#xCat').value=e&&!inc?e.cat:(S.cats[0]||{}).id||'';
  $('#xICat').value=e&&inc?e.cat:'';$('#xObs').value=e&&inc?e.obs||'':'';
  $('#iCats').innerHTML=[...new Set(['Sueldo','Ventas','Otros',...S.inc.map(x=>x.cat).filter(Boolean)])].map(v=>`<option value="${esc(v)}">`).join('');
  $('#xCard').innerHTML=S.cards.length?S.cards.map(c=>`<option>${esc(c)}</option>`).join(''):'<option value="">Sin tarjetas (cargalas en Ajustes)</option>';
  $('#xN').value=1;$('#xDue').value=$('#xDate').value;
  tipo();expDlg.showModal();$('#xDesc').focus();
}
/* Muestra solo los campos del tipo elegido (gasto / ingreso / compra con tarjeta) */
function tipo(){
  const t=$('#xTipo').value;
  document.querySelectorAll('#expForm [data-k]').forEach(n=>n.hidden=!n.dataset.k.split(' ').includes(t));
  $('#xAmtT').textContent=t==='c'?'Valor total':'Monto';cuotaInfo();
}
function cuotaInfo(){const n=Math.max(1,+$('#xN').value||1),v=parseFloat($('#xAmt').value)||0;$('#xCuota').textContent=$('#xTipo').value==='c'&&v?`${n} ${n>1?'cuotas':'cuota'} de ${money(v/n)}`:''}
$('#xTipo').onchange=tipo;$('#xN').oninput=$('#xAmt').oninput=cuotaInfo;
$('#addBtn').onclick=()=>openExp();
$('#expForm').onsubmit=ev=>{
  ev.preventDefault();
  const t=$('#xTipo').value,id=$('#xId').value,date=$('#xDate').value,desc=$('#xDesc').value.trim();
  const amount=Math.round(parseFloat($('#xAmt').value)*100)/100;
  if(!(amount>0)){toast('Ingresá un monto mayor a cero');return}
  let first=date;
  if(t==='i'){
    const rec={id:id||uid(),date,desc,cat:$('#xICat').value.trim()||'Ingreso',amount,obs:$('#xObs').value.trim()};
    const i=S.inc.findIndex(x=>x.id===rec.id);i>=0?S.inc[i]=rec:S.inc.push(rec);
  }else if(t==='c'&&!id){
    /* Compra en cuotas: se generan N gastos mensuales; la última absorbe el redondeo */
    const n=Math.min(60,Math.max(1,parseInt($('#xN').value)||1)),due=$('#xDue').value||date,card=$('#xCard').value,grp=uid(),cs=$('#xCat').value;
    if(!card){toast('Cargá una tarjeta en Ajustes primero');return}
    const base=Math.floor(amount/n*100)/100,[y,m,d]=due.split('-').map(Number);
    for(let k=0;k<n;k++){
      const dt=new Date(y,m-1+k,Math.min(d,new Date(y,m+k,0).getDate()));
      S.exp.push({id:uid(),date:ymd(dt),desc:n>1?`${desc} (cuota ${k+1}/${n})`:desc,cat:cs,amount:k===n-1?Math.round((amount-base*(n-1))*100)/100:base,card,grp});
    }
    first=due;
  }else{
    const old=S.exp.find(x=>x.id===id),rec={...(old||{}),id:id||uid(),date,desc,cat:$('#xCat').value,amount};
    const i=S.exp.findIndex(x=>x.id===rec.id);i>=0?S.exp[i]=rec:S.exp.push(rec);
  }
  if(!first.startsWith(M))M=first.slice(0,7);
  save();expDlg.close();render();toast(id?'Movimiento actualizado':'Movimiento guardado');
};
$('#list').onclick=ev=>{
  const b=ev.target.closest('button');if(!b)return;
  const inc=b.dataset.t==='i';
  if(b.dataset.edit)openExp(b.dataset.edit,inc);
  if(b.dataset.del){
    const e=(inc?S.inc:S.exp).find(x=>x.id===b.dataset.del);if(!e)return;
    const grp=!inc&&e.grp?S.exp.filter(x=>x.grp===e.grp):[e];
    const all=grp.length>1&&confirm(`Esta compra tiene ${grp.length} cuotas. Aceptar = eliminar todas. Cancelar = elegir solo esta.`);
    if(all||confirm(`¿Eliminar "${e.desc||'movimiento'}" por ${money(e.amount)}?`)){
      if(inc)S.inc=S.inc.filter(x=>x!==e);else{const del=all?grp:[e];S.exp=S.exp.filter(x=>!del.includes(x))}
      save();render();toast('Eliminado');
    }
  }
};
['fQ','fCat','fFrom','fTo'].forEach(id=>$('#'+id).addEventListener('input',renderList));
$('#fClear').onclick=()=>{['fQ','fCat','fFrom','fTo'].forEach(id=>$('#'+id).value='');renderList()};
const shift=d=>{const [y,m]=M.split('-').map(Number),n=new Date(y,m-1+d,1);M=`${n.getFullYear()}-${pad(n.getMonth()+1)}`;render()};
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);

/* ---- Ajustes y categorías ---- */
const setDlg=$('#setDlg');
function catRows(){
  $('#catList').innerHTML=S.cats.map(c=>`<div class="catrow" data-id="${esc(c.id)}"><input type="color" value="${c.c}" data-f="c" aria-label="Color"><input type="text" value="${esc(c.n)}" data-f="n" maxlength="30" aria-label="Nombre"><input type="number" value="${c.b||''}" data-f="b" min="0" step="0.01" placeholder="Presup." aria-label="Presupuesto de la categoría"><button class="ic" data-delcat aria-label="Eliminar categoría">✕</button></div>`).join('');
}
$('#setBtn').onclick=()=>{$('#sBudget').value=S.budget||'';$('#sCur').value=S.cur;catRows();cardRows();remRows();pinUi();$('#sLock').value=S.lockMin;setDlg.showModal()};
$('#sBudget').oninput=e=>{S.budget=Math.max(0,parseFloat(e.target.value)||0);save();render()};
$('#sCur').onchange=e=>{S.cur=e.target.value;save();render()};
$('#catList').onchange=e=>{
  const row=e.target.closest('.catrow'),c=S.cats.find(x=>x.id===row.dataset.id),f=e.target.dataset.f;
  if(!c||!f)return;
  if(f==='n'){const v=e.target.value.trim();if(!v){e.target.value=c.n;return}c.n=v}else if(f==='b')c.b=Math.max(0,parseFloat(e.target.value)||0);else c.c=e.target.value;
  save();catOptions();render();
};
$('#catList').onclick=e=>{
  const b=e.target.closest('[data-delcat]');if(!b)return;
  const c=S.cats.find(x=>x.id===b.closest('.catrow').dataset.id),k=S.exp.filter(x=>x.cat===c.id).length;
  if(!confirm(`¿Eliminar la categoría "${c.n}"?${k?` Sus ${k} gastos quedarán como "Sin categoría".`:''}`))return;
  S.cats=S.cats.filter(x=>x!==c);save();catRows();catOptions();render();
};
$('#catForm').onsubmit=e=>{
  e.preventDefault();const n=$('#nName').value.trim();if(!n)return;
  if(S.cats.some(c=>c.n.toLowerCase()===n.toLowerCase())){toast('Ya existe una categoría con ese nombre');return}
  S.cats.push({id:uid(),n,c:$('#nColor').value});$('#nName').value='';
  save();catRows();catOptions();render();toast('Categoría agregada');
};
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));

/* ---- Exportar / importar ---- */
function download(name,text,type){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#expJson').onclick=()=>{download(`presupuesto-respaldo-${ymd(new Date())}.json`,JSON.stringify(S,null,2),'application/json');toast('Respaldo exportado')};
$('#expCsv').onclick=()=>{
  const q=v=>`"${String(v).replace(/"/g,'""')}"`;
  const rows=[['Tipo','Fecha','Descripción','Categoría','Monto','Tarjeta','Observaciones'],
    ...[...S.exp.map(e=>['Gasto',e.date,e.desc,cat(e.cat).n,e.amount.toFixed(2),e.card||'','']),
        ...S.inc.map(e=>['Ingreso',e.date,e.desc,e.cat,e.amount.toFixed(2),'',e.obs||''])].sort((a,b)=>a[1].localeCompare(b[1]))];
  download(`movimientos-${ymd(new Date())}.csv`,'\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('CSV exportado');
};
$('#impBtn').onclick=()=>$('#impFile').click();
$('#impFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const d=clean(JSON.parse(await f.text()));
    if(!d)throw 0;
    if(!confirm(`El respaldo tiene ${d.exp.length} gastos y ${d.cats.length} categorías. Reemplazará los datos actuales. ¿Continuar?`))return;
    S=d;save();theme();catOptions();catRows();cardRows();remRows();pinUi();$('#sBudget').value=S.budget||'';$('#sCur').value=S.cur;render();toast('Respaldo importado');
  }catch{toast('El archivo no es un respaldo válido')}
};

/* ---- Dashboard ampliado ---- */
function extra(){
  const inM=S.inc.filter(e=>e.date.startsWith(M)),gM=monthList(),bal=sum(inM)-sum(gM);
  $('#inc').textContent=money(sum(inM));
  const b=$('#bal');b.textContent=money(bal);b.classList.toggle('neg',bal<0);
  $('#cnt').textContent=gM.length+inM.length;
  $('#today').textContent=money(sum(S.exp.filter(e=>e.date===ymd(new Date()))));
  catBudgets();upcoming();recent();bars();
}
/* Presupuesto por categoría: avisa al 80 % y al 100 % */
function catBudgets(){
  const by={};monthList().forEach(e=>by[e.cat]=(by[e.cat]||0)+e.amount);
  const l=S.cats.filter(c=>c.b>0);
  $('#catB').innerHTML=l.length?l.map(c=>{
    const s=by[c.id]||0,p=s/c.b*100,k=p>=100?'danger':p>=80?'warn':'';
    return `<div class="cb"><div class="cbh"><span><i class="dot" style="background:${c.c}"></i> ${esc(c.n)}</span><b>${money(s)} / ${money(c.b)}</b></div><div class="track"><div class="fill ${k}" style="width:${Math.min(p,100)}%"></div></div><small class="${k}">${k==='danger'?'Superado por '+money(s-c.b):k==='warn'?'Atención: '+p.toFixed(0)+'% usado':'Disponible '+money(c.b-s)+' · '+p.toFixed(0)+'%'}</small></div>`}).join(''):'<p class="empty">Asigná un presupuesto a cada categoría en Ajustes.</p>';
}
/* Próxima fecha (>= from) de un recordatorio; maneja meses cortos */
function nextDue(r,from){
  const [y,m,dd]=r.date.split('-').map(Number),f=new Date(from+'T00:00');
  for(let i=0;i<1200;i++){
    const yy=r.freq==='yearly'?y+i:y,mm=r.freq==='yearly'?m-1:m-1+i;
    const d=new Date(yy,mm,Math.min(dd,new Date(yy,mm+1,0).getDate()));
    if(d>=f)return d;
    if(r.freq==='once')return null;
  }
  return null;
}
function upcoming(){
  const td=ymd(new Date()),t0=new Date(td+'T00:00'),lim=new Date(t0.getTime()+15*864e5),items=[];
  S.rem.forEach(r=>{const d=nextDue(r,td);if(d&&d<=lim)items.push({d,t:'🔔 '+r.n,a:r.amount})});
  S.exp.filter(e=>(e.date>td||(e.card&&e.date===td))&&new Date(e.date+'T00:00')<=lim).forEach(e=>items.push({d:new Date(e.date+'T00:00'),t:(e.card?'💳 ':'🧾 ')+e.desc,a:e.amount}));
  items.sort((a,b)=>a.d-b.d);
  const w=d=>{const n=Math.round((d-t0)/864e5);return n===0?'Hoy':n===1?'Mañana':`En ${n} días`};
  $('#upc').innerHTML=items.length?items.slice(0,8).map(i=>`<li class="item sm"><span class="dot" style="background:var(--warn)"></span><div>${esc(i.t)}<small>${w(i.d)} · ${i.d.toLocaleDateString('es-AR',{day:'2-digit',month:'short'})}</small></div><span class="amt">${i.a?money(i.a):''}</span></li>`).join(''):'<li class="empty">Nada por vencer en los próximos 15 días.</li>';
}
function recent(){
  const td=ymd(new Date());
  const l=[...S.exp.map(e=>({...e,t:'g'})),...S.inc.map(e=>({...e,t:'i'}))].filter(e=>e.date<=td).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)).slice(0,6);
  $('#recent').innerHTML=l.length?l.map(e=>`<li class="item sm"><span class="dot" style="background:${e.t==='i'?'var(--pri)':cat(e.cat).c}"></span><div>${esc(e.desc||'(sin descripción)')}<small>${new Date(e.date+'T00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short'})}</small></div><span class="amt ${e.t==='i'?'pos':''}">${e.t==='i'?'+':'−'}${money(e.amount)}</span></li>`).join(''):'<li class="empty">Sin movimientos todavía.</li>';
}
/* Ingresos vs gastos de los últimos 6 meses (con tooltips) */
function bars(){
  const [y,m]=M.split('-').map(Number),ms=[];
  for(let k=5;k>=0;k--){const d=new Date(y,m-1-k,1),key=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;
    ms.push({l:d.toLocaleDateString('es-AR',{month:'short'}),i:sum(S.inc.filter(e=>e.date.startsWith(key))),g:sum(S.exp.filter(e=>e.date.startsWith(key)))})}
  const mx=Math.max(1,...ms.flatMap(x=>[x.i,x.g])),H=160,h=v=>v/mx*(H-34);
  $('#bars').innerHTML=`<svg class="lineSvg" viewBox="0 0 320 ${H}" role="img" aria-label="Ingresos contra gastos">`+ms.map((x,i)=>{const cx=28+i*50;
    return `<rect x="${cx-16}" y="${H-20-h(x.i)}" width="15" height="${h(x.i)}" rx="3" fill="var(--pri)"><title>${x.l}: ingresos ${money(x.i)}</title></rect><rect x="${cx}" y="${H-20-h(x.g)}" width="15" height="${h(x.g)}" rx="3" fill="var(--bad)"><title>${x.l}: gastos ${money(x.g)}</title></rect><text x="${cx}" y="${H-6}" text-anchor="middle">${x.l}</text>`}).join('')+`</svg><p class="sub"><i class="dot" style="background:var(--pri)"></i> Ingresos &nbsp; <i class="dot" style="background:var(--bad)"></i> Gastos</p>`;
}

/* ---- Tarjetas y recordatorios ---- */
const FQ={once:'Una vez',monthly:'Mensual',yearly:'Anual'};
function cardRows(){$('#cardList').innerHTML=S.cards.map((c,i)=>`<span class="chip">💳 ${esc(c)} <button type="button" data-i="${i}" aria-label="Quitar tarjeta">✕</button></span>`).join('')||'<p class="sub">Todavía no cargaste tarjetas.</p>'}
$('#cardForm').onsubmit=e=>{e.preventDefault();const v=$('#nCard').value.trim();if(v&&!S.cards.includes(v)){S.cards.push(v);save();cardRows()}$('#nCard').value=''};
$('#cardList').onclick=e=>{const b=e.target.closest('button');if(b&&confirm('¿Quitar esta tarjeta? Las compras ya registradas se conservan.')){S.cards.splice(+b.dataset.i,1);save();cardRows()}};
function remRows(){$('#remList').innerHTML=S.rem.map(r=>`<div class="catrow" data-id="${esc(r.id)}"><span class="grow">🔔 ${esc(r.n)}<small class="sub"> · ${FQ[r.freq]} · desde ${r.date}${r.amount?' · '+money(r.amount):''}</small></span><button type="button" class="ic" aria-label="Eliminar recordatorio">✕</button></div>`).join('')||'<p class="sub">Sin recordatorios.</p>'}
$('#remForm').onsubmit=e=>{e.preventDefault();S.rem.push({id:uid(),n:$('#rN').value.trim(),date:$('#rD').value,freq:$('#rF').value,amount:Math.max(0,parseFloat($('#rA').value)||0)});e.target.reset();save();remRows();render()};
$('#remList').onclick=e=>{const b=e.target.closest('button');if(b){S.rem=S.rem.filter(r=>r.id!==b.closest('.catrow').dataset.id);save();remRows();render()}};
/* Avisos al abrir la app (el navegador no permite avisos con la app cerrada sin servidor) */
function notify(){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const td=ymd(new Date()),t0=new Date(td+'T00:00');let seen={};
  try{seen=JSON.parse(localStorage.getItem('presupuesto.seen')||'{}')}catch{}
  S.rem.forEach(r=>{const d=nextDue(r,td);if(!d)return;const n=Math.round((d-t0)/864e5),k=r.id+ymd(d);
    if(n<=1&&!seen[k]){seen[k]=1;const body=`${r.n} vence ${n?'mañana':'hoy'}`;
      navigator.serviceWorker?.ready.then(s=>s.showNotification('Presupuesto',{body,icon:'icons/icon-192.png'})).catch(()=>{})}});
  try{localStorage.setItem('presupuesto.seen',JSON.stringify(seen))}catch{}
}
$('#notifBtn').onclick=async()=>{
  if(!('Notification' in window)){toast('Este navegador no soporta notificaciones');return}
  const p=await Notification.requestPermission();toast(p==='granted'?'Notificaciones activadas':'Notificaciones bloqueadas');notify();
};

/* ---- Bloqueo local (PIN/contraseña). Protege el acceso a la app; los datos siguen en el dispositivo sin cifrar ---- */
async function hash(p){
  const b=new TextEncoder().encode('presupuesto:'+p);
  if(window.crypto?.subtle){const h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')}
  let h=5381;for(const x of b)h=(h*33^x)>>>0;return 'x'+h;
}
let idle,hiddenAt=0;
function lock(){if(!S.pin)return;document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('#lock').hidden=false;$('#lockIn').value='';$('#lockErr').textContent='';$('#lockIn').focus()}
function resetIdle(){clearTimeout(idle);if(S.pin&&$('#lock').hidden)idle=setTimeout(lock,S.lockMin*60000)}
['click','keydown','touchstart'].forEach(ev=>addEventListener(ev,resetIdle,{passive:true}));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hiddenAt=Date.now();
  else if(S.pin&&hiddenAt&&Date.now()-hiddenAt>=S.lockMin*60000)lock();
});
$('#lockForm').onsubmit=async e=>{e.preventDefault();
  if(await hash($('#lockIn').value)===S.pin){$('#lock').hidden=true;resetIdle()}else{$('#lockErr').textContent='PIN o contraseña incorrectos';$('#lockIn').select()}};
function pinUi(){$('#pinState').textContent=S.pin?'Bloqueo activo':'Sin bloqueo';$('#pinOff').hidden=!S.pin}
$('#pinSave').onclick=async()=>{const v=$('#pinNew').value;if(v.length<4){toast('Usá al menos 4 caracteres');return}S.pin=await hash(v);$('#pinNew').value='';save();pinUi();resetIdle();toast('Bloqueo guardado')};
$('#pinOff').onclick=()=>{if(S.pin&&confirm('¿Quitar el bloqueo?')){S.pin='';save();pinUi();toast('Bloqueo desactivado')}};
$('#sLock').onchange=e=>{S.lockMin=+e.target.value;save();resetIdle()};

/* ---- Inicio ---- */
theme();catOptions();render();if(S.pin)lock();notify();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',theme);
navigator.storage?.persist?.();
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
