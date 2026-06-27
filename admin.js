// ─────────────────────────────────────────────────────────────────────────────
// admin.js — Admin panel, users, devices, settings management
// ─────────────────────────────────────────────────────────────────────────────

function openAdmin(){document.getElementById('admin-panel').classList.add('show');renderAdminAll();}
function closeAdmin(){document.getElementById('admin-panel').classList.remove('show');}

function showAdminPage(page){
  document.querySelectorAll('.admin-page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.admin-nav-link').forEach(n=>n.classList.remove('active'));
  const pg=document.getElementById('admin-page-'+page);if(pg)pg.classList.add('active');
  const nav=document.getElementById('anav-'+page);if(nav)nav.classList.add('active');
  if(page==='barbers-mgmt')  renderBarberAdmin();
  if(page==='services-mgmt') renderServicesAdmin();
  if(page==='users-mgmt')    renderUsers();
  if(page==='devices-mgmt')  renderDevicesAdmin();
  if(page==='tx-mgmt')       renderAdminTxList();
  if(page==='settings-mgmt') renderSettingsAdmin();
}

function renderAdminAll(){renderBarberAdmin();renderUsers();renderDevicesAdmin();renderAdminTxList();renderSettingsAdmin();renderServicesAdmin();}

// ── Users ─────────────────────────────────────────────────────────────────────
function renderUsers(){
  const tbody=document.getElementById('users-tbody');if(!tbody)return;
  const all=[...Object.entries(BUILTIN_USERS).map(([u,v])=>({username:u,...v,builtin:true})),...userList.filter(u=>!BUILTIN_USERS[u.username])];
  tbody.innerHTML=all.map((u,i)=>`<tr>
    <td style="font-weight:500">${u.username}${u.builtin?'<span style="font-size:8px;color:var(--t3);margin-left:5px">built-in</span>':''}</td>
    <td><span class="pill ${u.role==='Admin'?'pill-admin':'pill-cashier'}">${u.role}</span></td>
    <td>${u.builtin?'<span style="color:var(--t3);font-size:10px">Cannot remove</span>':`<button class="abtn abtn-red" onclick="removeUser('${u.username}')">Remove</button>`}</td>
  </tr>`).join('');
}

function addUser(){
  const u=document.getElementById('uf-user').value.trim().toLowerCase();
  const p=document.getElementById('uf-pass').value,r=document.getElementById('uf-role').value;
  if(!u||!p){toast('Enter username and password','err');return;}
  if(userList.find(x=>x.username===u)||BUILTIN_USERS[u]){toast('Username exists','err');return;}
  userList.push({username:u,password:p,role:r});saveUsers();renderUsers();
  document.getElementById('uf-user').value='';document.getElementById('uf-pass').value='';
  toast('User added: '+u,'ok');
}

function removeUser(u){
  if(!confirm('Remove user "'+u+'"?'))return;
  userList=userList.filter(x=>x.username!==u);saveUsers();renderUsers();toast('User removed','ok');
}

// ── Devices ───────────────────────────────────────────────────────────────────
function updateDeviceBar(){
  const printerConnected=settings.printerName&&settings.printerName.trim().length>0;
  const printerDot=document.getElementById('dev-printer-dot');
  const printerLbl=document.getElementById('dev-printer-lbl');
  if(printerDot)printerDot.className='dev-dot '+(printerConnected?'dev-connected':'dev-disconnected');
  if(printerLbl)printerLbl.textContent='Printer: '+(printerConnected?settings.printerName+' ('+(settings.printerWidth||80)+'mm)':'Not connected');
  const chip=document.getElementById('print-mode-chip');
  const modeLabels={'none':'No Print','receipt':'Client Receipt','barber':'Barber Copy','both':'Both Receipts'};
  chip.textContent='Print: '+(modeLabels[printMode]||printMode)+(printerConnected?'':' (default printer)');
  chip.className='print-mode-chip'+(printMode!=='none'?' active-print':'');
  const tLbl=document.getElementById('dev-terminals-lbl');if(tLbl)tLbl.textContent='1';
  const smsConfigured=!!(settings.semaphoreKey&&settings.semaphoreKey.trim().length>0);
  const smsDot=document.getElementById('dev-sms-dot');
  const smsLbl=document.getElementById('dev-sms-lbl');
  if(smsDot)smsDot.style.background=smsConfigured?'var(--green2)':'var(--t3)';
  if(smsLbl)smsLbl.textContent='SMS: '+(smsConfigured?'Configured':'Not configured');
}

