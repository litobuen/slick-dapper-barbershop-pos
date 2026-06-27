// ─────────────────────────────────────────────────────────────────────────────
// transactions.js — Submit TX, print receipts, manual entry, CSV import
// ─────────────────────────────────────────────────────────────────────────────

function submitTx(){
  const barber=document.getElementById('sel-barber').value;
  const client=document.getElementById('inp-client').value.trim();
  const phone=document.getElementById('inp-phone').value.trim();
  const notes=document.getElementById('inp-notes').value.trim();
  const bd=barber?barberData[barber]:null;
  if(!barber){toast('Select a barber','err');return;}
  if(!bd||!(bd.status==='available'||bd.status==='engaged'||bd.status==='break')){toast('Barber must be active to accept services','err');return;}
  if(!client){toast('Enter client name','err');return;}
  if(!cart.length){toast('No services added','err');return;}
  if(!payMethod){toast('Select payment method','err');return;}
  const rate=getCommRate(barber);
  const total=cart.reduce((a,b)=>a+getPrice(b),0);
  const totalCommission=cart.reduce((a,b)=>a+Math.round(getPrice(b)*rate),0);
  const tsISO=getSelectedTimestamp();
  const tx={
    id:Date.now(),timestamp:tsISO,
    time:new Date(tsISO).toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'}),
    date:new Date(tsISO).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'}),
    orNumber:nextOR(),queueNumber:nextQ(),
    barber,client,phone,notes,
    cart:JSON.parse(JSON.stringify(cart)),
    services:cart.map(i=>i.name).join(', '),
    total,totalCommission,commRate:rate,
    payment:payMethod,isAfterHours:isAfterHours(barber),isLate:bd.todayLate||false,isManual:dateOverrideActive,
    booking:selectedBooking?{...selectedBooking}:null
  };
  if(selectedBooking?.date&&selectedBooking?.slot){
    const bId='bk-'+Date.now();
    bookings.push({id:bId,date:selectedBooking.date,slot:selectedBooking.slot,barber,clientName:client,phone,status:'confirmed',txId:tx.id});
    saveBookings();
    setBarberStatus(barber,'engaged');
  }
  txLog.push(tx);saveDB();
  toast('Saved — '+peso(total)+' · Commission: '+peso(totalCommission),'ok');
  if(printMode!=='none')doPrint(tx);
  renderHomeDashboard();
  resetForm();
}

