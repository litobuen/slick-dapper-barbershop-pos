// ─────────────────────────────────────────────────────────────────────────────
// config.js — Constants, global state, time slots
// ─────────────────────────────────────────────────────────────────────────────

const DB_KEY         = 'sd_pos_v9_tx';
const BARBER_DB_KEY  = 'sd_pos_v9_barbers';
const SETTINGS_KEY   = 'sd_pos_v9_settings';
const USERS_KEY      = 'sd_pos_v9_users';
const BOOKINGS_KEY   = 'sd_pos_v9_bookings';
const SESSION_KEY    = 'sd_pos_v9_session';
const SVC_KEY        = 'sd_pos_v9_services';

// Time slots: 9am–8pm, 45-min intervals
const SLOT_START = 9, SLOT_END = 20, SLOT_DURATION = 45;
function buildTimeSlots(){
  const slots=[];let h=SLOT_START,m=0;
  while(h<SLOT_END||(h===SLOT_END&&m===0)){
    const hh=h.toString().padStart(2,'0'),mm=m.toString().padStart(2,'0');
    const suffix=h<12?'AM':h===12?'PM':'PM';
    const h12=h>12?h-12:h===0?12:h;
    slots.push({value:`${hh}:${mm}`,label:`${h12}:${mm} ${suffix}`});
    m+=SLOT_DURATION;if(m>=60){h+=Math.floor(m/60);m=m%60;}
  }
  return slots;
}
const TIME_SLOTS=buildTimeSlots();

// ── Global State ──────────────────────────────────────────────────────────────
let txLog=[], barberData={}, bookings=[], userList=[], settings={}, serviceMenu=[], currentUser=null;
let cart=[], payMethod='', activePeriod='today', activeTab='dashboard';
let txSortField='date', txSortDir='desc';
let adminTxSortField='date', adminTxSortDir='desc';
let customFrom=null, customTo=null, printMode='none';
let manualCart=[], pendingImport=[];
let orCounter=1000, queueCounter=0;
let dateOverrideActive=false;
let selectedBooking=null;
let calViewYear=new Date().getFullYear(), calViewMonth=new Date().getMonth();
let editingBarber=null, editingSvc=null;
let activeOutcomeBookingId=null;
let editingBarberName=null;
let dashGranularity='daily';
let attEditTarget=null;
