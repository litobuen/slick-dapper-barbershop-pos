// ─────────────────────────────────────────────────────────────────────────────
// reports.js — DB panel, all views, dashboard, payslip print, CSV exports
// ─────────────────────────────────────────────────────────────────────────────

function openDB(){
  document.getElementById('db-panel').classList.add('show');
  const tabs=['dashboard','transactions','barbers','attendance','commissions','services'];
  document.querySelectorAll('#db-panel .tab').forEach((t,i)=>t.classList.toggle('active',tabs[i]===activeTab));
  document.querySelectorAll('#db-panel .db-view').forEach(v=>v.classList.remove('active'));
  const activeView=document.getElementById('view-'+activeTab);if(activeView)activeView.classList.add('active');
  renderAllViews();
}
function closeDB(){document.getElementById('db-panel').classList.remove('show');}

function switchTab(tab){
  activeTab=tab;
  const tabs=['dashboard','transactions','barbers','attendance','commissions','services'];
  document.querySelectorAll('#db-panel .tab').forEach((t,i)=>t.classList.toggle('active',tabs[i]===tab));
  document.querySelectorAll('#db-panel .db-view').forEach(v=>v.classList.remove('active'));
  document.getElementById('view-'+tab).classList.add('active');
  renderAllViews();
}

function renderAllViews(){const f=filterByPeriod(txLog);renderDashboard();renderTxView(f);renderBarberView(f);renderAttendanceLog();renderCommView(f);renderSvcView(f);}

function filterByPeriod(log){
  const now=new Date();
  return log.filter(tx=>{
    const d=new Date(tx.timestamp);
    if(activePeriod==='today')return d.toDateString()===now.toDateString();
    if(activePeriod==='week'){const s=new Date(now);s.setDate(now.getDate()-now.getDay());s.setHours(0,0,0,0);return d>=s;}
    if(activePeriod==='month')return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();
    if(activePeriod==='year')return d.getFullYear()===now.getFullYear();
    if(activePeriod==='custom'&&customFrom&&customTo){const f=new Date(customFrom);f.setHours(0,0,0,0);const t=new Date(customTo);t.setHours(23,59,59,999);return d>=f&&d<=t;}
    return true;
  });
}

function setPeriod(p,btn){
  activePeriod=p;document.querySelectorAll('.period-btn').forEach(b=>b.classList.remove('on'));if(btn)btn.classList.add('on');
  if(p==='custom'){customFrom=document.getElementById('date-from').value;customTo=document.getElementById('date-to').value;if(!customFrom||!customTo)return;}
  renderAllViews();
}

function deleteTx(id){
  if(!confirm('Delete this transaction?'))return;
  txLog=txLog.filter(tx=>tx.id!==id);saveDB();renderAllViews();renderAdminTxList();renderHomeDashboard();toast('Deleted','ok');
}

// ── Home Dashboard Strip ──────────────────────────────────────────────────────
function renderHomeDashboard(){
  const bar=document.getElementById('home-dash-bar');if(!bar)return;
  const now=new Date();
  const todayLog=txLog.filter(tx=>new Date(tx.timestamp).toDateString()===now.toDateString());
  const weekStart=new Date(now);weekStart.setDate(now.getDate()-now.getDay());weekStart.setHours(0,0,0,0);
  const weekLog=txLog.filter(tx=>new Date(tx.timestamp)>=weekStart);
  const monthLog=txLog.filter(tx=>{const d=new Date(tx.timestamp);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();});
  const todayRev=todayLog.reduce((a,t)=>a+(t.total||0),0);
  const todayComm=todayLog.reduce((a,t)=>a+(t.totalCommission||0),0);
  const todayNet=todayRev-todayComm;
  const weekRev=weekLog.reduce((a,t)=>a+(t.total||0),0);
  const monthRev=monthLog.reduce((a,t)=>a+(t.total||0),0);
  const activeBarbers=Object.values(barberData).filter(bd=>(bd.status||'inactive')!=='inactive').length;
  bar.innerHTML=`
    <div class="hdb-card"><div class="hdb-val">${peso(todayRev)}</div><div class="hdb-lbl">Today's Sales</div></div>
    <div class="hdb-card"><div class="hdb-val green">${peso(todayComm)}</div><div class="hdb-lbl">Today's Commission</div></div>
    <div class="hdb-card"><div class="hdb-val blue">${peso(todayNet)}</div><div class="hdb-lbl">Today's Net</div></div>
    <div class="hdb-card"><div class="hdb-val">${todayLog.length}</div><div class="hdb-lbl">Today's Tx</div></div>
    <div class="hdb-card"><div class="hdb-val">${peso(weekRev)}</div><div class="hdb-lbl">This Week</div></div>
    <div class="hdb-card"><div class="hdb-val">${peso(monthRev)}</div><div class="hdb-lbl">This Month</div></div>
    <div class="hdb-card"><div class="hdb-val">${activeBarbers}/${Object.keys(barberData).length}</div><div class="hdb-lbl">Barbers Active</div></div>
    <button class="hdb-view-btn" onclick="openDB();switchTab('dashboard')">📊 View Full Dashboard</button>`;
}

// ── Transaction Sort ──────────────────────────────────────────────────────────
function setTxSort(field){
  if(txSortField===field){txSortDir=txSortDir==='asc'?'desc':'asc';}
  else{txSortField=field;txSortDir=(field==='date'||field==='total'||field==='comm'||field==='num')?'desc':'asc';}
  renderTxView(filterByPeriod(txLog));
}

function updateTxSortHeaderUI(){
  const head=document.getElementById('tx-col-head');if(!head)return;
  head.querySelectorAll('span').forEach(s=>s.classList.remove('sorted'));
  ['num','date','barber','client','services','total','comm','payment'].forEach(f=>{
    const arrow=document.getElementById('sa-'+f);if(!arrow)return;
    if(f===txSortField){arrow.textContent=txSortDir==='asc'?'▲':'▼';arrow.closest('span').classList.add('sorted');}
    else arrow.textContent='';
  });
}

