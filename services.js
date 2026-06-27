// ─────────────────────────────────────────────────────────────────────────────
// services.js — Service menu seed data, dropdowns, admin management
// ─────────────────────────────────────────────────────────────────────────────

function seedServices(){
  const MENU=[
    {cat:'Haircut & Shave',items:[{n:'Slick Haircut',p:300},{n:'Dapper Finish',p:385},{n:'Beard Sculpting',p:250},{n:'Head Shave',p:300},{n:'Full Beard Shave',p:200},{n:'Haircut & Full Shave',p:600}]},
    {cat:'Haircut Option',items:[{n:'Basic Cut',p:300},{n:'Signature Cut',p:400},{n:'Premium Cut',p:550}]},
    {cat:'Hair Style',items:[{n:'Hair Art',p:220},{n:'Hair Tattoo',p:550,plus:true},{n:'Half Braid',p:440,plus:true},{n:'Full Braid',p:880,plus:true}]},
    {cat:'Perm',items:[{n:'Loose Perm',p:1320,plus:true},{n:'Wavy Perm',p:1320,plus:true},{n:'Korean Perm',p:1320,plus:true},{n:'Afro Perm',p:1650,plus:true}]},
    {cat:'Hair Color',items:[{n:'Full Basic Color',p:770,plus:true},{n:'Highlights',p:770,plus:true},{n:'Triple-Color Highlights',p:1100,plus:true},{n:'Fashion Color Highlights',p:1100,plus:true},{n:'Ash Gray Highlights',p:1320,plus:true}]},
    {cat:'Treatments',items:[{n:'Hair Spa',p:330},{n:'Hot Oil',p:330},{n:'Argan Oil Treatment',p:330},{n:'Dandruff Treatment Spa',p:550},{n:'Biotin Collagen Treatment',p:330}]},
    {cat:'Other Services',items:[{n:'Eyebrow Cleaning',p:110},{n:'PDT Light',p:110},{n:'Hair Loss Prevention',p:550},{n:"Men's & Step Relaxing Facial",p:330},{n:'Ear Cleaning',p:220},{n:'Dapper Spray',p:165},{n:'Shampoo',p:100}]},
    {cat:'Packages',items:[{n:"Duke's Package",p:750},{n:"Prince's Package",p:950},{n:"King's Package",p:1299},{n:'Emperor VIP Package',p:1499}]},
  ];
  serviceMenu=[];
  MENU.forEach(sec=>sec.items.forEach(item=>{
    serviceMenu.push({id:Date.now()+Math.random(),cat:sec.cat,name:item.n,price:item.p,plus:!!item.plus,active:true});
  }));
  saveSvcs();
}

function getMenuCats(){return[...new Set(serviceMenu.filter(s=>s.active!==false).map(s=>s.cat))];}
function getMenuItems(cat){return serviceMenu.filter(s=>s.cat===cat&&s.active!==false);}

function populateAllMenuDropdowns(){
  const sel=document.getElementById('sel-cat');
  sel.innerHTML='<option value="">Choose category…</option>';
  const cats=getMenuCats();
  cats.forEach(cat=>{const o=document.createElement('option');o.value=cat;o.textContent=cat;sel.appendChild(o);});

  const msel=document.getElementById('me-cat');
  msel.innerHTML='<option value="">Choose category…</option>';
  cats.forEach(cat=>{const o=document.createElement('option');o.value=cat;o.textContent=cat;msel.appendChild(o);});
  const otherOpt=document.createElement('option');otherOpt.value='__OTHER__';otherOpt.textContent='✦ Other / Custom Product';msel.appendChild(otherOpt);
}

function onCatChange(){
  const cat=document.getElementById('sel-cat').value,sv=document.getElementById('sel-svc');
  document.getElementById('price-box').textContent='—';
  sv.innerHTML='<option value="">Choose service…</option>';
  if(!cat){sv.disabled=true;return;}
  getMenuItems(cat).forEach(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name+' — '+peso(item.price);sv.appendChild(o);});
  sv.disabled=false;
}

function onSvcChange(){
  const idVal=document.getElementById('sel-svc').value;
  if(!idVal){document.getElementById('price-box').textContent='—';return;}
  const item=serviceMenu.find(s=>String(s.id)===idVal);
  document.getElementById('price-box').textContent=item?peso(item.price)+(item.plus?'+':''):'—';
}