// ── Print ─────────────────────────────────────────────────────────────────────
function printClientReceipt(tx){
  const rate=tx.commRate||0.40;
  const VAT_RATE=0.12;
  const vatAmt=Math.round(tx.total*VAT_RATE/(1+VAT_RATE));
  const vatableSales=tx.total-vatAmt;
  const shop=settings||{};
  const svcsHtml=(tx.cart||[]).map(item=>{
    const pr=getPrice(item);
    return `<tr><td style="padding:3px 0;font-size:12px">${item.name}</td><td style="padding:3px 0;text-align:right;font-size:12px;font-weight:700">₱${pr.toLocaleString('en-PH')}</td></tr>`;
  }).join('');
  const win=window.open('','_blank','width=380,height=700');if(!win)return;
  win.document.write(`<!DOCTYPE html><html><head><title>Client Receipt ${tx.orNumber}</title>
  <style>body{font-family:'Courier New',monospace;font-size:12px;padding:16px;background:#fff;color:#000;max-width:300px;margin:0 auto}
  h2{text-align:center;font-family:Georgia,serif;font-size:15px;margin:0 0 2px}.c{text-align:center;font-size:10px;color:#555;margin-bottom:2px}
  .div{border-top:1px dashed #aaa;margin:7px 0}table{width:100%;border-collapse:collapse}
  .row{display:flex;justify-content:space-between;padding:2px 0;font-size:12px}.bold{font-weight:bold}.total{font-size:14px;font-weight:bold}
  .footer{text-align:center;font-size:10px;color:#888;margin-top:8px}</style></head><body>
  <h2>${shop.shopName||'SLICK &amp; DAPPER'}</h2><p class="c">BARBERSHOP · CLASSIC CUTS. MODERN STYLE.</p>
  ${shop.address?`<p class="c">${shop.address}</p>`:''}${shop.tin?`<p class="c">TIN: ${shop.tin}</p>`:''}${shop.dti?`<p class="c">DTI Reg: ${shop.dti}</p>`:''}
  <div class="div"></div>
  <div class="row"><span>OR No.:</span><span><b>${tx.orNumber||'—'}</b></span></div>
  <div class="row"><span>Date:</span><span>${fmtDT(tx.timestamp)}</span></div>
  <div class="row"><span>Queue #:</span><span>#${tx.queueNumber||'—'}</span></div>
  <div class="row"><span>Barber:</span><span>${tx.barber}</span></div>
  <div class="row"><span>Client:</span><span>${tx.client}</span></div>
  ${tx.phone?`<div class="row"><span>Phone:</span><span>${tx.phone}</span></div>`:''}
  ${tx.booking?`<div class="row"><span>Booking:</span><span>${tx.booking.date} @ ${tx.booking.slot}</span></div>`:''}
  <div class="div"></div><table>${svcsHtml}</table><div class="div"></div>
  <div class="row"><span>VATable Sales</span><span>₱${vatableSales.toLocaleString('en-PH')}</span></div>
  <div class="row"><span>VAT (12%)</span><span>₱${vatAmt.toLocaleString('en-PH')}</span></div>
  <div class="div"></div>
  <div class="row total"><span>TOTAL</span><span>₱${tx.total.toLocaleString('en-PH')}</span></div>
  <div class="row"><span>Payment</span><span>${tx.payment}</span></div>
  ${tx.notes?`<div class="div"></div><div style="font-size:10px;color:#666">Note: ${tx.notes}</div>`:''}
  <div class="div"></div>
  <p class="footer">Thank you for choosing ${shop.shopName||'Slick &amp; Dapper'}!<br>Walk-ins Welcome · Open Daily</p>
  </body></html>`);
  win.document.close();win.focus();setTimeout(()=>win.print(),400);
}

function printBarberReceipt(tx){
  const rate=tx.commRate||0.40,shop=settings||{};
  const svcsHtml=(tx.cart||[]).map(item=>{
    const pr=getPrice(item),co=Math.round(pr*rate);
    return `<tr><td style="padding:3px 0;font-size:12px">${item.name}</td><td style="padding:3px 0;text-align:right;font-size:12px">₱${pr.toLocaleString('en-PH')}</td><td style="padding:3px 0;text-align:right;font-size:12px;color:#1a6b3a">₱${co.toLocaleString('en-PH')}</td></tr>`;
  }).join('');
  const rateLabel=tx.isAfterHours?`${Math.round(rate*100)}% after-hours`:`${Math.round(rate*100)}%`;
  const win=window.open('','_blank','width=380,height=700');if(!win)return;
  win.document.write(`<!DOCTYPE html><html><head><title>Barber Copy — ${tx.barber}</title>
  <style>body{font-family:'Courier New',monospace;font-size:12px;padding:16px;background:#fff;color:#000;max-width:300px;margin:0 auto}
  h2{text-align:center;font-family:Georgia,serif;font-size:15px;margin:0 0 2px}.c{text-align:center;font-size:10px;color:#555;margin-bottom:2px}
  .div{border-top:1px dashed #aaa;margin:7px 0}table{width:100%;border-collapse:collapse}
  .row{display:flex;justify-content:space-between;padding:2px 0;font-size:12px}.bold{font-weight:bold}
  .barber-copy{text-align:center;font-size:10px;background:#f5f5f5;border:1px dashed #ccc;padding:4px;margin-bottom:8px;font-weight:bold;letter-spacing:1px}
  th{font-size:9px;color:#888;text-transform:uppercase;padding:3px 0;border-bottom:1px solid #ddd;text-align:right}th:first-child{text-align:left}</style></head><body>
  <div class="barber-copy">⚡ BARBER COPY</div>
  <h2>${shop.shopName||'SLICK &amp; DAPPER'}</h2><p class="c">BARBERSHOP</p><div class="div"></div>
  <div class="row"><span>Date:</span><span>${fmtDT(tx.timestamp)}</span></div>
  <div class="row"><span>Barber:</span><span><b>${tx.barber}</b></span></div>
  <div class="row"><span>Client:</span><span>${tx.client}</span></div>
  ${tx.booking?`<div class="row"><span>Booking:</span><span>${tx.booking.date} @ ${tx.booking.slot}</span></div>`:''}
  <div class="div"></div>
  <table><thead><tr><th>Service</th><th style="text-align:right">Price</th><th style="text-align:right">Commission</th></tr></thead>
  <tbody>${svcsHtml}</tbody></table><div class="div"></div>
  <div class="row"><span>Total Revenue</span><span><b>₱${tx.total.toLocaleString('en-PH')}</b></span></div>
  <div class="row bold" style="color:#1a6b3a"><span>Total Commission (${rateLabel})</span><span>₱${(tx.totalCommission||0).toLocaleString('en-PH')}</span></div>
  <div class="row"><span>Payment Mode</span><span>${tx.payment}</span></div>
  ${tx.isLate?'<div style="font-size:10px;color:#c0392b;margin-top:4px">⚠ Late rate applied — no floor guarantee today</div>':''}
  <div class="div"></div>
  <p style="text-align:center;font-size:10px;color:#888">Keep this copy for your records.</p>
  </body></html>`);
  win.document.close();win.focus();setTimeout(()=>win.print(),400);
}