// ── TX View ───────────────────────────────────────────────────────────────────
function renderTxView(log){
  const total=log.reduce((a,b)=>a+b.total,0);
  const totalComm=log.reduce((a,b)=>a+(b.totalCommission||0),0);
  const byPay={};log.forEach(t=>{byPay[t.payment]=(byPay[t.payment]||0)+1;});
  const topPay=Object.entries(byPay).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('tx-cards').innerHTML=`
    <div class="s-card"><div class="s-val">${log.length}</div><div class="s-lbl">Transactions</div></div>
    <div class="s-card"><div class="s-val">${peso(total)}</div><div class="s-lbl">Revenue</div></div>
    <div class="s-card green"><div class="s-val">${peso(totalComm)}</div><div class="s-lbl">Commission</div></div>
    <div class="s-card blue"><div class="s-val">${log.length?peso(Math.round(total/log.length)):'₱0'}</div><div class="s-lbl">Avg Ticket</div></div>
    <div class="s-card"><div class="s-val">${topPay?topPay[0]:'—'}</div><div class="s-lbl">Top Payment</div></div>`;
  const list=document.getElementById('tx-list');
  if(!log.length){list.innerHTML='<div class="no-data">No transactions in this period.</div>';return;}
  const chronological=[...log].sort((a,b)=>new Date(a.timestamp)-new Date(b.timestamp));
  const numByTxId={};chronological.forEach((tx,i)=>{numByTxId[tx.id]=i+1;});
  const sortGetters={num:tx=>numByTxId[tx.id],date:tx=>new Date(tx.timestamp).getTime(),barber:tx=>(tx.barber||'').toLowerCase(),client:tx=>(tx.client||'').toLowerCase(),services:tx=>(tx.services||'').toLowerCase(),total:tx=>tx.total||0,comm:tx=>tx.totalCommission||0,payment:tx=>(tx.payment||'').toLowerCase()};
  const getter=sortGetters[txSortField]||sortGetters.date;
  const dirMul=txSortDir==='asc'?1:-1;
  const sorted=[...log].sort((a,b)=>{const va=getter(a),vb=getter(b);if(va<vb)return -1*dirMul;if(va>vb)return 1*dirMul;return 0;});
  updateTxSortHeaderUI();
  list.innerHTML=sorted.map(tx=>{
    const num=numByTxId[tx.id],pc='b-'+tx.payment.toLowerCase();
    const rate=tx.commRate||0.40;
    const rateTag=tx.isAfterHours?'<span class="rate-tag rate-50">'+Math.round(rate*100)+'% AH</span>':tx.isLate?'<span class="rate-tag rate-40">'+Math.round(rate*100)+'% Late</span>':'<span class="rate-tag rate-40">'+Math.round(rate*100)+'%</span>';
    const manTag=tx.isManual?'<span class="manual-tag">Manual</span>':'';
    const bkTag=tx.booking?'<span class="manual-tag" style="background:#17a58912;color:var(--teal);border-color:#17a58930">Booked</span>':'';
    const groups=groupCart(tx.cart||[]);let svcsHtml='';
    Object.entries(groups).forEach(([cat,items])=>{
      svcsHtml+=`<div class="tx-sc">${cat}</div>`;
      items.forEach(item=>{const pr=getPrice(item),co=Math.round(pr*rate);svcsHtml+=`<div class="tx-si"><span class="tx-sn">${item.name}</span><span class="tx-sp">${peso(pr)}</span><span class="tx-sc2">→${peso(co)}</span></div>`;});
    });
    const noteHtml=tx.notes?`<div style="margin-top:4px;padding:3px 6px;background:var(--sf);border-radius:3px;border-left:2px solid var(--b2);font-size:10px;color:var(--t3)">📝 ${tx.notes}</div>`:'';
    const bkHtml=tx.booking?`<div style="font-size:10px;color:var(--teal);margin-top:3px">📅 ${tx.booking.date} @ ${tx.booking.slot}</div>`:'';
    return `<div class="tx-card" id="txc-${tx.id}">
      <div class="tx-hd" onclick="toggleTx('txc-${tx.id}')">
        <span class="tx-num">#${num}</span><span class="tx-dt">${fmtDT(tx.timestamp)}</span>
        <span class="tx-barber">${tx.barber}</span><span class="tx-client">${tx.client}</span>
        <span class="tx-preview">${tx.services}</span><span class="tx-total">${peso(tx.total)}</span>
        <span class="tx-comm">${peso(tx.totalCommission||0)}</span>${rateTag}${manTag}${bkTag}
        <span class="pay-badge ${pc}">${tx.payment}</span><span class="tx-chev">▼</span>
      </div>
      <div class="tx-body">
        <div class="tx-body-grid">
          <div><div class="tx-sl">Services & Prices</div>${svcsHtml}</div>
          <div><div class="tx-sl">Info</div>
            <div class="tx-ii"><div class="tx-il">Client</div><div class="tx-iv">${tx.client}</div></div>
            ${tx.phone?`<div class="tx-ii"><div class="tx-il">Phone</div><div class="tx-iv">${tx.phone}</div></div>`:''}
            <div class="tx-ii"><div class="tx-il">Barber</div><div class="tx-iv" style="color:var(--gold)">${tx.barber}</div></div>
            <div class="tx-ii"><div class="tx-il">OR No.</div><div class="tx-iv" style="font-family:'DM Mono',monospace;font-size:10px">${tx.orNumber||'—'}</div></div>
            <div class="tx-ii"><div class="tx-il">Payment</div><div class="tx-iv"><span class="pay-badge ${pc}">${tx.payment}</span></div></div>
            ${bkHtml}${noteHtml}
          </div>
        </div>
        <div class="tx-comm-blk"><span class="tx-cl">Commission (${Math.round(rate*100)}%${tx.isAfterHours?' after-hours':''}${tx.isLate?' late':''})</span><span class="tx-cv">${peso(tx.totalCommission||0)}</span></div>
        <div class="tx-grand"><span class="tx-gtl">Total Paid</span><span class="tx-gtv">${peso(tx.total)}</span><button class="tx-delete-btn" onclick="deleteTx(${tx.id})">🗑 Delete</button></div>
      </div>
    </div>`;
  }).join('');
}