function renderDevicesAdmin(){
  const grid=document.getElementById('admin-devices-grid');if(!grid)return;
  const printerConnected=settings.printerName&&settings.printerName.trim().length>0;
  const smsConfigured=!!(settings.semaphoreKey&&settings.semaphoreKey.trim().length>0);
  const devices=[
    {icon:'🖨',name:'Receipt Printer',connected:printerConnected,detail:printerConnected?(settings.printerName+' · '+(settings.printerWidth||80)+'mm'):'No printer configured'},
    {icon:'💰',name:'Cash Drawer',connected:false,detail:'Connected via printer RJ11 port'},
    {icon:'📺',name:'Queue Monitor',connected:false,detail:'Open in browser at /queue'},
    {icon:'📱',name:'SMS (Semaphore)',connected:smsConfigured,detail:smsConfigured?'Sender: '+(settings.smsSenderName||'SLICKDAPPER'):'No API key configured'},
    {icon:'🖥',name:'This Terminal',connected:true,detail:'Cashier POS terminal'},
    {icon:'🌐',name:'Network',connected:true,detail:'LAN — 192.168.x.x:3000'},
  ];
  grid.innerHTML=devices.map(d=>`<div class="device-card">
    <div class="dc-icon">${d.icon}</div>
    <div class="dc-name">${d.name}</div>
    <div class="dc-status"><div class="dc-dot ${d.connected?'dc-connected':'dc-disconnected'}"></div><span style="color:${d.connected?'var(--green2)':'var(--t3)'}">${d.connected?'Connected':'Not connected'}</span></div>
    <div class="dc-detail">${d.detail}</div>
  </div>`).join('');
  const pni=document.getElementById('printer-name-input');if(pni&&settings.printerName)pni.value=settings.printerName;
  const pwi=document.getElementById('printer-width');if(pwi&&settings.printerWidth)pwi.value=settings.printerWidth;
}

function savePrinterSettings(){
  settings.printerName=document.getElementById('printer-name-input').value.trim();
  settings.printerWidth=document.getElementById('printer-width').value;
  localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));
  updateDeviceBar();renderDevicesAdmin();toast('Printer settings saved','ok');
}

function testPrinter(){toast('Test print sent (check your printer)','info');}

// ── Transactions Admin ────────────────────────────────────────────────────────
function setAdminTxSort(field){
  if(adminTxSortField===field){adminTxSortDir=adminTxSortDir==='asc'?'desc':'asc';}
  else{adminTxSortField=field;adminTxSortDir=(field==='date'||field==='total')?'desc':'asc';}
  renderAdminTxList();
}

function updateAdminTxSortHeaderUI(){
  ['date','or','barber','client','total','payment'].forEach(f=>{
    const arrow=document.getElementById('asa-'+f);if(!arrow)return;
    const th=arrow.closest('th');
    if(f===adminTxSortField){arrow.textContent=adminTxSortDir==='asc'?'▲':'▼';if(th)th.classList.add('sorted');}
    else{arrow.textContent='';if(th)th.classList.remove('sorted');}
  });
}

function renderAdminTxList(){
  const tbody=document.getElementById('admin-tx-tbody');if(!tbody)return;
  if(!txLog.length){tbody.innerHTML='<tr><td colspan="7"><div class="no-data">No transactions.</div></td></tr>';return;}
  const getters={date:tx=>new Date(tx.timestamp).getTime(),or:tx=>(tx.orNumber||''),barber:tx=>(tx.barber||'').toLowerCase(),client:tx=>(tx.client||'').toLowerCase(),total:tx=>tx.total||0,payment:tx=>(tx.payment||'').toLowerCase()};
  const getter=getters[adminTxSortField]||getters.date;
  const dirMul=adminTxSortDir==='asc'?1:-1;
  const recent=[...txLog].sort((a,b)=>{const va=getter(a),vb=getter(b);if(va<vb)return -1*dirMul;if(va>vb)return 1*dirMul;return 0;}).slice(0,100);
  updateAdminTxSortHeaderUI();
  tbody.innerHTML=recent.map(tx=>`<tr>
    <td style="font-size:10px;color:var(--t3)">${fmtDate(tx.timestamp)}</td>
    <td style="font-family:'DM Mono',monospace;font-size:10px;color:var(--t3)">${tx.orNumber||'—'}</td>
    <td style="color:var(--gold);font-weight:600">${tx.barber}</td>
    <td style="color:var(--text)">${tx.client}</td>
    <td style="color:var(--green2);font-weight:700">${peso(tx.total)}</td>
    <td><span class="pay-badge b-${tx.payment?.toLowerCase()}">${tx.payment}</span></td>
    <td><button class="abtn abtn-red" style="font-size:9px;padding:3px 8px" onclick="deleteTx(${tx.id})">Delete</button></td>
  </tr>`).join('');
}