function doPrint(tx){
  if(printMode==='receipt')printClientReceipt(tx);
  else if(printMode==='barber')printBarberReceipt(tx);
  else if(printMode==='both'){printClientReceipt(tx);setTimeout(()=>printBarberReceipt(tx),800);}
}

// ── Manual Entry ──────────────────────────────────────────────────────────────
function openManualEntry(){
  manualCart=[];
  const msel=document.getElementById('me-barber');msel.innerHTML='<option value="">Select…</option>';
  Object.keys(barberData).forEach(b=>{const o=document.createElement('option');o.value=b;o.textContent=b;msel.appendChild(o);});
  const now=new Date();const local=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  document.getElementById('me-datetime').value=local;
  document.getElementById('me-custom-wrap').style.display='none';
  document.getElementById('me-svc-wrap').style.display='';
  document.getElementById('me-custom-name').value='';
  renderManualCart();document.getElementById('manual-modal').classList.add('show');
}

function closeManualEntry(){document.getElementById('manual-modal').classList.remove('show');manualCart=[];}

function addManualSvc(){
  const cat=document.getElementById('me-cat').value;
  const price=parseFloat(document.getElementById('me-price').value)||0;
  let qty=parseInt(document.getElementById('me-qty').value)||1;
  if(qty<1)qty=1;if(qty>50)qty=50;
  if(!cat){toast('Select a category','err');return;}
  if(cat==='__OTHER__'){
    const customName=document.getElementById('me-custom-name').value.trim();
    if(!customName){toast('Enter a product / item name','err');return;}
    if(price<=0){toast('Enter a price','err');return;}
    for(let i=0;i<qty;i++)manualCart.push({cat:'Other / Products',name:customName,price,plus:false});
    document.getElementById('me-cat').value='';document.getElementById('me-custom-name').value='';
    document.getElementById('me-custom-wrap').style.display='none';document.getElementById('me-svc-wrap').style.display='';
    document.getElementById('me-price').value='';document.getElementById('me-qty').value='1';
    renderManualCart();toast(qty>1?('Added '+qty+'× '+customName):('Added '+customName),'ok');return;
  }
  const idVal=document.getElementById('me-svc').value;
  if(!idVal){toast('Select a service','err');return;}
  const item=serviceMenu.find(s=>String(s.id)===idVal);if(!item)return;
  for(let i=0;i<qty;i++)manualCart.push({cat:item.cat,name:item.name,price,plus:false});
  document.getElementById('me-cat').value='';
  const sv=document.getElementById('me-svc');sv.innerHTML='<option value="">Choose service…</option>';sv.disabled=true;
  document.getElementById('me-price').value='';document.getElementById('me-qty').value='1';
  renderManualCart();toast(qty>1?('Added '+qty+'× '+item.name):('Added '+item.name),'ok');
}

