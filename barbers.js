// ─────────────────────────────────────────────────────────────────────────────
// barbers.js — Barber status, dropdown, pay calculation, admin management
// ─────────────────────────────────────────────────────────────────────────────

function isAfterHours(name){const bd=barberData[name];if(!bd||bd.shiftEnd==null)return false;return new Date().getHours()>=bd.shiftEnd;}
function getCommRate(name){
  const bd=barberData[name];
  if(isAfterHours(name)) return (settings.afterHoursRate||0.50);
  return (bd?.commRate||settings.commissionRate||0.40)/100;
}
function getBarberStatusClass(status){return{available:'dot-avail',engaged:'dot-engaged',break:'dot-break',inactive:'dot-inactive',late:'dot-late'}[status]||'dot-inactive';}
function getBarberBadgeClass(status){return{available:'sb-avail',engaged:'sb-engaged',break:'sb-break',inactive:'sb-inactive'}[status]||'sb-inactive';}
function getBarberStatusLabel(name){
  const bd=barberData[name];if(!bd)return 'Inactive';
  const s=bd.status||'inactive';
  if(s==='inactive') return 'Inactive';
  if(s==='break') return 'On Break';
  if(s==='engaged') return 'Engaged';
  if(s==='available') return bd.todayLate?'Available (Late)':isAfterHours(name)?'Available (After-hours)':'Available';
  return 'Inactive';
}

function setBarberStatus(name,status){
  if(!barberData[name]) return;
  const prev=barberData[name].status||'inactive';
  barberData[name].status=status;
  const now=new Date();
  if(status==='available'&&prev==='inactive'){
    barberData[name].loginTime=now.toISOString();
    barberData[name].logoutTime=null;
    const bd=barberData[name];
    let late=false;
    if(bd.shiftStart!=null){const sm=bd.shiftStart*60,nm=now.getHours()*60+now.getMinutes();late=nm>sm+5;}
    bd.todayLate=late;
  }
  if(status==='inactive'&&prev!=='inactive'){
    const bd=barberData[name];
    const li=bd.loginTime;
    bd.logoutTime=now.toISOString();
    if(li){
      const inD=new Date(li);
      bd.timeLogs.push({
        date:now.toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}),
        inISO:inD.toISOString(),outISO:now.toISOString(),
        in:fmtFullTimestamp(inD),out:fmtFullTimestamp(now),
        hrs:fmtHrsMin(inD,now),late:bd.todayLate,source:'manual'
      });
    }
  }
  saveBarbers();buildBarberDropdown();
  if(document.getElementById('db-panel').classList.contains('show')) renderBarberView(filterByPeriod(txLog));
  updateDeviceBar();updateQueueMonitor();renderBarberStatusBar();
}

function buildBarberDropdown(){
  const sel=document.getElementById('sel-barber');if(!sel)return;
  const cur=sel.value;
  sel.innerHTML='<option value="">Select barber…</option>';
  Object.keys(barberData).forEach(name=>{
    const bd=barberData[name],st=bd.status||'inactive';
    const statusIcon={available:'●',engaged:'◉',break:'◎',inactive:'○'}[st]||'○';
    const o=document.createElement('option');
    o.value=name;o.textContent=`${statusIcon} ${name} — ${getBarberStatusLabel(name)}`;
    if(st==='inactive') o.style.color='#5a5248';
    sel.appendChild(o);
  });
  if(cur) sel.value=cur;
  onBarberChange();
}

function onBarberChange(){
  const v=document.getElementById('sel-barber').value;
  const bd=v?barberData[v]:null;
  const active=bd&&(bd.status==='available'||bd.status==='engaged'||bd.status==='break');
  document.getElementById('barber-inactive-warning').classList.toggle('show',!!v&&!active);
  document.getElementById('add-svc-btn').disabled=!active;
  document.getElementById('main-submit-btn').disabled=!active||!cart.length;
  document.getElementById('pill-txt').textContent=v||'';
  document.getElementById('barber-pill').classList.toggle('show',!!v&&active);
  document.getElementById('after-hours-pill').classList.toggle('show',!!v&&isAfterHours(v));
  renderReceipt();
}

