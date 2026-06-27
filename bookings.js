// ─────────────────────────────────────────────────────────────────────────────
// bookings.js — Booking calendar, queue monitor, outcomes
// ─────────────────────────────────────────────────────────────────────────────

function toggleBookingCalendar(){
  const wrap=document.getElementById('booking-calendar-wrap');
  if(wrap.style.display==='none'){wrap.style.display='';renderBookingCalendar();}
  else{wrap.style.display='none';}
}

function renderBookingCalendar(){
  const barberName=document.getElementById('sel-barber').value;
  const wrap=document.getElementById('booking-calendar-wrap');
  const today=new Date();
  const firstDay=new Date(calViewYear,calViewMonth,1);
  const lastDay=new Date(calViewYear,calViewMonth+1,0);
  const monthLabel=firstDay.toLocaleDateString('en-PH',{month:'long',year:'numeric'});
  const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let calHtml=`<div class="booking-calendar">
    <div class="cal-header">
      <button class="cal-nav" onclick="calNav(-1)">◀</button>
      <div class="cal-title">${monthLabel}</div>
      <button class="cal-nav" onclick="calNav(1)">▶</button>
    </div>
    <div class="cal-grid">
      ${days.map(d=>`<div class="cal-day-hd">${d}</div>`).join('')}`;
  for(let i=0;i<firstDay.getDay();i++) calHtml+=`<div class="cal-day other-month"></div>`;
  for(let d=1;d<=lastDay.getDate();d++){
    const date=new Date(calViewYear,calViewMonth,d);
    const dateStr=date.toISOString().slice(0,10);
    const isToday=date.toDateString()===today.toDateString();
    const isPast=date<new Date(today.toDateString());
    const isSel=selectedBooking&&selectedBooking.date===dateStr;
    let cls='cal-day';
    if(isToday)cls+=' today';if(isSel)cls+=' selected';if(isPast)cls+=' disabled';
    calHtml+=`<div class="${cls}" onclick="${isPast?'':'selectCalDay(\''+dateStr+'\')'}">${d}</div>`;
  }
  calHtml+=`</div>`;
  if(selectedBooking?.date){
    calHtml+=`<div class="timeslot-grid">`;
    const bookedSlots=bookings.filter(b=>b.date===selectedBooking.date&&b.barber===barberName&&b.status!=='completed'&&b.status!=='cancelled'&&b.status!=='missed').map(b=>b.slot);
    const nowH=new Date().getHours(),nowM=new Date().getMinutes();
    const isToday=selectedBooking.date===new Date().toISOString().slice(0,10);
    TIME_SLOTS.forEach(slot=>{
      const [sh,sm]=slot.value.split(':').map(Number);
      const isPast=isToday&&(sh<nowH||(sh===nowH&&sm<=nowM));
      const isBooked=bookedSlots.includes(slot.value);
      const isSel=selectedBooking?.slot===slot.value;
      let cls='timeslot';
      if(isPast)cls+=' past';else if(isBooked)cls+=' booked';else if(isSel)cls+=' selected';else cls+=' available';
      const disabled=isPast||isBooked;
      calHtml+=`<button class="${cls}" ${disabled?'disabled':''} ${disabled?'':'onclick="selectSlot(\''+slot.value+'\')"'}>${slot.label}</button>`;
    });
    calHtml+=`</div>`;
  }
  calHtml+=`</div>`;
  if(selectedBooking?.date&&selectedBooking?.slot){
    calHtml+=`<div style="margin-top:8px;display:flex;gap:7px">
      <button class="mbtn mbtn-teal" onclick="confirmBooking()" style="flex:1">✓ Confirm Booking</button>
    </div>`;
  }
  wrap.innerHTML=calHtml;
}

function calNav(dir){
  calViewMonth+=dir;
  if(calViewMonth>11){calViewMonth=0;calViewYear++;}
  else if(calViewMonth<0){calViewMonth=11;calViewYear--;}
  renderBookingCalendar();
}

function selectCalDay(dateStr){
  if(!selectedBooking)selectedBooking={date:'',slot:'',barberName:''};
  selectedBooking.date=dateStr;selectedBooking.slot='';renderBookingCalendar();
}

function selectSlot(slot){if(!selectedBooking)return;selectedBooking.slot=slot;renderBookingCalendar();}