function removeManualSvc(idx){manualCart.splice(idx,1);renderManualCart();}

function renderManualCart(){
  const list=document.getElementById('me-svc-list');
  const rate=parseFloat(document.getElementById('me-rate').value)||0.40;
  const total=manualCart.reduce((a,b)=>a+b.price,0);
  const comm=manualCart.reduce((a,b)=>a+Math.round(b.price*rate),0);
  document.getElementById('me-total').textContent=peso(total);
  document.getElementById('me-comm').textContent=peso(comm);
  if(!manualCart.length){list.innerHTML='<div style="color:var(--t3);font-size:11px;padding:5px">No services.</div>';return;}
  const groups=[];
  manualCart.forEach((s,i)=>{
    const last=groups[groups.length-1];
    if(last&&last.cat===s.cat&&last.name===s.name&&last.price===s.price){last.idxs.push(i);}
    else groups.push({cat:s.cat,name:s.name,price:s.price,idxs:[i]});
  });
  list.innerHTML=groups.map(g=>{
    const qty=g.idxs.length,lineTotal=g.price*qty;
    return `<div class="manual-svc-item">
      <span class="msi-cat">${g.cat}</span>
      <span class="msi-name">${g.name}${qty>1?` <span style="color:var(--gold);font-weight:700">×${qty}</span>`:''}</span>
      <span class="msi-price">${peso(lineTotal)}${qty>1?` <span style="color:var(--t3);font-weight:400">(${peso(g.price)} ea)</span>`:''}</span>
      <button class="msi-del" onclick="removeManualSvc(${g.idxs[g.idxs.length-1]})" title="${qty>1?'Remove one':'Remove'}">✕</button>
    </div>`;
  }).join('');
}

function saveManualEntry(){
  const barber=document.getElementById('me-barber').value,client=document.getElementById('me-client').value.trim();
  const phone=document.getElementById('me-phone').value.trim(),dtVal=document.getElementById('me-datetime').value;
  const payment=document.getElementById('me-payment').value,rate=parseFloat(document.getElementById('me-rate').value)||0.40;
  const notes=document.getElementById('me-notes').value.trim();
  if(!barber){toast('Select a barber','err');return;}if(!client){toast('Enter client name','err');return;}
  if(!manualCart.length){toast('Add at least one service','err');return;}if(!dtVal){toast('Enter date and time','err');return;}
  const tsISO=new Date(dtVal).toISOString();
  const total=manualCart.reduce((a,b)=>a+b.price,0),totalCommission=manualCart.reduce((a,b)=>a+Math.round(b.price*rate),0);
  const tx={id:Date.now(),timestamp:tsISO,time:new Date(tsISO).toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'}),date:new Date(tsISO).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'}),orNumber:nextOR(),queueNumber:nextQ(),barber,client,phone,notes,cart:JSON.parse(JSON.stringify(manualCart)),services:manualCart.map(i=>i.name).join(', '),total,totalCommission,commRate:rate,payment,isAfterHours:false,isLate:false,isManual:true};
  txLog.push(tx);saveDB();closeManualEntry();toast('Manual entry saved — '+peso(total),'ok');
  if(document.getElementById('db-panel').classList.contains('show'))renderAllViews();
  renderAdminTxList();renderHomeDashboard();
}