function renderBarberStatusBar(){
  const bar=document.getElementById('barber-status-bar');if(!bar)return;
  const names=Object.keys(barberData);
  if(!names.length){bar.innerHTML='<span style="font-size:10px;color:var(--t3)">No barbers added yet.</span>';return;}
  bar.innerHTML=names.map(name=>{
    const bd=barberData[name];const st=bd.status||'inactive';
    const btns=st==='inactive'
      ?`<button class="barber-toggle-btn btn-activate" onclick="setBarberStatus('${name}','available')">Activate</button>`
      :st==='available'
      ?`<button class="barber-toggle-btn btn-break" onclick="setBarberStatus('${name}','break')">Break</button>
        <button class="barber-toggle-btn btn-deactivate" onclick="setBarberStatus('${name}','inactive')">Deactivate</button>`
      :st==='break'
      ?`<button class="barber-toggle-btn btn-resume" onclick="setBarberStatus('${name}','available')">Resume</button>
        <button class="barber-toggle-btn btn-deactivate" onclick="setBarberStatus('${name}','inactive')">Deactivate</button>`
      :st==='engaged'
      ?`<button class="barber-toggle-btn btn-resume" onclick="setBarberStatus('${name}','available')">Free Up</button>`
      :'';
    return `<div class="bsb-card">
      <div class="status-dot ${getBarberStatusClass(st)}"></div>
      <span class="bsb-name">${name}</span>
      <span class="status-badge ${getBarberBadgeClass(st)}">${getBarberStatusLabel(name)}</span>
      ${btns}
    </div>`;
  }).join('');
}

function setTimeLogStatus(name,idx,status){
  const bd=barberData[name];if(!bd||!bd.timeLogs||!bd.timeLogs[idx])return;
  bd.timeLogs[idx].attStatus=status;
  bd.timeLogs[idx].late=(status==='late');
  saveBarbers();
  renderBarberView(filterByPeriod(txLog));
  renderAttendanceLog();
  toast('Marked '+name+' as '+(status==='ontime'?'On time':status==='late'?'Late':'Undertime'),'ok');
}

// ── Barber Pay Calculation ────────────────────────────────────────────────────
function computeBarberPay(name,log){
  const floor=barberData[name]?.dailyFloor||settings.dailyFloor||650;
  const commRate=(barberData[name]?.commRate||40)/100;
  const ahRate=settings.afterHoursRate||0.50;
  const dayMap={};
  log.filter(tx=>tx.barber===name).forEach(tx=>{
    const d=new Date(tx.timestamp).toDateString();
    if(!dayMap[d]) dayMap[d]={dateStr:d,dateISO:new Date(tx.timestamp).toISOString().slice(0,10),revenue:0,rawComm:0,comm40:0,comm50:0,isLate:!!tx.isLate,txs:[]};
    const dd=dayMap[d];
    (tx.cart||[]).forEach(item=>{
      const pr=getPrice(item),rate=tx.commRate||commRate;
      dd.revenue+=pr;const co=Math.round(pr*rate);dd.rawComm+=co;
      if(tx.isAfterHours)dd.comm50+=co;else dd.comm40+=co;
    });
    dd.txs.push(tx);
  });
  const days=Object.values(dayMap).sort((a,b)=>a.dateISO.localeCompare(b.dateISO));
  days.forEach(dd=>{
    const totalRawComm=dd.comm40+dd.comm50;
    if(!dd.isLate&&totalRawComm<floor){dd.floorApplied=true;dd.floorTopUp=floor-totalRawComm;dd.finalPay=floor;}
    else{dd.floorApplied=false;dd.floorTopUp=0;dd.finalPay=totalRawComm;}
  });
  const totalRevenue=days.reduce((a,d)=>a+d.revenue,0);
  const totalComm40=days.reduce((a,d)=>a+d.comm40,0);
  const totalComm50=days.reduce((a,d)=>a+d.comm50,0);
  const totalRawComm=totalComm40+totalComm50;
  const totalPay=days.reduce((a,d)=>a+d.finalPay,0);
  const floorDaysCount=days.filter(d=>d.floorApplied).length;

  function periodPay(periodLog){
    const pm={};
    periodLog.filter(tx=>tx.barber===name).forEach(tx=>{
      const d=new Date(tx.timestamp).toDateString();
      if(!pm[d])pm[d]={rawComm:0,isLate:!!tx.isLate};
      (tx.cart||[]).forEach(item=>{const rate=tx.commRate||commRate;pm[d].rawComm+=Math.round(getPrice(item)*rate);});
    });
    return Object.values(pm).reduce((a,dd)=>a+(!dd.isLate&&dd.rawComm<floor?floor:dd.rawComm),0);
  }
  const now=new Date();
  const startOfWeek=new Date(now);startOfWeek.setDate(now.getDate()-now.getDay());startOfWeek.setHours(0,0,0,0);
  const startOfMonth=new Date(now.getFullYear(),now.getMonth(),1);
  const startOfYear=new Date(now.getFullYear(),0,1);
  const weekPay=periodPay(txLog.filter(tx=>new Date(tx.timestamp)>=startOfWeek));
  const monthPay=periodPay(txLog.filter(tx=>new Date(tx.timestamp)>=startOfMonth));
  const yearPay=periodPay(txLog.filter(tx=>new Date(tx.timestamp)>=startOfYear));
  return{floor,days,revenue:totalRevenue,comm40:totalComm40,comm50:totalComm50,totalComm:totalRawComm,totalPay,floorDaysCount,weekPay,monthPay,yearPay,dayCount:days.length};
}

