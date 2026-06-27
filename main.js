// ─────────────────────────────────────────────────────────────────────────────
// main.js — Clock, initialization, page load entry point
// This file runs LAST — all other JS files must be loaded before it
// ─────────────────────────────────────────────────────────────────────────────

function setClock(){
  const now=new Date();
  const ck=document.getElementById('clock');if(ck)ck.textContent=now.toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric'})+' · '+now.toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit'});
  const dt=document.getElementById('inp-date');if(dt&&!dateOverrideActive)dt.value=now.toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'});
  const rd=document.getElementById('r-date');if(rd)rd.textContent=now.toLocaleDateString('en-PH',{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  const qc=document.getElementById('queue-clock');if(qc)qc.textContent=now.toLocaleDateString('en-PH',{weekday:'long',year:'numeric',month:'long',day:'numeric'})+' · '+now.toLocaleTimeString('en-PH',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
}

// ── Early init — settings floor dropdown before admin panel opens ─────────────
(function(){
  const sl=document.getElementById('setting-floor');
  if(sl){
    for(let v=500;v<=1000;v+=50){
      const o=document.createElement('option');o.value=v;o.textContent='₱'+v;
      if(v===650)o.selected=true;sl.appendChild(o);
    }
  }
})();

// ── Boot sequence ─────────────────────────────────────────────────────────────
loadAll();
setClock();
setInterval(setClock,1000);
checkSession();
