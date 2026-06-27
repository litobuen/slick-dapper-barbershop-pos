// ─────────────────────────────────────────────────────────────────────────────
// sms.js — Semaphore SMS notifications (Philippines)
// ─────────────────────────────────────────────────────────────────────────────

async function sendSMS(toNumber,message){
  const apiKey=settings.semaphoreKey||'';
  const senderName=(settings.smsSenderName||'SLICKDAPPER').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,11);
  if(!apiKey){console.warn('SMS skipped: no Semaphore API key configured.');return{ok:false,reason:'No API key'};}
  if(!toNumber){console.warn('SMS skipped: no phone number.');return{ok:false,reason:'No phone number'};}
  try{
    const body=new URLSearchParams({apikey:apiKey,number:toNumber.replace(/[^+0-9]/g,''),message,sendername:senderName});
    const res=await fetch('https://api.semaphore.co/api/v4/messages',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString()});
    const data=await res.json();
    console.log('SMS sent:',data);return{ok:true,data};
  }catch(e){
    const isCors=e.message&&e.message.includes('Failed to fetch');
    const reason=isCors?"Semaphore's API can't be called directly from a browser (no CORS support) — it needs a server-side relay.":e.message;
    return{ok:false,reason,isCors};
  }
}

function buildBookingSMSForBarber(barberName,clientName,clientPhone,dateLabel,slotLabel,services){
  const shop=settings.shopName||'Slick & Dapper';
  const svcList=services&&services.length?services.join(', '):'Walk-in';
  return[`Hi ${barberName}! New booking at ${shop}.`,`Client: ${clientName}${clientPhone?' / '+clientPhone:''}`,`Date: ${dateLabel}`,`Time: ${slotLabel}`,`Services: ${svcList}`,`Please be ready. - ${shop}`].join('\n');
}

function buildCancellationSMSForBarber(barberName,clientName,dateLabel,slotLabel,outcome){
  const shop=settings.shopName||'Slick & Dapper';
  const outcomeLabel={completed:'Completed',missed:'Client Missed',rescheduled:'Rescheduled',cancelled:'Cancelled'}[outcome]||outcome;
  return `Hi ${barberName}! Booking update at ${shop}.\nClient: ${clientName}\nDate: ${dateLabel} @ ${slotLabel}\nStatus: ${outcomeLabel}\n- ${shop}`;
}

async function sendBookingSMSToBarber(barberName,clientName,clientPhone,dateLabel,slotLabel,services){
  const bd=barberData[barberName];
  if(!bd||!bd.phone){toast('SMS: no phone number for '+barberName,'info');return;}
  const msg=buildBookingSMSForBarber(barberName,clientName,clientPhone,dateLabel,slotLabel,services);
  const result=await sendSMS(bd.phone,msg);
  if(result.ok)toast('📱 SMS sent to '+barberName+' ('+bd.phone+')','ok');
  else if(result.reason==='No API key')toast('📱 SMS skipped — add Semaphore API key in Admin → Settings','info');
  else toast('📱 SMS failed: '+(result.reason||'unknown error'),'err');
}

function buildPayslipSMSText(name,fromISO,toISO,pay){
  const shop=settings.shopName||'Slick & Dapper';
  const lines=[`${shop} — Payslip for ${name}`,`Period: ${fmtDate(fromISO)} - ${fmtDate(toISO)}`,`Days worked: ${pay.dayCount}`,`Revenue: ${peso(pay.revenue)}`,`Commission: ${peso(pay.totalComm)}`];
  if(pay.floorDaysCount>0)lines.push(`Floor applied: ${pay.floorDaysCount} day(s) @ ${peso(pay.floor)}`);
  lines.push(`TOTAL PAY: ${peso(pay.totalPay)}`);
  lines.push(`- ${shop}`);
  return lines.join('\n');
}

async function sendPayslipSMS(name,fromISO,toISO){
  if(!fromISO||!toISO){toast('Select a date range first','err');return;}
  const bd=barberData[name]||{};
  if(!bd.phone){toast('No phone number for '+name,'err');return;}
  const fDate=new Date(fromISO);fDate.setHours(0,0,0,0);
  const tDate=new Date(toISO);tDate.setHours(23,59,59,999);
  const filtered=txLog.filter(tx=>tx.barber===name&&new Date(tx.timestamp)>=fDate&&new Date(tx.timestamp)<=tDate);
  const pay=computeBarberPay(name,filtered);
  if(!pay.dayCount){toast('No transactions in selected period for '+name,'err');return;}
  const msg=buildPayslipSMSText(name,fromISO,toISO,pay);
  toast('Sending payslip SMS to '+name+'...','info');
  const result=await sendSMS(bd.phone,msg);
  if(result.ok)toast('📱 Payslip SMS sent to '+name+' ('+bd.phone+')','ok');
  else if(result.reason==='No API key')toast('📱 SMS skipped — add Semaphore API key in Admin → Settings','info');
  else if(result.isCors)toast('📱 SMS blocked by browser (CORS) — Semaphore requires a server-side relay','err');
  else toast('📱 SMS failed: '+(result.reason||'unknown error'),'err');
}

async function testSMSToBarber(name){
  const bd=barberData[name];
  if(!bd||!bd.phone){toast('No phone for '+name,'err');return;}
  const msg=`Hi ${name}! This is a test SMS from ${settings.shopName||'Slick & Dapper'} POS. Your notifications are working correctly.`;
  toast('Sending test SMS to '+name+'...','info');
  const r=await sendSMS(bd.phone,msg);
  if(r.ok)toast('✓ Test SMS sent to '+name+' ('+bd.phone+')','ok');
  else if(r.reason==='No API key')toast('Add Semaphore API key first','err');
  else if(r.isCors)toast('📱 SMS blocked by browser (CORS) — Semaphore requires a server-side relay, see Settings → SMS','err');
  else toast('SMS failed: '+(r.reason||'error'),'err');
}

async function testSMS(){
  const barber=Object.entries(barberData).find(([,bd])=>bd.phone);
  if(!barber){toast('No barber phones configured','err');return;}
  await testSMSToBarber(barber[0]);
}