function confirmBooking(){
  if(!selectedBooking?.date||!selectedBooking?.slot){toast('Select a date and time slot','err');return;}
  const barberName=document.getElementById('sel-barber').value;
  if(!barberName){toast('Select a barber first','err');return;}
  selectedBooking.barberName=barberName;
  const slotObj=TIME_SLOTS.find(s=>s.value===selectedBooking.slot);
  const dateLabel=new Date(selectedBooking.date+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
  const clientName=document.getElementById('inp-client').value.trim()||'(unnamed)';
  const clientPhone=document.getElementById('inp-phone').value.trim();
  const svcNames=cart.map(i=>i.name);
  document.getElementById('booking-confirmed-badge').classList.add('show');
  document.getElementById('booking-badge-txt').textContent=`${dateLabel} · ${slotObj?.label} · ${barberName}`;
  document.getElementById('clear-booking-btn').style.display='';
  document.getElementById('booking-calendar-wrap').style.display='none';
  toast('Booking confirmed: '+slotObj?.label+' on '+dateLabel,'ok');
  updateQueueMonitor();
  sendBookingSMSToBarber(barberName,clientName,clientPhone,dateLabel,slotObj?.label||selectedBooking.slot,svcNames);
}

function clearBooking(){
  selectedBooking=null;
  document.getElementById('booking-confirmed-badge').classList.remove('show');
  document.getElementById('clear-booking-btn').style.display='none';
  document.getElementById('booking-calendar-wrap').style.display='none';
}

// ── Queue Monitor ─────────────────────────────────────────────────────────────
function openQueue(){document.getElementById('queue-panel').classList.add('show');updateQueueMonitor();}
function closeQueue(){document.getElementById('queue-panel').classList.remove('show');}

function updateQueueMonitor(){
  const engaged=Object.entries(barberData).filter(([,bd])=>bd.status==='engaged');
  const ns=document.getElementById('queue-now-serving');if(!ns)return;
  if(engaged.length){
    ns.innerHTML=`<div style="max-width:700px;margin:0 auto 16px">
      <div style="font-size:10px;font-weight:700;color:var(--teal);text-transform:uppercase;letter-spacing:2px;margin-bottom:10px">Now Serving</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px">
        ${engaged.map(([name])=>`<div style="background:#17a58918;border:1px solid #17a58940;border-radius:var(--r);padding:14px;text-align:center">
          <div style="width:48px;height:48px;border-radius:50%;background:var(--gdim);border:2px solid var(--gold);display:flex;align-items:center;justify-content:center;font-family:'Playfair Display',serif;font-size:17px;color:var(--gold);margin:0 auto 8px;font-weight:700">${initials(name)}</div>
          <div style="font-size:16px;font-weight:700;color:var(--teal)">${name}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:3px">Now Serving</div>
        </div>`).join('')}
      </div>
    </div>`;
  }else{ns.innerHTML='';}
  const today=new Date().toISOString().slice(0,10);
  const todayBookings=bookings.filter(b=>b.date===today&&b.status==='confirmed').sort((a,v)=>a.slot.localeCompare(v.slot));
  const wl=document.getElementById('queue-waiting-list');if(!wl)return;
  if(!todayBookings.length){wl.innerHTML='<div style="text-align:center;color:var(--t3);font-size:13px;padding:24px">No appointments today</div>';return;}
  wl.innerHTML=todayBookings.map((b,i)=>`<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);margin-bottom:6px">
    <div style="font-family:'Playfair Display',serif;font-size:22px;font-weight:900;color:var(--gold);min-width:36px">${i+1}</div>
    <div style="flex:1">
      <div style="font-size:13px;font-weight:700;color:var(--text)">${b.clientName||'Client'}</div>
      <div style="font-size:10px;color:var(--t3);margin-top:2px">📅 ${TIME_SLOTS.find(s=>s.value===b.slot)?.label||b.slot} · Barber: ${b.barber}</div>
    </div>
    <div style="display:flex;gap:5px">
      <button class="mbtn mbtn-teal" onclick="openBookingOutcome('${b.id}')" style="font-size:9px;padding:4px 9px">Update</button>
    </div>
  </div>`).join('');
  const devQ=document.getElementById('dev-queue-lbl');
  if(devQ)devQ.textContent=todayBookings.length>0?`${todayBookings.length} in queue`:'Online';
}

// ── Booking Outcome ───────────────────────────────────────────────────────────
function openBookingOutcome(id){
  const b=bookings.find(x=>x.id===id);if(!b)return;
  activeOutcomeBookingId=id;
  const slotLabel=TIME_SLOTS.find(s=>s.value===b.slot)?.label||b.slot;
  document.getElementById('booking-outcome-info').textContent=`${b.clientName||'Client'} · ${slotLabel} · Barber: ${b.barber}`;
  document.getElementById('booking-outcome-modal').classList.add('show');
}

function closeBookingOutcome(){document.getElementById('booking-outcome-modal').classList.remove('show');activeOutcomeBookingId=null;}

function setBookingOutcome(outcome){
  if(!activeOutcomeBookingId)return;
  const b=bookings.find(x=>x.id===activeOutcomeBookingId);
  if(b){
    b.status=outcome;
    if(outcome==='completed'||outcome==='missed'||outcome==='cancelled'){
      const bd=barberData[b.barber];
      if(bd&&bd.status==='engaged')setBarberStatus(b.barber,'available');
    }
    saveBookings();updateQueueMonitor();
    toast('Booking marked: '+outcome,'ok');
    if(outcome!=='completed'){
      const slotObj=TIME_SLOTS.find(s=>s.value===b.slot);
      const dateLabel=new Date(b.date+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
      const bd=barberData[b.barber];
      if(bd&&bd.phone){
        const msg=buildCancellationSMSForBarber(b.barber,b.clientName||'Client',dateLabel,slotObj?.label||b.slot,outcome);
        sendSMS(bd.phone,msg).then(r=>{if(r.ok)toast('📱 SMS update sent to '+b.barber,'ok');});
      }
    }
  }
  closeBookingOutcome();
}
