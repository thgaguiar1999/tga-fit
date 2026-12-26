"use strict";
const CFG = window.TGA_CONFIG || {};
const configured = CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
  !String(CFG.SUPABASE_URL).includes("SEU-PROJETO") && !String(CFG.SUPABASE_ANON_KEY).includes("SUA-ANON-KEY");
const sb = configured && window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const PROTECTED = new Set(["2026-12-25","2026-12-26","2026-12-27"]);
const $ = s => document.querySelector(s);
const safeUrl=u=>{const v=String(u||"").trim();return /^(https:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(v)?v:""};
const clamp=(v,n)=>String(v??"").slice(0,n);
let busy=false;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const todayISO = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const parseISO = iso => { const [y,m,d]=iso.split("-").map(Number); return new Date(y,m-1,d); };
const fmtDate = iso => parseISO(iso).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"});
const fmtShort = iso => parseISO(iso).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","");
function mondayOf(iso){ const d=parseISO(iso); const dow=(d.getDay()+6)%7; d.setDate(d.getDate()-dow); return d; }
function isoOf(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function addDays(iso,n){ const d=parseISO(iso); d.setDate(d.getDate()+n); return isoOf(d); }

const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function countUp(el,target,dur=900,fmt){
  if(!el) return;
  const format=fmt||(v=>String(Math.round(v)));
  if(REDUCED || !target){ el.textContent=format(target); return; }
  const t0=performance.now();
  (function frame(t){
    const p=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-p,3);
    el.textContent=format(target*e);
    if(p<1) requestAnimationFrame(frame);
  })(t0);
}
// Motor moderno: View Transitions API (Safari 18+/Chrome) com fallback direto.
let vtBusy=false;
function transitionTo(fn){
  if(REDUCED || vtBusy || !document.startViewTransition){ fn(); return; }
  vtBusy=true;
  try{
    const vt=document.startViewTransition(()=>{ fn(); });
    vt.finished.catch(()=>{}).finally(()=>{vtBusy=false});
  }catch(e){ vtBusy=false; fn(); }
}
// WAAPI: cascata visível dos cartões/itens da tela que acabou de renderizar.
function animateIn(scope){
  if(REDUCED || !scope || !scope.querySelectorAll) return;
  const items=scope.querySelectorAll(".view>.card,.view>.hero,.ex-item,.onboard-card,.pr-button,.next-ex-list li,.logline");
  items.forEach((el,i)=>{
    try{ el.animate(
      [{opacity:0,transform:"translateY(26px) scale(.986)"},{opacity:1,transform:"none"}],
      {duration:560,delay:Math.min(i*65,390),easing:"cubic-bezier(.05,.7,.1,1)",fill:"backwards"}
    ); }catch(e){}
  });
  // gráfico se desenhando de verdade (SVG + WAAPI)
  scope.querySelectorAll(".chart-line").forEach(line=>{
    const draw=()=>{ try{
      line.style.strokeDasharray="1"; line.style.strokeDashoffset="1";
      line.animate([{strokeDashoffset:1},{strokeDashoffset:0}],
        {duration:1150,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
    }catch(e){} };
    if("IntersectionObserver" in window){
      line.style.strokeDasharray="1"; line.style.strokeDashoffset="1";
      const io=new IntersectionObserver(es=>{es.forEach(en=>{if(en.isIntersecting){draw();io.disconnect()}})},{threshold:.25});
      io.observe(line);
    } else draw();
  });
  scope.querySelectorAll(".chart-dot").forEach((d,i)=>{
    try{ d.animate([{transform:"scale(0)"},{transform:"scale(1.35)"},{transform:"scale(1)"}],
      {duration:460,delay:320+Math.min(i*70,500),easing:"cubic-bezier(.22,1.18,.36,1)",fill:"backwards"}); }catch(e){}
  });
  // músculo principal acende
  scope.querySelectorAll(".bm-primary").forEach(p=>{
    try{ p.animate([{opacity:.15},{opacity:1}],{duration:700,delay:220,easing:"cubic-bezier(.4,0,.2,1)",fill:"backwards"}); }catch(e){}
  });
}
let seed=null, exercises=[], logs=[], workouts=[], user=null, tab="Resumo", calCursor=null, selectedDay=null, searchTerm="", nextExpanded=false;
let lastTabIndex=0;
let detailExercise=null, drawerOpen=false;
let profile={display_name:"Seu nome", avatar_url:""};
let onboardingStep="choose", draftWorkouts=[], draftSource="", onboardingMessage="", manualLetter="A", libraryGroup="Peito", pdfBusy=false;
let workoutMeta={}; try{workoutMeta=JSON.parse(localStorage.getItem("tga-workout-meta")||"{}")}catch(e){}

function loadLocalProfile(){
  try{ const p=JSON.parse(localStorage.getItem("tga-profile")||"null"); if(p) profile={...profile,...p}; }catch(e){}
}
function saveLocalProfile(){ try{ localStorage.setItem("tga-profile",JSON.stringify(profile)); }catch(e){} }
async function saveProfile(){
  saveLocalProfile(); renderProfileHead();
  if(sb && user){
    const {error}=await sb.from("profiles").upsert({user_id:user.id,display_name:profile.display_name,avatar_url:profile.avatar_url,updated_at:new Date().toISOString()});
    if(error) showBanner("Não consegui salvar o perfil no Supabase: "+esc(error.message));
  }
}
async function loadProfile(){
  loadLocalProfile();
  if(sb && user){
    const meta=user.user_metadata||{};
    const googleName=meta.full_name||meta.name||"";
    const googleAvatar=meta.avatar_url||meta.picture||"";
    const {data,error}=await sb.from("profiles").select("display_name,avatar_url").eq("user_id",user.id).maybeSingle();
    if(error){ /* erro de leitura: mantém o que tem, não grava por cima */ }
    else if(data && (data.display_name||data.avatar_url)){
      profile={display_name:data.display_name||googleName||profile.display_name, avatar_url:data.avatar_url||googleAvatar||""};
    }else{
      profile={display_name:googleName||profile.display_name, avatar_url:googleAvatar||profile.avatar_url||""};
      await saveProfile();
    }
    saveLocalProfile();
  }
  renderProfileHead(); if(user) checkNameEasterEgg(profile.display_name);
}
function initials(name){ const parts=String(name||"T").trim().split(/\s+/).filter(Boolean); const seg=x=>{try{return [...new Intl.Segmenter("pt",{granularity:"grapheme"}).segment(x)][0]?.segment||"T"}catch(e){return [...x][0]||"T"}}; return (parts.length?parts.slice(0,2).map(seg).join(""):"T").toUpperCase(); }
function renderProfileHead(){
  const el=$("#profileHead"); if(!el) return;
  el.innerHTML=`
    <button id="avatarBtn" class="avatar" type="button" aria-label="Abrir menu" title="Menu" aria-haspopup="true">
      ${safeUrl(profile.avatar_url)?`<img src="${esc(safeUrl(profile.avatar_url))}" onerror="this.remove()" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
      <span class="avatar-plus">☰</span>
    </button>
    <div class="profile-text">
      <button id="nameBtn" class="profile-name" type="button" title="Editar nome">${esc(profile.display_name||"Seu nome")}</button>
      <div class="sub">Dashboard de treino · v3.0</div>
    </div>
    <input id="avatarInput" type="file" accept="image/*" hidden>`;
  $("#avatarBtn").addEventListener("click",openDrawer);
  $("#avatarInput").addEventListener("change",onAvatarChosen);
  $("#nameBtn").addEventListener("click",async()=>{
    const name=prompt("Como você quer aparecer no dashboard?",profile.display_name||"");
    if(name===null) return;
    if(isBlockedName(name)){showBanner("Esse nome não pode ser usado aqui.");return}
    profile.display_name=clamp(name.trim(),80)||"Seu nome";
    await saveProfile(); checkNameEasterEgg(profile.display_name);
  });
}
function changePhoto(){ const i=$("#avatarInput"); if(i) i.click(); }
function openDrawer(){ drawerOpen=true; renderDrawer(); document.body.classList.add("drawer-open");
  if(!REDUCED) document.querySelectorAll("#drawer .drawer-item,#drawer .drawer-profile").forEach((el,i)=>{
    try{ el.animate([{opacity:0,transform:"translateX(-26px)"},{opacity:1,transform:"none"}],
      {duration:480,delay:90+i*55,easing:"cubic-bezier(.05,.7,.1,1)",fill:"backwards"}); }catch(e){}
  });
}
function closeDrawer(){ drawerOpen=false; document.body.classList.remove("drawer-open"); const d=$("#drawer"),sc=$("#drawerScrim"); if(d)d.classList.remove("open"); if(sc)sc.classList.remove("open"); }
function goTo(screen){ closeDrawer(); transitionTo(()=>{ tab=screen; detailExercise=null; searchTerm=""; render(); window.scrollTo({top:0}); }); }
function openExercise(name){ closeDrawer(); transitionTo(()=>{ detailExercise=name; render(); window.scrollTo({top:0}); }); }
function renderDrawer(){
  const d=$("#drawer"), sc=$("#drawerScrim"); if(!d) return;
  const items=[["Resumo","Resumo","⌂"],...workouts.map(w=>[w.letter,"Treino "+w.letter,w.letter]),["Calendario","Calendário","▦"],["Recordes","Recordes","♛"]];
  d.innerHTML=`
   <div class="drawer-profile">
     <button id="drawerAvatar" class="avatar drawer-avatar" type="button" aria-label="Trocar foto de perfil" title="Trocar foto">
       ${safeUrl(profile.avatar_url)?`<img src="${esc(safeUrl(profile.avatar_url))}" onerror="this.remove()" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
       <span class="avatar-plus">+</span>
     </button>
     <div class="profile-text"><div class="profile-name-static">${esc(profile.display_name||"Seu nome")}</div>
     <div class="sub">${user?esc(user.email||"Conta Google"):"Dashboard de treino · v3.0"}</div></div>
     <button id="drawerClose" class="icon-btn drawer-x" type="button" aria-label="Fechar menu">×</button>
   </div>
   <nav class="drawer-nav" aria-label="Menu principal">
     ${items.map(([key,label,icon])=>`<button class="drawer-item ${tab===key&&!detailExercise?"active":""}" data-go="${key}" type="button"><span class="drawer-ico">${icon}</span><span class="drawer-label">${label}${workouts.find(w=>w.letter===key)?`<small>${esc(workouts.find(w=>w.letter===key).focus||"")}</small>`:""}</span><span class="drawer-chev">›</span></button>`).join("")}
   </nav>
   <div class="drawer-foot">
     <button class="drawer-item" id="drawerSettings" type="button"><span class="drawer-ico">⚙</span><span class="drawer-label">Ajustes</span><span class="drawer-chev">›</span></button>
     <button class="drawer-item" id="drawerAuth" type="button"><span class="drawer-ico">⎋</span><span class="drawer-label">${user?"Sair":(sb?"Entrar com Google":"Demo local")}</span><span class="drawer-chev">›</span></button>
     <p class="small muted drawer-ver">TGA Fit · v3.0</p>
   </div>`;
  d.classList.toggle("open",drawerOpen); sc.classList.toggle("open",drawerOpen);
  try{d.inert=!drawerOpen}catch(e){} d.setAttribute("aria-hidden",String(!drawerOpen));
  d.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.go)));
  $("#drawerClose").addEventListener("click",closeDrawer);
  $("#drawerAvatar").addEventListener("click",()=>{closeDrawer();changePhoto();});
  $("#drawerSettings").addEventListener("click",()=>{closeDrawer();openSettings();});
  $("#drawerAuth").addEventListener("click",()=>{closeDrawer();$("#authBtn").click();});
}
function onAvatarChosen(ev){
  const file=ev.target.files && ev.target.files[0]; ev.target.value=""; if(!file) return;
  if(!/^image\//.test(file.type)){showBanner("Escolha um arquivo de imagem.");return}
  if(file.size>15*1024*1024){showBanner("Foto muito grande (máx. 15 MB).");return}
  const img=new Image();
  img.onload=async()=>{
    const size=320, canvas=document.createElement("canvas"); canvas.width=size; canvas.height=size;
    const ctx=canvas.getContext("2d");
    const side=Math.min(img.width,img.height), sx=(img.width-side)/2, sy=(img.height-side)/2;
    ctx.drawImage(img,sx,sy,side,side,0,0,size,size); // recorte quadrado central; exibição circular via CSS
    profile.avatar_url=canvas.toDataURL("image/jpeg",0.82); // comprimida p/ caber no plano free
    URL.revokeObjectURL(img.src);
    await saveProfile();
    showBanner("Foto de perfil atualizada.",true);
  };
  img.onerror=()=>showBanner("Não consegui abrir essa imagem. Tente outra foto.");
  img.src=URL.createObjectURL(file);
}

function showBanner(html,success){ const b=$("#banner"); b.innerHTML=html+' <button class="ghost banner-x" type="button" aria-label="Fechar aviso">×</button>';
  b.classList.toggle("success",!!success); b.hidden=false;
  b.querySelector(".banner-x").addEventListener("click",hideBanner);
  if(!REDUCED)try{b.animate([{opacity:0,transform:"translateY(-16px) scale(.98)"},{opacity:1,transform:"none"}],{duration:440,easing:"cubic-bezier(.05,.7,.1,1)"})}catch(e){}
}
function hideBanner(){ $("#banner").hidden=true; }

async function loadSeed(){
  if(seed) return seed;
  const r=await fetch("seed.json"); if(!r.ok) throw new Error("seed indisponível");
  seed=await r.json(); return seed;
}
function deriveWorkouts(){
  const letters=[...new Set(exercises.map(e=>e.workout).filter(Boolean))].sort();
  workouts=letters.map(letter=>({letter,day:workoutMeta[letter]?.day||"",focus:workoutMeta[letter]?.focus||inferWorkoutFocus(letter)}));
  if(tab!=="Resumo"&&tab!=="Recordes"&&tab!=="Calendario"&&!letters.includes(tab)) tab="Resumo";
}
function inferWorkoutFocus(letter){
  const names=exercises.filter(e=>e.workout===letter).map(e=>normalizeName(e.name)).join(" ");
  const groups=[["Costas",["remada","puxada","pulley","serrote"]],["Peito",["supino","crucifixo","voador"]],["Pernas",["agachamento","leg","hack","extensora","flexor"]],["Ombros",["desenvolvimento","elevacao","crucifixo invertido"]],["Braços",["rosca","triceps","biceps"]],["Posterior e glúteo",["stiff","terra","gluteo","abdutor"]],["Panturrilha",["panturrilha"]],["Abdômen",["abdominal","prancha"]]];
  const found=groups.filter(([,keys])=>keys.some(k=>names.includes(k))).map(([name])=>name);
  return found.slice(0,2).join(" + ")||"Seu treino";
}
function saveWorkoutMeta(){ try{localStorage.setItem("tga-workout-meta",JSON.stringify(workoutMeta))}catch(e){} }
function sanitizeData(){
  exercises=(Array.isArray(exercises)?exercises:[]).filter(e=>e&&typeof e.name==="string"&&e.name.trim()&&"ABCDEF".includes(e.workout)).slice(0,500)
    .map((e,i)=>({...e,name:clamp(e.name,110),position:Number(e.position)||i+1,sets_reps:clamp(e.sets_reps,60),technique:clamp(e.technique,90),rest:clamp(e.rest,30),plan_load:clamp(e.plan_load,60),video_author:clamp(e.video_author,60)}));
  logs=(Array.isArray(logs)?logs:[]).filter(l=>l&&/^\d{4}-\d{2}-\d{2}$/.test(l.date)&&isoOf(parseISO(l.date))===l.date&&typeof l.exercise_name==="string").slice(-5000)
    .map(l=>({...l,exercise_name:clamp(l.exercise_name,110),workout:"ABCDEF".includes(l.workout)?l.workout:"A",set_label:clamp(l.set_label,20),reps:clamp(l.reps,30),load_kg:Math.min(Math.max(Number(l.load_kg)||0,0),2000)}));
}
function loadLocalData(){
  try{
    exercises=JSON.parse(localStorage.getItem("tga-demo-exercises")||"[]");
    logs=JSON.parse(localStorage.getItem("tga-demo-logs")||"[]");
  }catch(e){exercises=[];logs=[]}
  sanitizeData(); deriveWorkouts();
}
function saveLocalData(){
  try{localStorage.setItem("tga-demo-exercises",JSON.stringify(exercises));localStorage.setItem("tga-demo-logs",JSON.stringify(logs))}catch(e){}
}
async function loadFromSupabase(){
  const [ex,lg]=await Promise.all([
    sb.from("exercises").select("*").order("workout").order("position"),
    sb.from("logs").select("*").order("date").order("id")
  ]);
  if(ex.error) throw ex.error; if(lg.error) throw lg.error;
  exercises=ex.data||[]; logs=lg.data||[]; sanitizeData();
  deriveWorkouts();
}
async function importSeed(){
  if(busy||exercises.length) return;
  if(!sb||!user){showBanner("Entre com Google primeiro para importar seu treino para a sua conta.");return} busy=true; try{ await importSeedInner(); }catch(e){ showBanner("Erro ao importar: "+esc(e.message||e)); try{await loadFromSupabase();render()}catch(_){} }finally{busy=false} }
async function importSeedInner(){
  showBanner("Importando seu treino…");
  await loadSeed();
  const exRows=seed.exercises.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}));
  let {error}=await sb.from("exercises").insert(exRows);
  if(error){ showBanner("Erro ao importar exercícios: "+esc(error.message)); await loadFromSupabase(); render(); return; }
  const logRows=seed.logs.map(l=>({user_id:user.id,date:l.date,workout:l.workout,exercise_name:l.exercise_name,key:l.key,set_label:l.set_label,load_kg:l.load_kg,reps:l.reps,notes:l.notes}));
  ({error}=await sb.from("logs").insert(logRows));
  if(error){ showBanner("Exercícios importados, registros falharam: "+esc(error.message)); await loadFromSupabase(); render(); return; }
  seed.workouts.forEach(w=>workoutMeta[w.letter]={day:w.day,focus:w.focus}); saveWorkoutMeta();
  hideBanner(); await loadFromSupabase(); tab="Resumo"; render();
  showBanner("Treino importado para a sua conta.",true);
}

