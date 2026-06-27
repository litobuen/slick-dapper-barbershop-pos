// ─────────────────────────────────────────────────────────────────────────────
// cart.js — Cart, receipt rendering, payment, date override, reset
// ─────────────────────────────────────────────────────────────────────────────

function addToCart(){
  const barber=document.getElementById('sel-barber').value;
  const bd=barber?barberData[barber]:null;
  if(!barber||!bd||(bd.status!=='available'&&bd.status!=='engaged'&&bd.status!=='break')){toast('Select an active barber first','err');return;}
  const cat=document.getElementById('sel-cat').value,idVal=document.getElementById('sel-svc').value;
  if(!cat||!idVal){toast('Select a category and service','err');return;}
  const item=serviceMenu.find(s=>String(s.id)===idVal);if(!item)return;
  cart.push({cat:item.cat,name:item.name,price:item.price,plus:!!item.plus});
  document.getElementById('sel-cat').value='';
  const sv=document.getElementById('sel-svc');sv.innerHTML='<option value="">Choose service…</option>';sv.disabled=true;
  document.getElementById('price-box').textContent='—';
  renderCart();renderReceipt();onBarberChange();
}

function removeFromCart(idx){cart.splice(idx,1);renderCart();renderReceipt();onBarberChange();}

function renderCart(){
  const area=document.getElementById('cart-area'),badge=document.getElementById('badge-ct');
  if(!cart.length){badge.style.display='none';area.innerHTML='<div class="empty-hint">No services added yet.<br>Use the dropdowns above to select.</div>';return;}
  badge.style.display='inline-block';badge.textContent=cart.length+' service'+(cart.length!==1?'s':'');
  const groups=groupCart(cart);let html='';
  Object.entries(groups).forEach(([cat,items])=>{
    const catTot=items.reduce((a,b)=>a+getPrice(b),0);
    html+=`<div class="cat-grp"><div class="cat-grp-hd"><span>${cat}</span><span class="cct">${items.length}x</span><span class="ctot">${peso(catTot)}</span></div>`;
    items.forEach(item=>{
      html+=`<div class="svc-row"><div class="svc-nm">${item.name}</div><div class="svc-pr">${peso(getPrice(item))}</div>
        <button class="del-btn" onclick="removeFromCart(${item.idx})"><svg width="7" height="7" viewBox="0 0 7 7" fill="none"><path d="M1 1l5 5M6 1L1 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></div>`;
    });
    html+='</div>';
  });
  area.innerHTML=html;
}

function renderReceipt(){
  const body=document.getElementById('rcpt-body'),totEl=document.getElementById('total-val'),commEl=document.getElementById('comm-summary');
  const barberName=document.getElementById('sel-barber').value;
  const rate=barberName?getCommRate(barberName):settings.commissionRate||0.40;
  const rateLabel=isAfterHours(barberName)?`${Math.round(rate*100)}% after-hours`:`${Math.round(rate*100)}%`;
  if(!cart.length){body.innerHTML='<div class="r-empty">No services selected yet.</div>';totEl.textContent='₱0';commEl.textContent='';return;}
  const groups=groupCart(cart);let total=0,totalComm=0,html='';
  Object.entries(groups).forEach(([cat,items])=>{
    const catTot=items.reduce((a,b)=>a+getPrice(b),0);total+=catTot;
    html+=`<div class="r-cat-blk"><div class="r-cat-hd">${cat}</div>`;
    items.forEach(item=>{
      const pr=getPrice(item),co=Math.round(pr*rate);totalComm+=co;
      html+=`<div class="r-line"><div class="r-ln-name">${item.name}</div>
        <div class="r-ln-right"><div class="r-ln-price">${peso(pr)}</div><div class="r-ln-comm">comm: ${peso(co)}</div></div></div>`;
    });
    if(items.length>1)html+=`<div class="r-sub"><span class="r-sub-l">Subtotal</span><span class="r-sub-v">${peso(catTot)}</span></div>`;
    html+='</div>';
  });
  body.innerHTML=html;totEl.textContent=peso(total);commEl.textContent=`Commission (${rateLabel}): ${peso(totalComm)}`;
}

function setPay(m){payMethod=m;['Cash','GCash','Other'].forEach(x=>document.getElementById('po-'+x.toLowerCase()).classList.toggle('on',x===m));}

function togglePrint(m){
  printMode=m;
  ['none','receipt','barber','both'].forEach(x=>{const el=document.getElementById('popt-'+x);if(el)el.classList.toggle('active',x===m);});
  updateDeviceBar();
}

function toggleDateOverride(){
  dateOverrideActive=document.getElementById('date-override-chk').checked;
  document.getElementById('inp-date-manual').style.display=dateOverrideActive?'':'none';
  if(!dateOverrideActive)document.getElementById('inp-date').value=new Date().toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'});
}

function onManualDateChange(){
  const v=document.getElementById('inp-date-manual').value;
  if(v)document.getElementById('inp-date').value=new Date(v).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'});
}

function getSelectedTimestamp(){
  if(dateOverrideActive){const v=document.getElementById('inp-date-manual').value;if(v)return new Date(v).toISOString();}
  return new Date().toISOString();
}

function resetForm(){
  cart=[];payMethod='';selectedBooking=null;
  ['sel-barber','inp-client','inp-phone','inp-notes'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  document.getElementById('barber-pill').classList.remove('show');
  document.getElementById('after-hours-pill').classList.remove('show');
  document.getElementById('booking-confirmed-badge').classList.remove('show');
  document.getElementById('clear-booking-btn').style.display='none';
  document.getElementById('booking-calendar-wrap').style.display='none';
  document.getElementById('date-override-chk').checked=false;dateOverrideActive=false;
  document.getElementById('inp-date-manual').style.display='none';
  document.getElementById('sel-cat').value='';
  const sv=document.getElementById('sel-svc');sv.innerHTML='<option value="">Choose service…</option>';sv.disabled=true;
  document.getElementById('price-box').textContent='—';
  ['Cash','GCash','Other'].forEach(x=>document.getElementById('po-'+x.toLowerCase()).classList.remove('on'));
  document.getElementById('barber-inactive-warning').classList.remove('show');
  document.getElementById('add-svc-btn').disabled=false;
  renderCart();renderReceipt();
  document.getElementById('inp-date').value=new Date().toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'});
}
