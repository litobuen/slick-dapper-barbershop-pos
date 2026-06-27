// ─────────────────────────────────────────────────────────────────────────────
// helpers.js — Utility / formatting functions
// ─────────────────────────────────────────────────────────────────────────────

function getPrice(item){return Number(item.price!=null?item.price:(item.p!=null?item.p:0));}
function peso(n){return '₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:0,maximumFractionDigits:0});}
function pLabel(item){const pr=getPrice(item);return peso(pr)+(item.plus?'+':'');}
function fmtDate(iso){try{return new Date(iso).toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'});}catch(e){return iso||'';}}
function fmtDT(iso){try{const d=new Date(iso);return fmtDate(iso)+' '+d.toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'});}catch(e){return iso||'';}}
function initials(n){return(n||'?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);}
function nextOR(){return 'OR-'+(++orCounter).toString().padStart(5,'0');}
function nextQ(){return++queueCounter;}
function groupCart(arr){const g={};arr.forEach((item,idx)=>{if(!g[item.cat])g[item.cat]=[];g[item.cat].push({...item,idx});});return g;}
function csvEsc(v){return '"'+String(v||'').replace(/"/g,'""')+'"';}
function toast(msg,type){const el=document.getElementById('toast');el.textContent=msg;el.className='toast '+type+' show';clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),3500);}

function fmtHrsMin(startDate,endDate){
  let ms=endDate-startDate; if(ms<0) ms=0;
  const totalMin=Math.round(ms/60000);
  const h=Math.floor(totalMin/60), m=totalMin%60;
  return h+'h '+(m<10?'0':'')+m+'m';
}

function fmtFullTimestamp(d){
  if(!(d instanceof Date)) d=new Date(d);
  if(isNaN(d)) return '';
  const datePart=d.toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const timePart=d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
  return datePart+' at '+timePart;
}

function parseSheetTimestamp(raw){
  if(!raw) return new Date(NaN);
  const cleaned = String(raw).replace(/\s+at\s+/i, ' ');
  let d = new Date(cleaned);
  if(!isNaN(d)) return d;
  d = new Date(raw);
  return d;
}

function dlCSV(fn,rows){
  const csv=rows.map(r=>r.map(csvEsc).join(',')).join('\n');
  const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=fn;
  document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(a.href);
  toast('Downloaded','ok');
}

function parseAttendanceCSVLine(line){
  const r=[];let cur='',inQ=false;
  for(let i=0;i<line.length;i++){
    if(line[i]==='"'){ if(inQ&&line[i+1]==='"'){cur+='"';i++;} else inQ=!inQ; }
    else if(line[i]===','&&!inQ){ r.push(cur); cur=''; }
    else cur+=line[i];
  }
  r.push(cur); return r;
}

function toLocalDatetimeInputValue(d){
  if(!(d instanceof Date)) d=new Date(d);
  if(isNaN(d)) return '';
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes());
}