function exerciseCountInWeek(iso){
  const mon=isoOf(mondayOf(iso)), sun=addDays(mon,6);
  const set=new Set(logs.filter(l=>l.date>=mon&&l.date<=sun).map(l=>l.date+"|"+l.exercise_name));
  return set.size;
}
function sessionsInWeek(iso){
  const mon=isoOf(mondayOf(iso)), sun=addDays(mon,6);
  return new Set(logs.filter(l=>l.date>=mon&&l.date<=sun).map(l=>l.date)).size;
}
// Volume semanal: soma de todas as cargas registradas na semana (seg–dom).
// Carga inválida/negativa/absurda do banco não entra (QA break-ui).
function weeklyVolume(iso){
  const mon=isoOf(mondayOf(iso)), sun=addDays(mon,6);
  return logs.reduce((sum,l)=>{
    if(l.date<mon||l.date>sun) return sum;
    const v=Number(l.load_kg);
    return sum+(Number.isFinite(v)&&v>0?Math.min(v,2000):0);
  },0);
}
function fmtVolume(v){
  const n=Math.max(0,Number(v)||0);
  return n.toLocaleString("pt-BR",{minimumFractionDigits:0,maximumFractionDigits:n>=1000?0:1})+" kg";
}
function weekStreak(){
  // semanas consecutivas (seg-dom) com treino; semana atual sem treino ainda não quebra;
  // 25-27/12/2026 protegidos: a semana do Natal não quebra a sequência.
  const trainedWeeks=new Set(logs.map(l=>isoOf(mondayOf(l.date))));
  let cursor=isoOf(mondayOf(todayISO())), streak=0, first=true;
  while(true){
    const days=[0,1,2,3,4,5,6].map(n=>addDays(cursor,n));
    const hasProtected=days.some(d=>PROTECTED.has(d));
    if(trainedWeeks.has(cursor)){ streak++; }
    else if(first){ /* semana em andamento: graça */ }
    else if(hasProtected){ /* descanso de Natal protegido: não quebra, não soma */ }
    else break;
    first=false; cursor=addDays(cursor,-7);
    if(streak>520) break;
  }
  return streak;
}
function nextWorkout(){
  const done=[...logs].sort((a,b)=>a.date.localeCompare(b.date));
  if(!workouts.length) return {letter:"A",day:"",focus:"Monte seu treino"}; if(!done.length) return workouts[0];
  const last=done[done.length-1].workout;
  const idx=workouts.findIndex(w=>w.letter===last);
  return workouts[(idx+1)%workouts.length];
}
function prOf(ex){
  const mine=logs.filter(l=>l.exercise_name===ex.name && Number(l.load_kg)>0 && Number(l.load_kg)<=2000);
  if(!mine.length) return null;
  return Math.max(...mine.map(l=>Number(l.load_kg)));
}
function historyOf(ex){
  const byDate={};
  logs.filter(l=>l.exercise_name===ex.name).forEach(l=>{ (byDate[l.date]=byDate[l.date]||[]).push(l); });
  return Object.keys(byDate).sort().reverse().map(date=>({date,sets:byDate[date]}));
}
// ===== Gráfico de progressão (legível no iPhone) =====
// viewBox ~largura do celular: texto em tamanho real, sem encolher.
function fmtKg(v){ const n=Number(v); return (Number.isInteger(n)?String(n):n.toFixed(1).replace(".",","))+" kg"; }
function niceTicks(min,max,count=4){
  if(min===max){ min-=2.5; max+=2.5; }
  const span=max-min, raw=span/count, mag=Math.pow(10,Math.floor(Math.log10(raw)));
  const step=[1,2,2.5,5,10].map(m=>m*mag).find(v=>v>=raw)||10*mag;
  const lo=Math.floor(min/step)*step, hi=Math.ceil(max/step)*step, ticks=[];
  for(let v=lo;v<=hi+1e-9;v+=step) ticks.push(Math.round(v*100)/100);
  return {lo,hi,ticks};
}
function chartSVG(ex){
  const pts=historyOf(ex).slice(0,60).reverse()
    .map(h=>({date:h.date,max:Math.max(...h.sets.map(s=>Number(s.load_kg)||0))}))
    .filter(p=>p.max>0);
  if(!pts.length) return `<div class="chart-empty"><b>Sem carga registrada ainda</b><span>Registre a primeira série e a progressão aparece aqui, sessão a sessão.</span></div>`;
  const W=360,H=264,L=54,R=18,T=30,B=40, iw=W-L-R, ih=H-T-B;
  const vals=pts.map(p=>p.max), pr=Math.max(...vals), last=pts[pts.length-1], first=pts[0];
  const pad=Math.max(2,(pr-Math.min(...vals))*.18);
  const {lo,hi,ticks}=niceTicks(Math.max(0,Math.min(...vals)-pad),pr+pad,4);
  const x=i=>pts.length===1?L+iw/2:L+i*iw/(pts.length-1);
  const y=v=>T+ih-(v-lo)/((hi-lo)||1)*ih;
  const grid=ticks.map(v=>`<line class="chart-grid" x1="${L}" y1="${y(v)}" x2="${W-R}" y2="${y(v)}"/><text class="chart-ylabel" x="${L-8}" y="${y(v)+4}" text-anchor="end">${fmtKg(v)}</text>`).join("");
  // datas: no máximo 4, sempre primeira e última, dd/mm sem quebrar
  const labelIdx=[...new Set([0,Math.floor((pts.length-1)/3),Math.floor(2*(pts.length-1)/3),pts.length-1])];
  const xlabels=labelIdx.map(i=>`<text class="chart-xlabel" x="${Math.min(Math.max(x(i),L+16),W-R-16)}" y="${H-14}" text-anchor="middle">${fmtDate(pts[i].date).slice(0,5)}</text>`).join("");
  const line=pts.map((p,i)=>`${x(i).toFixed(1)},${y(p.max).toFixed(1)}`).join(" ");
  const dots=pts.map((p,i)=>{
    const isPR=p.max===pr, isLast=i===pts.length-1;
    return `<g class="chart-point${isLast?" selected":""}" data-chart-point data-date="${esc(fmtDate(p.date))}" data-load="${esc(fmtKg(p.max))}" data-is-pr="${isPR?1:0}" tabindex="0" role="button" aria-label="${esc(fmtDate(p.date))}: ${esc(fmtKg(p.max))}${isPR?", recorde":""}">
      <circle class="chart-hit" cx="${x(i)}" cy="${y(p.max)}" r="20"/>
      <circle class="chart-dot${isPR?" pr-dot":""}${isLast?" last-dot":""}" cx="${x(i)}" cy="${y(p.max)}" r="${isLast?7:5.5}" style="animation-delay:${300+Math.min(i*70,420)}ms"/>
    </g>`;
  }).join("");
  const delta=last.max-first.max;
  const deltaTxt=pts.length<2?"1 sessão registrada":(delta>0?`+${fmtKg(delta)} desde ${fmtDate(first.date).slice(0,5)}`:delta<0?`${fmtKg(delta)} desde ${fmtDate(first.date).slice(0,5)}`:"mesma carga desde o início");
  const lastLabelX=Math.min(Math.max(x(pts.length-1),L+34),W-R-34);
  return `<div class="chart-wrap">
    <div class="chart-summary">
      <span class="chart-chip"><small>Última</small><b>${fmtKg(last.max)}</b></span>
      <span class="chart-chip pr-chip"><small>♛ Recorde</small><b>${fmtKg(pr)}</b></span>
      <span class="chart-chip"><small>Evolução</small><b>${esc(deltaTxt)}</b></span>
    </div>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progressão de carga de ${esc(ex.name)}: última ${esc(fmtKg(last.max))}, recorde ${esc(fmtKg(pr))}">
      ${grid}
      <line class="chart-axis" x1="${L}" y1="${T}" x2="${L}" y2="${T+ih}"/>
      <line class="chart-axis" x1="${L}" y1="${T+ih}" x2="${W-R}" y2="${T+ih}"/>
      ${pts.length>1?`<polyline class="chart-line" pathLength="1" points="${line}"/>`:""}
      ${dots}
      <text class="chart-lastlabel" x="${lastLabelX}" y="${Math.max(16,y(last.max)-14)}" text-anchor="middle">${fmtKg(last.max)}</text>
      ${xlabels}
    </svg>
    <p class="chart-readout" aria-live="polite"><b>${esc(fmtDate(last.date))}</b> · ${esc(fmtKg(last.max))}${last.max===pr?" · ♛ recorde":""} <span>— toque num ponto para ver a sessão</span></p>
    ${pts.length<2?`<p class="small muted">Só uma sessão com carga por enquanto. Na próxima, a linha de progressão aparece.</p>`:""}
  </div>`;
}
function bindChart(scope){
  scope.querySelectorAll(".chart-wrap").forEach(wrap=>{
    const readout=wrap.querySelector(".chart-readout");
    wrap.querySelectorAll("[data-chart-point]").forEach(pt=>{
      const show=()=>{
        wrap.querySelectorAll(".chart-point.selected").forEach(o=>o.classList.remove("selected"));
        pt.classList.add("selected");
        if(readout){ readout.innerHTML=`<b>${esc(pt.dataset.date)}</b> · ${esc(pt.dataset.load)}${pt.dataset.isPr==="1"?" · ♛ recorde":""}`;
        if(!REDUCED)try{readout.animate([{opacity:.3,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:320,easing:"cubic-bezier(.05,.7,.1,1)"})}catch(e){} }
      };
      pt.addEventListener("click",show);
      pt.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show();}});
    });
  });
}