function onMeCatChange(){
  const cat=document.getElementById('me-cat').value,sv=document.getElementById('me-svc');
  const svcWrap=document.getElementById('me-svc-wrap'),customWrap=document.getElementById('me-custom-wrap');
  sv.innerHTML='<option value="">Choose service…</option>';
  document.getElementById('me-price').value='';
  document.getElementById('me-custom-name').value='';
  if(!cat){sv.disabled=true;svcWrap.style.display='';customWrap.style.display='none';return;}
  if(cat==='__OTHER__'){
    svcWrap.style.display='none';customWrap.style.display='';sv.disabled=true;return;
  }
  svcWrap.style.display='';customWrap.style.display='none';
  getMenuItems(cat).forEach(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name+' — '+peso(item.price);sv.appendChild(o);});
  sv.disabled=false;
}

function onMeSvcChange(){
  const idVal=document.getElementById('me-svc').value;
  if(!idVal){document.getElementById('me-price').value='';return;}
  const item=serviceMenu.find(s=>String(s.id)===idVal);
  if(item) document.getElementById('me-price').value=item.price||0;
}

// ── Services Admin ────────────────────────────────────────────────────────────
function renderServicesAdmin(){
  const area=document.getElementById('services-price-list');if(!area)return;
  const cats=[...new Set(serviceMenu.map(s=>s.cat))];
  area.innerHTML=cats.map(cat=>{
    const items=serviceMenu.filter(s=>s.cat===cat);
    return `<div style="margin-bottom:14px">
      <div style="font-size:9px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:1px;margin-bottom:6px">${cat}</div>
      <table class="price-table">
        <thead><tr><th>Service</th><th>Price (₱)</th><th>Variable?</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${items.map(s=>`<tr>
          <td style="font-weight:500">${s.name}</td>
          <td><input class="price-input" type="number" value="${s.price}" min="0" id="pi-${s.id}" onchange="updatePrice('${s.id}',this.value)"></td>
          <td><span style="font-size:10px;color:var(--t3)">${s.plus?'Yes':''}</span></td>
          <td><span class="pill ${s.active!==false?'pill-active':'pill-inactive'}">${s.active!==false?'Active':'Hidden'}</span></td>
          <td style="display:flex;gap:5px">
            <button class="price-save-btn" onclick="savePrice('${s.id}')">Save</button>
            <button class="abtn abtn-red" style="font-size:9px;padding:3px 8px" onclick="toggleServiceAdmin('${s.id}')">${s.active!==false?'Hide':'Show'}</button>
            <button class="abtn abtn-red" style="font-size:9px;padding:3px 8px" onclick="deleteService('${s.id}')">Delete</button>
          </td>
        </tr>`).join('')}</tbody>
      </table>
    </div>`;
  }).join('');
}

function updatePrice(id,val){const s=serviceMenu.find(x=>String(x.id)===String(id));if(s)s.price=parseFloat(val)||0;}
function savePrice(id){const s=serviceMenu.find(x=>String(x.id)===String(id));if(!s)return;s.price=parseFloat(document.getElementById('pi-'+id)?.value)||s.price;saveSvcs();populateAllMenuDropdowns();toast('Price updated: '+peso(s.price),'ok');}
function toggleServiceAdmin(id){const s=serviceMenu.find(x=>String(x.id)===String(id));if(s){s.active=s.active===false;saveSvcs();renderServicesAdmin();populateAllMenuDropdowns();}}
function deleteService(id){if(!confirm('Delete this service?'))return;serviceMenu=serviceMenu.filter(s=>String(s.id)!==String(id));saveSvcs();renderServicesAdmin();populateAllMenuDropdowns();toast('Service deleted','ok');}

function addService(){
  const cat=document.getElementById('sf-cat').value,name=document.getElementById('sf-name').value.trim();
  const price=parseFloat(document.getElementById('sf-price').value)||0;
  if(!cat||!name){toast('Fill in category and name','err');return;}
  serviceMenu.push({id:Date.now()+Math.random(),cat,name,price,plus:false,active:true});
  saveSvcs();renderServicesAdmin();populateAllMenuDropdowns();
  document.getElementById('sf-cat').value='';document.getElementById('sf-name').value='';document.getElementById('sf-price').value='';
  toast('Service added','ok');
}