// ── Settings Admin ────────────────────────────────────────────────────────────
function renderSettingsAdmin(){
  const sl=document.getElementById('setting-floor');
  if(sl){sl.innerHTML='';for(let v=500;v<=1000;v+=50){const o=document.createElement('option');o.value=v;o.textContent='₱'+v;if(v===(settings.dailyFloor||650))o.selected=true;sl.appendChild(o);}}
  if(settings.shopName)    document.getElementById('setting-shopname').value  =settings.shopName;
  if(settings.address)     document.getElementById('setting-address').value   =settings.address;
  if(settings.tin)         document.getElementById('setting-tin').value        =settings.tin;
  if(settings.dti)         document.getElementById('setting-dti').value        =settings.dti;
  const scEl=document.getElementById('setting-commission');if(scEl)scEl.value=settings.commissionRate||0.40;
  const skEl=document.getElementById('setting-semaphore-key');if(skEl)skEl.value=settings.semaphoreKey||'';
  const snEl=document.getElementById('setting-sms-sender');if(snEl)snEl.value=settings.smsSenderName||'SLICKDAPPER';
  const gfEl=document.getElementById('setting-gform-url');if(gfEl)gfEl.value=settings.gformUrl||'';
  const gsEl=document.getElementById('setting-gsheet-csv');if(gsEl)gsEl.value=settings.gsheetCsvUrl||'';
  const syncStatusEl=document.getElementById('attendance-sync-status');
  if(syncStatusEl)syncStatusEl.textContent=settings.attendanceLastSync?('Last synced: '+fmtDT(settings.attendanceLastSync)):'Not synced yet.';
  renderAttendanceQRs();
  // Barber phone list in SMS section
  const phoneDiv=document.getElementById('sms-barber-phones');
  if(phoneDiv){
    phoneDiv.innerHTML=Object.entries(barberData).map(([name,bd])=>`
      <div style="display:flex;align-items:center;gap:10px;padding:5px 0;border-bottom:1px solid var(--b1);font-size:11px">
        <div style="font-weight:600;color:var(--gold);min-width:80px">${name}</div>
        <input type="text" value="${bd.phone||''}" placeholder="e.g. +639xx-xxx-xxxx"
          style="background:var(--s2);border:1px solid var(--b2);color:var(--text);padding:5px 9px;border-radius:var(--rss);font-size:11px;font-family:'DM Sans',sans-serif;outline:none;flex:1"
          onchange="updateBarberPhone('${name}',this.value)">
        <button class="abtn abtn-blue" style="font-size:9px;padding:3px 9px" onclick="testSMSToBarber('${name}')">Test SMS</button>
      </div>`).join('');
  }
}

function saveSettings(){
  settings.shopName       = document.getElementById('setting-shopname')?.value   || settings.shopName;
  settings.address        = document.getElementById('setting-address')?.value    || '';
  settings.tin            = document.getElementById('setting-tin')?.value         || '';
  settings.dti            = document.getElementById('setting-dti')?.value         || '';
  settings.commissionRate = parseFloat(document.getElementById('setting-commission')?.value||0.40);
  settings.dailyFloor     = parseInt(document.getElementById('setting-floor')?.value||650);
  settings.afterHoursRate = parseFloat(document.getElementById('setting-ahrate')?.value||0.50);
  const skEl=document.getElementById('setting-semaphore-key');if(skEl&&skEl.value.trim())settings.semaphoreKey=skEl.value.trim();
  const snEl=document.getElementById('setting-sms-sender');if(snEl)settings.smsSenderName=snEl.value.trim()||'SLICKDAPPER';
  const gfEl=document.getElementById('setting-gform-url');if(gfEl)settings.gformUrl=gfEl.value.trim();
  const gsEl=document.getElementById('setting-gsheet-csv');if(gsEl)settings.gsheetCsvUrl=gsEl.value.trim();
  localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));
  toast('Settings saved','ok');updateDeviceBar();renderDevicesAdmin();renderAttendanceQRs();
}