// ===== Biblioteca, músculos e mapa corporal =====
const LIBRARY={
 "Peito":["Supino reto com halteres","Supino inclinado com halteres","Supino declinado","Crucifixo inclinado","Voador / peck deck","Chest press","Flexão de braços"],
 "Costas":["Remada curvada","Remada baixa","Remada unilateral / serrote","Puxada alta","Pulley frente aberto","Pulley frente supinado","Barra fixa","Meio terra","Pullover"],
 "Ombros":["Desenvolvimento com halteres","Elevação lateral","Elevação frontal","Crucifixo invertido","Face pull","Encolhimento"],
 "Braços":["Rosca direta","Rosca alternada","Rosca martelo","Rosca scott","Tríceps corda","Tríceps francês","Tríceps testa","Mergulho nas paralelas"],
 "Pernas":["Agachamento livre","Leg press 45°","Hack squat","Afundo","Agachamento búlgaro","Cadeira extensora","Mesa flexora","Flexor sentado","Stiff","Elevação pélvica / hip thrust","Cadeira abdutora","Cadeira adutora"],
 "Panturrilha e core":["Panturrilha em pé","Panturrilha sentado","Abdominal supra","Abdominal infra","Prancha","Lombar no banco romano"]
};
function normalizeName(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim()}
// ===== Mapa corporal NOVO (2026-12-26): refeito do zero =====
// Paths anatômicos reais de react-native-body-highlighter (MIT,
// (c) 2022 ELABBASSI Hicham) — frente 0..724, costas 724..1448,
// altura 1448. Apresentação no esquema do dashboard principal:
// frente+costas lado a lado, neutro cinza, principal cobalto sólido,
// secundário cobalto leve, legenda e chips "também trabalha".
// SÓ aparece no detalhe do exercício (clique no exercício); nunca nas
// séries, listas, resumo, biblioteca ou onboarding.
const BM_FRONT={"chest":["M273 423c-19-17-22-57-13-79 5.57-13 27-24 40-26q20-2.26 37.75c9.74 1.76 16 16 18 25 3.99 16 3.23 31 1.67 48q-1.35 14-2.05 17c-6.52 24-38 29-58 25-9.12-2.12-17-4.38-24-11z","M416 435c-15.11-34-6.78-41-21q-1.88-3.99-2.84-12c-2.89-24-5.9-54 8.44-75 4.26-6.26 10-7.93 18-8.56q12-.92 23-.35c11.53 18 2.74 27 7.87 13 7.65 20 15 23 30 4.94 26.24 64-28 75q-12 4.67-27 4.77z"],"obliques":["M439 444c-2.09-4.03-.13-6.83 3.63-8.81 10-5.36 17-11 24-18a1.71 1.71 0 13 1.12c.33 4.74-.81 14-5.53 17-4.68 2.82-19 10-24 9.14q-.57-.09-.83-.6z","M457 467c-3.72-1.02-13-10-16-14a.53 0 01.24-.81q11-3.75 21-9c3.96-2.01 6.3-5.98 8.57-9.58q.38-.60.09c.82 3.33 1.54 6.17.38 9.58-2.55 7.44-7.62 19-14 24a.97 0 01-.89z","M428 487c-1.01-1.79-.82-4.55-.71-6.72q.78-15.48-30-.01-.60-.4 1.72.59 3.02 1.64 12 9.37 19 17c3.86 4.05-16 17-20 19a1.87 1.86 60 01-2.6-.68z","M471 456a.25 0 01.44.13q2.03 20-9.8 35-.37-.6-.08c-1.37-3.29-5.86-16-3.51-19q6.3-7.47 13-16z","M452 478c1.13.49 4.28 12 4.78 14q.14-.24-1.29 1.35-2.65 2.41-10 8.12-22 15-1.49.9-2.91 1.33a.82 0 01-1.05-.71q-.73-8.62.67-17.08-.47-.8c1.74-1.6 22-16 22-16a.58 31 00.37.2z","M428 519q.11-.36-.56 15-9.66 29-22a.43-23 01.71.29c.51 8.26 2.25 19-4.46 25q-12 12-25 22-.43-.49-.2c-.75-6.82-1.97-19.01-25z","M457 525a.04.04 0 01.07.02q1.52 14.41 27-.04.47-.29c-4.97 8.3-18 20-28 23q-.57-.58-.43-.05-10-.27-21-.1-4.8 2.63-7.09c8.54-7.13 19-15 26-23z","M419 657q-1.12-1.67-.43-3.63 3.27-9.38 4.04-18 1.97-23 3.58-46c.16-2.32.72-6.41 2.84-7.71q15-9.23 27-22.41-.43.08 1.29 2.15 1.53 4.2 3.23 28 3.13 57a1.3 1.28-24 01-.34q-13 14-26 28c-4.8 5.17-9.09 7.87-16 7.96q-.61-.95-.5z","M264 436c-4.88-3.13-5.75-12-5.39-17q.03-.54-.75 1.8-.84 3.43.85 10 10 23 17c3.64 1.89 5.54 3.62 4.79 7.8q-.42 2.35-2.82 1.87-12-2.49-23-9.31z","M287 452c-4.05 4.46-10 11-16 14a.85 51 01-.9-.1c-6.29-5.17-13-19-14-25q-.91-3.34.85-8.81.12-.39-.05c2.41 3.65 4.59 7.74 8.67 9.76q10 5.05 21 9.01a.62 0 01.25.98z","M297 488c-7.36-4.23-17-11-21-18q-.32-.5.09-.92 8.72-9.04 20-18 1.46-1.17 2.81-1.67a.44 0 01.59.43c-.28 10-.4 20.65 30q.34 3.26-.68 6.15a1.9 1.9 0 01-2.75 1.02z","M257 456l14 17a1.86 1.82 23 01.4.95c.59 5.4-2.02 13-3.8 18q-.3.84-.84-12-16-9.77-35.04-.45-.1z","M272 494a1.53 1.52-62 01-.49-1.64l4.2-14a.99 0 12-.5c3.2 2.32 22 14 22 17q1.15 8.32.66 17a.9.9 0 01-1.34.73q-14-8.05-27-18z","M299 545c-7.52-6.03-16-13-24-21-6.93-6.7-6-17-4.88-26a.44 0 01.72-.28q13 12 28 21.43.6.75c2.33 6.49.95 18-.07 25q-.09.59-.55z","M299 576c-7.98-3.65-28-16-28-26q-.57-12.46-24a.36 0 01.67-.15q.84 1.36 2.17 2.54 11 9.45 22 18c4.37 3.49 4.34 6.46 4.16 12q-.3 8.82-.42 18-.01.72-.66z","M308 658c-7.39-.13-12-4.13-17-9.39q-12-13-24-26-.33-.36-.33-.85-23 1.81-46.53-7.13 2.49-14a.72 0 11-.3q12 12 26 21 3.36 2.12 3.62 5.17 2.06 24 3.86 47c.58 7.62 2.31 13 4.43 21q.47 1.66-.96 2.79-.39-.88z"],"abs":["M311 532a.23 0 01-.19-.21q-.39-10 1.9-21c1.26-5.69 7.66-9.9 13-13 9.09-5.01 19-11 29-15a1.24 1.21-43 01.94.03c3.28 1.52 4.78 3.87 4.82 7.68q.13 13-.15 26c-.08 3.85.78 8.39-.87 13q-.17-.60-2.65 1.65-4.29 1.82-21 2.22-43-.87z","M321 578c-5.17-.33-8.71-.44-10-6.26q-3.2-14-.59-28.11-.54-.63c7.58-1.44 14-2.45 22-4.56q12-2.76 24-1.88c3.67.26 3.3 3.46 3.4 6.21q.46 13-.33 27-.25 4.41-1.81 8.08-.21-.74-1.39.28-3.22.29-17.14-34-.96z","M348 429c7.46-3.61 10 6.27 11 12.48 5.06 3.46 31-2.78 33q-4.17 1.55-6.89 3.33-18 12-36 21a1.6 1.59-22 01-2.3-.98c-2.87-10-11-44 1.66-51 11-6.45 24-12 35-17z","M350 713c-29-9.93-38-101-39-127a.100 0 01.33-.8c3.58-3.26 28-1.47 35-.93 4.41.34 15 1.31 15 7.53-.05 41.64 82-1.96 123a1.29 1.29 0 01-1.86 1.08c-2.3-1.14-4.12-2.04-6.92-2.99z","M372 473c-5.46-2.59-2.97-24-2.77-30.25-6.8 2.41-19 13-14q16 7.67 32 16 6.18 3.1 7.13 10c.58 4.26 1.35 8.49 1.07 13q-.84 13-4.33 27-.54 2.16-1.1 3.44-.26-.81c-16-7.29-31-19-44-25z","M383 533c-4.17-.18-9.56-.3-13-2.69q-.17-.11-.24-.31c-1.82-5.55-.86-11-.96-16-.18-8.4-.78-17.06-26.29-2.85 1.88-4.42 4.15-5.79q.42-.27-.19 1.71.25 3.21 1.03 12 6.44 25 13c4.96 2.75 12 7.02 14 12q2.93 11 2.39 21a.78-1.8 01-.68q-17 2.18-34 1.45z","M374 579c-2.47 0-4.31.22-5-2.7-1.8-7.7-3.05-34-.19-39q.27-.44-.47 13-1.24 26 1.83c8.41 2.04 15 3.01 22 4.36a1.29 1.28.6 11 1.07q2.16 14-.73 28c-1.08 5.24-5.22 5.26-10 5.63q-14 1.04-33 1.02z","M416 585q1.14.41 1.07 1.62c-1.62 26-9.96 117-40 127-2.27.75-4.15 2.12-6.35 2.73q-1.18.33-1.3-.89-.86-9.2-1.06-18c-.83-36-.91-71-1.01-107q0-.5.31-.89c4.95-6.46 42-7.25 49-4.68z"],"biceps":["M190 493c-2.43.62-7.38.57-7.51-3.08-.56-16-.42-35 5.11-50 3.19-8.54 14-30 23-33 10-2.68 13 17 13 23-.22 16-7.51 35-15 49-4.29 7.94-9.95 12-18 15z","M527 486c-9.9-8.61-18-33-21-48-1.41-7.06-1.34-30 8.58-32 10-2.66 24 25 27 33q2.6 7.04 3.6 16 1.62 15 1.66 32c.03 11-16 1.48-20-1.43z"],"triceps":["M206 514c-5.41-.67-6.55-7.29-4.69-11 11-25 23-51 31-76 1.37-4.41 3.08-8.59 3.95-12q2.94-13 5.79-26.42-1.98 1.82-3.39a.53 0 01.81.1q1.04 1.69 1.94 4.56 4.63 15 5.15 25c.57 11-5.11 25-8.65 36q-7.69 24-20 45c-2.45 4.23-12 19-16 19z","M518 512c-20-22-29-52-38-79-3.27-9.87-3.58-19-1.34-29 1.29-5.88 2.49-13 5.61-19q.32-.58-.06 1.35 1.67 1.79 3.69c2.67 12 5.14 24 9.07 37 8.25 25 19 50 31 77q1.42 3.1 1.05 5.33c-.81 4.89-5.46 9.25-9.99 4.25z"],"neck":["M363 291q-1.14-1.37-1.86-3.41-5.33-15-12-30c-2.37-5.06-1.07-9.07-7.92-11q-1.01-.28-.47c5.98-1.08 15.91 21 2q2.37.42 4.81-.09 10-2.13 20-2.12a.37 0 01.08.73c-6.34 1.46-5.45 5.64-7.57 10q-6.1 13-11 27-1.3 3.62-2.9 6.81a1.99 1.99 0 01-3.3.39z","M354 315q-3.49-3.65-5.9-8.23c-6.46-12-11-25-16-39-2.92-7.66-1.98-19-1.61-28q.03-.58-.21c9.06 7.39 11 17 16 28 5.4 13 15 33 9.11 47a1 .99 36 01-1.62.27z","M346 316c-4.12-1.96-13-6.76-15-11-4.29-8.65-2.69-16-2.28-25a1 1 0 12-.28c4.29 12 10 24 16 37q.24-.31z","M373 315c-5.78-9.67 1.71-31 6.17-41 5.95-13 8.21-25 18-34a.49 0 01.82.35c.28 8.68.84 19-1.97 28-5.26 16-11 33-21 47a1.18 1.18 0 01-1.95-.11z","M398 278a.5.49 36 01.87-.14c2.01 2.7 1.62 12 1.61 15-.04 12-8.2 17-18 23a.35 0 01-.48-.46c5.51-12 12-24 16-37z"],"trapezius":["M285 307a.90 0 01-.11-1.64q19-9.61 36-25 1.68-1.57 3.31-.31.32.82 1.25 13-1.57 25c-.74 3.32-2.55 4.23-5.9 4.48q-16 1.24-32-3.96z","M414 311c-5.24-.12-7.81-.64-8.9-6.27q-2.33-12-1.17-24.06-.62-.89 1.66-.85 3.65.99 16 15 34 24 3.65 1.79-.27 2.89-14 3.91-28 3.59z"],"deltoids":["M274 312q3.94 2.77 4.33 8.14.04.48-.39c-9.98 5.88-24 7.45-29 20-2.31 6.36-.97 17-1.43 24q-.55 7.51-5.73 14-10 13-14 17c-3.41 3.53-6.81 1.76-11-.47-15-8.87-25-25-23-43 2.05-15 13-26 24-35 17-14 36-18 55-4.33z","M450 321q-.95-.52-.7-1.58c1.57-6.61 5.8-9.1 12-12 25-11 44 3.33 60 21 21 22 12 56-15 68-4.41 1.94-6.79-1.03-9.81-4.51-5.81-6.7-13-14-16-23-3.93-13 4.32-28-9.64-38q-8.22-5.93-18-9.08-1.84-.59-3.36-1.44z"],"adductors":["M280 647c12 11 22 21 31 34 16 24 28 50 34 78 1.34 5.79-6.14 20-13 20q-.52-.01-.72-.49-.67-1.59-1.21-3.13c-15-42-28-80-47-117-1.9-3.74-3.05-7.33-4.06-11a.27 0 01.45-.27z","M332 898q-.18-.23-.02c-2.23-25-8.47-50-14-75q-19-82-42-164-.58-2.08.33-.13c20 43 39 87 52 132 9.49 34 16 72 4.97 106z","M334 789c1.56-2.63 14-20 16-20a1.71 1.7-89 12 1.76q-1.12 35-7.4 69c-.38 2.06-1.41 4.27-2.16 6.23q-.25-.34-.04-3.68-25-8.44-51c-.34-1.79-.63-4 .44-5.83z","M395 779c-5.7 1.33-11-12-12-16q-.61-2.18-.02-4.65 10-43 35-79c9.47-14 19-22 30-33q.55-.5.4.22-1.12 5.7-3.73 11c-19 38-33 79-48 120a1.84 1.83-86 01-1.33 1.18z","M454 659q.67-1.43.23-27 94-49 190c-1.98 8.7-3.66 18-5.44 27q-2.19 11-2.78 22a.15 0 01-.3.04c-8.18-24-6.74-52-1.87-77 11-56 34-110 59-162z","M378 769c1.49.84 1.76 1.49 2.66 2.66q6.16 8.04 12 16c1.88 2.52 1.97 4.18 1.38 7.45q-4.57 25-8.43 51-.12-.4.05-1.89-4.29-2.54-8.09-5.57-32-6.98-65-.09-2 .81-3.44a.96 31 11-.32z"],"quadriceps":["M292 936q-.95-.52-1.57-1.4-4.1-5.79-7-14-7.8-21-13-42c-9.06-36-19-71-25-108-5.33-34 4-74 21-103q.35-.63.07c14 56 39 108 41 165 1.11 26.66 53-3.6 79-.63 3.83-4.73 28-12 24z","M275 943q-2.42-2.18-3.57-5.24c-3.98-11-7.68-21-13-31-7.85-16-11-35-13-51-2.11-15-2.31-31-3.93-47-.22-2.16-1.04-13.46-14q1.36-.92 2.08.55c1.5 3.08 3.12 6.12 3.66 9.58q8.21 52 26 102c2.87 7.87 9.98 30 1.85 37a.72-42 01-.9-.03z","M323 946c-3.73 6.14-11-2.43-13-5.6-3.16-5.47-2.62-15-1.78-21 4.03-28 5.6-53 3.48-81q-.06-.79-.08 16 33 14 69c-.4 9.54-2.94 22-2.91 34q.01 3.02-.73 4.24z","M438 934c-8.9 14-15-27-15-29q-5.26-43-1.19-86c4.9-52 27-99 40-151q.18-.66-.06c17 32 25 68 21 104q-2.29 17-8.71 43-7.56 30-15 60-6.13 24-15 48-1.83 4.79-5.8 11z","M452 943c-9.95-10 4.97-43 8.94-55q13-40 19-80c.49-2.97 2.64-12 5.41-13a.84 0 11.64q.74 4 .45 7.92c-1.99 27-3.37 59-11 88q-2.53 9.5-7.46 19c-4.38 8.24-6.97 17-10 25q-1.66 4.54-4.55 8.63a1.35 1.35 0 01-2.06.17z","M407 947c-3.24-2.77-1.48-11-2.01-15q-2.23-17-2.57-22c-1.75-25 3.61-49 14-72q.23-.51.05c-1.2 19-1.28 38.83 57q1.68 15 3.39 31c.43 3.92-.31 9.71-2.09 13-1.62 3.28-7.58 11-12 7.23z"],"knees":["M298 1008c-7.27 7.29-16 3.42-20-5.18q-6.18-16-9.57-31c-1.99-8.6-2.24-20 9.72-20q13-.24 26 2.15 1.71.32 3.29 1.02a1.17 1.15 4.2 01.63.72c3.17 10 2.5 23.05 34q-2.37 10-11 18z","M288 1060c-6.99-5.81 14-46 17-54q7.3-15 11-32c.74-3.42 2-6.31 4.18-8.64a1.36 1.35 55 12.39c3.97 9.09 1.66 14-1.67 25q-10 33-27 64-1.8 3.23-4.2 5.84a1.13 1.12-49 01-1.54.11z","M430 1008c-13-13-14-33-11-50.31-1.53 1.09-2.53 2.73-2.86q11-2.25 23-2.59c14-.42 17 5.67 15 19q-3.13 15-9.12 30c-3.45 9.03-12 15-20 6.76z","M439 1060q-2.25-1.89-3.8-4.64-20-36-31-76-2.11-7.68 1.95-14a1.16 1.16 0 12-.08c2.26 3.06 3.4 5.4 4.26 9.37 3.98 19 11 33 20 51 3.51 7.14 11 26 8.5 34a1.16 1.16 0 01-1.83.47z"],"tibialis":["M264 974a.6.6 0 11-.14q1.38 2.22 1.83 5.06c7.87 50 18 100 25 150q4.63 33 4.31 68-.04 3.45-2.15 5.76-.4.44-.75-.03-1.89-2.58-3.08-5.51c-12-29-20-58-24-89q-4.96-40-5.72-70c-.13-5.27-.17-13.35-19q1.7-21 2.52-42c.04-1.16.52-2.43.86-3.58z","M463 974a.7.7 0 11-.1c.27.64 1.34.68 1.93q1.26 21 2.53 42.66 11.39 20-1.23 41-7.51 82c-3.91 26-12 52-22 76q-1.13 2.79-3.27 6.13-.29-.71c-2.68-2.06-2.32-6.7-2.29-10.26-31 2.71-56 8.76-91q9.27-55 19-110c.8-4.5.99-11 3.19-16z"],"calves":["M252 1033c.24-3.71 2.14-22 4.63-24a1.03 1.02-18 12.85c-.45 7.89-1.27 16-1.49 23q-.57 19-.66 38-.02 3.63.34 6.85c2.08 19 5.56 37 9.3 56 3.82 19 9.13 38 13 57q2.44 12 2.08 18c-.32 5.7-3.08 20-8.51 24a.63 0 01-.84-.16q-1.2-1.65-.95-3.55c.92-7.26 1.45-14-.3-22q-8.25-35-14-59c-1.86-8.44-3.17-17-3.93-26q-3.69-44-.83-89z","M315 1025a.16 0 01.32.02c4.06 26 8.98 53 8.71 78q-.13 12-5.74 26c-7.2 18-8.93 39-16 57q-.18-.21-.03c-1.87-34-5.67-66-8.56-103q-.97-12 4.44-23 7.47-15 15-29c.81-1.55 1.35-3.62 1.85-5.33z","M456 1232c-7.13-5.81-9.23-24-8.2-32 1.41-10 4.63-23 7.98-36q9.54-37 15-76c2.86-20 1.53-40.75-60-.22-5.67-.98-13-1.23-19a.98 0 12-.4c.36.92 1.76 1.12 2.68q2.96 14 3.31 21 2.37 43-.49 85-1.21 17-5.43 36-6.33 28-13 55-2.01 8.49-.11 18c.36 1.9.11 3.95-.68 5.55a.80 0 01-1.2.26z","M413 1025a.14 0 01.27-.04c4.88 12 11 22 17 35 4.07 8.19 4.71 14 4.1 24-2.13 34-6.27 69-8.45 102q-.05.69-.31-1.48-3.67-2.28-6.75c-4.34-17-8.78-38-16-58q-1.4-3.55-2.2-10c-1.78-15-.2-31 2.04-46q3.06-20 5.94-40z"],"forearm":["M127 683c-4.07-2.12 1.27-27 2.25-32 4.98-23 9.17-46 14-69q1.53-7.47 2.13-15c.93-12.81-22 6.23-32 7.1-12 14-29 26-37a1.98 1.97 63 13.91c1.92 4.48 1.93 8.28 2.06 14.44 20-1.3 41-8.72 60-11 28-22 55-33 83-4.04 11-7.56 21-13 26q-.60-1.36.24z","M202 527a.85 0 01.67.65c3.98 17-2.93 39-11 54-4.6 8.63-13 20-18 31q-13 28-25 57-2.51 6.35-6.61 11a1.43 1.43 0 01-2.5-.81q-.36-3.78.84-7.17 10-29 22-58c6.32-16 15-32 21-48 3.69-9.82 5.36-22 7.32-31 1.49-6.27 4.19-11 12-9.59z","M207 540a.6.59-63 11-.34l5.38 6.02q.4.45.33 1.06-.52 4.1-1.29 5.84-6.91 16-14 31c-5.41 13-16 28-24 45-8.3 19-16 39-27 57a.36 0 01-.62 0l-.19-.32q-.17-.28-.06-.59 10-30 23-59 2.9-6.42 5.47-11c4.62-8.59 11-16 15-23q13-24 16-52z","M600 683c-5-4.14-8.97-15-11-22-5.82-15-11-31-18-46q-9.15-22-18-45c-5.58-14-7.32-31-7.99-47-.29-6.44-.68-19 2.67-25a1.71 1.71 0 12-.63c6.72 3.52 11 9.96 15 16q6.25 11 13 23c1.97 3.45 2.93 7.66 3.41 12 1.16 11 1.55 21 3.66 32 3.93 19 7.38 39 11 58 1.5 7.07 9.3 39 5.12 44a.92 0 01-1.25.08z","M587 681q-4.35-4.47-6.75-11-11-29-25-57c-5.72-12-14-23-20-35-7.1-15-13-33-9.27-50a1.44 1.43-87 11-1.12c7.47-.88 9.29 2.88 11 9.2 3.39 12 4.76 26 9.75 37 16 34 28 65 39 98 1.13 3.24 2.05 5.47 1.62 9.04a1.38 1.37 26 01-2.35.79z","M580 686q-3.92-5.77-6.87-12-8.05-17-20-44-2.68-6.24-6.46-14c-5.14-10-13-22-17-32q-9.55-22-14-31-1.09-2.58-1.33-5.87-.04-.61-1.07l5.24-5.85a.70 0 11.4q2.74 27 15 51 1.7 3.17 8.26 13 7.02 10 12 22 8.71 19 20 50 2.22 5.92 3.13 9.98a.36 0 01-.65z"],"hands":["M101 746c-9.03-6.62-16-13-13-25 2.67-12 15-21 25-26 7.76-4.21 18-1.68 26.97 7.14 2.39 11 6.16 11 14q-.04 19-4.75 36c-5.47 21-34 6.99-45-.4z","M54 746a.92 0 01-.74-.95c.14-2.49-.23-6.34 2.25-7.8 4.66-2.71 11-5.53 14-10q6.32-11 17-20 1.27-1.17.64c-1.45 3.73-2.86 7.21-3.87 12-2.76 12-15 30-29 27z","M87 745c1.44.46 8.14 2.66 8.61 4.55 1.26 5.12-4.42 8.54-7 12-7.73 11-15 23-24 33a1.22 1.22 0 01-2.11-.86c.11-3.93.38-7.1 2.43-11q10-18 19-36.32-.65 2.13-2.27.38-.36-.19z","M108 758a2.16 2.16 0 11 2.87q-10 23-20 46c-1.45 3.56-4.37 5.15-7.82 6.04a1.35 1.34-8.1 01-1.69-1.26c-.11-3.05.37-5.87 1.58-8.9q8.1-20 15-41c.41-1.2.62-3.33 1.69-4.85a1.21 1.21 0 01.91-.49q4.72-.21 9.03 1.74z","M134 800q-1.16-1.7-1.41-3.73-2.1-17-1.18-34.03-.6.61-.75l6.93-1.85q.68-.20.52-.51 11-.85 22c-.28 8.58.1 13-4.17 18a.36 0 01-.58-.01z","M108 815a1.48 1.48 0 01-1.62-1.47c-.02-2.83-.14-5.66.32-8.53q2.9-18 5.4-36.53-3.84 1.58-7.56a.67 0 01.76-.48l7.26 1.24a.98 0 01.78 1.14q-4.76 24-9.1 46-.9 4.64-5.38 5.05z","M591 756c-8.06-2.93-8.66-9.76-10-17q-3.22-14-3.1-29.04-4.06 1.46-6.55c4.34-7.57 18-9.91 26-10 8.75-.51 18 6.96 25 12q8.92 7.17 11 18c2.45 14-12 23-23 29-6.95 3.69-19 7.39-27 4.43z","M642 707q11 9.65 18 22c1.63 2.97 9.74 6.76 13 8.59 2.9 1.7 3.03 4.81 2.55 8.5q-.06.42-.48c-8.16 1.32-12-1.93-18-7.23-10-9.58-10-20-15-32q-.54-1.29.5-.36z","M638 760c-2.54-3.42-7.52-6.03-5.44-11q.18-.45-.63l7.41-3.3q1.29-.58 2.05.62 3.33 5.23 5.69 10 6.84 14 15 27c1.35 2.29 4.28 10 2.25 12a1.22 1.22 0 01-1.77-.08c-9.43-11-17-23-26-35z","M648 813c-4 .24-7.71-2.87-9.11-6.38q-9.28-23-20-45a2.05 2.05 0 01.92-2.71q4.5-2.28 9.62-1.7a1.09 1.07 84 01.89.73q7.5 23 17 46 1.8 4.46 1.5 9.24a.7.7 0 01-.66z","M596 761a.85 0 01.62.81c-.01 4.86.95 35-2.71 38q-.49-.82-.17-3.41-5.21-3.51-8.49-.45-16-1.16-31-.03-.73-.52l6.92 1.93z","M621 814c-4.35 1.91-5.92-3.77-6.5-6.56q-4.52-22-8.88-44a1.41 1.41 0 11-1.66l6.8-1.18a.93 0 11.76q2.79 16 5.09 33c.85 6.17 2.2 12 1.8 19q-.03.52-.52z"],"ankles":["M292 1208c5.48-1.03 12 5.55 13 10q2.45 7.74 1.47 17-.09.83-.45c-4.31-9.05-8-17-15-24a1.98 1.98 0 01.99-3.4z","M276 1271c-4.41-3.87-7.4-7.17-4.91-13q4.78-12 5.49-21.62-8.27 6.22-13c9-7.33 21 15 23 22 2.55 7.91 4.83 16 4.49 24-.31 7.14-2.02 17-6.49 23q-.3.38-.53-.05c-5.67-11-19-14-27-22z","M431 1209c2.24-1.35 11-2.02 6.02 2.65q-9.99 10-15 24a.28 0 01-.55-.08c-.52-10-.48-20 9.35-26z","M445 1223c8.45 6.56 6.46 17 9.35 26q1.76 5.43 3.47 11c3.84 12-28 21-32 32q-1.02 2.51-2.17.05c-6.91-15-6.79-29-1.78-45q2.82-8.57 8.02-16c3.02-4.35 9.61-13 15-8.32z"],"feet":["M264 1334c-3.98-.34-19-4.25-19-9.44a1.4 1.4 0 01.27-.94c9.66-13 21-25 29-40q.25-.48-.37 9.76 1.78 18 7.65a1.19 1.18 43 01.07 1.86c-1.32 1.11-1.65 2.62-1.06 4.35 2.96 8.57-.92 17-4.81 25-1.79 4.06-1.76 8.99-2.81 14a1.56 1.56 0 01-1.99 1.14q-8.36-2.64-18-3.43z","M292 1340c-2.25-2.64-2.07-5.93-.78-9.35q3.34-8.88 4.02-18.43-6.02 1.25-8.74 1.32-4.37 3.45-8.22a.67 54 11.19q1.97 9.26 6.28 17c2.59 4.85-.82 11-2.92 16a1.81 1.78-36 00-.17q.42 4.3-1.9 7.94-.22-.61l-8.79 2.06a1.06 1.06 0 01-1.05-.34z","M445 1338q-1.08-1.3-1.28-3.09c-.52-4.48-.73-8.39-2.77-13-3.51-7.31-7.06-16-4.43-23.77-1.99.92-3.79-.76-5.13a1.29 1.28 46 01.04-2.04q7.96-5.76 18-7.64.46-.1.69.32c7.25 13 17 25 26 37q1.11 1.41 2.51 3.8a1.17 1.14-51 01.09.95c-1.75 5.01-13 7.89-18 8.55q-9.87 1.36-20 3.82a.83-26 01-.82-.27z","M427 1339c-2.01-.34-2.96-5.48-3-7.12-.15-6.02-6.29-12-3.12-18q4.35-8.53 6.34-18a.79 0 11-.17c2.12 4.52 4.18 9.08 4.35 14q.35 10 3.97 20c1.19 3.22 1.52 5.83.39 8.78a2.32 2.31 19 01-2.87 1.38q-3.44-1.09-7.53-1.8z"],"head":["M 419 168 c 3.92 -1.77 6.58 0.47 7.06 4.32 c 1.48 12 -4.92 27 -12 36 c -2.21 3.17 -3.86 0.17 -4.74 -1.76 a 0.38 0.38 0 0 0 -0.73 0.16 c 0.02 8.31 1.01 17 -3.36 25 c -0.167 0.293 -4.39 4.62 -11 9.508 c -24 18 -42 16 -61 -0.797 c -4.736 -3.649 -5.925 -5.041 -8.805 -7.621 c -5.66 -5.07 -5.28 -17 -4.47 -25 c 0.05 -0.51 -0.468 -0.892 -0.933 -0.687 a 0.653 0.653 0 0 0 -0.357 0.397 c -0.57 1.69 -2.24 4.05 -4.07 1.48 c -6.2 -8.71 -16 -29 -11 -39 c 1.68 -3.627 3.733 -3.91 6.16 -0.85 a 183 183 0 0 1 3.78 23 a 1.02 1.02 0 0 0 1.56 0.77 c 2.79 -1.75 2.61 -19 2.63 -24 c 0.02 -4.53 1.12 -8.94 3.8 -13 c 4.36 -6.76 4.86 -12 5.57 -20 c 0.47 -5.53 4.34 -8.12 9.77 -8.21 c 6.39 -0.12 13 -0.07 19 -0.93 c 4.02 -0.55 7.4 -1.43 12 -0.75 c 6.7 1.1 13 1.64 20 1.62 c 4.607 -0.013 7.523 0.227 8.75 0.72 c 5.96 2.37 5.56 9.73 6.11 15 c 0.44 4.34 2.097 8.447 4.97 12 c 6.57 8.88 2.19 26 5.64 36 a 1.14 1.14 0 0 0 2.22 -0.23 c 0.887 -8.36 2.18 -16 3.88 -24 z z z z"]};
const BM_BACK={"neck":["M1023 291a.63 26 01-.36-1.03q1.71-1.83 4.11-3.11c8.19-4.35 19-8.3 23-17q8.48-20 8.22-41-.05-4.38.57-5.76c1.98-4.38 9.65-3.66 14-2.91 4.3.76 4.71 3.25 4.68 7.3q-.2 24-.88 48c-.12 4.25 1.6 16-4.88 16-15 1.08-33 1.81-49-.68z","M1096 291c-4.3-.25-4.9-3.99-4.95-7.71q-.46-29-1-59c-.13-7.39 12-6.23 16-4.85 4.2 1.36 3.01 6.89 2.88 11-.28 8.88 5.15 41 15 47q8.6 4.81 17 9.51 1.97 1.07 3.26 2.36a.8.79 64 01-.45 1.35c-16 2.17-34 1.56-48.71z"],"trapezius":["M1071 309c5.6 4.92 6.96 18 7.43 25q1.5 22.93 45-1.2 47-5.66 94a.58 3.7 01-.60q-.68-.03-.94-1.01-4.29-16-9.79-25c-10-17-19-32-26-49-10-26-16-54-26-81q-3.07-7.43-7.61-14-.3-.43-.6 12-4.28 25-4.85c5.54-.25 12.86 18 1.41 9.7.87 17 3.6 24 10z","M1164 302a.43 0 01.22.65q-7.08 11-11 23c-11 31-18 63-31 91-5.11 11-15 25-20 36q-4.08 9.08-6.59 19a.78 0 01-1.51-.12q-4.27-45-5.52-91c-.56-20-.74-40 2.75-60 1.04-6.13 2.77-9.98 7.85-14 9.8-7.48 18-7.73 30-9.11 12-1.39 24.4 36 4.32z"],"deltoids":["M981 320c.19.55.65a.8.8 0 01-.16 1.15c-6.78 4.75-15 9.77-20 16-6.41 7.78-8.76 17-9.44 27-.39 5.92-1.68 9.5-5.59 13-10 10-19 16-31 20q-.75-.75-.55-18-.09-36-.14-9.4 1.07-14c4.04-16 23-34 40-36 9.99-1.06 17 2.46 26 8.78z","M1227 316c15 9.44 25 21 25 40q-.02 21-.01 41a.37 0 01-.51c-5.08-2.06-10-3.98-15-6.97-7.84-5.24-21-15-22-25-.69-11-2.81-21-9.76-29-4.68-5.65-13-11-20-15q-1.23-.87-1.71c4.6-3.13 9.91-6.78 15-7.98q14-3.03 26 4.89z"],"upper-back":["M987 381c-8.48-5.06-14-13-19-23q-5.3-11-6.46-14c-1.49-4.01 35-19 40-21q2.75-1.08 4.33-.72c4.33.96 6.61 9.96 7.46 14q5.43 24 15 56.78 2.7-.88 4.39c-5.37 5.5-35-12-40-15z","M1017 583q-9.11-9.57-17-22-2.28-3.62-2.91-7.25c-3.28-19-5.77-38-11-57-3.53-14-4.74-25-6.61-41-.85-7.35-5.67-13-8.22-19q-4.93-10-6.44-23-.33-2.72 1.89-1.11c7.25 5.27 16 6.16 27 7.56 8.86 1.19 23-3.18 29-11 3.34-4.58 4.7-6.5 8.86-8.77a.68-26 01.92.3q10 22 20 44c2.56 5.69 12 16 11 22-3.65 16-9.88 32-16 47-9.72 23-19 47-27 70q-.25-.88-1.03-.52-2.23-1.78z","M1018 405c-24 13-54 7.11-60-23-1.2-5.81-2.5-16.64-21 3.63-5.44 7.17 4.18 8.17 6.14 7.71 15 32 29 48 31q1.84.21 5.26 2.06.4.21.27-.86 2.65-2.08 3.33z","M1141 398a2.17 2.14-3.6 01-1.88-1.64q-.71-2.97.18-5.95 8.74-29 12-43c1.73-8.11 3.07-17 6.94-22 1.92-2.62 4.28-2.27 7.19-1.15q21 7.9 39 19a1.37 1.36 26 01.58 1.67c-6.05 15-13 31-28 39-9.45 5.26-26 15-35 14z","M1150 405q-2.04-1.15-2.45-3.5-.09-.53-.75c4.64-2.04 9.78-2.51 15-3.87 11-3.1 22-11 30-19q6.33-5.89 7.58-8.93c1.02-2.49 3.79-9.5 7-9.46q.52.87 2.71 3.01 2.81 7.2c.33 14-2.24 27-13 36-14 11-33 9.94-48 1.54z","M1161 420c6.1 1.57 12.99 18.06 8.36-1.27 15-2.76 21-7.27a.55 74 01.84.47q-.64 12-5.76 23c-2.42 5.2-6.64 11-8.04 17q-1.02 4.24-1.43 8.92-1.64 19-6.34 37c-4.73 19-7.13 39-11 58q-.24 1.24-2.2 4.3c-4.57 7.14-12 19-19 24a.44-26 01-.64-.22c-8.26-23-17-45-26-67-6.67-16-13-32-17-48q-1.58-6.41 2.91-12 5.21-6.51 8.57-14 9.25-21 19-42a.47 0 01.65-.21q6.17 3.37 9.51 9.64c2.45 4.6 12 7.75 17 9.03z"],"triceps":["M931 442c-2.01 2.57-6.52 9.71-10 9.17q-.52-.08-.8-.52-1.35-2.09-1.84-4.44c-2.25-11-3.28-23 1.35-33 5.45-12 18-24 30-31a.47 69 01.71.32l6.42 39q.09.54-.27c-.48-1.12 1.52-1.71 1.94q-9.11 6.58-18 13-2.9 2.2-5.28 5.26z","M958 427a.41 0 01.55.27q4.44 16-2.23 31-3.37 7.73-5.91 20c-1.51 7.28-8.93 12-12 19-2.42 5.56-2.41 12-3.51 17-2.14 8.06-8.51 14-14 20a.94 0 01-1.54-.25q-.57-1.3-.75-2.89c-1.93-17 2.52-34 5.71-50 2.16-11-1.54-24 9.68-35q9.54-8.86 20-17c1.3-1.08 2.7-1.72 4.17-2.32z","M904 520a1.84 1.82-5.4 01-1.12-.92q-3.54-6.97-3.68-15c-.37-21 3.8-43 9.5-63q.33-1.23.92-.1 4.64 8.78 8.6 19c2.88 7.21 4.19 13 1.88 21q-6.07 20-14 39-.65 1.58-2.08 1.18z","M1214 425q-2.02-1.5-3.08-3.02-.31-.46-.22-1 3.32-19 6.42-38.09-.57-.25 15 9.82 25 23c9.8 13 9.72 30 5.41 45a2.62 2.62 0 01-3.76 1.57c-3.26-1.77-6.22-6.71-8.62-9.67-5.24-6.46-15-12-22-17z","M1246 534q-.95-.3-1.75-1.22c-4.65-5.4-9.13-9.88-11-16-2.96-7.13-1.37-16-5.64-22-4.06-6.26-8.72-9.91-11-18-1.62-5.68-2.81-11-4.97-17-4.56-12-6.45-21-3.33-34a.60-74 01.75-.42q1.69.56 3.22 1.79 11 9.08 22 19c5.39 5.28 6.92 10 7.24 18.9 23 11 45 6.59 67a1.01 1 14 01-1.3.78z","M1258 440q2.01 5.38 3.1 11c3.58 17 7.13 35 6.89 53q-.11 8.3-3.94 16a1.61 1.6 33 01-2.44.5c-1.45-1.19-1.9-3.58-2.43-4.94q-9.23-23-13-38c-2.63-9.81 6.82-28 12-36q.28-.5.48.04z"],"lower-back":["M987 627c-3.13-13-7.31-50 7.27-58 2.4-1.37 4.8-.82 6.7 1.29 6.15 6.8 16 19 19 28a1.35 1.3 53 01-.12c-2.51 4.53-9.96 8.09-16 11q-5.47 3.06-11 11c-1.23 1.56-2.6 4.3-4.5 6.06a.60-28 01-.97-.29z","M1023 608a2.06 2.04-74 01-.94-1.69c-.17-11 5.04-25 8.79-35q16-43 36-84a1.11 1.1-62 12-.48c1.25.66 3.21 13 3.46 15q6.94 59 2.82 117-.62 8.66-3.1 19-.14-.59l-48-31z","M1091 582q.62-5.16 0-10.22-30 3.05-60 1.1-12 3.91-23.31-1.27.44-1.43 1.08-1.43 1.88.17 23 47 40 96c1.8 5.28 5.84 17 4.38 23a1.64 1.64 0 01-.71 1.01l-48 31q-1.12.72-1.34-.6-4.54-28-4.12-56z","M1151 603q-5.39-3.38-2.19-9.05 8.03-14 18-25c3.49-3.69 9.04.89 11 3.99q2.92 4.66 3.8 10 3.5 22-1.21 43a.97 0 01-1.77.28c-6.92-12-16-17-27-24z"],"forearm":["M878 534a.15 0 01.18-.13c.47 6.68 16 7.07 17q6.66 25 5.52 50c-.4 8.9-3.45 17-6.64 26-7.94 20-17 42-30 60a1.04 1.02-54 01-1.49.25c-.34-.26-1.45.47-1.83q5.58-21 8.97-42 8.65-54 16-109z","M893 519a.39 25 01.69-.25q5.97 7.83 13 15c8.08 8.4 1.41 29-5.88 37a1.05 1.05 0 01-1.63-.05c-6.09-7.93-5.41-19-4.97-28.36-8.12-.76-16-1.32-24z","M869 547c2.16.36 1.67 6.21 1.57 7.8q-2.54 39-9.11 77c-3.04 18-8.47 41-22 54a.38 0 01-.62-.41c15-40 19-84 27-126q.9-4.88 1.48-11.18-1.81 1.97-1.51z","M864 683q15-28 25-59c8.14-25 14-42 21-60q3.31-8.37 12-9.63c1.35-.2 3.68-.75 4.86.21q1.13.94 2.3-5.8 15-12 30c-5.79 13-15 29-20 40-6.12 13-28 59-32 57a.21 0 01.03-.36q.15-.07.34-.13-.04.17-.15z","M1273 519c.27-.33-.76-1.05a.32 0 01.5.29c-.7 7.22-1.77 14-1.66 22.13 8.94 2.13 24-5.35 31q-.37-.73 0c-7.63-7.55-14-28-6.52-37q6.6-7.41 13-15z","M1313 688c-4.78-6.01-7.2-11-12-20q-12-24-21-48c-4.86-13-5.22-26-3.83-40q1.13-12 2.69-20 2.72-14 9.59-27a.17 0 01.32.06q7.26 63 17 120 2.43 14 7.03 31c.23.74 1.33.36 2.4a.34 0 01-.59z","M1297 559c-.22-2.94-1.44-10 2-12a.63-18 01.89.44q6.25 36 12 71c3.88 23 8.77 46 17 68a.29 0 01-.47c-12-11-18-31-21-46q-7.27-39-10-82z","M1304 684c-2.89-.66-10-13-12-17-8.8-17-17-35-26-52-5.36-10-11-20-15-31q-5.86-14-11-28a1.63 1.62 80 12-2.2c13-.16 16 7.18 20 19q9.04 25 17 51 9.65 29 24 57.87 1.69 2.13 3.12.24-.12z"],"gluteal":["M1045 626q1.42.61 4.11 4.4.27-.20c-14 4.12-26 7.4-38 16q-15 11-31 22a.56 75 01-.86-.5c1.19-13 10-35 20-45 9.14-8.88 35-1.11 45 3.27z","M1008 763c-17-17-29-38-31-61-2.06-23 16-35 32-46 8.2-5.33 47-27 54-18 5.92 7.29 13 16 15 25q3.01 14 2.44 28-.94 23-6.27 44c-2.43 9.96-2.9 17-2.59 27.47 15-19 17-29 14-6.38-1.87-14-4.83-21-6.25q-7.39-1.38-14-7.51z","M1118 631q-.13-.03-.27-.06-.12-.02-.06-.13 2.58-4.2 7.05-5.92 13-4.87 26-5.81c13-.91 17 3.08 23 13 5.71 9.22 13 25 13 36q.01.76-.61-17-12-33-24c-10-7.14-24-11-36-14z","M1124 777c-9.28 2.74-27 1.29-29-11-1.05-6.03.27-15-1.3-23q-.54-2.94-2.15-9.35c-3.2-13-4.02-23-5.08-35-1.07-12-.57-22 1.64-33q1.1-5.6 4.19-10 8.74-14 12-17c4.96-4.77 16.18 21 2.11q20 7.12 40 21c9.59 6.7 19 14 23 25 4.81 14-.65 34-7.42 47q-7.79 15-21 29-6.74 6.9-15 8.36c-7.07 1.21-14 4.08-21 6.1z"],"adductors":["M1070 785c2.95 1.36 1.8 10 1.49 13q-3.98 33-15 65a.39 0 01-.76-.17c.9-7.05 2.31-14 2.16-21q-.68-30-19-55-.29-.39-.49c7.42-1.52 24-4.69 30-1.55z","M1127 788c-16 21-22 49-16 75a.47-63 01-.88q-1.99-4.69-3.65-10-8.29-28-12-57c-.65-5.71-1.1-12 6.87-12q13-.19 26 2.83a.31 41 01.1.53q-.12-.27-.1.04-.17z"],"hamstring":["M963 742a.72 32 11-.28q1.51 1.62 2.47 3.99c4.6 11 8.93 23 11 35 3.38 19 4.84 38 3.12 58q-1.68 19-2.99 38c-.51 7.55-.88 16.07 23q1.08 8.54 1.39 18a.53 0 01-.98q-1.03-2.07-1.8-4.62-5.13-17-7.25-34-5.01-41-6.86-83-1.09-25-.07-50.06-1.59.64-3.53z","M1030 792q.17-.36-.03c5.26 8.11 9.94 16 12 26 3.12 12 5.87 24 4.31 36q-.5 3.8-3.57 14c-11 36-13 74-18 111q-.82 5.4-2.55 11-.24-.59c-4.72-8.07-5.18-25-5.34-35-.7-44 1.92-88 6.38-131 1.41-14 1.99-21 7.01-32z","M999 762q14 14 20 34c.98 3.15-.78 9.61-.93 13q-1.3 28-2.3 55c-.55 15-1.54 30-5.12 45q-8.62 36-23 69-3.65 8.41-10 17-.46-.41-.14c.11-1.93.82-4.15.99-5.71q2.45-23 6.08-45c2.83-18 4.18-36 4.33-52.33-36-.75-73 1.47-110.33-5.32 1.07-16 4.7-20q.33-.37-.45 1.95-.37 3.19.88z","M1053 856a.04.04 0 01.08.01q1.07 9.9 2.17 20.33 3.04-2.37 14c-3.83 16-8.15 31-8.9 47-.99 22-3.11 46-9.92 66q-1.49 4.52-.87-.2 3.38-25 3.7-52c.05-3.74-.4-10.2-16 2.19-19 7.39-38 12-57 1.78-7.64 2.93-15 4.16-23z","M1183 948c2.57 15 4.32 31 6.22 46q.35 2.74-1.11.39c-15-24-23-52-31-79q-5.08-19-5.97-39-1.36-30-2.44-61c-.22-6.09-2.56-16-.55-22q5.87-17 19-31c11-11 10 47 10 49-.13 41-.45 74 1.91 110.57 8.75 1.88 18 3.37 26z","M1136 792q.27-.42.03c3.12 6.46 4.84 12 5.68 20 5.07 46 8.05 95 7.56 141-.13 12-.46 26-5.13 37a.44 0 01-.83-.06q-2.51-9.14-3.69-18-3.54-28-7.36-55c-2.49-18-5.47-36-11-52q-4.35-13-2.08-27c1.76-11 3.58-22 8.46-31q3.58-6.99 7.99-14z","M1115 857c2.03 19 7.11 37 11 56 2.25 9.46 3.94 20 3.95 30q.02 32 4.08 63.16 1.26-.29-2.7-7.15-4.19-15c-4.44-22-5.71-41-6.87-61-.24-4.24-1.19-9.64-2.23-14q-3.94-16-7.7-33c-2.09-9.04.08-19 1.6-28q.07-.38-.09.16.19.4-.19-.16z","M1203 741a.44 0 01.72.03c.53.9 1.86.95 2.91q.73 16.37 32-1.16 53-7.85 105-1.88 15-5.97 29-1 3.52-1.92 4.95-1.57 2.47-1.39-.37c.58-9.44 1.83-19 1.71-28-.32-25-4.94-49-3.95-73.69-17 2.5-34 7.54-49q2.99-9.4 6.61-19.74-1.88 3.18-5.13z"],"calves":["M983 1149c-3.07-2.23-3.98-6.24-5.24-11-7.19-27-7.88-53-6.67-83q1.03-25 9.23-47c4.77-13 15-25 24-36q.82-1.09.74c-1.37 23-2.72 46-3.11 68-.52 31-1.51 61-.42 92.24 6.83-2.77 16-10 18q-4.39 1.25-8.24-1.55z","M984 1164c7.15-5.59 16-.63 17 8.23q4.31 45 5.22 90c.16 8.25-.8 16-2.19 24q-.45 2.52-1.43 3.66-.95 1.11-1.22-.33c-5.03-27-8.28-53-12-80q-1.68-13-3.24-19-2.04-8.12-5.53-18c-1.03-3 .8-6.25 3.26-8.16z","M1014 1150c-4.8-2.61-4.66-16-4.36-21 2.34-36 3.44-74 1.04-110-1.03-16.02-31.62-47q.03-.66-.03c2.28 6.45 4.52 13 7.39 19 5.12 11 12 23 15 34q2.34 7.74 3.97 16 5.3 28 5.62 56c.2 18-7.9 40-23 52q-3.42 2.73-6.73.92z","M1014 1164c7-1.83 14 2.2 14 9.95q.06 29-5.62 57c-3.87 19-6.24 38-8.43 57a.37 0 01-.74-.01q-3.12-43-3.58-87-.15-14.76-28c.18-2.83.02-8.98 3.5-9.89z","M1173 1149c-6.06-4.56-6.94-11-6.8-19.96-53-.49-105-3.54-158q-.04-.72-.16 7.96 10 15 20c9.11 13 14 29 16 44 4.96 35 3.75 73-5.97 106-1.97 6.82-9.18 11-15 6.31z","M1144 1147q-17-17-20-41-.89-7.22-.13-20 1.18-20 4.69-41c2.33-14 5.8-25 12-39q8.19-17 14-34a.14-38 01.26.03q1.01 16 1.26 31c.18 12-1.34 25-1.58 36-.72 35 1.22 62 2.06 93.17 6.32-1.1 26-13 14z","M1174 1162c6.88-2 14 3.23 12 11-2.24 7.3-4.78 14-5.99 22-5.07 32-8.04 63-14 95a.73-62 01-1.21.37c-.14-.14-.35-.39-.4-.59q-3.53-14-3.19-28 1.04-45 5.06-87c.58-6.1 1.93-10 7.88-12z","M1154 1165a1.58 1.57-85 01.97 1.18c.79 4.42 1.42 8.78 1.57 13.96 29-.47 63-2.04 90q-.78 14-1.39 20a.23 0 01-.45 0c-2.79-21-5.41-42-9.64-63-3.44-17-4.29-35-4.68-52-.19-8.37 8.99-12 16-9z"],"ankles":["M998 1321c-4.62.24-8.17-1.08-8.78-6.28-1.6-14-.75-29-2.16-42q-.39-3.74.24-7.03a.70 0 11-.28c2.35 3.15 4.22 5.75 5.14 9.66 1.54 6.57 1.91 23 9.97 24q13 2.5 16-10c.92-4.57 1-12 5.05-17q.42-.51.15c.11 14.4 31-3.08 45-.79 3.13-3.31 4.23-6.51 4.4q-8.73.45-17.88z","M1150 1320c-6.93-.63-6.82-18-7.14-24q-.73-13-.59-25.01-.71-.15 2.74 3.49 3.29 7.17c1.67 11 3.21 25 20 20 4.87-1.58 7.03-19 7.89-23.79-4.2 2.74-7 5.28-10a.57 0 01.98.22c1.12 4.6.04 12-.37 17-.92 11-.32 21-1.52 32q-.7 6.23-7.01 6.18-12-.11-21-.91z"],"feet":["M963 1327q-.62-.51-.05-1.07l1.99-1.99q.39-.40-.41 26-.82 51 1 1.34.1 4.43 1.47.46.70 1.84 3.5 2.87 7.23c2.32 8.38-6.63 7.24-12 6.68q-15-1.53-30-4.56c-8.21-1.65-13-3.95-19-8.99z","M1154 1341c-12 1.36-13-3.88-8.67-13 1.82-3.76 13-3.65 16-3.77q19-.63 39-.44c2.41.02 3.31 1 4.61 2.76q.32-.09.79c-5.43 4.67-11 7.17-18 8.74q-16 3.47-33 5.29z"],"hands":["M789 727c3.98-6.79 9.89-15 17-20a.31 0 01.48.35c-4.39 11-5.38 22-14 31-5.82 5.93-11 9.81-19 8.57q-.55-.08-.59-.63c-.24-3.07-.26-7.29 3.1-8.85 4.82-2.26 11-5.28 14-10z","M807 745c18 3.49 2.75 14-.73 19q-10 16-22 30-1.56 1.92-2.52-.58a2.41 2.33-55 01-.16-.96q.2-5.26 2.75-9.71c6.94-12 13-25 20-37q.91-1.7 2.8-1.32z","M819 745c-7.79-6.06-15-12-12-23 3.07-13 15-21 25-26 9.57-5.18 38-.75 38 14q-.01 16-3.67 32c-2.38 10-4.49 16-17 16-11-.13-22-5.7-30-12z","M828 758a2.08 2.07 27 01.91 2.73q-10 22-20 45-2.25 5.63-8.23 6.74a1.45 1.44 84 01-1.7-1.4q-.1-4.29 1.51-8.31 7.3-18 14-37c.74-2.1 1.53-6.08 2.97-8.96q.26-.5.82-.57 5.05-.64 9.52 1.69z","M842 762a.77-79 01.6.89q-4.51 23-9.28 46c-.73 3.49-2.09 5.73-5.85 5.43q-.52-.04-.61-.56-.74-4.54-.32-7.21 2.89-19 5.59-37.38-2.65 1.67-8.22.13-.55-.44l7.52 1.42z","M855 800a.79 0 01-1.37-.02q-.91-1.75-1.15-4.29-1.62-17-1.2-33a.85 0 01.61-.78l7.09-1.93q.59-.17.45-.58 15-1.12 30c-.14 4.06-1.54 6.86-3.42 10z","M1336 752c-8.72 4.49-29 10-34-3.6q-5.68-19-5.83-38c-.06-7.59 4.01-12 11-14 8.85-2.92 19-5.3 28-.35 8.74 5.09 18 11 22 21 3.05 7.3 3.34 14-1.78 20-5.21 6.47-12 11-20 15z","M1374 738c-8.05-8.14-9.61-20-14-31a.22 0 01.35-.24q10 8.96 17 21c2.57 4.47 9.08 7.59 14 9.79 3.11 1.52 2.96 5.9 2.71 8.73q-.05.52-.58c-8.87 1.17-13-2.98-19-8.89z","M1384 795c-.59-.21-.96-.17-1.39-.68-8.84-10-16-22-23-32-2.81-4.02-8.81-7.64-7.45-13q.15-.6.7-.84l7.85-3.44q.66-.29 1.13.25 2.36 2.73 4.17 6.49 7.36 15 17 31c2.33 3.96 3.04 7.59 2.32 12a.59 0 01-.78z","M1366 813c-2.7-.28-6.42-2.66-7.49-5.33q-8.74-22-20-46c-2.12-4.58 6.55-5.17 9.12-5.21 1.8-.03 1.93.71 2.38 2.18q5.72 18 15 42c.74 1.84 4.81 12.49 12z","M1308 759l7.44 2.1q.23.24.75 16-.86 32-.3 3-1.25 5.48a.80 0 01-1.42.12q-3.9-6.58-3.82-14.16-13-.83-26-.05-.58-.41z","M1340 814c-2.7.82-4.99-1.16-5.54-3.71q-5.06-23-9.82-47a.78-11 01.62-.9l7.52-1.38q.59-.12.47c2.08 8.53 3.26 20 4.22 26q2.09 13 3.19 21.34 2.54-.33 5.46a.87 88 01-.60z"],"head":["M1028 166c1.03 5.06 1.36 9.61 6.41 12 13 4.95 17 16 24 27 1.387 2.447 3.863 3.623 7.43 3.53a910 910 0 137-.25c6.23.09 9.27-7.55 11-12 4.31-9.27 10-16 20-19.333-.1.603-.288-.56 1.92-2.58 3.043-5.43 3.37-8.55l2.31-1.51a.978 0 01.99-.08c12 5.42-3.35 35-8.21 42-.761 1.11-2.423 1.028-3.06-.15l-1.26-2.32c-.133-.253-.32-.297-.56-.13-.34-.49-.42 1.11.86 7.64.75 17-2.96 23-.173.839-3.7 4.71-3.34 3.436-74 3.78-75-1.38a1.465 1.465 0 00-.55-.82c-4.15-2.97-6.07-7.95-6.16-12-.03-1.68.18-14-.53-15-.207-.1-.33-.037-.37-.3 1.553-1.183 2.597-2.65 3.13a.952 0 01-1.07-.32c-7.29-9.56-12-22-13-34-.34-6.04 1.797-9.23 6.41-9.57zm30 62c.173 14 19 15 19-1.37.03-4.05-.38-6.54-4.68-7.3-4.2-.75-12-1.47-14 2.91-.414-.603 2.84-.57 5.76zm32-3.35c.36 20 19 15 19 5.94.13-3.9 1.32-9.43-2.88-11-4.25-1.38-16-2.54-16 4.85z"]};
const BM_OUTLINE=["M 309 169 Q 306 164 303 170 C 298 180 308 200 315 209 C 316 211 318 209 319 207 A 0.67 0.66 58 0 1 320 208 C 319 215 319 227 324 232 C 327 235 327 236 327 240 Q 327 255 324 267 Q 324 267 323 268 Q 309 283 290 293 C 278 300 268 299 253 298 Q 237 297 225 305 C 209 316 191 336 189 356 Q 187 382 191 413 C 191 415 191 417 191 420 Q 191 420 191 421 C 188 428 184 435 182 441 C 177 456 176 470 176 486 Q 176 487 176 487 C 160 508 148 529 141 555 Q 140 561 138 575 Q 131 624 118 672 C 116 679 113 690 104 694 Q 91 699 79 707 C 73 712 69 720 66 727 C 62 734 48 737 49 746 C 50 749 52 750 55 750 Q 67 750 74 740 C 76 737 78 737 81 735 Q 81 735 81 735 Q 85 743 80 751 Q 71 768 62 785 Q 61 788 59 791 C 58 798 66 801 69 795 C 77 784 83 773 93 763 Q 93 762 93 763 Q 88 783 79 802 C 77 806 76 812 79 815 C 90 824 107 773 109 768 A 0.37 0.36 -30 0 1 110 768 C 109 777 106 787 105 796 C 104 803 104 808 104 814 C 105 822 113 817 114 813 C 119 798 120 782 125 766 A 0.55 0.55 0.0 0 1 126 766 C 132 768 127 797 133 803 A 1.35 1.35 0.0 0 0 134 804 C 138 805 140 797 140 794 Q 142 781 143 768 Q 143 763 144 759 Q 150 738 155 715 Q 156 708 155 698 Q 154 682 162 665 Q 181 625 201 587 C 214 563 219 541 221 514 C 221 506 223 503 228 496 C 238 484 243 465 246 450 Q 246 450 247 449 L 250 448 A 0.49 0.49 0.0 0 1 251 448 Q 253 470 257 487 C 259 493 264 498 265 505 C 266 509 267 512 267 516 Q 268 529 267 540 C 266 565 264 592 260 619 C 258 630 253 641 251 651 Q 245 674 242 696 C 240 718 237 740 236 758 Q 235 791 238 843 Q 239 867 245 891 Q 248 906 256 918 Q 256 918 256 919 C 255 926 257 933 256 941 Q 252 958 252 976 C 252 983 253 991 254 999 Q 254 1002 253 1005 C 239 1067 247 1131 262 1190 C 266 1207 266 1222 265 1240 C 264 1249 262 1260 264 1269 C 266 1276 268 1287 262 1293 C 257 1298 242 1311 241 1317 C 239 1323 235 1332 242 1334 Q 243 1334 243 1334 L 244 1333 Q 245 1333 245 1334 C 243 1340 249 1341 254 1341 C 256 1341 257 1344 259 1345 Q 263 1347 267 1344 Q 268 1344 268 1345 Q 271 1349 276 1349 C 279 1349 281 1347 284 1346 Q 284 1346 284 1346 Q 288 1351 295 1351 C 296 1351 298 1352 299 1351 Q 301 1348 307 1342 C 312 1335 311 1329 310 1320 C 309 1311 311 1303 314 1295 C 316 1289 313 1280 314 1273 C 315 1268 316 1264 315 1259 C 314 1253 312 1248 311 1243 Q 310 1230 310 1220 Q 310 1192 314 1162 C 315 1148 319 1136 324 1123 Q 326 1119 326 1116 C 330 1081 326 1048 321 1013 C 320 1008 319 1003 322 998 C 328 985 329 969 329 954 C 329 950 328 945 328 940 C 327 934 329 926 331 920 C 335 905 338 889 341 874 Q 349 844 355 814 C 358 799 358 785 358 768 Q 358 757 356 749 Q 356 748 357 748 L 364 752 A 1.07 1.07 0.0 0 0 365 752 L 372 749 Q 372 748 372 749 C 369 766 370 783 371 800 Q 372 810 373 814 C 378 839 385 864 391 890 Q 395 909 400 928 C 401 933 401 938 401 942 C 398 959 399 982 407 999 C 408 1001 409 1005 408 1008 C 403 1044 398 1079 402 1115 Q 403 1119 404 1123 C 411 1140 414 1151 415 1165 C 418 1190 421 1218 417 1244 C 416 1253 412 1259 414 1268 Q 415 1276 414 1285 C 413 1292 416 1299 417 1306 C 419 1313 418 1321 417 1328 C 417 1338 424 1345 430 1351 A 1.48 1.46 -19 0 0 431 1351 Q 439 1352 444 1346 Q 444 1346 445 1346 Q 453 1353 460 1344 Q 461 1344 461 1344 C 469 1349 470 1341 475 1341 C 480 1341 485 1340 484 1334 Q 483 1333 484 1333 C 488 1335 491 1332 490 1328 C 489 1321 488 1314 483 1310 Q 475 1302 466 1293 C 461 1288 462 1276 464 1270 C 466 1260 464 1248 463 1236 C 461 1220 463 1204 467 1187 C 482 1129 489 1065 475 1006 C 474 1000 475 995 476 989 C 478 974 476 958 473 943 C 472 935 474 927 472 919 Q 472 918 472 918 C 483 903 487 881 488 863 C 492 830 492 797 492 764 C 492 742 489 719 486 697 C 484 681 481 664 477 650 C 475 639 470 629 468 617 C 465 598 464 581 462 556 Q 461 535 461 523 Q 461 512 463 504 C 465 499 468 494 470 489 C 474 477 476 462 478 448 Q 478 448 478 448 L 482 449 A 0.77 0.77 0.0 0 1 482 450 Q 486 467 493 483 C 494 487 497 492 500 496 C 506 502 507 508 508 517 C 510 536 512 552 519 569 Q 522 576 528 587 Q 544 618 559 648 C 566 664 572 676 573 691 Q 573 693 573 701 Q 572 709 574 718 Q 578 737 582 752 C 585 762 586 769 587 779 C 587 783 588 804 593 804 C 599 805 600 775 600 768 A 1.12 1.12 0.0 0 1 601 767 Q 601 767 602 766 A 1.39 1.00 59 0 1 604 767 C 607 782 609 798 614 812 C 616 816 618 820 623 817 A 1.18 1.17 -8.4 0 0 623 817 Q 625 810 624 804 Q 622 786 618 769 A 0.53 0.53 0.0 0 1 619 768 C 623 777 636 814 645 816 C 651 817 652 811 651 807 C 649 800 644 792 642 785 Q 638 773 635 762 A 0.15 0.14 -73 0 1 635 762 Q 640 768 645 774 C 649 780 654 787 658 794 Q 660 797 662 798 C 666 800 671 796 669 791 C 667 785 662 777 659 772 Q 654 762 649 753 C 645 746 645 742 647 736 Q 647 735 648 735 C 651 736 652 737 654 740 Q 661 750 674 750 C 681 750 680 741 676 738 C 671 735 665 731 662 726 C 658 718 655 711 649 707 Q 637 699 624 693 C 619 692 615 686 614 682 Q 608 668 603 642 Q 595 607 591 579 Q 588 563 588 559 C 582 532 570 510 553 488 C 552 486 552 485 552 483 Q 552 467 549 450 C 546 439 542 430 537 421 Q 537 420 537 420 C 539 399 541 378 539 357 C 537 336 521 317 505 306 C 495 299 486 297 474 298 Q 464 299 454 298 C 438 297 418 281 407 270 C 406 269 405 268 404 265 Q 401 252 401 238 Q 401 234 405 232 Q 405 232 405 231 C 410 224 409 215 409 207 A 0.38 0.38 0.0 0 1 409 207 C 410 209 412 212 414 208 C 421 199 427 184 426 172 C 425 168 423 166 419 168","M 1028 166 Q 1021 167 1022 176 C 1022 187 1027 200 1035 210 A 0.95 0.95 0.0 0 0 1036 210 Q 1038 209 1038 207 Q 1038 206 1039 207 C 1040 207 1039 220 1039 221 C 1039 226 1041 231 1045 234 A 1.48 1.46 -79 0 1 1046 234 C 1047 240 1046 265 1043 268 Q 1027 284 1009 294 C 997 300 986 299 972 298 C 960 297 952 300 942 307 C 928 317 911 335 909 353 C 907 373 908 397 911 418 Q 911 420 910 422 C 907 428 904 435 902 441 Q 896 459 896 477 Q 896 480 896 486 Q 896 487 896 487 C 879 508 867 530 861 556 Q 860 561 858 576 C 853 607 847 640 838 670 C 835 679 833 690 824 693 Q 811 698 800 707 C 793 712 790 718 786 727 C 782 733 764 739 769 748 C 771 750 774 750 777 750 Q 787 749 793 741 C 795 738 797 736 800 735 A 0.63 0.63 0.0 0 1 801 736 C 803 742 803 746 800 752 Q 790 770 780 789 C 776 796 785 802 790 795 C 797 784 802 773 812 763 Q 813 762 812 763 Q 807 784 798 804 Q 796 809 798 813 C 798 816 801 817 803 816 C 808 814 813 806 815 801 Q 821 789 825 777 Q 827 772 829 768 A 0.34 0.34 0.0 0 1 830 768 C 829 775 820 814 826 818 C 829 820 833 816 834 813 Q 839 796 842 777 C 843 773 844 770 845 767 A 1.49 1.49 0.0 0 1 847 767 C 849 778 848 789 851 800 C 852 802 854 806 857 803 C 861 797 861 780 862 770 C 862 760 867 750 869 741 C 872 729 876 715 875 700 C 875 687 876 676 882 665 Q 900 626 921 587 C 929 572 934 558 937 542 Q 938 535 941 511 C 941 506 943 502 947 497 C 957 485 962 466 966 450 Q 966 450 966 449 L 970 448 Q 970 448 970 448 C 972 465 974 484 983 498 Q 985 503 986 509 C 986 511 986 512 986 512 C 987 518 987 525 987 532 Q 985 573 980 615 C 979 628 973 640 970 654 C 966 670 963 685 961 702 C 959 721 956 739 956 757 C 955 798 955 843 963 884 C 965 896 968 908 975 917 A 1.48 1.46 28 0 1 976 918 C 975 926 976 934 975 942 C 972 961 970 979 973 998 C 974 1000 974 1002 973 1003 C 959 1065 966 1131 982 1192 C 986 1206 986 1220 985 1235 C 984 1245 982 1255 983 1265 C 984 1273 988 1284 983 1291 C 979 1297 969 1304 963 1312 C 960 1316 953 1335 964 1334 Q 965 1333 964 1334 C 963 1341 970 1341 974 1341 Q 975 1341 975 1341 C 979 1345 982 1348 987 1344 Q 987 1344 987 1345 C 992 1350 997 1350 1003 1346 Q 1004 1346 1004 1346 C 1005 1347 1006 1349 1008 1350 Q 1012 1352 1017 1351 A 1.56 1.56 0.0 0 0 1018 1351 Q 1024 1345 1028 1339 C 1032 1333 1030 1326 1030 1318 C 1029 1310 1031 1302 1034 1295 C 1035 1291 1034 1286 1034 1283 Q 1033 1276 1034 1270 C 1035 1265 1036 1261 1035 1258 Q 1030 1242 1030 1227 Q 1029 1194 1033 1160 C 1035 1147 1039 1137 1043 1124 Q 1045 1120 1046 1115 C 1050 1079 1045 1045 1040 1009 C 1039 1000 1044 994 1046 988 C 1048 976 1050 959 1048 946 C 1047 938 1047 932 1049 925 C 1053 909 1057 893 1060 880 Q 1066 853 1073 825 Q 1076 811 1076 806 Q 1078 796 1078 776 Q 1078 764 1077 753 Q 1076 751 1076 750 Q 1075 748 1077 749 L 1083 752 A 1.10 1.08 44 0 0 1084 752 L 1092 748 A 0.24 0.24 0.0 0 1 1092 749 Q 1090 754 1090 759 C 1090 780 1090 802 1094 822 Q 1102 853 1109 884 C 1111 894 1115 910 1118 923 C 1119 927 1120 932 1120 936 C 1121 940 1119 946 1119 950 Q 1118 967 1121 984 C 1122 987 1123 992 1125 994 C 1128 1000 1129 1004 1127 1012 C 1122 1046 1119 1079 1121 1114 C 1122 1116 1123 1120 1124 1124 C 1131 1143 1135 1157 1136 1178 C 1138 1200 1140 1222 1136 1245 Q 1136 1248 1134 1253 C 1132 1260 1132 1264 1134 1272 C 1136 1281 1132 1288 1135 1298 C 1137 1304 1138 1311 1138 1318 C 1138 1324 1135 1333 1139 1338 Q 1143 1344 1150 1351 Q 1150 1351 1150 1351 Q 1159 1352 1164 1346 A 0.64 0.64 0.0 0 1 1165 1346 Q 1173 1353 1180 1345 Q 1180 1344 1181 1344 Q 1186 1347 1190 1344 Q 1192 1342 1193 1341 C 1198 1340 1205 1342 1203 1334 A 0.39 0.39 0.0 0 1 1204 1333 L 1205 1334 Q 1205 1334 1206 1334 C 1212 1333 1209 1324 1208 1320 C 1205 1310 1193 1300 1185 1292 C 1181 1288 1182 1275 1184 1269 C 1187 1256 1183 1240 1182 1230 C 1182 1218 1183 1205 1186 1191 C 1201 1131 1209 1067 1195 1006 C 1194 1000 1195 994 1196 987 C 1197 973 1195 956 1192 941 C 1191 934 1192 927 1192 921 Q 1192 920 1192 920 L 1192 919 Q 1192 918 1192 918 C 1200 907 1203 893 1206 881 C 1212 842 1212 801 1212 761 C 1212 740 1208 718 1206 697 Q 1204 680 1198 653 C 1195 640 1188 627 1187 614 Q 1183 576 1181 542 Q 1181 531 1181 518 C 1181 513 1182 504 1185 500 C 1187 495 1190 491 1191 486 Q 1195 467 1197 448 A 0.55 0.55 0.0 0 1 1198 448 L 1201 449 Q 1202 450 1202 450 C 1205 466 1211 485 1221 498 C 1229 508 1228 524 1230 536 C 1232 554 1238 569 1246 586 Q 1262 616 1285 662 Q 1292 679 1293 695 Q 1293 695 1292 702 C 1292 713 1295 724 1297 735 C 1300 747 1305 759 1306 772 C 1306 777 1307 804 1314 804 A 1.29 1.29 0.0 0 0 1314 804 C 1321 797 1317 769 1322 766 A 1.20 1.19 -21 0 1 1323 767 C 1327 781 1329 796 1333 810 C 1334 814 1338 822 1343 817 Q 1343 816 1343 816 Q 1344 809 1344 805 Q 1342 787 1338 768 A 0.48 0.48 0.0 0 1 1339 768 C 1342 777 1356 815 1366 816 C 1371 816 1372 810 1370 807 C 1368 799 1364 791 1361 783 Q 1358 773 1355 763 A 0.28 0.28 0.0 0 1 1356 762 Q 1360 767 1364 773 C 1369 779 1373 787 1378 795 Q 1380 797 1382 798 C 1384 799 1389 797 1389 794 Q 1389 791 1387 787 Q 1378 770 1369 754 C 1365 747 1364 743 1367 736 Q 1367 735 1367 735 Q 1372 737 1373 739 Q 1380 749 1393 750 C 1401 750 1400 742 1395 738 C 1390 735 1385 731 1382 727 C 1378 719 1375 712 1368 707 Q 1357 699 1344 693 C 1336 690 1333 681 1330 672 C 1322 642 1315 611 1311 580 Q 1309 568 1308 564 C 1303 534 1290 511 1272 487 Q 1272 486 1272 486 C 1272 471 1271 455 1266 441 C 1264 435 1261 428 1258 422 Q 1257 421 1257 418 C 1259 398 1260 379 1259 358 C 1257 336 1241 317 1223 305 C 1213 299 1205 297 1193 298 C 1179 299 1169 300 1158 293 Q 1140 283 1124 268 Q 1124 267 1124 267 Q 1121 255 1121 243 C 1121 238 1120 234 1125 232 Q 1125 232 1125 231 C 1129 225 1129 215 1128 208 Q 1128 207 1129 207 Q 1129 206 1129 207 L 1130 209 A 1.80 1.79 -42 0 0 1133 209 C 1138 202 1154 172 1142 167 Q 1141 167 1141 167 L 1138 168"];
// Rótulo específico (pt-BR) -> slug anatômico pintado.
// Sem slug = músculo real sem região própria no desenho: entra no chip,
// não pinta área genérica.
const BM_SLUG={
 "Peitoral maior":"chest","Peitoral superior":"chest","Peitoral inferior":"chest",
 "Deltoide anterior":"deltoids","Deltoide lateral":"deltoids","Deltoide posterior":"deltoids",
 "Deltoide anterior e lateral":"deltoids",
 "Bíceps braquial":"biceps","Bíceps — cabeça longa":"biceps","Bíceps — cabeça curta":"biceps",
 "Braquiorradial e braquial":"forearm","Antebraços":"forearm",
 "Tríceps":"triceps","Tríceps — cabeça longa":"triceps","Tríceps — cabeça lateral":"triceps",
 "Dorsais (latíssimo do dorso)":"upper-back",
 "Trapézio superior":"trapezius","Trapézio médio e romboides":"trapezius","Trapézio":"trapezius",
 "Eretores da espinha (lombar)":"lower-back",
 "Reto abdominal":"abs","Reto abdominal inferior":"abs","Oblíquos":"obliques",
 "Quadríceps":"quadriceps","Quadríceps (reto femoral e vastos)":"quadriceps",
 "Adutores da coxa":"adductors",
 "Posteriores de coxa (isquiotibiais)":"hamstring",
 "Glúteo máximo":"gluteal","Glúteo médio (abdutores)":"gluteal",
 "Gastrocnêmio (panturrilha)":"calves","Sóleo (panturrilha)":"calves","Sóleo":"calves","Gastrocnêmio":"calves",
 "Pescoço":"neck","Braquial":"biceps","Flexores do quadril":"quadriceps",
 "Infraespinhal (manguito rotador)":"deltoids","Manguito rotador":"deltoids","Transverso do abdômen":"abs"
};
function bmSlugOf(label){return BM_SLUG[label]||null}
// Mapeamento FINO por exercício: [principal específico, ...secundários específicos].
// Ordem importa: regra específica antes da genérica. Nome composto ("A + B")
// é tratado parte a parte no detalhe (seletor de parte troca o mapa).
const MUSCLE_RULES=[
 [/panturrilha.*(sentad|soleo)|soleo/,["Sóleo (panturrilha)","Gastrocnêmio"]],
 [/panturrilha|gemeos/,["Gastrocnêmio (panturrilha)","Sóleo"]],
 [/abdominal infra|infra na torre|elevacao de pernas|abdominal.*inferior/,["Reto abdominal inferior","Oblíquos","Flexores do quadril"]],
 [/abdominal|prancha|core|crunch/,["Reto abdominal","Oblíquos","Transverso do abdômen"]],
 [/obliquo|rotacao.*tronco|lenhador/,["Oblíquos","Reto abdominal"]],
 [/lombar|banco romano|hiperextensao/,["Eretores da espinha (lombar)","Glúteo máximo","Posteriores de coxa (isquiotibiais)"]],
 [/meio terra|rack pull/,["Eretores da espinha (lombar)","Glúteo máximo","Posteriores de coxa (isquiotibiais)","Trapézio"]],
 [/terra sumo/,["Glúteo máximo","Quadríceps","Adutores da coxa","Eretores da espinha (lombar)","Trapézio"]],
 [/stiff|romeno|good morning/,["Posteriores de coxa (isquiotibiais)","Glúteo máximo","Eretores da espinha (lombar)"]],
 [/levantamento terra|terra/,["Glúteo máximo","Posteriores de coxa (isquiotibiais)","Eretores da espinha (lombar)","Quadríceps","Trapézio"]],
 [/elevacao de quadril|elevacao pelvica|hip thrust|ponte de gluteo/,["Glúteo máximo","Posteriores de coxa (isquiotibiais)","Quadríceps"]],
 [/abdutor|abducao/,["Glúteo médio (abdutores)","Glúteo máximo"]],
 [/adutor|aducao/,["Adutores da coxa","Glúteo máximo"]],
 [/flexor|mesa flexora|cadeira flexora|posterior/,["Posteriores de coxa (isquiotibiais)","Gastrocnêmio"]],
 [/cadeira extensora|extensora/,["Quadríceps (reto femoral e vastos)"]],
 [/leg press|leg 45|hack/,["Quadríceps","Glúteo máximo","Adutores da coxa"]],
 [/agachamento|afundo|bulgaro|step|passada|sissy/,["Quadríceps","Glúteo máximo","Adutores da coxa","Eretores da espinha (lombar)"]],
 [/gluteo|coice|kickback/,["Glúteo máximo","Posteriores de coxa (isquiotibiais)"]],
 [/crucifixo invertido|voador invertido|elevacao.*posterior|posterior de ombro/,["Deltoide posterior","Trapézio médio e romboides","Infraespinhal (manguito rotador)"]],
 [/face pull/,["Deltoide posterior","Trapézio médio e romboides","Manguito rotador"]],
 [/encolhimento|shrug/,["Trapézio superior","Pescoço"]],
 [/elevacao lateral/,["Deltoide lateral","Trapézio superior"]],
 [/elevacao frontal/,["Deltoide anterior","Peitoral superior","Trapézio superior"]],
 [/desenvolvimento|overhead|militar/,["Deltoide anterior e lateral","Tríceps","Trapézio superior"]],
 [/remada baixa.*aberta|remada.*pegada aberta|remada cavalinho/,["Trapézio médio e romboides","Dorsais (latíssimo do dorso)","Deltoide posterior","Bíceps braquial"]],
 [/remada|serrote/,["Dorsais (latíssimo do dorso)","Trapézio médio e romboides","Deltoide posterior","Bíceps braquial"]],
 [/pullover/,["Dorsais (latíssimo do dorso)","Peitoral maior","Tríceps — cabeça longa"]],
 [/pulley|puxada|barra fixa|pulldown|pull up|chin up/,["Dorsais (latíssimo do dorso)","Bíceps braquial","Deltoide posterior","Trapézio"]],
 [/supino inclinado|crucifixo inclinado/,["Peitoral superior","Deltoide anterior","Tríceps"]],
 [/supino declinado|crucifixo declinado/,["Peitoral inferior","Deltoide anterior","Tríceps"]],
 [/supino.*fechado/,["Tríceps","Peitoral maior","Deltoide anterior"]],
 [/supino|crucifixo|voador|peck deck|chest press|flexao/,["Peitoral maior","Deltoide anterior","Tríceps"]],
 [/mergulho|paralelas|dip/,["Tríceps","Peitoral inferior","Deltoide anterior"]],
 [/triceps testa|triceps frances|frances|testa/,["Tríceps — cabeça longa","Tríceps — cabeça lateral"]],
 [/triceps/,["Tríceps — cabeça lateral","Tríceps — cabeça longa"]],
 [/rosca martelo|rosca inversa|martelo/,["Braquiorradial e braquial","Bíceps braquial"]],
 [/rosca scott|scott/,["Bíceps — cabeça curta","Braquial"]],
 [/rosca.*banco 45|rosca inclinada/,["Bíceps — cabeça longa","Braquial"]],
 [/rosca|biceps/,["Bíceps braquial","Braquial","Antebraços"]],
 [/antebraco|punho|wrist/,["Antebraços"]],
 [/pescoco|neck/,["Pescoço","Trapézio superior"]],
 [/ombro/,["Deltoide lateral","Trapézio superior"]],
 [/peito|peitoral/,["Peitoral maior","Deltoide anterior","Tríceps"]],
 [/costas|dorsal/,["Dorsais (latíssimo do dorso)","Trapézio médio e romboides","Bíceps braquial"]],
 [/perna|quadriceps/,["Quadríceps","Glúteo máximo"]],
 [/braco/,["Bíceps braquial","Tríceps"]]
];
function musclesForExercise(ex){
 const n=normalizeName(typeof ex==="string"?ex:ex?.name);
 const firstPart=n.split("+")[0].trim();
 for(const [re,muscles] of MUSCLE_RULES){ if(re.test(firstPart)) return [...muscles]; }
 return ["Corpo todo"];
}
function exerciseParts(ex){
 const name=typeof ex==="string"?ex:(ex?.name||"");
 return String(name).split("+").map(p=>p.trim()).filter(Boolean);
}
function bmFigurePaths(data,primarySlug,secondarySlugs){
 // Simplificado (2026-12-26): a silhueta É o neutro (preenchimento
 // presente, sem subdivisões internas nem filetes — 157 paths finos
 // com stroke viravam ruído no mobile e músculo sumia). Cada grupo
 // muscular vira UM path fundido; só secundário e principal pintam
 // por cima da silhueta. Detalha menos, fiel à forma.
 const layer=(slugs,cls)=>slugs.filter(s=>data[s]?.length)
  .map(s=>`<path class="${cls}" d="${data[s].join(" ")}"/>`).join("");
 return `<g class="bm-group">${layer(secondarySlugs,"bm-secondary")}</g>`
       +`<g class="bm-group">${layer(primarySlug?[primarySlug]:[],"bm-primary")}</g>`;
}
function bodyMapSVG(muscles){
 const primary=muscles[0], primarySlug=bmSlugOf(primary);
 if(!primarySlug) return "";
 const secondarySlugs=[...new Set(muscles.slice(1).map(bmSlugOf).filter(s=>s&&s!==primarySlug))];
 const label=muscles.join(", ");
 return `<div class="body-map" role="img" aria-label="Mapa corporal, frente e costas. Músculo principal: ${esc(primary)}. Também trabalha: ${esc(muscles.slice(1).join(", ")||"nenhum outro")}">
 <svg viewBox="0 0 1448 1530" aria-hidden="true" focusable="false">
 <path class="bm-sil" d="${BM_OUTLINE[0]}"/>${bmFigurePaths(BM_FRONT,primarySlug,secondarySlugs)}
 <path class="bm-sil" d="${BM_OUTLINE[1]}"/>${bmFigurePaths(BM_BACK,primarySlug,secondarySlugs)}
 <text class="bm-label" x="362" y="1508" text-anchor="middle">FRENTE</text>
 <text class="bm-label" x="1086" y="1508" text-anchor="middle">COSTAS</text></svg></div>`;
}
function bodyMapCardHTML(ex,partIndex=0){
 const parts=exerciseParts(ex);
 const idx=Math.min(Math.max(partIndex,0),Math.max(parts.length-1,0));
 const muscles=musclesForExercise(parts[idx]||ex);
 if(!bmSlugOf(muscles[0])) return "";
 const secondary=muscles.slice(1);
 const selector=parts.length>1?`<div class="bm-parts" role="group" aria-label="Parte do exercício composto">${parts.map((p,i)=>`<button type="button" class="bm-part ${i===idx?"active":""}" data-bm-part="${i}" aria-pressed="${i===idx}">${i+1}ª parte · ${esc(p)}</button>`).join("")}</div>`:"";
 return `<div class="card bodymap-card" id="bodymapCard">${selector}${bodyMapSVG(muscles)}
  <p class="bm-kicker">Músculo principal</p>
  <p class="bm-primary-name">${esc(muscles[0])}</p>
  <p class="bm-legend"><span class="bm-swatch solid"></span> principal <span class="bm-swatch faded"></span> secundário</p>
  ${secondary.length?`<p class="bm-kicker">Também trabalha</p><div class="bm-chips">${secondary.map(m=>`<span>${esc(m)}</span>`).join("")}</div>`:""}
 </div>`;
}
function bindBodyMapParts(scope){
 scope.querySelectorAll("[data-bm-part]").forEach(btn=>btn.addEventListener("click",()=>{
  const ex=exercises.find(e=>e.name===detailExercise); if(!ex) return;
  const card=document.getElementById("bodymapCard"); if(!card) return;
  const tmp=document.createElement("div"); tmp.innerHTML=bodyMapCardHTML(ex,Number(btn.dataset.bmPart)||0);
  const fresh=tmp.firstElementChild; if(!fresh) return;
  card.replaceWith(fresh); bindBodyMapParts(fresh.parentElement||document);
  if(!REDUCED) fresh.querySelectorAll(".bm-primary").forEach(p=>{
   try{p.animate([{opacity:.15},{opacity:1}],{duration:650,easing:"cubic-bezier(.4,0,.2,1)",fill:"backwards"})}catch(e){}
  });
  fresh.querySelector(`[data-bm-part="${btn.dataset.bmPart}"]`)?.focus({preventScroll:true});
 }));
}
const TECHNIQUES={
 "drop":"Drop set: ao chegar perto da falha, reduza a carga e continue sem descanso longo.",
 "drop set":"Drop set: reduza a carga e continue a série sem descanso longo.",
 "bi-set":"Bi-set: dois exercícios em sequência, descansando só depois do segundo.",
 "tri-set":"Tri-set: três exercícios em sequência, descansando só depois do terceiro.",
 "quadri-set":"Quadri-set: quatro estímulos em sequência antes do descanso.",
 "rest pause":"Rest pause: pause breve no meio da série e retome com a mesma carga.",
 "pico de contração":"Pico de contração: segure o músculo contraído por cerca de 2 segundos.",
 "progressão de carga":"Progressão de carga: aumente o peso ao longo das séries mantendo a execução.",
 "strip set":"Strip set: reduza a carga em etapas e continue até perto da falha.",
 "falha":"Falha: continue até não conseguir completar outra repetição com boa forma.",
 "cluster":"Cluster: divida a série em blocos curtos com pausas breves.",
 "isometria":"Isometria: mantenha a posição e a contração sem movimentar a carga."
};
function techniqueHTML(technique){
 if(!technique) return "";
 const keys=Object.keys(TECHNIQUES).filter(k=>normalizeName(technique).includes(normalizeName(k)));
 if(!keys.length) return esc(technique);
 return keys.map(k=>`<button class="technique" type="button" data-technique="${esc(k)}">${esc(k)}</button>`).join(" · ");
}
function bindTechniques(scope){
 scope.querySelectorAll("[data-technique]").forEach(b=>b.addEventListener("click",()=>{
  showModal("Técnica",`<p>${esc(TECHNIQUES[b.dataset.technique])}</p>`);
 }));
}
function showModal(title,html,actions=""){ closeModal();
 closeModal();
 const wrap=document.createElement("div"); wrap.id="modal"; wrap.className="sheet modal-sheet";
 wrap.innerHTML=`<div class="sheet-card modal-card"><h2>${esc(title)}</h2><div>${html}</div><div class="row">${actions}<button class="ghost" id="modalClose" type="button">Fechar</button></div></div>`;
 document.body.appendChild(wrap);
 $("#modalClose").addEventListener("click",closeModal);
 wrap.addEventListener("click",e=>{if(e.target===wrap)closeModal()});
 wrap.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
 try{$("#modalClose").focus({preventScroll:true})}catch(e){}
}
function closeModal(){document.querySelector("#modal")?.remove()}
function mutantThreshold(ex){
 const n=normalizeName(ex.name);
 if(/leg press/.test(n))return 700; if(/agachamento|terra|hack/.test(n))return 350;
 if(/supino|remada|puxada|pulley/.test(n))return 250; if(/rosca|triceps|elevacao|crucifixo/.test(n))return 120;
 if(/panturrilha/.test(n))return 400; return 500;
}
function lastLoadFor(ex){
 const mine=logs.filter(l=>l.exercise_name===ex.name&&Number(l.load_kg)>0).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 return mine[0]?.load_kg||"";
}

