// ─────────────────────────────────────────────────────────────────────────────
// storage.js — Load / Save (localStorage)
// ─────────────────────────────────────────────────────────────────────────────

function loadAll(){
  try{const r=localStorage.getItem(DB_KEY);if(r)txLog=JSON.parse(r);}catch(e){txLog=[];}
  try{const r=localStorage.getItem(BARBER_DB_KEY);if(r)barberData=JSON.parse(r);}catch(e){}
  try{const r=localStorage.getItem(SETTINGS_KEY);if(r)settings=JSON.parse(r);}catch(e){}
  try{const r=localStorage.getItem(USERS_KEY);if(r)userList=JSON.parse(r);}catch(e){}
  try{const r=localStorage.getItem(BOOKINGS_KEY);if(r)bookings=JSON.parse(r);}catch(e){}
  try{const r=localStorage.getItem(SVC_KEY);if(r)serviceMenu=JSON.parse(r);}catch(e){}

  if(!settings.shopName) settings={shopName:'Slick & Dapper Barbershop',address:'',tin:'',dti:'',commissionRate:0.40,afterHoursRate:0.50,dailyFloor:650};
  if(settings.attendanceSheetUrl===undefined) settings.attendanceSheetUrl='';
  if(settings.attendanceLastSync===undefined) settings.attendanceLastSync=null;
  if(!settings.gsheetCsvUrl || (settings.gsheetCsvUrl.includes('1hBOOIaCDVRuw_tAHZX8S7i0MBynk85RaVFac1Zptm9E') && !settings.gsheetCsvUrl.includes('gid='))){
    settings.gsheetCsvUrl='https://docs.google.com/spreadsheets/d/1hBOOIaCDVRuw_tAHZX8S7i0MBynk85RaVFac1Zptm9E/gviz/tq?tqx=out:csv&gid=2060746592';
  }
  if(!settings.gformUrl) settings.gformUrl='';
  if(!userList.length) userList=[{username:'admin',password:'admin123',role:'Admin'},{username:'cashier',password:'cashier123',role:'Cashier'}];
  if(!serviceMenu.length) seedServices();

  const defaults={
    Jerome: {schedule:'No fixed schedule',shiftStart:null,shiftEnd:null,commRate:40,dailyFloor:650,phone:'+639275052281',aliases:['Jerome']},
    Dean:   {schedule:'9:00 AM – 6:00 PM',shiftStart:9,shiftEnd:18,commRate:40,dailyFloor:650,phone:'+639543586894',aliases:['Dean','Puso']},
    Wendell:{schedule:'10:00 AM – 7:00 PM',shiftStart:10,shiftEnd:19,commRate:40,dailyFloor:650,phone:'+639276971986',aliases:['Wendell']}
  };
  Object.entries(defaults).forEach(([k,v])=>{
    if(!barberData[k]) barberData[k]={...v,status:'inactive',loginTime:null,logoutTime:null,timeLogs:[],todayLate:false};
    if(!barberData[k].phone) barberData[k].phone=v.phone;
    if(!barberData[k].aliases||!barberData[k].aliases.length) barberData[k].aliases=v.aliases;
  });
}

function saveDB(){try{localStorage.setItem(DB_KEY,JSON.stringify(txLog));}catch(e){}}
function saveBarbers(){try{localStorage.setItem(BARBER_DB_KEY,JSON.stringify(barberData));}catch(e){}}
function saveUsers(){try{localStorage.setItem(USERS_KEY,JSON.stringify(userList));}catch(e){}}
function saveBookings(){try{localStorage.setItem(BOOKINGS_KEY,JSON.stringify(bookings));}catch(e){}}
function saveSvcs(){try{localStorage.setItem(SVC_KEY,JSON.stringify(serviceMenu));}catch(e){}}
