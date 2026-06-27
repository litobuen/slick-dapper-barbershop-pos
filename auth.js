// ─────────────────────────────────────────────────────────────────────────────
// auth.js — Login, logout, session management
// ─────────────────────────────────────────────────────────────────────────────

const BUILTIN_USERS={admin:{password:'admin123',role:'Admin'},cashier:{password:'cashier123',role:'Cashier'}};

function doLogin(){
  const u=document.getElementById('li-user').value.trim().toLowerCase();
  const p=document.getElementById('li-pass').value;
  const err=document.getElementById('li-err');
  const found=userList.find(x=>x.username===u&&x.password===p)||
    Object.entries(BUILTIN_USERS).map(([k,v])=>({username:k,...v})).find(x=>x.username===u&&x.password===p);
  if(!found){err.textContent='Invalid username or password.';return;}
  currentUser={username:u,role:found.role};
  try{sessionStorage.setItem(SESSION_KEY,JSON.stringify(currentUser));}catch(e){}
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('user-chip').textContent=found.role+': '+u;
  if(found.role==='Admin') document.getElementById('admin-btn').style.display='';
  afterLogin();
}

function doLogout(){
  currentUser=null;
  try{sessionStorage.removeItem(SESSION_KEY);}catch(e){}
  document.getElementById('li-user').value='';
  document.getElementById('li-pass').value='';
  document.getElementById('li-err').textContent='';
  document.getElementById('login-screen').classList.remove('hidden');
  document.getElementById('admin-btn').style.display='none';
  closeDB();closeAdmin();closeQueue();
}

function checkSession(){
  try{
    const s=sessionStorage.getItem(SESSION_KEY);
    if(s){
      currentUser=JSON.parse(s);
      document.getElementById('login-screen').classList.add('hidden');
      document.getElementById('user-chip').textContent=currentUser.role+': '+currentUser.username;
      if(currentUser.role==='Admin') document.getElementById('admin-btn').style.display='';
      afterLogin();
    }
  }catch(e){}
}

function afterLogin(){
  buildBarberDropdown();
  populateAllMenuDropdowns();
  updateDeviceBar();
  renderBarberStatusBar();
  renderHomeDashboard();
}