// ===== Onboarding =====
function emptyDraft(){return [{letter:"A",day:"",focus:"",exercises:[]}]}
function draftCount(){return draftWorkouts.reduce((n,w)=>n+w.exercises.length,0)}
function onboardingHTML(){
 const firstName=(profile.display_name&&profile.display_name!=="Seu nome")?profile.display_name.split(" ")[0]:"";
 let body="";
 if(onboardingStep==="choose"){
  body=`<div class="onboard-grid">
   <button class="onboard-card" data-onboard="pdf" type="button"><span class="onboard-icon">PDF</span><b>Escanear PDF do treino</b><small>Envie a ficha e revise o que for reconhecido.</small></button>
   <button class="onboard-card" data-onboard="ai" type="button"><span class="onboard-icon">IA</span><b>Usar sua IA preferida</b><small>Copie o prompt, cole a resposta e revise.</small></button>
   <button class="onboard-card" data-onboard="manual" type="button"><span class="onboard-icon">+</span><b>Montar manualmente</b><small>Crie os treinos e escolha da biblioteca.</small></button>
  </div>
  ${sb&&!user?`<div class="card login-card"><h2>Entre para salvar na sua conta</h2><p class="muted">Seu treino fica ligado ao seu e-mail e só você enxerga.</p><button class="primary" id="onboardLogin" type="button">Entrar com Google</button></div>`:""}
  <details class="seed-discreet"><summary>Sou o Thiago, importar meu treino</summary><p>Opção pessoal para migrar o treino já existente.</p><button class="ghost" id="seedImport" type="button" ${sb&&!user?"disabled":""}>Importar meu treino</button></details>`;
 }else if(onboardingStep==="pdf"){
  body=`<div class="card onboard-panel"><button class="back" data-onboard="choose" type="button">‹ Voltar</button><h2>Escanear PDF</h2>
  <p class="muted">O arquivo é lido no seu aparelho. PDFs com texto selecionável funcionam melhor; foto ou imagem sem texto não vira exercício inventado.</p>
  <label class="upload-box"><input id="pdfInput" type="file" accept="application/pdf,.pdf" hidden><b>${pdfBusy?"Lendo PDF…":"Escolher PDF do treino"}</b><small>Toque para procurar nos arquivos</small></label>
  ${onboardingMessage?`<div class="notice">${onboardingMessage}</div>`:""}
  <div class="row"><button class="ghost" data-onboard="ai" type="button">Usar minha IA</button><button class="ghost" data-onboard="manual" type="button">Montar manualmente</button></div></div>`;
 }else if(onboardingStep==="ai"){
  body=`<div class="card onboard-panel"><button class="back" data-onboard="choose" type="button">‹ Voltar</button><h2>Usar sua IA preferida</h2>
  <p class="muted">Copie o prompt, complete com seu treino na IA que você usa e cole a resposta aqui.</p>
  <textarea id="aiPrompt" class="textarea" rows="9" readonly>${esc(window.TGAWorkoutParser.AI_PROMPT)}</textarea>
  <button class="primary" id="copyPrompt" type="button">Copiar prompt</button>
  <label class="field-label" for="aiResponse">Resposta da IA</label>
  <textarea id="aiResponse" class="textarea" rows="9" placeholder="Treino A - Costas&#10;Remada curvada | 4x8-12 | 90s | progressão de carga"></textarea>
  ${onboardingMessage?`<div class="notice">${onboardingMessage}</div>`:""}
  <button class="primary wide" id="parseAi" type="button">Revisar treino colado</button></div>`;
 }else if(onboardingStep==="manual"||onboardingStep==="review"){
  body=reviewHTML(onboardingStep==="manual");
 }
 return `<section class="view onboarding">
  <div class="hero onboard-hero"><div class="kicker">Bem-vindo ao TGA Fit</div><h1>Monte seu treino${firstName?", "+esc(firstName):""}</h1><p>Seu dashboard nasce zerado, do seu jeito. Escolha um caminho e revise tudo antes de salvar.</p></div>
  ${body}</section>`;
}
function reviewHTML(manual=false){
 if(!draftWorkouts.length)draftWorkouts=emptyDraft();
 const letters=draftWorkouts.map(w=>w.letter);
 return `<div class="card onboard-panel"><button class="back" data-onboard="choose" type="button">‹ Voltar</button>
 <h2>${manual?"Montar manualmente":"Revise antes de salvar"}</h2>
 <p class="muted">${draftCount()} exercício(s) em ${draftWorkouts.length} treino(s). Ajuste nome, séries/reps, técnica e descanso.</p>
 ${onboardingMessage?`<div class="notice">${onboardingMessage}</div>`:""}
 ${draftWorkouts.map((w,wi)=>`<section class="draft-workout">
   <div class="draft-head"><b>Treino ${w.letter}</b><input maxlength="60" data-focus="${wi}" value="${esc(w.focus)}" placeholder="Foco (ex.: Costas)" aria-label="Foco do treino ${w.letter}">
   ${draftWorkouts.length>1?`<button class="icon-btn" data-remove-workout="${wi}" type="button" aria-label="Remover treino">×</button>`:""}</div>
   ${w.exercises.map((ex,ei)=>`<div class="draft-ex">
     <input maxlength="110" data-ex="${wi}:${ei}:name" value="${esc(ex.name)}" placeholder="Exercício" aria-label="Nome do exercício">
     <div class="draft-fields">
      <input maxlength="60" data-ex="${wi}:${ei}:sets_reps" value="${esc(ex.sets_reps)}" placeholder="Séries x reps">
      <input maxlength="30" data-ex="${wi}:${ei}:rest" value="${esc(ex.rest)}" placeholder="Descanso">
      <input maxlength="90" data-ex="${wi}:${ei}:technique" value="${esc(ex.technique)}" placeholder="Técnica">
     </div><button class="icon-btn" data-remove-ex="${wi}:${ei}" type="button" aria-label="Remover exercício">×</button>
   </div>`).join("")||`<p class="small muted">Nenhum exercício ainda.</p>`}
   <button class="ghost" data-add-ex="${wi}" type="button">+ Exercício em branco</button>
 </section>`).join("")}
 ${draftWorkouts.length<6?`<button class="ghost" id="addWorkout" type="button">+ Adicionar treino</button>`:""}
 ${manual?libraryHTML():""}
 <button class="primary wide save-draft" id="saveDraft" type="button" ${draftCount()?"":"disabled"}>Salvar meu treino</button></div>`;
}
function libraryHTML(){
 const groups=Object.keys(LIBRARY);
 return `<section class="library"><h3>Biblioteca de exercícios</h3>
 <div class="library-groups">${groups.map(g=>`<button class="chip ${g===libraryGroup?"active":""}" data-library-group="${esc(g)}" type="button">${esc(g)}</button>`).join("")}</div>
 <label class="field-label">Adicionar ao treino
 <select id="manualLetter">${draftWorkouts.map(w=>`<option value="${w.letter}" ${w.letter===manualLetter?"selected":""}>Treino ${w.letter}</option>`).join("")}</select></label>
 <div class="library-list">${LIBRARY[libraryGroup].map(name=>`<button type="button" data-library-ex="${esc(name)}"><span>${esc(name)}</span><small>${esc(musclesForExercise(name).join(" · "))}</small><b>+</b></button>`).join("")}</div></section>`;
}
function syncDraftFromInputs(){
 document.querySelectorAll("[data-focus]").forEach(input=>{const w=draftWorkouts[Number(input.dataset.focus)];if(w)w.focus=input.value.trim()});
 document.querySelectorAll("[data-ex]").forEach(input=>{
  const [wi,ei,field]=input.dataset.ex.split(":"); const ex=draftWorkouts[Number(wi)]?.exercises[Number(ei)]; if(ex)ex[field]=input.value.trim();
 });
}
function setDraftFromParsed(parsed,source){
 draftWorkouts=parsed.workouts; draftSource=source; onboardingStep="review"; onboardingMessage="";
 manualLetter=draftWorkouts[0]?.letter||"A"; render();
}
async function saveDraft(){ if(busy)return; busy=true; try{await saveDraftInner()}finally{busy=false} }
async function saveDraftInner(){
 syncDraftFromInputs();
 draftWorkouts=draftWorkouts.slice(0,6).map(w=>({...w,focus:clamp(w.focus,60),exercises:w.exercises.filter(e=>e.name.trim()).slice(0,40).filter((e,i,a)=>a.findIndex(x=>normalizeName(x.name)===normalizeName(e.name))===i).map(e=>({name:clamp(e.name.trim(),110),sets_reps:clamp(e.sets_reps,60),rest:clamp(e.rest,30),technique:clamp(e.technique,90),plan_load:clamp(e.plan_load,60),video_url:safeUrl(e.video_url),video_author:clamp(e.video_author,60)})).map((e,i)=>({...e,workout:w.letter,position:i+1,key:window.TGAWorkoutParser.slug(e.name),plan_load:e.plan_load||"",video_url:e.video_url||"",video_author:e.video_author||""}))})).filter(w=>w.exercises.length);
 if(draftWorkouts.some(w=>isBlockedName(w.focus)||w.exercises.some(e=>isBlockedName(e.name)))){onboardingMessage="Remova nomes ofensivos do treino para salvar.";render();return}
 if(!draftCount()){onboardingMessage="Adicione pelo menos um exercício.";render();return}
 const rows=draftWorkouts.flatMap(w=>w.exercises);
 if(sb&&user){
  const {data,error}=await sb.from("exercises").insert(rows.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}))).select();
  if(error){onboardingMessage="Não consegui salvar: "+esc(error.message);render();return}
  exercises=data; logs=[];
 }else if(!sb){
  exercises=rows; logs=[]; saveLocalData();
 }else{
  onboardingMessage="Entre com Google para salvar o treino na sua conta."; onboardingStep="choose"; render(); return;
 }
 draftWorkouts.forEach(w=>workoutMeta[w.letter]={day:w.day||"",focus:w.focus||""}); saveWorkoutMeta();
 deriveWorkouts(); tab="Resumo"; onboardingStep="choose"; draftWorkouts=[]; try{localStorage.removeItem("tga-draft")}catch(e){} render();
 showBanner("✓ Seu treino foi salvo. Bora treinar.",true);
}
let pdfJsPromise=null;
function loadPdfJs(){
 if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
 if(pdfJsPromise)return pdfJsPromise;
 pdfJsPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  script.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";resolve(window.pdfjsLib)};
  script.onerror=()=>{pdfJsPromise=null;reject(new Error("Não consegui carregar o leitor de PDF. Confira a conexão e tente de novo."))};
  document.head.appendChild(script);
 });
 return pdfJsPromise;
}
async function extractPdfText(file){
 const pdfjs=await loadPdfJs();
 const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
 const pages=[];
 for(let p=1;p<=Math.min(pdf.numPages,50);p++){
  const page=await pdf.getPage(p), content=await page.getTextContent();
  const rows=new Map();
  content.items.forEach(item=>{
   const y=Math.round(item.transform[5]/3)*3;
   if(!rows.has(y))rows.set(y,[]);
   rows.get(y).push({x:item.transform[4],text:item.str});
  });
  pages.push([...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,items])=>items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(" ")).join("\n"));
 }
 return pages.join("\n");
}
async function onPdfChosen(file){
 if(!file||pdfBusy)return;
 if(file.size>25*1024*1024){onboardingMessage="PDF muito grande (máx. 25 MB).";render();return}
 if(file.type&&file.type!=="application/pdf"&&!/\.pdf$/i.test(file.name)){onboardingMessage="Isso não parece um PDF.";render();return}
 pdfBusy=true; onboardingMessage=""; const pdfStep=onboardingStep; render();
 try{
  const text=await extractPdfText(file);
  if(onboardingStep!==pdfStep){ pdfBusy=false; return; }
  const parsed=window.TGAWorkoutParser.parseWorkoutText(text);
  pdfBusy=false;
  if(!parsed.stats.meaningful||!parsed.exerciseCount){
   onboardingMessage="<b>Não encontrei texto de treino legível nesse PDF.</b><br>Ele parece ser imagem/foto ou uma ficha escaneada sem OCR. Não vou inventar exercícios: use o caminho da sua IA ou monte manualmente.";
   render(); return;
  }
  setDraftFromParsed(parsed,"pdf");
 }catch(err){
  pdfBusy=false; onboardingMessage="Não consegui ler esse PDF: "+esc(err.message||err); render();
 }
}
function persistDraft(){ try{localStorage.setItem("tga-draft",JSON.stringify({draftWorkouts,onboardingStep,manualLetter}))}catch(e){} }
function restoreDraft(){ try{const d=JSON.parse(localStorage.getItem("tga-draft")||"null");
  if(d&&Array.isArray(d.draftWorkouts)&&d.draftWorkouts.length){draftWorkouts=d.draftWorkouts;onboardingStep=d.onboardingStep||"manual";manualLetter=d.manualLetter||"A";return true}}catch(e){} return false }
