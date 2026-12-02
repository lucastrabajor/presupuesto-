'use strict';
const $=s=>document.querySelector(s);
const KEY='presupuesto.v1';
const DEF={budget:0,cur:'ARS',theme:'',cats:[
 {id:'c1',n:'Alimentación',c:'#d9822b'},{id:'c2',n:'Transporte',c:'#3b7dd8'},{id:'c3',n:'Hogar',c:'#1f6f5c'},
 {id:'c4',n:'Ocio',c:'#8b5cd6'},{id:'c5',n:'Salud',c:'#d64545'},{id:'c6',n:'Otros',c:'#6b7a72'}],exp:[]};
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
  const cats=(Array.isArray(p.cats)?p.cats:[]).filter(c=>c&&c.id&&c.n).map(c=>({id:String(c.id),n:String(c.n).slice(0,30),c:HEX.test(c.c)?c.c:'#6b7a72'}));
  const exp=p.exp.filter(e=>e&&DATE.test(e.date)&&Number(e.amount)>0).map(e=>({id:String(e.id||uid()),date:e.date,desc:String(e.desc||'').slice(0,80),cat:String(e.cat||''),amount:Number(e.amount)}));
  return {budget:Math.max(0,Number(p.budget)||0),cur:/^[A-Z]{3}$/.test(p.cur)?p.cur:'ARS',theme:p.theme==='dark'||p.theme==='light'?p.theme:'',cats,exp};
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
  donut(list);line(list,y,m);renderList();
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
function filtered(){
  const c=$('#fCat').value,f=$('#fFrom').value,t=$('#fTo').value,q=$('#fQ').value.trim().toLowerCase();
  return S.exp.filter(e=>(!c||e.cat===c)&&((f||t)?(!f||e.date>=f)&&(!t||e.date<=t):e.date.startsWith(M))&&(!q||e.desc.toLowerCase().includes(q)))
    .sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
}
function renderList(){
  const l=filtered(),f=$('#fFrom').value||$('#fTo').value;
  $('#listInfo').textContent=`${l.length} ${l.length===1?'gasto':'gastos'} · ${money(sum(l))}${f?'':' (mes seleccionado)'}`;
  $('#list').innerHTML=l.length?l.map(e=>{const c=cat(e.cat),dt=new Date(e.date+'T00:00').toLocaleDateString('es-AR',{day:'2-digit',month:'short'});
    return `<li class="item"><span class="dot" style="background:${c.c}"></span><div>${esc(e.desc||'(sin descripción)')}<small>${esc(c.n)} · ${dt}</small></div><span class="amt">${money(e.amount)}</span><div class="acts"><button class="ic" data-edit="${e.id}" aria-label="Editar">✎</button><button class="ic" data-del="${e.id}" aria-label="Eliminar">✕</button></div></li>`}).join(''):'<li class="empty">No hay gastos con estos filtros.</li>';
}
function catOptions(){
  const v=$('#fCat').value;
  $('#fCat').innerHTML='<option value="">Todas las categorías</option>'+S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join('');
  $('#fCat').value=S.cats.some(c=>c.id===v)?v:'';
}

