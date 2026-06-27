// ─────────────────────────────────────────────────────────────────────────────
// attendance.js — Attendance log, manual edit/add/delete, Google Sheet sync, QR codes
// ─────────────────────────────────────────────────────────────────────────────

function getAllAttendanceEntries(){
  const rows=[];
  Object.entries(barberData).forEach(([name,bd])=>{
    (bd.timeLogs||[]).forEach((l,idx)=>{
      rows.push({...l,barber:name,_idx:idx,_sortKey:l.inISO?new Date(l.inISO).getTime():0});
    });
  });
  rows.sort((a,b)=>b._sortKey-a._sortKey);
  return rows;
}

function populateAttendanceBarberFilter(){
  const sel=document.getElementById('att-filter-barber');if(!sel)return;
  const cur=sel.value;
  sel.innerHTML='<option value="">All Barbers</option>'+Object.keys(barberData).map(n=>`<option value="${n}">${n}</option>`).join('');
  if(cur)sel.value=cur;
}

function renderAttendanceLog(){
  const tbody=document.getElementById('att-tbody');if(!tbody)return;
  populateAttendanceBarberFilter();
  const barberF=document.getElementById('att-filter-barber')?.value||'';
  const fromF=document.getElementById('att-filter-from')?.value||'';
  const toF=document.getElementById('att-filter-to')?.value||'';
  const statusF=document.getElementById('att-filter-status')?.value||'';

  let rows=getAllAttendanceEntries();
  if(barberF)rows=rows.filter(r=>r.barber===barberF);
  if(fromF){const f=new Date(fromF);f.setHours(0,0,0,0);rows=rows.filter(r=>r.inISO&&new Date(r.inISO)>=f);}
  if(toF){const t=new Date(toF);t.setHours(23,59,59,999);rows=rows.filter(r=>r.inISO&&new Date(r.inISO)<=t);}
  if(statusF)rows=rows.filter(r=>(r.attStatus||(r.late?'late':'ontime'))===statusF);

  const totalShifts=rows.length;
  const lateCount=rows.filter(r=>(r.attStatus||(r.late?'late':'ontime'))==='late').length;
  const undertimeCount=rows.filter(r=>r.attStatus==='undertime').length;
  const ontimeCount=totalShifts-lateCount-undertimeCount;
  const totalMinutes=rows.reduce((a,r)=>{
    if(!r.inISO)return a;
    const start=new Date(r.inISO),end=r.outISO?new Date(r.outISO):new Date();
    return a+Math.max(0,Math.round((end-start)/60000));
  },0);
  const totalHrsLbl=Math.floor(totalMinutes/60)+'h '+(totalMinutes%60<10?'0':'')+(totalMinutes%60)+'m';

  const cardsEl=document.getElementById('att-cards');
  if(cardsEl)cardsEl.innerHTML=`
    <div class="s-card"><div class="s-val">${totalShifts}</div><div class="s-lbl">Total Shifts</div></div>
    <div class="s-card green"><div class="s-val">${ontimeCount}</div><div class="s-lbl">On Time</div></div>
    <div class="s-card"><div class="s-val" style="color:var(--red)">${lateCount}</div><div class="s-lbl">Late</div></div>
    <div class="s-card orange"><div class="s-val">${undertimeCount}</div><div class="s-lbl">Undertime</div></div>
    <div class="s-card blue"><div class="s-val">${totalHrsLbl}</div><div class="s-lbl">Total Hours Logged</div></div>`;

  const syncMiniEl=document.getElementById('att-sync-status-mini');
  if(syncMiniEl)syncMiniEl.textContent=settings.attendanceLastSync?('Last synced: '+fmtDT(settings.attendanceLastSync)):'Not synced yet';

  if(!rows.length){tbody.innerHTML='<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--t3)">No attendance records found. Use "Sync from Sheet" to pull entries from your Google Form responses, or activate/deactivate a barber to log a manual shift.</td></tr>';return;}

  tbody.innerHTML=rows.map(r=>{
    const status=r.attStatus||(r.late?'late':'ontime');
    const sourceLabel=r.source==='gform'?'📱 Google Form':r.source==='manual'?'✋ Manual':r.source==='edited'?'✎ Edited':'—';
    return `<tr>
      <td style="font-weight:700;color:var(--gold)">${r.barber}</td>
      <td>${r.date||''}</td>
      <td style="font-size:11px">${r.in||''}</td>
      <td style="font-size:11px">${r.out||'<span style="color:var(--orange)">— still clocked in —</span>'}</td>
      <td style="color:var(--blue);font-weight:600">${r.hrs||''}</td>
      <td><select class="tl-status-sel tl-status-${status}" onchange="setTimeLogStatus('${r.barber}',${r._idx},this.value)">
        <option value="ontime" ${status==='ontime'?'selected':''}>On time</option>
        <option value="late" ${status==='late'?'selected':''}>Late</option>
        <option value="undertime" ${status==='undertime'?'selected':''}>Undertime</option>
      </select></td>
      <td style="font-size:10px;color:var(--t3)">${sourceLabel}
        <div style="display:flex;gap:4px;margin-top:4px">
          <button class="abtn abtn-blue" style="font-size:8px;padding:2px 7px" onclick="openEditAttendance('${r.barber}',${r._idx})">Edit</button>
          <button class="abtn abtn-red" style="font-size:8px;padding:2px 7px" onclick="deleteAttendanceEntry('${r.barber}',${r._idx})">Delete</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

// ── Manual Edit / Add / Delete ────────────────────────────────────────────────
function toggleAttEditStillIn(){
  const stillIn=document.getElementById('att-edit-still-in').checked;
  document.getElementById('att-edit-out-wrap').style.display=stillIn?'none':'';
}

function openEditAttendance(barberName,idx){
  const sel=document.getElementById('att-edit-barber');
  sel.innerHTML='<option value="">Select…</option>'+Object.keys(barberData).map(n=>`<option value="${n}">${n}</option>`).join('');
  const titleEl=document.getElementById('att-edit-title');
  const stillInBox=document.getElementById('att-edit-still-in');
  if(barberName!==undefined&&idx!==undefined){
    attEditTarget={barber:barberName,idx};
    const entry=barberData[barberName]?.timeLogs?.[idx];
    if(!entry){toast('Entry not found','err');return;}
    titleEl.childNodes[0].textContent='✎ Edit Attendance Entry ';
    sel.value=barberName;sel.disabled=true;
    document.getElementById('att-edit-in').value=entry.inISO?toLocalDatetimeInputValue(entry.inISO):'';
    if(entry.outISO){stillInBox.checked=false;document.getElementById('att-edit-out').value=toLocalDatetimeInputValue(entry.outISO);}
    else{stillInBox.checked=true;document.getElementById('att-edit-out').value='';}
    document.getElementById('att-edit-status').value=entry.attStatus||(entry.late?'late':'ontime');
  }else{
    attEditTarget=null;
    titleEl.childNodes[0].textContent='➕ Add Manual Attendance Entry ';
    sel.disabled=false;
    const now=new Date();
    document.getElementById('att-edit-in').value=toLocalDatetimeInputValue(now);
    document.getElementById('att-edit-out').value='';
    stillInBox.checked=false;
    document.getElementById('att-edit-status').value='ontime';
  }
  toggleAttEditStillIn();
  document.getElementById('att-edit-modal').classList.add('show');
}

function closeEditAttendance(){
  document.getElementById('att-edit-modal').classList.remove('show');
  document.getElementById('att-edit-barber').disabled=false;
  attEditTarget=null;
}

function saveEditAttendance(){
  const barberName=document.getElementById('att-edit-barber').value;
  const inVal=document.getElementById('att-edit-in').value;
  const stillIn=document.getElementById('att-edit-still-in').checked;
  const outVal=document.getElementById('att-edit-out').value;
  const status=document.getElementById('att-edit-status').value;
  if(!barberName){toast('Select a barber','err');return;}
  if(!inVal){toast('Enter a Time In','err');return;}
  const inD=new Date(inVal);
  if(isNaN(inD)){toast('Invalid Time In','err');return;}
  let outD=null;
  if(!stillIn){
    if(!outVal){toast('Enter a Time Out, or check "Still clocked in"','err');return;}
    outD=new Date(outVal);
    if(isNaN(outD)){toast('Invalid Time Out','err');return;}
    if(outD<inD){toast('Time Out must be after Time In','err');return;}
  }
  const bd=barberData[barberName];if(!bd){toast('Barber not found','err');return;}
  if(!bd.timeLogs)bd.timeLogs=[];
  const entry={
    date:inD.toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}),
    inISO:inD.toISOString(),outISO:outD?outD.toISOString():null,
    in:fmtFullTimestamp(inD),out:outD?fmtFullTimestamp(outD):'',
    hrs:outD?fmtHrsMin(inD,outD):fmtHrsMin(inD,new Date())+' (running)',
    attStatus:status,late:status==='late',source:'edited'
  };
  if(attEditTarget){bd.timeLogs[attEditTarget.idx]=entry;}
  else{bd.timeLogs.push(entry);}
  saveBarbers();closeEditAttendance();
  renderAttendanceLog();renderBarberView(filterByPeriod(txLog));
  toast('Attendance entry saved','ok');
}

function deleteAttendanceEntry(barberName,idx){
  if(!confirm('Delete this attendance entry? This cannot be undone.'))return;
  const bd=barberData[barberName];
  if(!bd||!bd.timeLogs||!bd.timeLogs[idx])return;
  bd.timeLogs.splice(idx,1);
  saveBarbers();renderAttendanceLog();renderBarberView(filterByPeriod(txLog));
  toast('Attendance entry deleted','ok');
}

function exportAttendanceCSV(){
  const rows=getAllAttendanceEntries();
  if(!rows.length){toast('No attendance data','err');return;}
  const data=[['Barber','Date','Time In','Time Out','Hours Logged','Status','Source'],
    ...rows.map(r=>{
      const status=r.attStatus||(r.late?'late':'ontime');
      return[r.barber,r.date||'',r.in||'',r.out||'(still clocked in)',r.hrs||'',status==='ontime'?'On time':status==='late'?'Late':'Undertime',r.source||''];
    })];
  dlCSV('SlickDapper_Attendance_'+new Date().toISOString().slice(0,10)+'.csv',data);
}

// ── Google Sheet Sync ─────────────────────────────────────────────────────────
async function syncAttendanceFromSheet(){
  const inputEl=document.getElementById('setting-gsheet-csv');
  const url=((inputEl&&inputEl.value.trim())||settings.gsheetCsvUrl||'').trim();
  const statusEl=document.getElementById('attendance-sync-status');
  const statusMiniEl=document.getElementById('att-sync-status-mini');
  if(!url){toast('No Sheet URL configured — paste it in Settings → Attendance','err');return;}
  if(statusEl)statusEl.textContent='Syncing…';
  if(statusMiniEl)statusMiniEl.textContent='Syncing…';
  try{
    const res=await fetch(url,{cache:'no-store'});
    if(!res.ok)throw new Error('Sheet responded with HTTP '+res.status+' — check the sheet is shared as "Anyone with the link can view"');
    const text=await res.text();
    if(text.trim().startsWith('<'))throw new Error('Got an HTML page instead of CSV — check sharing permissions');
    const lines=text.split('\n').map(l=>l.replace(/\r$/,'')).filter(l=>l.trim().length>0);
    if(lines.length<2){toast('Sheet appears empty','err');return;}
    const headers=parseAttendanceCSVLine(lines[0]).map(h=>h.trim().toLowerCase());
    const tsIdx=headers.findIndex(h=>h.includes('timestamp'));
    const nameIdx=headers.findIndex(h=>h.includes('barber')||h.includes('name'));
    const actionIdx=headers.findIndex(h=>h.includes('action')||h.includes('type'));
    if(tsIdx<0||nameIdx<0||actionIdx<0){
      const msg='Columns found: ['+headers.join(', ')+'] — need columns containing "Timestamp", "Barber/Name", and "Action/Type"';
      toast(msg,'err');if(statusEl)statusEl.textContent=msg;return;
    }
    const events={};
    for(let i=1;i<lines.length;i++){
      const vals=parseAttendanceCSVLine(lines[i]);
      const rawName=vals[nameIdx]||'',rawTs=vals[tsIdx]||'',rawAction=(vals[actionIdx]||'').trim().toLowerCase();
      const barberKey=findBarberByAlias(rawName);
      if(!barberKey)continue;
      const ts=parseSheetTimestamp(rawTs);
      if(isNaN(ts))continue;
      const isIn=rawAction.includes('in'),isOut=rawAction.includes('out');
      if(!isIn&&!isOut)continue;
      if(!events[barberKey])events[barberKey]=[];
      events[barberKey].push({ts,type:isIn?'in':'out'});
    }
    let totalShifts=0;
    Object.entries(events).forEach(([barberKey,evts])=>{
      evts.sort((a,b)=>a.ts-b.ts);
      const bd=barberData[barberKey];if(!bd.timeLogs)bd.timeLogs=[];
      bd.timeLogs=bd.timeLogs.filter(l=>l.source!=='gform');
      let pendingIn=null;
      evts.forEach(ev=>{
        if(ev.type==='in'){pendingIn=ev.ts;}
        else if(ev.type==='out'&&pendingIn){
          let late=false;
          if(bd.shiftStart!=null){const sm=bd.shiftStart*60,nm=pendingIn.getHours()*60+pendingIn.getMinutes();late=nm>sm+5;}
          bd.timeLogs.push({date:pendingIn.toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}),inISO:pendingIn.toISOString(),outISO:ev.ts.toISOString(),in:fmtFullTimestamp(pendingIn),out:fmtFullTimestamp(ev.ts),hrs:fmtHrsMin(pendingIn,ev.ts),late,source:'gform'});
          totalShifts++;pendingIn=null;
        }
      });
      const lastEvt=evts[evts.length-1];
      if(lastEvt){
        if(lastEvt.type==='in'&&pendingIn){
          if((bd.status||'inactive')==='inactive'){bd.status='available';bd.loginTime=pendingIn.toISOString();bd.logoutTime=null;let late=false;if(bd.shiftStart!=null){const sm=bd.shiftStart*60,nm=pendingIn.getHours()*60+pendingIn.getMinutes();late=nm>sm+5;}bd.todayLate=late;}
          let openLate=false;if(bd.shiftStart!=null){const sm=bd.shiftStart*60,nm=pendingIn.getHours()*60+pendingIn.getMinutes();openLate=nm>sm+5;}
          bd.timeLogs.push({date:pendingIn.toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'}),inISO:pendingIn.toISOString(),outISO:null,in:fmtFullTimestamp(pendingIn),out:'— still clocked in —',hrs:fmtHrsMin(pendingIn,new Date())+' (running)',late:openLate,source:'gform',open:true});
        }else if(lastEvt.type==='out'){if((bd.status||'inactive')!=='inactive'){bd.status='inactive';bd.logoutTime=lastEvt.ts.toISOString();}}
      }
    });
    saveBarbers();buildBarberDropdown();updateDeviceBar();updateQueueMonitor();renderBarberStatusBar();
    settings.gsheetCsvUrl=url;settings.attendanceLastSync=new Date().toISOString();
    localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));
    if(statusEl)statusEl.textContent='Last synced: '+fmtDT(settings.attendanceLastSync)+' · '+totalShifts+' shift(s) imported.';
    toast('Attendance synced — '+totalShifts+' shift(s) imported','ok');
    if(document.getElementById('db-panel').classList.contains('show'))renderBarberView(filterByPeriod(txLog));
    renderAttendanceLog();renderHomeDashboard();
  }catch(e){
    const isCors=e.message&&(e.message.includes('Failed to fetch')||e.message.includes('NetworkError'));
    const friendly=isCors?'Could not reach the Sheet — check it\'s shared as "Anyone with the link can view"':e.message;
    toast('Sync failed: '+friendly,'err');
    if(statusEl)statusEl.textContent='Sync failed: '+friendly;
    if(statusMiniEl)statusMiniEl.textContent='Sync failed: '+friendly;
  }
}

// ── QR Codes ──────────────────────────────────────────────────────────────────
function buildPrefilledFormUrl(baseUrl,barberName){
  if(!baseUrl)return '';
  try{
    const url=new URL(baseUrl);
    if(!/entry\.\d+/.test(url.search))url.searchParams.set('usp','pp_url');
    return url.toString();
  }catch(e){return baseUrl;}
}

function renderAttendanceQRs(){
  const area=document.getElementById('attendance-barber-qrs');if(!area)return;
  const baseUrl=(settings.gformUrl||'').trim();
  if(!baseUrl){area.innerHTML='<div style="color:var(--t3);font-size:11px;padding:6px 0">Paste your Google Form URL above and save to generate QR codes for each barber.</div>';return;}
  area.innerHTML=Object.keys(barberData).map(name=>`
    <div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid var(--b1)">
      <div id="qr-${name}" style="background:#fff;padding:6px;border-radius:6px;flex-shrink:0"></div>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;color:var(--gold);font-size:12px">${name}</div>
        <div style="font-size:9px;color:var(--t3);margin-top:2px">Matches sheet names: ${(barberData[name].aliases||[name]).join(', ')}</div>
        <div style="display:flex;gap:6px;margin-top:6px">
          <button class="abtn abtn-blue" style="font-size:9px;padding:3px 9px" onclick="window.open(document.getElementById('qr-link-${name}').value,'_blank')">Open Form</button>
          <button class="abtn abtn-ghost" style="font-size:9px;padding:3px 9px" onclick="downloadQR('${name}')">↓ Download QR</button>
        </div>
        <input type="hidden" id="qr-link-${name}" value="${buildPrefilledFormUrl(baseUrl,name)}">
      </div>
    </div>`).join('');
  Object.keys(barberData).forEach(name=>{
    const el=document.getElementById('qr-'+name);
    if(el&&window.QRCode){el.innerHTML='';new QRCode(el,{text:buildPrefilledFormUrl(baseUrl,name),width:100,height:100,colorDark:'#000000',colorLight:'#ffffff'});}
  });
}

function downloadQR(name){
  const el=document.getElementById('qr-'+name);if(!el)return;
  const img=el.querySelector('img'),canvas=el.querySelector('canvas');
  const dataUrl=img?img.src:(canvas?canvas.toDataURL('image/png'):null);
  if(!dataUrl){toast('QR not ready yet','err');return;}
  const a=document.createElement('a');a.href=dataUrl;a.download='SlickDapper_QR_'+name+'.png';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
}