function bindOnboarding(){
 document.querySelectorAll("[data-onboard]").forEach(b=>b.addEventListener("click",()=>{
  syncDraftFromInputs(); onboardingStep=b.dataset.onboard; onboardingMessage=""; persistDraft();
  if(onboardingStep==="manual"&&!draftWorkouts.length)draftWorkouts=emptyDraft();
  render();
 }));
 $("#onboardLogin")?.addEventListener("click",()=>$("#authBtn").click());
 $("#seedImport")?.addEventListener("click",importSeed);
 $("#pdfInput")?.addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";onPdfChosen(f)});
 $("#copyPrompt")?.addEventListener("click",async()=>{
  const text=$("#aiPrompt").value;
  try{await navigator.clipboard.writeText(text);showBanner("✓ Prompt copiado.",true)}
  catch(e){$("#aiPrompt").select();document.execCommand("copy");showBanner("✓ Prompt copiado.",true)}
 });
 $("#parseAi")?.addEventListener("click",()=>{
  const raw=$("#aiResponse").value;
  if(raw.length>200000){onboardingMessage="Texto muito grande. Cole só o treino.";render();const t=$("#aiResponse");if(t)t.value=raw.slice(0,200000);return}
  const parsed=window.TGAWorkoutParser.parseWorkoutText(raw);
  if(!parsed.exerciseCount){onboardingMessage="Não reconheci exercícios nessa resposta. Confira se ela segue o formato do prompt.";render();const t=$("#aiResponse");if(t)t.value=raw;return}
  setDraftFromParsed(parsed,"ai");
 });
 document.querySelectorAll("[data-remove-workout]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();if(draftWorkouts.length>1)draftWorkouts.splice(Number(b.dataset.removeWorkout),1);if(!draftWorkouts.find(w=>w.letter===manualLetter))manualLetter=draftWorkouts[0]?.letter||"A";render()}));
 document.querySelectorAll("[data-remove-ex]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();const[wi,ei]=b.dataset.removeEx.split(":").map(Number);draftWorkouts[wi].exercises.splice(ei,1);render()}));
 document.querySelectorAll("[data-add-ex]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();const w=draftWorkouts[Number(b.dataset.addEx)];if(!w||w.exercises.length>=40){onboardingMessage="Máximo de 40 exercícios por treino.";render();return}w.exercises.push({name:"",sets_reps:"",rest:"",technique:""});persistDraft();render()}));
 $("#addWorkout")?.addEventListener("click",()=>{syncDraftFromInputs();if(draftWorkouts.length>=6)return;const used=new Set(draftWorkouts.map(w=>w.letter));const letter=[..."ABCDEF"].find(l=>!used.has(l));draftWorkouts.push({letter,day:"",focus:"",exercises:[]});manualLetter=letter;render()});
 document.querySelectorAll("[data-library-group]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();libraryGroup=b.dataset.libraryGroup;render()}));
 $("#manualLetter")?.addEventListener("change",e=>manualLetter=e.target.value);
 document.querySelectorAll("[data-library-ex]").forEach(b=>b.addEventListener("click",()=>{
  syncDraftFromInputs(); const workout=draftWorkouts.find(w=>w.letter===manualLetter)||draftWorkouts[0];
  if(workout.exercises.length>=40){onboardingMessage="Máximo de 40 exercícios por treino.";render();return}
  if(!workout.exercises.some(e=>normalizeName(e.name)===normalizeName(b.dataset.libraryEx)))
   workout.exercises.push({name:b.dataset.libraryEx,sets_reps:"3x10-12",rest:"60s",technique:""});
  render();
 }));
 $("#saveDraft")?.addEventListener("click",saveDraft);
}

// ===== Easter eggs de nome (sem dicas na interface) =====
const FAMOUS_NAMES={
 "neymar":"O menino Ney entrou no modo treino. Hoje tem drible até no descanso.",
 "gabigol":"Hoje tem gol do Gabigol — e série completa, sem pular.",
 "cristiano ronaldo":"SIUUU! Disciplina de outro planeta ativada.",
 "lionel messi":"Calma, precisão e genialidade em cada repetição.",
 "ronaldo fenomeno":"Fenômeno não treina fofo. Bora buscar esse PR.",
 "ronaldinho gaucho":"Alegria nas pernas e sorriso no rosto: treino liberado.",
 "arnold schwarzenegger":"I'll be back — principalmente pra próxima série.",
 "ronnie coleman":"Yeah buddy! Light weight, baby!",
 "cbum":"Chris Bumstead mode: pose, controle e constância.",
 "chris bumstead":"Chris Bumstead mode: pose, controle e constância.",
 "ramon dino":"Modo Dino ativado. Hoje a academia treme.",
 "the rock":"Dwayne Johnson mode: sem desculpa, só trabalho.",
 "dwayne johnson":"The Rock mode: sem desculpa, só trabalho.",
 "vin diesel":"Família, foco e mais uma série.",
 "sylvester stallone":"Rocky mode: levanta e continua.",
 "mike tyson":"Todo mundo tem um plano até a primeira série pesada.",
 "lebron james":"King James mode: longevidade e trabalho diário.",
 "michael jordan":"The Last Dance do descanso acabou. Bora treinar.",
 "usain bolt":"Velocidade máxima entre uma série e outra — sem correr do treino.",
 "simone biles":"Precisão de campeã em cada movimento.",
 "rebeca andrade":"Modo Rebeca: força, técnica e medalha no peito.",
 "marta":"Rainha Marta mode: talento com trabalho pesado.",
 "pele":"Rei Pelé mode: lenda não falta treino.",
 "zico":"Galinho mode: classe até na última repetição.",
 "romario":"Baixinho mode: pouca conversa, muito resultado.",
 "vini jr":"Vini Jr mode: acelera que hoje tem baile.",
 "vinicius junior":"Vini Jr mode: acelera que hoje tem baile.",
 "endrick":"Modo Endrick: juventude, fome e gol.",
 "joao fonseca":"Modo João Fonseca: saque forte e cabeça fria.",
 "gustavo kuerten":"Guga mode: leveza, técnica e coração gigante.",
 "ayrton senna":"Senna mode: foco total, volta perfeita.",
 "lewis hamilton":"Hamilton mode: precisão em cada curva da série.",
 "max verstappen":"Verstappen mode: pé embaixo, sem aliviar.",
 "keanu reeves":"Keanu mode: humildade, foco e constância.",
 "tom cruise":"Missão impossível? Só se pular o treino.",
 "will smith":"Modo Will Smith: energia lá em cima.",
 "beyonce":"Queen B mode: presença, força e performance.",
 "anitta":"Modo Anitta: preparada pra dominar o treino.",
 "ludmilla":"Modo Ludmilla: hoje o treino vai ser num outro nível.",
 "ivete sangalo":"Modo Ivete: energia pra levantar a academia inteira.",
 "whindersson nunes":"Modo Whindersson: resenha depois, série primeiro.",
 "casimiro":"Modo Cazé: reação ao vivo a cada PR.",
 "virginia fonseca":"Modo Virgínia: rotina, constância e resultado.",
 "maisa":"Modo Maisa: carisma e foco desde cedo.",
 "xuxa":"Modo Xuxa: todo mundo aquecendo direitinho.",
 "faustao":"Ô loco, meu! Esse PR aí tá pegando fogo, bicho!",
 "silvio santos":"Quem quer treinar? Eu quero!",
 "hulk":"Hulk esmaga — mas com técnica e descanso.",
 "batman":"Batman mode: treino no escuro, resultado na luz.",
 "superman":"Superman mode: força com responsabilidade.",
 "homem aranha":"Sentido aranha apitando: hora da próxima série.",
 "goku":"Goku mode: sempre dá pra aumentar o nível.",
 "vegeta":"Vegeta mode: orgulho, intensidade e zero desculpa.",
 "naruto":"Naruto mode: nunca desiste do treino.",
 "luffy":"Luffy mode: rumo ao rei dos PRs."
};
let easterShownFor="";
function checkNameEasterEgg(name){
 const key=normalizeName(name);
 if(!key||key===easterShownFor)return;
 if(key==="fernanda bithencourt"){
  easterShownFor=key; document.body.classList.add("secret-theme");
  showModal("É o amor da minha vida?",`<div class="secret-rain" aria-hidden="true">${"💖 🌹 🦄 💗 🌹 ✨ 💖 🦄 🌹 💗".repeat(3)}</div><p>Tema especial desbloqueado para você.</p>`);
  return;
 }
 document.body.classList.remove("secret-theme");
 const message=FAMOUS_NAMES[key];
 if(!message)return;
 easterShownFor=key;
 const pixel=key==="gabigol"?`<div class="pixel-avatar" aria-hidden="true"><span></span></div>`:"";
 showModal(name,`${pixel}<p>${esc(message)}</p>`);
}

function renderTabs(){ renderDrawer(); }
function isRecordWeek(iso){
 const counts={}; logs.forEach(l=>{const mon=isoOf(mondayOf(l.date));counts[mon]=(counts[mon]||new Set());counts[mon].add(l.date)});
 const max=Math.max(0,...Object.values(counts).map(x=>x.size));
 return max>0&&(counts[isoOf(mondayOf(iso))]?.size||0)===max;
}
function calendarHTML(){
  if(!calCursor){ const d=new Date(); calCursor={y:d.getFullYear(),m:d.getMonth()}; }
  const first=new Date(calCursor.y,calCursor.m,1);
  const startOffset=(first.getDay()+6)%7;
  const daysInMonth=new Date(calCursor.y,calCursor.m+1,0).getDate();
  const monthName=first.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  let cells=["S","T","Q","Q","S","S","D"].map(d=>`<div class="dow">${d}</div>`).join("");
  for(let i=0;i<startOffset;i++) cells+=`<span class="day empty" aria-hidden="true"></span>`;
  for(let day=1;day<=daysInMonth;day++){
    const iso=isoOf(new Date(calCursor.y,calCursor.m,day));
    const done=logs.some(l=>l.date===iso), prot=PROTECTED.has(iso)&&!done;
    cells+=`<button class="day ${done?"done":""} ${done&&isRecordWeek(iso)?"record-week":""} ${prot?"protected":""} ${iso===todayISO()?"today":""} ${iso===selectedDay?"selected":""}" style="animation-delay:${Math.min((startOffset+day)*11,360)}ms" data-day="${iso}" type="button" title="${fmtDate(iso)}">${prot?"☾":day}</button>`;
  }
  let detail="";
  if(selectedDay){
    const dayLogs=logs.filter(l=>l.date===selectedDay);
    if(dayLogs.length){
      const byEx={}; dayLogs.forEach(l=>{(byEx[l.exercise_name]=byEx[l.exercise_name]||[]).push(l);});
      detail=`<details open class="day-detail"><summary>${fmtDate(selectedDay)} · Treino ${esc(dayLogs[0].workout)} · ${Object.keys(byEx).length} ${Object.keys(byEx).length===1?"exercício":"exercícios"}</summary>${
        Object.entries(byEx).map(([name,sets])=>`<div class="logline day-ex"><span class="day-ex-name">${esc(name)}</span><span class="day-ex-sets">${sets.map(s=>`<span class="set-pill">${esc(s.set_label||"")} · ${esc(fmtKg(Number(s.load_kg)||0))}${s.reps?" × "+esc(s.reps):""}</span>`).join("")}</span></div>`).join("")
      }</details>`;
    }else{
      detail=`<p class="small muted">${fmtDate(selectedDay)}: ${PROTECTED.has(selectedDay)?"descanso de Natal protegido — sem cobrança e sem quebrar a ofensiva.":"nenhum treino registrado."}</p>`;
    }
  }
  return `<div class="card"><div class="cal-head"><button class="ghost" id="calPrev" type="button">‹</button><h2 style="margin:0;text-transform:capitalize">${esc(monthName)}</h2><button class="ghost" id="calNext" type="button">›</button></div>
  <div class="cal">${cells}</div>
  <p class="small muted">☾ descanso de Natal protegido (25–27/12). Toque num dia para ver o resumo.</p>${detail}</div>`;
}
function exerciseListItem(ex,i){
  const pr=prOf(ex);
  return `<button class="ex-item" data-open-ex="${esc(ex.name)}" type="button" style="animation-delay:${Math.min(i*45,360)}ms">
    <span class="ex-num">${i+1}</span>
    <span class="ex-item-main"><b>${esc(ex.name)}</b>
    <small>${esc(ex.sets_reps||"")}${ex.technique?" · "+esc(ex.technique):""}</small></span>
    ${pr?`<span class="ex-pr">♛ ${pr} kg</span>`:""}
    <span class="drawer-chev">›</span>
  </button>`;
}
function exerciseCard(ex,i){ return exerciseListItem(ex,i); }
function exerciseDetailHTML(ex){
  const pr=prOf(ex), hist=historyOf(ex);
  return `<section class="view detail-view">
    <button class="back" id="detailBack" type="button">‹ Treino ${esc(ex.workout)}</button>
    <div class="hero detail-hero"><div class="kicker">Treino ${esc(ex.workout)} · exercício ${esc(ex.position||"")}</div>
      <h1 class="detail-title">${esc(ex.name)}</h1>
      <p>${esc(ex.sets_reps||"")}${ex.rest?" · descanso "+esc(ex.rest):""}</p>
    </div>
        <div class="card"><h2>Como fazer</h2>
      <div class="meta detail-meta">${esc(ex.sets_reps||"")}${ex.technique?" · "+techniqueHTML(ex.technique):""}${ex.rest?"<br>Descanso: "+esc(ex.rest):""}${ex.plan_load?"<br>Carga do plano: "+esc(ex.plan_load):""}</div>
      ${pr?`<button class="pr pr-button" data-pr="${esc(ex.name)}" type="button"><span>♛ Recorde</span><b>${pr} kg</b></button>`:""}
      <div class="row">
        <button class="primary" data-register="${esc(ex.name)}" type="button">Registrar série</button>
        ${lastLoadFor(ex)?`<button class="ghost" data-repeat="${esc(ex.name)}" type="button">Repetir ${esc(lastLoadFor(ex))} kg</button>`:""}
      </div>
      <div class="register-slot" id="reg-${CSS.escape(ex.name)}"></div>
    </div>
    ${bodyMapCardHTML(ex)}
    <div class="card"><h2>Execução</h2>
      ${safeUrl(ex.video_url)?`<div class="row video-row"><a class="video big" href="${esc(safeUrl(ex.video_url))}" target="_blank" rel="noopener">Ver execução · ${esc(ex.video_author||"")}</a><button class="ghost" data-copy-video="${esc(safeUrl(ex.video_url))}" type="button">Copiar link</button></div>
      <p class="small muted">Toque para abrir; se preferir, segure o botão ou copie o link.</p>`:`<p class="small muted">Sem vídeo de execução cadastrado para este exercício.</p>`}
      ${partVideosHTML(ex)}
    </div>
    <div class="card"><h2>Progressão</h2>${chartSVG(ex)}
      ${hist.length?`<details><summary>Histórico (${hist.length} ${hist.length===1?"sessão":"sessões"})</summary>${
        hist.map(h=>`<div class="logline hist-line"><span class="hist-date">${fmtShort(h.date)}</span><span class="day-ex-sets">${h.sets.map(s=>`<span class="set-pill">${esc(fmtKg(Number(s.load_kg)||0))}${s.reps?" × "+esc(s.reps):""}</span>`).join("")}</span><button class="icon-btn hist-del" data-delete-day="${h.date}" data-delete-name="${esc(ex.name)}" type="button" title="Apagar registros deste dia" aria-label="Apagar registros deste dia">×</button></div>`).join("")
      }</details>`:`<p class="small muted">Sem registro ainda.</p>`}
    </div>
  </section>`;
}
function bindExerciseActions(scope){
 bindTechniques(scope); bindChart(scope); bindBodyMapParts(scope);
 scope.querySelectorAll("[data-delete-day]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(btn.disabled)return; btn.disabled=true;
  const name=btn.dataset.deleteName, date=btn.dataset.deleteDay;
  if(!confirm("Apagar os registros de "+name+" em "+fmtDate(date)+"?")){btn.disabled=false;return}
  if(sb&&user){const {error}=await sb.from("logs").delete().eq("user_id",user.id).eq("exercise_name",name).eq("date",date);if(error){btn.disabled=false;showBanner("Erro ao apagar: "+esc(error.message));return}}
  logs=logs.filter(l=>!(l.exercise_name===name&&l.date===date)); if(!sb)saveLocalData(); render(); showBanner("Registros apagados.",true);
 }));
 scope.querySelectorAll("[data-copy-video]").forEach(btn=>btn.addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(btn.dataset.copyVideo);showBanner("✓ Link de execução copiado.",true)}
  catch(e){showBanner("Copie o link: "+esc(btn.dataset.copyVideo))}
 }));
 scope.querySelectorAll("[data-pr]").forEach(btn=>btn.addEventListener("click",()=>{
  const ex=exercises.find(e=>e.name===btn.dataset.pr); if(!ex)return; const hist=historyOf(ex);
  showModal("Recorde · "+ex.name,`<div class="pr"><span>Melhor carga</span><b>${prOf(ex)} kg</b></div><p>${hist.length} sessão(ões) registradas. Toque em Histórico no exercício para ver série a série.</p>`);
 }));
 scope.querySelectorAll("[data-repeat]").forEach(btn=>btn.addEventListener("click",async()=>{
  const ex=exercises.find(e=>e.name===btn.dataset.repeat); if(ex) await saveSet(ex,Number(lastLoadFor(ex)),"","1");
 }));
  scope.querySelectorAll("[data-register]").forEach(btn=>btn.addEventListener("click",()=>{
    const ex=exercises.find(e=>e.name===btn.dataset.register); if(!ex) return;
    const slot=document.getElementById("reg-"+CSS.escape(ex.name));
    if(slot.innerHTML){ slot.innerHTML=""; return; }
    slot.innerHTML=`<form class="form">
      <input name="load" type="text" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="Carga (kg) ex.: 42,5" required aria-label="Carga em kg">
      <input name="reps" type="text" inputmode="numeric" autocomplete="off" maxlength="30" placeholder="Reps (ex.: 10)" aria-label="Repetições">
      <input name="label" type="text" autocomplete="off" maxlength="20" placeholder="Série (ex.: 1)" aria-label="Série">
      <button class="primary" type="submit">Salvar série de hoje</button>
    </form>`;
    try{ slot.querySelector("form").animate([{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],{duration:420,easing:"cubic-bezier(.05,.7,.1,1)"}); }catch(e){}
    slot.querySelector("input[name=load]")?.focus({preventScroll:true});
    slot.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();
      const btn=ev.target.querySelector("button[type=submit]"); if(btn.disabled) return; btn.disabled=true;
      const f=new FormData(ev.target);
      const raw=String(f.get("load")||"").trim().replace(/\s/g,"").replace(",",".");
      const load=/^\d+(\.\d{1,2})?$/.test(raw)?Number(raw):NaN;
      await saveSet(ex,load,String(f.get("reps")||""),String(f.get("label")||"1"));
      btn.disabled=false;
    });
  }));
}