// ── CSV Import ────────────────────────────────────────────────────────────────
function openImport(){pendingImport=[];document.getElementById('import-preview').style.display='none';document.getElementById('import-status').textContent='';document.getElementById('import-confirm-btn').style.display='none';document.getElementById('csv-file-input').value='';document.getElementById('import-modal').classList.add('show');}
function closeImport(){document.getElementById('import-modal').classList.remove('show');}
function onDragOver(e){e.preventDefault();document.getElementById('import-drop').classList.add('dragover');}
function onDrop(e){e.preventDefault();document.getElementById('import-drop').classList.remove('dragover');if(e.dataTransfer.files[0])processCSVFile(e.dataTransfer.files[0]);}
function onFileSelected(e){if(e.target.files[0])processCSVFile(e.target.files[0]);}

function parseCSVLine(line){const r=[];let cur='',inQ=false;for(let i=0;i<line.length;i++){if(line[i]==='"'){if(inQ&&line[i+1]==='"'){cur+='"';i++;}else inQ=!inQ;}else if(line[i]===','&&!inQ){r.push(cur);cur='';}else cur+=line[i];}r.push(cur);return r;}

function processCSVFile(file){
  if(!file.name.endsWith('.csv')){toast('Select a .csv file','err');return;}
  const reader=new FileReader();
  reader.onload=function(e){
    const lines=e.target.result.split('\n').map(l=>l.trim()).filter(l=>l.length>0);
    if(lines.length<2){document.getElementById('import-status').textContent='File empty.';return;}
    const headers=parseCSVLine(lines[0]).map(h=>h.trim().toLowerCase().replace(/[^a-z0-9]/g,'_'));
    const records=[];for(let i=1;i<lines.length;i++){const vals=parseCSVLine(lines[i]);if(vals.length<2)continue;const row={};headers.forEach((h,idx)=>row[h]=vals[idx]||'');records.push(row);}
    const txMap={};
    records.forEach(row=>{
      const ts=row.timestamp||row.date||row.datetime||new Date().toISOString();
      const barber=row.barber||row.barber_name||'';const client=row.client||row.client_name||'';
      const total=parseFloat((row.total____||row.total||'0').replace(/[₱,]/g,''))||0;
      const payment=row.payment||'Cash';const notes=row.notes||'';
      const key=ts+'|'+barber+'|'+client;
      if(!txMap[key]){let pd=new Date(ts);if(isNaN(pd))pd=new Date();txMap[key]={id:Date.now()+Math.random(),timestamp:pd.toISOString(),time:pd.toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'}),date:pd.toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'}),orNumber:nextOR(),queueNumber:nextQ(),barber,client,phone:row.phone||'',notes,cart:[],services:row.services||'',total,totalCommission:0,commRate:0.40,payment,isManual:true,isImported:true,isAfterHours:false,isLate:false};}
      const svcName=row.service||row.service_name||row.services||'';const svcCat=row.category||'Imported';const svcPrice=parseFloat((row.price____||row.price||'0').replace(/[₱,]/g,''))||0;
      if(svcName&&svcPrice>0){txMap[key].cart.push({cat:svcCat,name:svcName,price:svcPrice,plus:false});txMap[key].totalCommission+=Math.round(svcPrice*0.40);}
    });
    pendingImport=Object.values(txMap);
    const prev=document.getElementById('import-preview');prev.style.display='block';
    prev.textContent=`Found ${pendingImport.length} transactions.\n\nPreview:\n`+pendingImport.slice(0,3).map(t=>`• ${fmtDate(t.timestamp)} | ${t.barber} | ${t.client} | ${peso(t.total)}`).join('\n');
    document.getElementById('import-status').textContent=`Ready to import ${pendingImport.length} record(s).`;
    document.getElementById('import-confirm-btn').style.display='inline-flex';
  };reader.readAsText(file);
}

function confirmImport(){
  if(!pendingImport.length){toast('No data','err');return;}
  txLog.push(...pendingImport);saveDB();pendingImport=[];closeImport();toast('Imported!','ok');
  if(document.getElementById('db-panel').classList.contains('show'))renderAllViews();
  renderAdminTxList();renderHomeDashboard();
}