function toggleTx(id){const el=document.getElementById(id);if(el)el.classList.toggle('open');}

// ── Barber View ───────────────────────────────────────────────────────────────
function renderBarberView(log){
  const area=document.getElementById('barber-profiles-area');if(!area)return;
  area.innerHTML=Object.keys(barberData).map(name=>{
    const bd=barberData[name],pay=computeBarberPay(name,log),txs=log.filter(tx=>tx.barber===name),st=bd.status||'inactive';
    const tlEntries=(bd.timeLogs||[]).map((l,i)=>({...l,_idx:i})).reverse().slice(0,10);
    const tlHtml=tlEntries.length?tlEntries.map(l=>{
      const status=l.attStatus||(l.late?'late':'ontime');
      return `<div class="tl-card"><div class="tl-card-top"><span class="tl-card-date">${l.date}</span><span class="tl-card-hrs">${l.hrs}</span>
        <select class="tl-status-sel tl-status-${status}" onchange="setTimeLogStatus('${name}',${l._idx},this.value)">
          <option value="ontime" ${status==='ontime'?'selected':''}>On time</option>
          <option value="late" ${status==='late'?'selected':''}>Late</option>
          <option value="undertime" ${status==='undertime'?'selected':''}>Undertime</option>
        </select></div>
        <div class="tl-card-times"><span class="tl-in">In: ${l.in}</span><span class="tl-out">Out: ${l.out}</span></div>
      </div>`;
    }).join(''):'<div style="color:var(--t3);font-size:10px;padding:5px 0">No records yet.</div>';

    const svcMap={};
    txs.forEach(tx=>{(tx.cart||[]).forEach(item=>{const pr=getPrice(item),rate=tx.commRate||0.40;if(!svcMap[item.name])svcMap[item.name]={cat:item.cat,count:0,rev:0,comm:0,rate};svcMap[item.name].count++;svcMap[item.name].rev+=pr;svcMap[item.name].comm+=Math.round(pr*rate);});});
    const svcRows=Object.entries(svcMap).sort((a,b)=>b[1].rev-a[1].rev);
    const svcHtml=svcRows.length?`<table class="svc-bd-tbl"><thead><tr><th>Service</th><th>×</th><th>Price ea.</th><th>Total Rev</th><th>Rate</th><th>Commission</th></tr></thead><tbody>${svcRows.map(([nm,s])=>`<tr><td style="color:var(--text);font-weight:500">${nm}</td><td>${s.count}</td><td style="color:var(--gold)">${peso(Math.round(s.rev/s.count))}</td><td style="color:var(--gold);font-weight:700">${peso(s.rev)}</td><td style="color:var(--blue)">${Math.round(s.rate*100)}%</td><td style="color:var(--green2);font-weight:700">${peso(s.comm)}</td></tr>`).join('')}</tbody></table>`
      :'<div style="color:var(--t3);font-size:10px;padding:5px 0">No services in this period.</div>';

    const dailyHtml=pay.days.length?`<table class="svc-bd-tbl"><thead><tr><th>Date</th><th>Revenue</th><th>Comm (raw)</th><th>Floor?</th><th>Top-up</th><th style="color:var(--green2)">Day Pay</th></tr></thead><tbody>${pay.days.map(dd=>{const rawComm=dd.comm40+dd.comm50;return `<tr style="${dd.floorApplied?'background:rgba(200,134,10,0.07)':''}"><td style="font-size:10px;color:var(--text)">${dd.dateStr.replace(/\s\d{4}$/,'')}</td><td style="color:var(--gold)">${peso(dd.revenue)}</td><td style="color:var(--blue)">${peso(rawComm)}</td><td>${dd.floorApplied?`<span style="font-size:9px;color:var(--gold)">Auto-floor</span>`:dd.isLate?`<span style="font-size:9px;color:var(--red)">Late</span>`:`<span style="font-size:9px;color:var(--green2)">Comm</span>`}</td><td style="color:var(--gold);font-size:10px">${dd.floorApplied?'+'+peso(dd.floorTopUp):'—'}</td><td style="color:var(--green2);font-weight:700">${peso(dd.finalPay)}</td></tr>`;}).join('')}</tbody></table>`
      :'<div style="color:var(--t3);font-size:10px;padding:5px 0">No daily data for this period.</div>';

    const periodCards=`<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:8px">
      <div class="bsg-item"><div class="bsg-val green">${peso(pay.totalPay)}</div><div class="bsg-lbl">This Period</div></div>
      <div class="bsg-item"><div class="bsg-val blue">${peso(pay.weekPay)}</div><div class="bsg-lbl">This Week</div></div>
      <div class="bsg-item"><div class="bsg-val gold">${peso(pay.monthPay)}</div><div class="bsg-lbl">This Month</div></div>
      <div class="bsg-item"><div class="bsg-val orange">${peso(pay.yearPay)}</div><div class="bsg-lbl">This Year</div></div>
    </div>`;
    const floorSummary=pay.floorDaysCount>0?`<div class="floor-blk floor-no" style="margin-bottom:6px"><span>🛡 Floor auto-applied on <b>${pay.floorDaysCount}</b> day${pay.floorDaysCount!==1?'s':''} — ₱${pay.floor}/day guaranteed</span><span class="fv">${peso(pay.floor*pay.floorDaysCount)}</span></div>`:`<div class="floor-blk floor-yes" style="margin-bottom:6px"><span>Commission exceeded floor on all days</span><span class="fv">No top-up needed</span></div>`;
    const today=new Date().toISOString().slice(0,10),weekAgo=new Date(Date.now()-6*86400000).toISOString().slice(0,10);

    return `<div class="barber-card" id="bcard-${name}">
      <div class="barber-card-head" onclick="toggleBarberCard('${name}')">
        <div class="barber-avatar">${initials(name)}</div>
        <div class="barber-name-blk">
          <div class="barber-nm">${name}</div>
          <div class="barber-sched">🕐 ${bd.schedule||'No schedule'}</div>
          <div class="barber-status-row">
            <div class="status-dot ${getBarberStatusClass(st)}"></div>
            <span class="status-badge ${getBarberBadgeClass(st)}">${getBarberStatusLabel(name)}</span>
            ${bd.loginTime&&st!=='inactive'?`<span style="font-size:9px;color:var(--t3)">since ${new Date(bd.loginTime).toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'})}</span>`:''}
          </div>
        </div>
        <div class="barber-action-btns"></div>
        <span class="barber-chev">▼</span>
      </div>
      <div class="barber-body">
        <div class="barber-section"><div class="bs-title">Earnings Summary — Period Totals</div>${periodCards}
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-bottom:8px">
            <div class="bsg-item"><div class="bsg-val gold">${peso(pay.revenue)}</div><div class="bsg-lbl">Revenue</div></div>
            <div class="bsg-item"><div class="bsg-val blue">${peso(pay.comm40)}</div><div class="bsg-lbl">${bd.commRate||40}% Comm</div></div>
            <div class="bsg-item"><div class="bsg-val orange">${peso(pay.comm50)}</div><div class="bsg-lbl">After-hrs Comm</div></div>
            <div class="bsg-item"><div class="bsg-val green">${peso(pay.totalComm)}</div><div class="bsg-lbl">Raw Commission</div></div>
          </div>
          ${floorSummary}
          <div class="pay-blk"><span class="pay-blk-lbl">💰 Estimated Take-home (${pay.dayCount} day${pay.dayCount!==1?'s':''} · ₱${pay.floor} floor/day)</span><span class="pay-blk-val">${peso(pay.totalPay)}</span></div>
          <div style="font-size:9px;color:var(--t3);line-height:1.7;margin-top:5px">On-time: max(₱${pay.floor}, commission earned). Late: commission only, no floor. After-hours: higher rate applies.</div>
        </div>
        <div class="barber-section"><div class="bs-title">Daily Breakdown</div>${dailyHtml}</div>
        <div class="barber-section"><div class="bs-title">Services Rendered</div>${svcHtml}</div>
        <div class="barber-section"><div class="bs-title">Time Log</div>${tlHtml}</div>
        <div class="barber-section"><div class="bs-title">Payslip</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:9px;color:var(--t3)">From</label><input type="date" id="ps-from-${name}" value="${weekAgo}" style="background:var(--s2);border:1px solid var(--b2);color:var(--text);padding:5px 8px;border-radius:var(--rs);font-size:11px;font-family:'DM Sans',sans-serif;outline:none"></div>
            <div style="display:flex;flex-direction:column;gap:3px"><label style="font-size:9px;color:var(--t3)">To</label><input type="date" id="ps-to-${name}" value="${today}" style="background:var(--s2);border:1px solid var(--b2);color:var(--text);padding:5px 8px;border-radius:var(--rs);font-size:11px;font-family:'DM Sans',sans-serif;outline:none"></div>
            <div style="display:flex;gap:6px;align-self:flex-end">
              <button class="barber-toggle-btn btn-activate" style="padding:6px 14px;font-size:10px" onclick="printBarberPayslip('${name}',document.getElementById('ps-from-${name}').value,document.getElementById('ps-to-${name}').value)">🖨 Print Payslip</button>
              <button class="barber-toggle-btn btn-resume" style="padding:6px 14px;font-size:10px" onclick="sendPayslipSMS('${name}',document.getElementById('ps-from-${name}').value,document.getElementById('ps-to-${name}').value)">📱 Send via SMS</button>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  }).join('');
}

function toggleBarberCard(name){const el=document.getElementById('bcard-'+name);if(el)el.classList.toggle('expanded');}

// ── Commission View ───────────────────────────────────────────────────────────
function renderCommView(log){
  const totalComm=log.reduce((a,b)=>a+(b.totalCommission||0),0),totalRev=log.reduce((a,b)=>a+b.total,0);
  const byB={};log.forEach(tx=>{if(!byB[tx.barber])byB[tx.barber]=0;byB[tx.barber]+=(tx.totalCommission||0);});
  const top=Object.entries(byB).sort((a,b)=>b[1]-a[1])[0];
  document.getElementById('comm-cards').innerHTML=`
    <div class="s-card green"><div class="s-val">${peso(totalComm)}</div><div class="s-lbl">Total Commission</div></div>
    <div class="s-card"><div class="s-val">${peso(totalRev)}</div><div class="s-lbl">Total Revenue</div></div>
    <div class="s-card blue"><div class="s-val">${top?top[0]:'—'}</div><div class="s-lbl">Top Earner</div></div>
    <div class="s-card blue"><div class="s-val">${top?peso(top[1]):'₱0'}</div><div class="s-lbl">Top Amount</div></div>`;
  const tbody=document.getElementById('comm-tbody');
  if(!log.length){tbody.innerHTML='<tr><td colspan="9"><div class="no-data">No data.</div></td></tr>';return;}
  const rows=[];
  [...log].reverse().forEach(tx=>{const rate=tx.commRate||0.40;(tx.cart||[]).forEach(item=>{const pr=getPrice(item),co=Math.round(pr*rate);rows.push(`<tr><td style="color:var(--gold);font-weight:600">${tx.barber}</td><td style="color:var(--t2);font-size:10px">${fmtDate(tx.timestamp)}</td><td>${tx.client}</td><td style="font-weight:500">${item.name}</td><td style="color:var(--t3);font-size:9px">${item.cat}</td><td style="color:var(--gold);font-weight:700">${peso(pr)}</td><td style="color:${tx.isAfterHours?'var(--orange)':'var(--blue)'};font-weight:700">${Math.round(rate*100)}%</td><td style="color:var(--green2);font-weight:700">${peso(co)}</td><td><span class="pay-badge b-${tx.payment.toLowerCase()}">${tx.payment}</span></td></tr>`);});});
  tbody.innerHTML=rows.join('');
}

// ── Service View ──────────────────────────────────────────────────────────────
function renderSvcView(log){
  const svcMap={};log.forEach(tx=>{(tx.cart||[]).forEach(item=>{if(!svcMap[item.name])svcMap[item.name]={cat:item.cat,count:0,revenue:0};svcMap[item.name].count++;svcMap[item.name].revenue+=getPrice(item);});});
  const sorted=Object.entries(svcMap).sort((a,b)=>b[1].count-a[1].count);
  const totalRev=sorted.reduce((a,[,s])=>a+s.revenue,0);
  document.getElementById('svc-cards').innerHTML=`
    <div class="s-card"><div class="s-val">${sorted.reduce((a,[,s])=>a+s.count,0)}</div><div class="s-lbl">Sold</div></div>
    <div class="s-card"><div class="s-val">${sorted.length}</div><div class="s-lbl">Unique</div></div>
    <div class="s-card"><div class="s-val">${sorted[0]?sorted[0][0]:'—'}</div><div class="s-lbl">Most Popular</div></div>
    <div class="s-card"><div class="s-val">${peso(totalRev)}</div><div class="s-lbl">Revenue</div></div>`;
  const tbody=document.getElementById('svc-tbody');
  if(!sorted.length){tbody.innerHTML='<tr><td colspan="5"><div class="no-data">No service data.</div></td></tr>';return;}
  tbody.innerHTML=sorted.map(([name,s])=>`<tr><td style="color:var(--text);font-weight:500">${name}</td><td style="color:var(--t3);font-size:9px">${s.cat}</td><td>${s.count}</td><td style="color:var(--green2);font-weight:700">${peso(s.revenue)}</td><td style="color:var(--t2)">${peso(Math.round(s.revenue/s.count))}</td></tr>`).join('');
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function dashBucketKey(date,gran){
  const d=new Date(date);
  if(gran==='daily')return d.toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'});
  if(gran==='weekly'){const s=new Date(d);s.setDate(d.getDate()-d.getDay());return 'Wk of '+s.toLocaleDateString('en-PH',{month:'short',day:'numeric'});}
  if(gran==='monthly')return d.toLocaleDateString('en-PH',{year:'numeric',month:'short'});
  if(gran==='quarterly'){const q=Math.floor(d.getMonth()/3)+1;return 'Q'+q+' '+d.getFullYear();}
  return d.toLocaleDateString('en-PH');
}
function dashBucketSortKey(date,gran){
  const d=new Date(date);
  if(gran==='daily')return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  if(gran==='weekly'){const s=new Date(d);s.setDate(d.getDate()-d.getDay());return s.getFullYear()*10000+(s.getMonth()+1)*100+s.getDate();}
  if(gran==='monthly')return d.getFullYear()*100+(d.getMonth()+1);
  if(gran==='quarterly')return d.getFullYear()*10+Math.floor(d.getMonth()/3);
  return 0;
}
function setDashGranularity(g){
  dashGranularity=g;
  document.querySelectorAll('.dash-gran-btn').forEach(b=>b.classList.toggle('on',b.dataset.gran===g));
  renderDashboard();
}
function renderDashboard(){
  const area=document.getElementById('dashboard-scroll');if(!area)return;
  const log=filterByPeriod(txLog);
  const grossRevenue=log.reduce((a,t)=>a+(t.total||0),0);
  const totalCommission=log.reduce((a,t)=>a+(t.totalCommission||0),0);
  const netEarnings=grossRevenue-totalCommission;
  const txCount=log.length,avgTicket=txCount?Math.round(grossRevenue/txCount):0;
  const byPay={};log.forEach(t=>{byPay[t.payment]=(byPay[t.payment]||0)+(t.total||0);});
  const buckets={};
  txLog.forEach(t=>{
    const key=dashBucketKey(t.timestamp,dashGranularity),sortKey=dashBucketSortKey(t.timestamp,dashGranularity);
    if(!buckets[key])buckets[key]={key,sortKey,revenue:0,commission:0,count:0};
    buckets[key].revenue+=(t.total||0);buckets[key].commission+=(t.totalCommission||0);buckets[key].count++;
  });
  let trend=Object.values(buckets).sort((a,b)=>a.sortKey-b.sortKey);
  if(trend.length>14)trend=trend.slice(-14);
  const byBarber={};
  log.forEach(t=>{if(!t.barber)return;if(!byBarber[t.barber])byBarber[t.barber]={revenue:0,commission:0,count:0};byBarber[t.barber].revenue+=(t.total||0);byBarber[t.barber].commission+=(t.totalCommission||0);byBarber[t.barber].count++;});
  const barberRows=Object.entries(byBarber).sort((a,b)=>b[1].revenue-a[1].revenue);
  const maxBarberRev=Math.max(1,...barberRows.map(([,v])=>v.revenue));
  const svcMap={};
  log.forEach(t=>(t.cart||[]).forEach(item=>{if(!svcMap[item.name])svcMap[item.name]={cat:item.cat,count:0,revenue:0};svcMap[item.name].count++;svcMap[item.name].revenue+=getPrice(item);}));
  const topServices=Object.entries(svcMap).sort((a,b)=>b[1].revenue-a[1].revenue).slice(0,6);
  const maxSvcRev=Math.max(1,...topServices.map(([,s])=>s.revenue));
  area.innerHTML=`
    <div class="dash-gran-row">
      <span class="period-lbl">Trend granularity:</span>
      <button class="dash-gran-btn ${dashGranularity==='daily'?'on':''}" data-gran="daily" onclick="setDashGranularity('daily')">Daily</button>
      <button class="dash-gran-btn ${dashGranularity==='weekly'?'on':''}" data-gran="weekly" onclick="setDashGranularity('weekly')">Weekly</button>
      <button class="dash-gran-btn ${dashGranularity==='monthly'?'on':''}" data-gran="monthly" onclick="setDashGranularity('monthly')">Monthly</button>
      <button class="dash-gran-btn ${dashGranularity==='quarterly'?'on':''}" data-gran="quarterly" onclick="setDashGranularity('quarterly')">Quarterly</button>
      <span style="margin-left:auto;font-size:9px;color:var(--t3)">KPI cards reflect the Period selected above · trend chart shows recent history</span>
    </div>
    <div class="cards-row">
      <div class="s-card"><div class="s-val">${peso(grossRevenue)}</div><div class="s-lbl">Gross Revenue</div></div>
      <div class="s-card green"><div class="s-val">${peso(totalCommission)}</div><div class="s-lbl">Commission Paid</div></div>
      <div class="s-card blue"><div class="s-val">${peso(netEarnings)}</div><div class="s-lbl">Net Shop Earnings</div></div>
      <div class="s-card"><div class="s-val">${txCount}</div><div class="s-lbl">Transactions</div></div>
      <div class="s-card"><div class="s-val">${peso(avgTicket)}</div><div class="s-lbl">Avg Ticket</div></div>
    </div>
    <div class="dash-panel"><div class="dash-panel-title">Revenue Trend (${dashGranularity})</div>${dashRenderTrendChart(trend)}</div>
    <div class="dash-grid2">
      <div class="dash-panel"><div class="dash-panel-title">💈 Barber Commission Overview</div>${barberRows.length?dashRenderBarberBars(barberRows,maxBarberRev):'<div class="no-data">No barber activity.</div>'}</div>
      <div class="dash-panel"><div class="dash-panel-title">✂ Top Services</div>${topServices.length?dashRenderSvcBars(topServices,maxSvcRev):'<div class="no-data">No service data.</div>'}</div>
    </div>
    <div class="dash-panel"><div class="dash-panel-title">💳 Payment Method Split</div>${Object.keys(byPay).length?dashRenderPaySplit(byPay,grossRevenue):'<div class="no-data">No payment data.</div>'}</div>`;
}

function dashRenderTrendChart(trend){
  if(!trend.length)return '<div class="no-data">Not enough data yet.</div>';
  const W=900,H=220,padL=50,padR=16,padT=16,padB=34,chartW=W-padL-padR,chartH=H-padT-padB;
  const maxRev=Math.max(1,...trend.map(b=>b.revenue));
  const stepX=trend.length>1?chartW/(trend.length-1):0;
  const pts=trend.map((b,i)=>({x:padL+(trend.length>1?i*stepX:chartW/2),y:padT+chartH-(b.revenue/maxRev)*chartH,b}));
  const linePath=pts.map((p,i)=>(i===0?'M':'L')+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ');
  const areaPath=linePath+` L${pts[pts.length-1].x.toFixed(1)},${(padT+chartH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT+chartH).toFixed(1)} Z`;
  let gridSvg='';
  for(let i=0;i<=4;i++){const y=padT+chartH-(i/4)*chartH,val=Math.round(maxRev*(i/4));gridSvg+=`<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W-padR}" y2="${y.toFixed(1)}" stroke="var(--b1)" stroke-width="1"/><text x="${padL-6}" y="${(y+3).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--t3)" font-family="DM Sans">${val>=1000?Math.round(val/1000)+'k':val}</text>`;}
  const labelEvery=Math.ceil(trend.length/7)||1;
  const labelsSvg=pts.map((p,i)=>i%labelEvery===0?`<text x="${p.x.toFixed(1)}" y="${H-10}" text-anchor="middle" font-size="9" fill="var(--t3)" font-family="DM Sans">${p.b.key}</text>`:'').join('');
  const dotsSvg=pts.map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="var(--gold2)"><title>${p.b.key}: ${peso(p.b.revenue)} (${p.b.count} tx)</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;max-height:260px">
    <defs><linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--gold)" stop-opacity="0.35"/><stop offset="100%" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>
    ${gridSvg}<path d="${areaPath}" fill="url(#dashAreaGrad)"/><path d="${linePath}" fill="none" stroke="var(--gold2)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dotsSvg}${labelsSvg}</svg>`;
}
function dashRenderBarberBars(rows,maxRev){return rows.map(([name,v])=>{const pct=Math.max(2,(v.revenue/maxRev)*100);return `<div class="dash-bar-row"><div class="dash-bar-lbl">${name}</div><div class="dash-bar-track"><div class="dash-bar-fill" style="width:${pct}%"></div></div><div class="dash-bar-val">${peso(v.revenue)} <span style="color:var(--green2);font-weight:600">(${peso(v.commission)} comm.)</span></div></div>`;}).join('');}
function dashRenderSvcBars(rows,maxRev){return rows.map(([name,s])=>{const pct=Math.max(2,(s.revenue/maxRev)*100);return `<div class="dash-bar-row"><div class="dash-bar-lbl">${name} <span style="color:var(--t3);font-weight:400">×${s.count}</span></div><div class="dash-bar-track"><div class="dash-bar-fill dash-bar-fill-blue" style="width:${pct}%"></div></div><div class="dash-bar-val">${peso(s.revenue)}</div></div>`;}).join('');}
function dashRenderPaySplit(byPay,total){
  const colors={Cash:'var(--green2)',GCash:'var(--blue)',Card:'var(--purple)','Bank Transfer':'var(--orange)'};
  return `<div style="display:flex;gap:14px;flex-wrap:wrap">` + Object.entries(byPay).sort((a,b)=>b[1]-a[1]).map(([method,amt])=>{const pct=total?Math.round((amt/total)*100):0;return `<div style="flex:1;min-width:140px"><div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px"><span style="font-weight:600">${method}</span><span style="color:var(--t2)">${pct}%</span></div><div class="dash-bar-track"><div class="dash-bar-fill" style="width:${pct}%;background:${colors[method]||'var(--gold2)'}"></div></div><div style="font-size:10px;color:var(--t3);margin-top:3px">${peso(amt)}</div></div>`;}).join('') + `</div>`;}

// ── Payslip Print ─────────────────────────────────────────────────────────────
function printBarberPayslip(name,fromISO,toISO){
  const shop=settings||{},bd=barberData[name]||{};
  const fDate=new Date(fromISO);fDate.setHours(0,0,0,0);
  const tDate=new Date(toISO);tDate.setHours(23,59,59,999);
  const filtered=txLog.filter(tx=>tx.barber===name&&new Date(tx.timestamp)>=fDate&&new Date(tx.timestamp)<=tDate);
  const pay=computeBarberPay(name,filtered);
  const dayRows=pay.days.map(dd=>{
    const svcList=dd.txs.flatMap(tx=>(tx.cart||[]).map(item=>({name:item.name,price:getPrice(item),rate:tx.commRate||0.40,isAH:tx.isAfterHours})));
    const svcHtml=svcList.map(s=>`<tr><td style="padding:2px 0;font-size:11px;padding-left:12px">${s.name}</td><td style="text-align:right;font-size:11px">₱${s.price.toLocaleString('en-PH')}</td><td style="text-align:right;font-size:11px;color:#1a6b3a">₱${Math.round(s.price*s.rate).toLocaleString('en-PH')}</td><td style="text-align:right;font-size:9px;color:#888">${Math.round(s.rate*100)}%${s.isAH?'*':''}</td></tr>`).join('');
    const rawComm=dd.comm40+dd.comm50;
    return `<tr style="background:${dd.floorApplied?'#fff8e1':'#f9f9f9'}"><td colspan="4" style="padding:5px 4px 2px;font-size:11px;font-weight:bold;border-top:1px solid #eee">${dd.dateStr}${dd.floorApplied?' <span style="font-size:9px;color:#c8860a;font-weight:normal">[floor auto-applied]</span>':''}${dd.isLate?' <span style="font-size:9px;color:#c0392b;font-weight:normal">[late — no floor]</span>':''}</td></tr>
    ${svcHtml}
    <tr><td colspan="2" style="padding:2px 4px;font-size:11px;color:#555">Day Commission</td><td style="text-align:right;font-size:11px;font-weight:bold;color:#1a6b3a">₱${rawComm.toLocaleString('en-PH')}</td><td></td></tr>
    ${dd.floorApplied?`<tr style="background:#fff8e1"><td colspan="2" style="padding:2px 4px;font-size:10px;color:#c8860a;padding-left:12px">+ Floor top-up (₱${pay.floor} guarantee)</td><td style="text-align:right;font-size:10px;color:#c8860a;font-weight:bold">₱${dd.floorTopUp.toLocaleString('en-PH')}</td><td></td></tr>`:''}
    <tr style="border-bottom:2px solid #ddd"><td colspan="2" style="padding:2px 4px 5px;font-size:11px;font-weight:bold">Day Total Pay</td><td style="text-align:right;font-size:12px;font-weight:bold;color:#27ae60;padding-bottom:5px">₱${dd.finalPay.toLocaleString('en-PH')}</td><td></td></tr>`;
  }).join('');
  const win=window.open('','_blank','width:500,height:800');if(!win)return;
  win.document.write(`<!DOCTYPE html><html><head><title>Payslip — ${name}</title>
  <style>body{font-family:Arial,sans-serif;font-size:12px;padding:24px;background:#fff;color:#000;max-width:480px;margin:0 auto}
  h2{font-family:Georgia,serif;font-size:18px;margin:0 0 2px;text-align:center}.c{text-align:center;font-size:10px;color:#777;margin-bottom:2px}
  .div{border-top:1px dashed #ccc;margin:10px 0}.row{display:flex;justify-content:space-between;padding:3px 0;font-size:12px}
  table{width:100%;border-collapse:collapse}th{font-size:9px;color:#999;text-transform:uppercase;letter-spacing:.5px;padding:4px;border-bottom:1px solid #ddd;text-align:right}th:first-child{text-align:left}
  .total-blk{background:#f0faf5;border:1px solid #c3e6d5;border-radius:6px;padding:10px 14px;margin-top:10px}
  .grand{display:flex;justify-content:space-between;font-size:16px;font-weight:bold;color:#27ae60}
  .sig{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:24px}
  .sig-box{border-top:1px solid #ccc;padding-top:5px;font-size:10px;color:#999;text-align:center}
  .note{font-size:9px;color:#aaa;margin-top:4px}</style></head><body>
  <h2>${shop.shopName||'SLICK &amp; DAPPER'}</h2><p class="c">BARBERSHOP · BARBER PAYSLIP</p>
  ${shop.address?`<p class="c">${shop.address}</p>`:''}
  <div class="div"></div>
  <div class="row"><span>Barber</span><span><b>${name}</b></span></div>
  <div class="row"><span>Schedule</span><span>${bd.schedule||'—'}</span></div>
  <div class="row"><span>Commission Rate</span><span>${bd.commRate||40}% (in-shift) / ${Math.round((settings.afterHoursRate||0.50)*100)}% (after-hours)</span></div>
  <div class="row"><span>Daily Floor Guarantee</span><span><b>₱${pay.floor.toLocaleString('en-PH')}</b></span></div>
  <div class="row"><span>Pay Period</span><span>${fmtDate(fromISO)} – ${fmtDate(toISO)}</span></div>
  <div class="row"><span>Days Worked</span><span>${pay.dayCount}</span></div>
  <div class="row"><span>Floor Days (auto-applied)</span><span style="color:#c8860a">${pay.floorDaysCount} day${pay.floorDaysCount!==1?'s':''}</span></div>
  <div class="div"></div>
  <table><thead><tr><th colspan="2">Service / Day</th><th style="text-align:right">Price</th><th style="text-align:right">Commission</th><th style="text-align:right">Rate</th></tr></thead><tbody>${dayRows}</tbody></table>
  <div class="div"></div>
  <div class="row"><span>Total Revenue</span><span>₱${pay.revenue.toLocaleString('en-PH')}</span></div>
  <div class="row"><span>In-shift Commission (${bd.commRate||40}%)</span><span>₱${pay.comm40.toLocaleString('en-PH')}</span></div>
  <div class="row"><span>After-hours Commission</span><span>₱${pay.comm50.toLocaleString('en-PH')}</span></div>
  <div class="total-blk"><div class="grand"><span>Total Take-home Pay</span><span>₱${pay.totalPay.toLocaleString('en-PH')}</span></div>
  <div class="note">* Floor guarantee of ₱${pay.floor} automatically applied on ${pay.floorDaysCount} day${pay.floorDaysCount!==1?'s':''} where commission did not meet floor.</div></div>
  <div class="sig"><div class="sig-box">${name}<br>Barber Signature</div><div class="sig-box">Prepared by<br>Authorized Signature</div></div>
  <p style="text-align:center;font-size:10px;color:#aaa;margin-top:16px">Printed: ${fmtDT(new Date().toISOString())}</p>
  </body></html>`);
  win.document.close();win.focus();setTimeout(()=>win.print(),500);
}

// ── CSV Exports ───────────────────────────────────────────────────────────────
function exportAllCSV(){
  const log=filterByPeriod(txLog);if(!log.length){toast('No data','err');return;}
  const hdr=['#','Timestamp','OR#','Date','Time','Barber','Client','Phone','Category','Service','Price','Rate%','Commission','After-hrs','Late','Total','Total Comm','Payment','Notes'];
  const rows=[hdr];
  log.forEach((tx,ti)=>{
    (tx.cart||[]).forEach((item,si)=>{const rate=tx.commRate||0.40,pr=getPrice(item),co=Math.round(pr*rate);rows.push([ti+1,tx.timestamp,si===0?tx.orNumber||'':'',fmtDate(tx.timestamp),tx.time,tx.barber,tx.client,tx.phone||'',item.cat,item.name,pr,Math.round(rate*100)+'%',co,si===0?(tx.isAfterHours?'Yes':'No'):'',si===0?(tx.isLate?'Yes':'No'):'',si===0?tx.total:'',si===0?(tx.totalCommission||0):'',si===0?tx.payment:'',si===0?(tx.notes||''):'']);});
    if(!tx.cart?.length)rows.push([ti+1,tx.timestamp,tx.orNumber||'',fmtDate(tx.timestamp),tx.time,tx.barber,tx.client,tx.phone||'','','',0,'40%',0,'No','No',tx.total,tx.totalCommission||0,tx.payment,tx.notes||'']);
  });
  dlCSV('SlickDapper_Transactions_'+activePeriod+'_'+new Date().toISOString().slice(0,10)+'.csv',rows);
}
function exportCommissionCSV(){
  const log=filterByPeriod(txLog);if(!log.length){toast('No data','err');return;}
  const rows=[['Barber','Date','Client','Service','Category','Price','Rate%','Commission','After-hrs','Late']];
  log.forEach(tx=>{const rate=tx.commRate||0.40;(tx.cart||[]).forEach(item=>{const pr=getPrice(item);rows.push([tx.barber,fmtDate(tx.timestamp),tx.client,item.name,item.cat,pr,Math.round(rate*100)+'%',Math.round(pr*rate),tx.isAfterHours?'Yes':'No',tx.isLate?'Yes':'No']);});});
  dlCSV('SlickDapper_Commissions_'+new Date().toISOString().slice(0,10)+'.csv',rows);
}
function exportServiceCSV(){
  const log=filterByPeriod(txLog);if(!log.length){toast('No data','err');return;}
  const svcMap={};log.forEach(tx=>{(tx.cart||[]).forEach(item=>{if(!svcMap[item.name])svcMap[item.name]={cat:item.cat,count:0,revenue:0};svcMap[item.name].count++;svcMap[item.name].revenue+=getPrice(item);});});
  const rows=[['Service','Category','Times Sold','Revenue','Avg Price'],...Object.entries(svcMap).sort((a,b)=>b[1].count-a[1].count).map(([n,s])=>[n,s.cat,s.count,s.revenue,Math.round(s.revenue/s.count)])];
  dlCSV('SlickDapper_Services_'+new Date().toISOString().slice(0,10)+'.csv',rows);
}