async function saveSet(ex,load,reps,label,force=false){
  if(busy)return; reps=clamp(String(reps||"").trim(),30); label=clamp(String(label||"").trim(),20)||"1";
  if(!Number.isFinite(load)||load<=0||load>2000){showBanner("Carga inválida: use um número maior que zero, ex.: 42,5 kg (máx. 2.000 kg).");return}
  if(!force&&load>mutantThreshold(ex)){
    showModal("Carga de mutante?",`<p><b>${load} kg</b> em ${esc(ex.name)} passou do limite de segurança deste exercício.</p><p>Confira se não foi erro de digitação.</p>`,
      `<button class="primary" id="mutantConfirm" type="button">Registrar mesmo assim</button>`);
    $("#mutantConfirm").addEventListener("click",async()=>{closeModal();await saveSet(ex,load,reps,label,true)});
    return;
  }
  busy=true; try{ await saveSetInner(ex,load,reps,label); }finally{busy=false} }
async function saveSetInner(ex,load,reps,label){
  const previousPR=prOf(ex);
  const row={date:todayISO(),workout:ex.workout,exercise_name:ex.name,key:ex.key,set_label:label||"1",load_kg:load,reps:reps||"",notes:null};
  if(sb&&user){
    const {data,error}=await sb.from("logs").insert({user_id:user.id,...row}).select().single();
    if(error){showBanner("Erro ao salvar: "+esc(error.message));return}
    logs.push(data);
  }else if(!sb){
    logs.push(row); saveLocalData();
  }else{showBanner("Entre com Google para registrar na sua conta.");return}
  render();
  if(previousPR&&load>previousPR) showModal("Novo recorde!",`<div class="pr"><span>${esc(ex.name)}</span><b>${load} kg</b></div><p>PR anterior: ${previousPR} kg. Comemora, mas mantém a técnica.</p>`);
  else showBanner(`✓ Série registrada: ${esc(ex.name)} · ${load} kg.`,true);
}
function streakPhrase(){
 const name=profile.display_name&&profile.display_name!=="Seu nome"?profile.display_name.split(" ")[0]:"";
 const phrases=[
  "A ofensiva gosta de constância, não de perfeição.",
  "Um treino de cada vez. O calendário está de olho.",
  "Semana boa é semana com movimento registrado.",
  "Descanso planejado também faz parte do jogo."
 ];
 const base=phrases[new Date().getDate()%phrases.length];
 return (name?name+", ":"")+base;
}
// Calendário minimalista do Resumo: mês atual, compacto, só o essencial.
// Toque num dia abre o Calendário completo já naquele dia.
function miniCalendarHTML(){
  const now=new Date(), y=now.getFullYear(), m=now.getMonth();
  const first=new Date(y,m,1), startOffset=(first.getDay()+6)%7;
  const daysInMonth=new Date(y,m+1,0).getDate();
  const monthName=first.toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
  const trained=new Set(logs.map(l=>l.date));
  let cells=["S","T","Q","Q","S","S","D"].map(d=>`<span class="mini-dow" aria-hidden="true">${d}</span>`).join("");
  for(let i=0;i<startOffset;i++) cells+=`<span class="mini-day empty" aria-hidden="true"></span>`;
  for(let day=1;day<=daysInMonth;day++){
    const iso=isoOf(new Date(y,m,day));
    const done=trained.has(iso), prot=PROTECTED.has(iso)&&!done, future=iso>todayISO();
    cells+=`<button class="mini-day ${done?"done":""} ${prot?"protected":""} ${iso===todayISO()?"today":""} ${future?"future":""}" data-mini-day="${iso}" type="button" aria-label="${fmtDate(iso)}${done?", treinado":prot?", descanso protegido":""}">${prot?"☾":day}</button>`;
  }
  return `<div class="card mini-cal-card">
    <div class="mini-cal-head"><h2>${esc(monthName)}</h2>
    <button class="mini-cal-open" data-go-screen="Calendario" type="button">Calendário ›</button></div>
    <div class="mini-cal">${cells}</div>
    <p class="small muted mini-cal-foot">${esc(streakPhrase())}</p>
  </div>`;
}
function renderResumo(){
  const nx=nextWorkout();
  const nxList=exercises.filter(e=>e.workout===nx.letter).sort((a,b)=>(a.position||0)-(b.position||0));
  const vol=weeklyVolume(todayISO()), volPrev=weeklyVolume(addDays(todayISO(),-7));
  const volDelta=volPrev>0?Math.round((vol-volPrev)/volPrev*100):null;
  const volNote=vol===0?"Nenhuma carga registrada nesta semana ainda."
    : volDelta===null?"Primeira semana com volume registrado. Bora empilhar."
    : volDelta>0?`▲ ${volDelta}% vs. semana passada (${fmtVolume(volPrev)})`
    : volDelta<0?`▼ ${Math.abs(volDelta)}% vs. semana passada (${fmtVolume(volPrev)})`
    :`Igual à semana passada (${fmtVolume(volPrev)})`;
  return `<section class="view resumo-view">
    <div class="card search-card"><h2>Buscar exercício</h2>
      <div class="search-row"><input id="search" class="search" type="search" maxlength="100" placeholder="Ex.: supino inclinado" value="${esc(searchTerm)}" aria-label="Buscar exercício">${searchTerm?'<button class="ghost" id="searchClear" type="button">Limpar</button>':""}</div>
      <div id="searchResults">${searchTerm?searchResultsHTML():""}</div>
    </div>
    <div class="card next-card">
      <div class="next-line">
        <button class="next-main" data-go-screen="${esc(nx.letter)}" type="button" aria-label="Abrir Treino ${esc(nx.letter)}">
          <span class="next-label">Próximo treino:</span> <b class="next-name">Treino ${esc(nx.letter)}</b><span class="next-chev" aria-hidden="true">›</span>
        </button>
        <button class="next-toggle" id="nextToggle" type="button" aria-expanded="${nextExpanded}" aria-controls="nextPanel" aria-label="${nextExpanded?"Recolher":"Expandir"} resumo do Treino ${esc(nx.letter)}"><span class="next-toggle-ico" aria-hidden="true">⌄</span></button>
      </div>
      <div class="next-panel ${nextExpanded?"open":""}" id="nextPanel" ${nextExpanded?"":"hidden"}>
        <div class="next-panel-inner">
          <p class="next-focus">${esc(nx.focus||"")}${nx.day?` · ${esc(nx.day)}`:""} · ${nxList.length} ${nxList.length===1?"exercício":"exercícios"}</p>
          ${nxList.length?`<ol class="next-ex-list">${nxList.map(ex=>`<li><button data-open-ex="${esc(ex.name)}" type="button"><span>${esc(ex.name)}</span><small>${esc(ex.sets_reps||"")}</small></button></li>`).join("")}</ol>`:`<p class="small muted">Nenhum exercício neste treino ainda.</p>`}
        </div>
      </div>
    </div>
    ${miniCalendarHTML()}
    <div class="card volume-card">
      <div class="volume-head"><h2>Volume semanal</h2><span class="small muted">seg–dom · soma das cargas</span></div>
      <p class="volume-value" data-count-volume="${vol}">${fmtVolume(0)}</p>
      <p class="small muted volume-note">${esc(volNote)}</p>
      <div class="metrics volume-metrics">
        <div class="metric"><b data-count="${exerciseCountInWeek(todayISO())}">0</b><span>exercícios na semana</span></div>
        <div class="metric"><b data-count="${sessionsInWeek(todayISO())}">0</b><span>sessões na semana</span></div>
        <div class="metric"><b data-count="${weekStreak()}">0</b><span>semanas de ofensiva</span></div>
      </div>
    </div>
  </section>`;
}
function searchResultsHTML(){
  const q=searchTerm.trim().toLowerCase(); if(!q) return "";
  const nq=normalizeName(q); const found=exercises.filter(e=>normalizeName(e.name).includes(nq)).slice(0,50);
  if(!found.length) return `<p class="small muted">Nada encontrado para “${esc(searchTerm)}”.</p>`;
  return found.map((ex,i)=>exerciseCard(ex,i)).join("");
}
function renderWorkout(letter){
  const w=workouts.find(x=>x.letter===letter)||{letter,day:"",focus:"Seu treino"};
  const list=exercises.filter(e=>e.workout===letter).sort((a,b)=>a.position-b.position);
  return `<section class="view">
    <div class="hero"><div class="kicker">${esc(w.day||"Seu treino")}</div><h1>Treino ${esc(letter)}</h1><p>${esc(w.focus)} · ${list.length} exercícios</p></div>
    <div class="ex-list">${list.map((ex,i)=>exerciseListItem(ex,i)).join("")}</div><p class="small muted list-hint">Toque num exercício para ver músculos, vídeo, técnica e registrar a série.</p>
  </section>`;
}
function renderRecordes(){
  const rows=exercises.map(ex=>({ex,pr:prOf(ex)})).filter(r=>r.pr).sort((a,b)=>b.pr-a.pr);
  return `<section class="view">
    <div class="hero"><div class="kicker">Recordes</div><h1 data-count="${rows.length}">0</h1><p>exercícios com recorde registrado</p></div>
    ${monthlyRankingHTML()}
    <div class="card">${rows.map((r,i)=>`<button class="pr pr-button" data-open-ex="${esc(r.ex.name)}" type="button" style="animation-delay:${Math.min(i*40,360)}ms"><span>${esc(r.ex.name)}<br><small>Treino ${esc(r.ex.workout)}</small></span><b>${r.pr} kg</b></button>`).join("")||'<p class="muted">Sem recordes ainda.</p>'}</div>
  </section>`;
}
function renderCalendario(){
  return `<section class="view"><div class="hero"><div class="kicker">Seu histórico</div><h1>Calendário</h1><p>Toque num dia para ver o resumo do treino.</p></div>${calendarHTML()}</section>`;
}
function render(){
  const needsOnboarding=!exercises.length;
  renderDrawer();
  if(needsOnboarding){
    if(!draftWorkouts.length) restoreDraft();
    $("#app").innerHTML=onboardingHTML(); bindOnboarding(); animateIn($("#app")); return;
  }
  const app=$("#app");
  const names=["Resumo",...workouts.map(w=>w.letter),"Calendario","Recordes"];
  const idx=names.indexOf(tab), dir=idx===lastTabIndex?0:(idx>lastTabIndex?1:-1);
  lastTabIndex=idx;
  const detail=detailExercise?exercises.find(e=>e.name===detailExercise):null;
  if(detailExercise&&!detail) detailExercise=null;
  app.innerHTML = detail ? exerciseDetailHTML(detail)
    : tab==="Resumo" ? renderResumo()
    : tab==="Calendario" ? renderCalendario()
    : tab==="Recordes" ? renderRecordes()
    : renderWorkout(tab);
  const view=app.querySelector(".view"); if(view && dir && !detail) view.dataset.dir=dir;
  app.querySelectorAll("[data-count]").forEach(el=>countUp(el,Number(el.dataset.count)));
  app.querySelectorAll("[data-count-volume]").forEach(el=>countUp(el,Number(el.dataset.countVolume),1100,v=>fmtVolume(v)));
  animateIn(app);
  app.querySelectorAll("[data-open-ex]").forEach(b=>b.addEventListener("click",()=>openExercise(b.dataset.openEx)));
  app.querySelectorAll("[data-go-screen]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.goScreen)));
  $("#detailBack")?.addEventListener("click",()=>transitionTo(()=>{detailExercise=null;render();window.scrollTo({top:0});}));
  bindExerciseActions(app);
  const prev=$("#calPrev"), next=$("#calNext");
  if(prev) prev.addEventListener("click",()=>{if(calCursor.y<=2000&&calCursor.m===0)return;calCursor.m--; if(calCursor.m<0){calCursor.m=11;calCursor.y--;} render();});
  if(next) next.addEventListener("click",()=>{if(calCursor.y>=2100&&calCursor.m===11)return;calCursor.m++; if(calCursor.m>11){calCursor.m=0;calCursor.y++;} render();});
  document.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{selectedDay=b.dataset.day;render();}));
  document.querySelectorAll("[data-mini-day]").forEach(b=>b.addEventListener("click",()=>{
    selectedDay=b.dataset.miniDay;
    const d=parseISO(selectedDay); calCursor={y:d.getFullYear(),m:d.getMonth()};
    goTo("Calendario");
  }));
  const nextToggle=$("#nextToggle");
  if(nextToggle) nextToggle.addEventListener("click",()=>{
    nextExpanded=!nextExpanded;
    const panel=$("#nextPanel");
    nextToggle.setAttribute("aria-expanded",String(nextExpanded));
    nextToggle.setAttribute("aria-label",(nextExpanded?"Recolher":"Expandir")+" resumo do próximo treino");
    if(!panel) return;
    if(nextExpanded){ panel.hidden=false; requestAnimationFrame(()=>requestAnimationFrame(()=>{panel.classList.add("open");
      if(!REDUCED)panel.querySelectorAll(".next-ex-list li,.next-focus").forEach((el,i)=>{try{el.animate([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"none"}],{duration:420,delay:60+i*45,easing:"cubic-bezier(.05,.7,.1,1)",fill:"backwards"})}catch(e){}});
    })); }
    else{ panel.classList.remove("open"); setTimeout(()=>{ if(!nextExpanded) panel.hidden=true; },REDUCED?0:340); }
  });
  $("#searchClear")?.addEventListener("click",()=>{searchTerm="";render();$("#search")?.focus()});
  const search=$("#search");
  if(search) search.addEventListener("input",()=>{
    searchTerm=clamp(search.value,100);
    let clr=$("#searchClear");
    if(searchTerm&&!clr){ clr=document.createElement("button"); clr.id="searchClear"; clr.className="ghost"; clr.type="button"; clr.textContent="Limpar";
      clr.addEventListener("click",()=>{searchTerm="";render();$("#search")?.focus()}); search.after(clr); }
    if(!searchTerm&&clr) clr.remove();
    $("#searchResults").innerHTML=searchResultsHTML();
    $("#searchResults").querySelectorAll("[data-open-ex]").forEach(b=>b.addEventListener("click",()=>openExercise(b.dataset.openEx)));
  });
}

