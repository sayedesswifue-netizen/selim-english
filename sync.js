/* Cloud sync for progress. Does nothing until firebase-config.js is filled. */
function mergeProgress(a,b){
  a={s:{},w:{},r:0,t:0,...a};b={s:{},w:{},r:0,t:0,...b};
  if(a.r!==b.r)return a.r>b.r?a:b;            // a newer reset wins
  const s={...a.s};for(const k in b.s)s[k]=Math.max(s[k]||0,b.s[k]);
  return{s,w:(a.t>=b.t?a:b).w,r:a.r,t:Math.max(a.t,b.t)};
}
(async()=>{
  if(typeof window==='undefined'||!window.FIREBASE_CONFIG)return;
  const load=n=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=`https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  try{await load('app');await load('auth');await load('firestore')}catch(e){return}
  firebase.initializeApp(window.FIREBASE_CONFIG);
  const auth=firebase.auth(),db=firebase.firestore();
  db.enablePersistence().catch(()=>{});
  let ref=null,stop=null,ready=false,status='';
  const same=(x,y)=>JSON.stringify([x.s,x.w,x.r||0])===JSON.stringify([y.s||{},y.w||{},y.r||0]);
  const push=()=>{if(ref&&ready)ref.set({s:P.s,w:P.w,r:P.r||0,t:P.t||0}).catch(()=>{status='تعذر الحفظ على السحابة'})};
  window.onSave=()=>{P.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}push()};
  auth.onAuthStateChanged(u=>{
    stop&&stop();stop=null;ref=null;ready=false;
    if(!u)return;
    ref=db.collection('progress').doc(u.uid);
    stop=ref.onSnapshot(d=>{
      // wait for the server before the first write, so an empty new phone cannot overwrite the cloud
      if(!d.exists&&d.metadata.fromCache)return;
      const remote=d.data()||{},m=mergeProgress(P,remote);
      const changed=!same(m,P);P=m;ready=true;status='';
      try{localStorage.setItem(KEY,JSON.stringify(P))}catch(e){}
      if(!same(m,remote)&&!d.metadata.fromCache)push();
      if(changed&&document.querySelector('.tabs'))home();
    },()=>{status='تعذر الوصول للسحابة. راجع قواعد Firestore'});
  });
  window.onParent=box=>{
    const div=document.createElement('div');div.className='card';div.style.marginTop='14px';
    const draw=()=>{
      const u=auth.currentUser;
      if(u){div.innerHTML=`<h2>☁️ المزامنة شغالة</h2><p class="en"></p><p class="mute">${status}</p><button>تسجيل خروج</button>`;div.querySelector('p').textContent=u.email;div.querySelector('button').onclick=()=>auth.signOut().then(draw);return}
      div.innerHTML=`<h2>☁️ مزامنة التقدم</h2><form class="stack"><input type="email" id="em" placeholder="البريد" required dir="ltr" autocomplete="username" style="font:inherit;padding:8px;min-width:0"><input type="password" id="pw" placeholder="كلمة السر" required dir="ltr" autocomplete="current-password" style="font:inherit;padding:8px;min-width:0"><button>دخول</button><div class="mute" id="msg"></div></form>`;
      div.querySelector('form').onsubmit=e=>{e.preventDefault();auth.signInWithEmailAndPassword(div.querySelector('#em').value,div.querySelector('#pw').value).then(draw).catch(()=>{div.querySelector('#msg').textContent='البريد أو كلمة السر غير صحيحة، أو لا يوجد اتصال'})};
    };
    draw();box.appendChild(div);
  };
  if(document.getElementById('z'))window.onParent(document.getElementById('app'));
})();