// ── Barber Admin ──────────────────────────────────────────────────────────────
function buildFloorDropdown(selId,currentVal){
  const sel=document.getElementById(selId);if(!sel)return;
  sel.innerHTML='';
  for(let v=500;v<=1000;v+=50){const o=document.createElement('option');o.value=v;o.textContent='₱'+v;if(v===(parseInt(currentVal)||650))o.selected=true;sel.appendChild(o);}
}

function renderBarberAdmin(){
  buildFloorDropdown('bf-floor',settings.dailyFloor||650);
  const list=document.getElementById('barber-admin-list');if(!list)return;
  list.innerHTML=Object.keys(barberData).length
    ?Object.entries(barberData).map(([name,bd])=>`
      <div style="background:var(--sf);border:1px solid var(--b2);border-radius:var(--rs);margin-bottom:8px;padding:12px 14px;display:flex;align-items:center;gap:12px">
        <div style="width:34px;height:34px;border-radius:50%;background:var(--gdim);border:2px solid var(--gold);display:flex;align-items:center;justify-content:center;font-family:'Playfair Display',serif;font-size:12px;color:var(--gold);font-weight:700;flex-shrink:0">${initials(name)}</div>
        <div style="flex:1">
          <div style="font-size:13px;font-weight:700;color:var(--gold)">${name}</div>
          <div style="font-size:10px;color:var(--t3)">${bd.schedule||'No schedule'} · ${bd.commRate||40}% · Floor: ₱${bd.dailyFloor||650}</div>
          <div style="font-size:10px;color:var(--t3)">${bd.phone||'No phone'}</div>
        </div>
        <div style="display:flex;gap:6px">
          <button class="abtn abtn-gold" onclick="editBarberAdmin('${name}')">Edit</button>
          <button class="abtn abtn-red" onclick="deleteBarber('${name}')">Remove</button>
        </div>
      </div>`).join('')
    :'<div class="no-data">No barbers yet.</div>';
}

function editBarberAdmin(name){
  editingBarberName=name;const bd=barberData[name];
  document.getElementById('bf-name').value=name;
  document.getElementById('bf-phone').value=bd.phone||'';
  document.getElementById('bf-sched').value=bd.schedule||'';
  document.getElementById('bf-start').value=bd.shiftStart!=null?bd.shiftStart:'';
  document.getElementById('bf-end').value=bd.shiftEnd!=null?bd.shiftEnd:'';
  document.getElementById('bf-rate').value=bd.commRate||40;
  buildFloorDropdown('bf-floor',bd.dailyFloor||650);
  document.getElementById('barber-form-title').textContent='✏️ Edit: '+name;
}

function clearBarberForm(){
  editingBarberName=null;
  ['bf-name','bf-phone','bf-sched','bf-start','bf-end'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('bf-rate').value='40';
  document.getElementById('barber-form-title').textContent='➕ Add New Barber';
}

function saveBarber(){
  const name=document.getElementById('bf-name').value.trim();
  const phone=document.getElementById('bf-phone').value.trim();
  const sched=document.getElementById('bf-sched').value.trim();
  const start=document.getElementById('bf-start').value;
  const end=document.getElementById('bf-end').value;
  const rate=parseInt(document.getElementById('bf-rate').value)||40;
  const floor=parseInt(document.getElementById('bf-floor').value)||650;
  if(!name){toast('Enter barber name','err');return;}
  const key=editingBarberName||name;
  if(!barberData[key])barberData[key]={status:'inactive',loginTime:null,logoutTime:null,timeLogs:[],todayLate:false};
  barberData[key].phone=phone;
  barberData[key].schedule=sched;
  barberData[key].shiftStart=start!==''?parseInt(start):null;
  barberData[key].shiftEnd=end!==''?parseInt(end):null;
  barberData[key].commRate=rate;
  barberData[key].dailyFloor=floor;
  saveBarbers();buildBarberDropdown();clearBarberForm();renderBarberAdmin();renderBarberStatusBar();
  toast('Barber saved: '+key,'ok');
}

function deleteBarber(name){
  if(!confirm('Remove barber "'+name+'"? This cannot be undone.'))return;
  delete barberData[name];saveBarbers();buildBarberDropdown();renderBarberAdmin();renderBarberStatusBar();
  toast('Barber removed','ok');
}

function updateBarberPhone(name,phone){
  if(!barberData[name])return;
  barberData[name].phone=phone.trim();
  saveBarbers();toast('Phone updated for '+name,'ok');
}

function findBarberByAlias(rawName){
  const n=(rawName||'').trim().toLowerCase();
  if(!n)return null;
  for(const [key,bd] of Object.entries(barberData)){
    const aliases=(bd.aliases&&bd.aliases.length)?bd.aliases:[key];
    if(aliases.some(a=>a.toLowerCase()===n))return key;
  }
  return null;
}