// Timer
let timerSecs=60, timerLeft=60, timerId=null, wakeLock=null, timerEndAt=0, timerCloseToken=0;
let timerSettings={beep:false,awake:true}; try{timerSettings={...timerSettings,...JSON.parse(localStorage.getItem("tga-timer-settings")||"{}")}}catch(e){}
function drawTimer(){
  const m=String(Math.floor(timerLeft/60)).padStart(2,"0"), s=String(timerLeft%60).padStart(2,"0");
  $("#timerDisplay").textContent=`${m}:${s}`;
  const ring=$("#timerRingFg");
  if(ring){ const C=2*Math.PI*96, frac=timerSecs?Math.max(0,Math.min(1,timerLeft/timerSecs)):0;
    ring.style.strokeDasharray=C; ring.style.strokeDashoffset=C*(1-frac); }
  $("#timerToggle").textContent=timerId?"Pausar":(timerLeft<timerSecs&&timerLeft>0?"Continuar":"Iniciar");
}
function stopTimer(){ if(timerId){clearInterval(timerId);timerId=null;} if(timerEndAt)timerLeft=Math.max(0,Math.round((timerEndAt-Date.now())/1000)); timerEndAt=0; drawTimer(); }
async function requestWake(){
 if(!timerSettings.awake||!navigator.wakeLock)return;
 try{wakeLock=await navigator.wakeLock.request("screen")}catch(e){}
}
function releaseWake(){try{wakeLock?.release()}catch(e){} wakeLock=null}
function beep(){
 if(!timerSettings.beep)return;
 try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=880;g.gain.value=.12;o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+.35)}catch(e){}
}
function bindTimer(){
 // anel de progresso SVG em volta dos dígitos
 const disp=$("#timerDisplay");
 if(disp&&!$("#timerRingFg")){
   const wrap=document.createElement("div"); wrap.className="timer-ring-wrap";
   wrap.innerHTML=`<svg class="timer-ring" viewBox="0 0 216 216" aria-hidden="true"><circle class="ring-bg" cx="108" cy="108" r="96"/><circle class="ring-fg" id="timerRingFg" cx="108" cy="108" r="96"/></svg>`;
   disp.replaceWith(wrap); wrap.appendChild(disp);
 }
 const settings=document.createElement("div"); settings.className="timer-settings";
 settings.innerHTML=`<label><input id="timerBeep" type="checkbox" ${timerSettings.beep?"checked":""}> Bip ao terminar</label><label><input id="timerAwake" type="checkbox" ${timerSettings.awake?"checked":""}> Manter tela acesa</label>`;
 document.querySelector(".sheet-card").appendChild(settings);
 settings.addEventListener("change",()=>{
  timerSettings={beep:$("#timerBeep").checked,awake:$("#timerAwake").checked};
  try{localStorage.setItem("tga-timer-settings",JSON.stringify(timerSettings))}catch(e){}
  if(timerId&&timerSettings.awake)requestWake(); if(!timerSettings.awake)releaseWake();
 });
  document.querySelector('[data-secs="60"]')?.classList.add("active");
  $("#timerBtn").addEventListener("click",()=>{timerCloseToken++;const s=$("#timerSheet");s.classList.remove("closing");s.hidden=false;drawTimer();});
  $("#timerSheet").addEventListener("click",e=>{if(e.target.id==="timerSheet")$("#timerClose").click()});
  $("#timerClose").addEventListener("click",()=>{
    const s=$("#timerSheet"), tok=++timerCloseToken;
    if(REDUCED){ s.hidden=true; return; }
    s.classList.add("closing");
    setTimeout(()=>{if(tok===timerCloseToken){s.hidden=true;s.classList.remove("closing")}},220);
  });
  document.querySelectorAll("[data-secs]").forEach(b=>b.addEventListener("click",()=>{
    stopTimer();timerSecs=timerLeft=Number(b.dataset.secs);
    document.querySelectorAll("[data-secs]").forEach(x=>x.classList.toggle("active",x===b));
    $("#timerDisplay").classList.remove("done");drawTimer();
  }));
  $("#timerToggle").addEventListener("click",()=>{
    if(timerId){stopTimer();releaseWake();return;}
    if(timerLeft<=0) timerLeft=timerSecs;
    requestWake();
    timerEndAt=Date.now()+timerLeft*1000;
    timerId=setInterval(()=>{
      timerLeft=Math.max(0,Math.round((timerEndAt-Date.now())/1000)); drawTimer();
      const d=$("#timerDisplay"); d.classList.add("tick"); setTimeout(()=>d.classList.remove("tick"),180);
      if(timerLeft<=0){ stopTimer(); releaseWake(); d.classList.add("done"); document.body.classList.add("timer-flash"); setTimeout(()=>document.body.classList.remove("timer-flash"),1400); beep(); if(navigator.vibrate) navigator.vibrate([200,100,200]); }
    },1000);
    drawTimer();
  });
}