/* ---- Gastos ---- */
const expDlg=$('#expDlg');
function openExp(id){
  const e=S.exp.find(x=>x.id===id);
  if(!S.cats.length){toast('Creá una categoría primero en Ajustes');return}
  $('#xTitle').textContent=e?'Editar gasto':'Nuevo gasto';
  $('#xId').value=id||'';
  const today=ymd(new Date());
  $('#xDate').value=e?e.date:(today.startsWith(M)?today:M+'-01');
  $('#xDesc').value=e?e.desc:'';$('#xAmt').value=e?e.amount:'';
  $('#xCat').innerHTML=S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join('')+(e&&!S.cats.some(c=>c.id===e.cat)?'<option value="">Sin categoría</option>':'');
  $('#xCat').value=e?e.cat:S.cats[0].id;
  expDlg.showModal();$('#xDesc').focus();
}
$('#addBtn').onclick=()=>openExp();
$('#expForm').onsubmit=ev=>{
  ev.preventDefault();
  const amount=Math.round(parseFloat($('#xAmt').value)*100)/100;
  if(!(amount>0)){toast('Ingresá un monto mayor a cero');return}
  const rec={id:$('#xId').value||uid(),date:$('#xDate').value,desc:$('#xDesc').value.trim(),cat:$('#xCat').value,amount};
  const i=S.exp.findIndex(x=>x.id===rec.id);
  i>=0?S.exp[i]=rec:S.exp.push(rec);
  if(!rec.date.startsWith(M))M=rec.date.slice(0,7);
  save();expDlg.close();render();toast(i>=0?'Gasto actualizado':'Gasto guardado');
};
$('#list').onclick=ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.edit)openExp(b.dataset.edit);
  if(b.dataset.del){const e=S.exp.find(x=>x.id===b.dataset.del);
    if(e&&confirm(`¿Eliminar "${e.desc||'gasto'}" por ${money(e.amount)}?`)){S.exp=S.exp.filter(x=>x!==e);save();render();toast('Gasto eliminado')}}
};
['fQ','fCat','fFrom','fTo'].forEach(id=>$('#'+id).addEventListener('input',renderList));
$('#fClear').onclick=()=>{['fQ','fCat','fFrom','fTo'].forEach(id=>$('#'+id).value='');renderList()};
const shift=d=>{const [y,m]=M.split('-').map(Number),n=new Date(y,m-1+d,1);M=`${n.getFullYear()}-${pad(n.getMonth()+1)}`;render()};
$('#prev').onclick=()=>shift(-1);$('#next').onclick=()=>shift(1);

/* ---- Ajustes y categorías ---- */
const setDlg=$('#setDlg');
function catRows(){
  $('#catList').innerHTML=S.cats.map(c=>`<div class="catrow" data-id="${esc(c.id)}"><input type="color" value="${c.c}" data-f="c" aria-label="Color"><input type="text" value="${esc(c.n)}" data-f="n" maxlength="30" aria-label="Nombre"><button class="ic" data-delcat aria-label="Eliminar categoría">✕</button></div>`).join('');
}
$('#setBtn').onclick=()=>{$('#sBudget').value=S.budget||'';$('#sCur').value=S.cur;catRows();setDlg.showModal()};
$('#sBudget').oninput=e=>{S.budget=Math.max(0,parseFloat(e.target.value)||0);save();render()};
$('#sCur').onchange=e=>{S.cur=e.target.value;save();render()};
$('#catList').onchange=e=>{
  const row=e.target.closest('.catrow'),c=S.cats.find(x=>x.id===row.dataset.id),f=e.target.dataset.f;
  if(!c||!f)return;
  if(f==='n'){const v=e.target.value.trim();if(!v){e.target.value=c.n;return}c.n=v}else c.c=e.target.value;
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
  const rows=[['Fecha','Descripción','Categoría','Monto'],...[...S.exp].sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[e.date,e.desc,cat(e.cat).n,e.amount.toFixed(2)])];
  download(`gastos-${ymd(new Date())}.csv`,'\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('CSV exportado');
};
$('#impBtn').onclick=()=>$('#impFile').click();
$('#impFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    const d=clean(JSON.parse(await f.text()));
    if(!d)throw 0;
    if(!confirm(`El respaldo tiene ${d.exp.length} gastos y ${d.cats.length} categorías. Reemplazará los datos actuales. ¿Continuar?`))return;
    S=d;save();theme();catOptions();catRows();$('#sBudget').value=S.budget||'';$('#sCur').value=S.cur;render();toast('Respaldo importado');
  }catch{toast('El archivo no es un respaldo válido')}
};

/* ---- Inicio ---- */
theme();catOptions();render();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',theme);
navigator.storage?.persist?.();
if('serviceWorker' in navigator&&location.protocol!=='file:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