async function bindAuth(){
  const btn=$("#authBtn");
  if(!sb){
    btn.textContent="Demo local";
    btn.addEventListener("click",()=>showBanner("Modo demo local: configure o Supabase no <b>config.js</b> (veja o README) para ativar o login com Google e salvar na nuvem. Seus registros de teste ficam só neste aparelho."));
    return;
  }
  const {data}=await sb.auth.getSession();
  user=data.session?data.session.user:null;
  btn.textContent=user?"Sair":"Entrar com Google";
  btn.addEventListener("click",async()=>{
    if(btn.disabled)return; btn.disabled=true;
    try{
      if(user){ await sb.auth.signOut(); location.reload(); }
      else { const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
        if(error) showBanner("Não consegui abrir o login com Google: "+esc(error.message)); }
    }catch(e){ showBanner("Erro no login: "+esc(e.message||e)); }
    finally{ btn.disabled=false; }
  });
  sb.auth.onAuthStateChange(async(_event,session)=>{
    const was=user; user=session?session.user:null;
    btn.textContent=user?"Sair":"Entrar com Google";
    if(user && !was){ await loadProfile(); await loadFromSupabase(); render(); }
    if(!user && was){ exercises=[];logs=[];workouts=[];profile={display_name:"Seu nome",avatar_url:""};
      tab="Resumo";detailExercise=null;selectedDay=null;searchTerm="";draftWorkouts=[];onboardingStep="choose";closeModal();closeDrawer();
      try{localStorage.removeItem("tga-profile");localStorage.removeItem("tga-workout-meta")}catch(e){}
      workoutMeta={};renderProfileHead();render(); }
  });
}


// ===== Auditoria 2026-12-26: features combinadas que faltavam =====
const PART_VIDEOS={
 "remada baixa pegada aberta + remada curvada com halteres":[{label:"2ª parte · remada curvada halteres",url:"https://www.instagram.com/reel/DXHXYtxRDdu/",author:"@nagatapersonal"}],
 "crucifixo inclinado halteres + supino inclinado halteres + chest press":[{label:"2ª parte · supino inclinado halteres",url:"https://www.instagram.com/reel/DfMyvrNM3o9/",author:"@thiagovarella_"},{label:"3ª parte · chest press",url:"https://www.instagram.com/reel/DMDZty7xOTV/",author:"@yumon_eaton"}],
 "adutor + abdutor":[{label:"2ª parte · abdutor",url:"https://www.instagram.com/reel/Db8NOi7uvTK/",author:"@taymilamiranda"}]
};
function partVideosHTML(ex){
 const parts=PART_VIDEOS[normalizeName(ex.name)]||[];
 if(!parts.length)return "";
 return `<div class="row">${parts.map(v=>`<a class="video" href="${v.url}" target="_blank" rel="noopener">${esc(v.label)} · ${esc(v.author)}</a><button class="ghost" data-copy-video="${v.url}" type="button">Copiar link</button>`).join("")}</div>`;
}
const BLOCKED_WORDS=["porra","caralho","puta","merda","foda","buceta","piroca","viado","bicha","macaco","crioulo","retardado","aleijado"];
function isBlockedName(v){const n=normalizeName(v);return BLOCKED_WORDS.some(w=>new RegExp("(^|[^a-z])"+w+"([^a-z]|$)").test(n))}
function monthlyRankingHTML(){
 const now=new Date(), ym=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
 const mine=logs.filter(l=>String(l.date).startsWith(ym));
 const sessions=new Set(mine.map(l=>l.date)).size;
 const exs=new Set(mine.map(l=>l.date+"|"+l.exercise_name)).size;
 const month=now.toLocaleDateString("pt-BR",{month:"long"});
 return `<div class="card"><h2 style="text-transform:capitalize">${esc(month)} em números</h2><div class="metrics"><div class="metric"><b>${sessions}</b><span>sessões no mês</span></div><div class="metric"><b>${exs}</b><span>exercícios no mês</span></div><div class="metric"><b>${weekStreak()}</b><span>semanas de ofensiva</span></div></div></div>`;
}
let prefs={theme:"auto",gender:""}; try{prefs={...prefs,...JSON.parse(localStorage.getItem("tga-prefs")||"{}")}}catch(e){}
function applyTheme(){document.documentElement.dataset.theme=prefs.theme}
function savePrefs(){try{localStorage.setItem("tga-prefs",JSON.stringify(prefs))}catch(e){} applyTheme()}
function openSettings(){
 showModal("Ajustes",`
  <label class="field-label">Tema</label>
  <div class="row">${["auto","light","dark"].map(t=>`<button class="chip ${prefs.theme===t?"active":""}" data-theme-pref="${t}" type="button">${{auto:"Automático",light:"Diurno",dark:"Noturno"}[t]}</button>`).join("")}</div>
  <label class="field-label">Gênero (opcional)</label>
  <div class="row">${["Feminino","Masculino","Prefiro não identificar"].map(g=>`<button class="chip ${prefs.gender===g?"active":""}" data-gender-pref="${g}" type="button">${g}</button>`).join("")}</div>
  <label class="field-label">Seus dados</label>
  <div class="row"><button class="ghost" id="exportData" type="button">Exportar meu treino (JSON)</button>
  <button class="ghost" id="clearName" type="button">Apagar meu nome</button></div>
  <p class="small muted">v3.0 · Designed by Thiago Gomes</p>`);
 document.querySelectorAll("[data-theme-pref]").forEach(b=>b.addEventListener("click",()=>{prefs.theme=b.dataset.themePref;savePrefs();openSettings()}));
 document.querySelectorAll("[data-gender-pref]").forEach(b=>b.addEventListener("click",()=>{prefs.gender=prefs.gender===b.dataset.genderPref?"":b.dataset.genderPref;savePrefs();openSettings()}));
 $("#exportData").addEventListener("click",e=>{if(e.currentTarget.disabled)return;e.currentTarget.disabled=true;setTimeout(()=>e.currentTarget.disabled=false,1500);
  const blob=new Blob([JSON.stringify({profile:{display_name:profile.display_name},workouts,exercises,logs,exported_at:new Date().toISOString()},null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="tga-fit-meu-treino.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 });
 $("#clearName").addEventListener("click",async()=>{if(!confirm("Apagar seu nome do dashboard?"))return;profile.display_name="Seu nome";document.body.classList.remove("secret-theme");easterShownFor="";await saveProfile();closeModal();showBanner("Nome apagado.",true)});
}
function maybeWhatsNew(){
 try{
  if(localStorage.getItem("tga-whatsnew")!=="3.0"&&exercises.length){
   localStorage.setItem("tga-whatsnew","3.0");
   showModal("Novidades · v3.0","<p>Grafite + azul cobalto, transições novas, foto de perfil, mapa corporal, onboarding para montar seu treino e tudo salvo na sua conta Google.</p>");
  }
 }catch(e){}
}
applyTheme();
let dataSig="";
function sigOf(){return exercises.length+"|"+logs.length+"|"+(logs[logs.length-1]?.id||logs[logs.length-1]?.date||"")}
async function silentRefresh(){
 if(!sb||!user||document.visibilityState!=="visible"||busy||pdfBusy)return;
 if(document.querySelector("#modal")||drawerOpen)return;
 if(!exercises.length&&draftWorkouts.length)return;
 if(document.querySelector(".register-slot form"))return;
 if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||""))return;
 try{ await loadFromSupabase(); const sig=sigOf();
   if(sig!==dataSig){ dataSig=sig; document.body.classList.add("no-anim"); render();
     requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove("no-anim"))); }
 }catch(e){}
}
document.addEventListener("visibilitychange",silentRefresh);
setInterval(silentRefresh,60000);

(async function init(){
  loadLocalProfile();
  const prog=document.createElement("div"); prog.className="scroll-progress"; prog.setAttribute("aria-hidden","true");
  document.body.appendChild(prog);
  if(!REDUCED) document.addEventListener("pointerdown",e=>{
    const b=e.target.closest("button,a.video,summary,.mini-day,.day,.ex-item,.onboard-card");
    if(!b||b.disabled) return;
    try{ b.animate([{transform:"scale(.965)"},{transform:"scale(1)"}],{duration:300,easing:"cubic-bezier(.22,1.18,.36,1)"}); }catch(err){}
  },{passive:true});
  // injeta o cabeçalho de perfil no canto superior esquerdo
  const top=document.querySelector(".top");
  const old=top.firstElementChild;
  const head=document.createElement("div"); head.id="profileHead"; head.className="profile-head";
  top.replaceChild(head,old);
  renderProfileHead();
  $("#drawerScrim")?.addEventListener("click",closeDrawer);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDrawer()});
  bindTimer();
  try{
    await bindAuth();
    if(sb && user){ await loadProfile(); await loadFromSupabase(); }
    else if(!sb){ loadLocalData(); if(exercises.length) showBanner("Modo demo local: seu treino fica salvo neste aparelho."); }
    else { exercises=[]; logs=[]; workouts=[]; }
  }catch(err){
    showBanner("Erro ao carregar: "+esc(err.message||err));
  }
  render(); maybeWhatsNew();
})();
