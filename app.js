"use strict";
const CFG = window.TGA_CONFIG || {};
const configured = CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
  !String(CFG.SUPABASE_URL).includes("SEU-PROJETO") && !String(CFG.SUPABASE_ANON_KEY).includes("SUA-ANON-KEY");
const sb = configured && window.supabase ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const PROTECTED = new Set(["2026-12-25","2026-12-26","2026-12-27"]);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const todayISO = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const parseISO = iso => { const [y,m,d]=iso.split("-").map(Number); return new Date(y,m-1,d); };
const fmtDate = iso => parseISO(iso).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"});
const fmtShort = iso => parseISO(iso).toLocaleDateString("pt-BR",{day:"2-digit",month:"short"}).replace(".","");
function mondayOf(iso){ const d=parseISO(iso); const dow=(d.getDay()+6)%7; d.setDate(d.getDate()-dow); return d; }
function isoOf(d){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function addDays(iso,n){ const d=parseISO(iso); d.setDate(d.getDate()+n); return isoOf(d); }

const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function countUp(el,target,dur=750){
  if(!el) return;
  if(REDUCED || !target){ el.textContent=target; return; }
  const t0=performance.now();
  (function frame(t){
    const p=Math.min(1,(t-t0)/dur), e=1-Math.pow(1-p,4); // easeOutQuart: pouso suave premium
    el.textContent=Math.round(target*e);
    if(p<1) requestAnimationFrame(frame);
  })(t0);
}
let seed=null, exercises=[], logs=[], workouts=[], user=null, tab="Resumo", calCursor=null, selectedDay=null, searchTerm="";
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
    if(!error && data && (data.display_name||data.avatar_url)){
      profile={display_name:data.display_name||googleName||profile.display_name, avatar_url:data.avatar_url||googleAvatar||""};
    }else{
      profile={display_name:googleName||profile.display_name, avatar_url:googleAvatar||profile.avatar_url||""};
      await saveProfile();
    }
    saveLocalProfile();
  }
  renderProfileHead(); if(user) checkNameEasterEgg(profile.display_name);
}
function initials(name){ return String(name||"T").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase(); }
function renderProfileHead(){
  const el=$("#profileHead"); if(!el) return;
  el.innerHTML=`
    <button id="avatarBtn" class="avatar" type="button" aria-label="Abrir menu" title="Menu" aria-haspopup="true">
      ${profile.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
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
    profile.display_name=name.trim()||"Seu nome";
    await saveProfile(); checkNameEasterEgg(profile.display_name);
  });
}
function changePhoto(){ const i=$("#avatarInput"); if(i) i.click(); }
function openDrawer(){ drawerOpen=true; renderDrawer(); document.body.classList.add("drawer-open"); }
function closeDrawer(){ drawerOpen=false; document.body.classList.remove("drawer-open"); const d=$("#drawer"),sc=$("#drawerScrim"); if(d)d.classList.remove("open"); if(sc)sc.classList.remove("open"); }
function goTo(screen){ tab=screen; detailExercise=null; searchTerm=""; closeDrawer(); render(); window.scrollTo({top:0}); }
function openExercise(name){ detailExercise=name; closeDrawer(); render(); window.scrollTo({top:0}); }
function renderDrawer(){
  const d=$("#drawer"), sc=$("#drawerScrim"); if(!d) return;
  const items=[["Resumo","Resumo","⌂"],...workouts.map(w=>[w.letter,"Treino "+w.letter,w.letter]),["Calendario","Calendário","▦"],["Recordes","Recordes","♛"]];
  d.innerHTML=`
   <div class="drawer-profile">
     <button id="drawerAvatar" class="avatar drawer-avatar" type="button" aria-label="Trocar foto de perfil" title="Trocar foto">
       ${profile.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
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
  d.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.go)));
  $("#drawerClose").addEventListener("click",closeDrawer);
  $("#drawerAvatar").addEventListener("click",()=>{closeDrawer();changePhoto();});
  $("#drawerSettings").addEventListener("click",()=>{closeDrawer();openSettings();});
  $("#drawerAuth").addEventListener("click",()=>{closeDrawer();$("#authBtn").click();});
}
function onAvatarChosen(ev){
  const file=ev.target.files && ev.target.files[0]; if(!file) return;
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
  img.src=URL.createObjectURL(file);
}

function showBanner(html,success){ const b=$("#banner"); b.innerHTML=html; b.classList.toggle("success",!!success); b.hidden=false; b.style.animation="none"; void b.offsetWidth; b.style.animation=""; }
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
function loadLocalData(){
  try{
    exercises=JSON.parse(localStorage.getItem("tga-demo-exercises")||"[]");
    logs=JSON.parse(localStorage.getItem("tga-demo-logs")||"[]");
  }catch(e){exercises=[];logs=[]}
  deriveWorkouts();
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
  exercises=ex.data||[]; logs=lg.data||[]; deriveWorkouts();
}
async function importSeed(){
  if(!sb||!user||exercises.length) return;
  showBanner("Importando seu treino…");
  await loadSeed();
  const exRows=seed.exercises.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}));
  let {error}=await sb.from("exercises").insert(exRows);
  if(error){ showBanner("Erro ao importar exercícios: "+esc(error.message)); return; }
  const logRows=seed.logs.map(l=>({user_id:user.id,date:l.date,workout:l.workout,exercise_name:l.exercise_name,key:l.key,set_label:l.set_label,load_kg:l.load_kg,reps:l.reps,notes:l.notes}));
  ({error}=await sb.from("logs").insert(logRows));
  if(error){ showBanner("Erro ao importar registros: "+esc(error.message)); return; }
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
  const mine=logs.filter(l=>l.exercise_name===ex.name && Number(l.load_kg)>0);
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
  const pts=historyOf(ex).slice().reverse()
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
  const area=`${x(0).toFixed(1)},${T+ih} ${line} ${x(pts.length-1).toFixed(1)},${T+ih}`;
  const dots=pts.map((p,i)=>{
    const isPR=p.max===pr, isLast=i===pts.length-1;
    return `<g class="chart-point${isLast?" selected":""}" data-chart-point data-date="${esc(fmtDate(p.date))}" data-load="${esc(fmtKg(p.max))}" data-pr="${isPR?1:0}" tabindex="0" role="button" aria-label="${esc(fmtDate(p.date))}: ${esc(fmtKg(p.max))}${isPR?", recorde":""}">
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
      ${pts.length>1?`<polygon class="chart-area" points="${area}"/><polyline class="chart-line" pathLength="1" points="${line}"/>`:""}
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
        if(readout) readout.innerHTML=`<b>${esc(pt.dataset.date)}</b> · ${esc(pt.dataset.load)}${pt.dataset.pr==="1"?" · ♛ recorde":""}`;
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
function musclesForExercise(ex){
 const n=normalizeName(typeof ex==="string"?ex:ex?.name);
 const rules=[
  ["Panturrilha",/panturrilha/],["Abdômen",/abdominal|prancha|core/],["Lombar",/lombar|banco romano/],
  ["Peitoral",/supino|crucifixo|voador|peck deck|chest press|flexao/],
  ["Costas",/remada|puxada|pulley|serrote|barra fixa|pulldown|pullover/],
  ["Deltoides",/desenvolvimento|elevacao (lateral|frontal)|crucifixo invertido|face pull|ombro/],
  ["Trapézio",/encolhimento|face pull/],["Bíceps",/rosca|biceps|pulley.*supinado|puxada.*supinada/],
  ["Tríceps",/triceps|mergulho|paralelas|supino.*fechado/],
  ["Quadríceps",/agachamento|leg press|hack|afundo|bulgaro|extensora|step/],
  ["Posteriores",/stiff|mesa flexora|flexor|terra|posterior/],
  ["Glúteos",/gluteo|hip thrust|elevacao pelvica|abdutor|afundo|bulgaro|agachamento|leg press|hack/],
  ["Adutores",/adutor/],["Abdutores",/abdutor/]
 ];
 const found=rules.filter(([,re])=>re.test(n)).map(([m])=>m);
 return found.length?[...new Set(found)]:["Corpo todo"];
}
function musclesForWorkout(letter){return [...new Set(exercises.filter(e=>e.workout===letter).flatMap(musclesForExercise))]}
function bodyMapSVG(muscles,compact=false,allPrimary=false){
 const primary=new Set(allPrimary?muscles:muscles.slice(0,1));
 const secondary=new Set(allPrimary?[]:muscles.slice(1));
 const all=muscles.includes("Corpo todo");
 const cls=m=>{
   if(all||primary.has(m))return "bm-m bm-primary";
   if(secondary.has(m))return "bm-m bm-secondary";
   if(m==="Oblíquos"&&(primary.has("Abdômen")||secondary.has("Abdômen")))return primary.has("Abdômen")?"bm-m bm-secondary":"bm-m bm-secondary";
   if(m==="Antebraços"&&[...primary,...secondary].some(x=>x==="Bíceps"||x==="Tríceps"))return "bm-m bm-secondary";
   if(m==="Costas"&&primary.has("Trapézio"))return "bm-m bm-secondary";
   return "bm-m";
 };
 const P=(m,d)=>`<path class="${cls(m)}" d="${d}"/>`;
 const E=(m,cx,cy,rx,ry)=>`<ellipse class="${cls(m)}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
 // Figura local: centro x=50, altura 0-348. Frente e costas simétricas.
 const head=`
  <ellipse class="bm-skin" cx="50" cy="24" rx="13.5" ry="17"/>
  <path class="bm-skin" d="M43 38 h14 l2.5 12 q-9.5 4 -19 0 Z"/>`;
 const armsFront=`
  ${P("Deltoides","M31 54 Q15 56 12.5 72 Q11 84 19 87 Q28 89 31.5 78 Q34 64 31 54 Z M69 54 Q85 56 87.5 72 Q89 84 81 87 Q72 89 68.5 78 Q66 64 69 54 Z")}
  ${P("Bíceps","M17 88 Q13 104 15.5 118 Q17 128 23 127 Q28 126 28.5 112 Q29 97 26 88 Q21 84 17 88 Z M83 88 Q87 104 84.5 118 Q83 128 77 127 Q72 126 71.5 112 Q71 97 74 88 Q79 84 83 88 Z")}
  ${P("Antebraços","M16 129 Q13 148 14.5 164 Q15.5 172 20 171 Q24.5 170 25 158 Q25.5 142 24 130 Q20 126 16 129 Z M84 129 Q87 148 85.5 164 Q84.5 172 80 171 Q75.5 170 75 158 Q74.5 142 76 130 Q80 126 84 129 Z")}
  <path class="bm-skin" d="M14.5 172 q-2 10 2 15 q5 3 7.5-3 q1.5-7 0-12 Z M85.5 172 q2 10 -2 15 q-5 3 -7.5-3 q-1.5-7 0-12 Z"/>`;
 const armsBack=`
  ${P("Deltoides","M31 54 Q15 56 12.5 72 Q11 84 19 87 Q28 89 31.5 78 Q34 64 31 54 Z M69 54 Q85 56 87.5 72 Q89 84 81 87 Q72 89 68.5 78 Q66 64 69 54 Z")}
  ${P("Tríceps","M16.5 88 Q12.5 105 15 119 Q16.5 129 22.5 128 Q28 127 28.5 111 Q29 96 25.5 87 Q20.5 83 16.5 88 Z M83.5 88 Q87.5 105 85 119 Q83.5 129 77.5 128 Q72 127 71.5 111 Q71 96 74.5 87 Q79.5 83 83.5 88 Z")}
  ${P("Antebraços","M16 130 Q13 148 14.5 164 Q15.5 172 20 171 Q24.5 170 25 158 Q25.5 142 24 131 Q20 127 16 130 Z M84 130 Q87 148 85.5 164 Q84.5 172 80 171 Q75.5 170 75 158 Q74.5 142 76 131 Q80 127 84 130 Z")}
  <path class="bm-skin" d="M14.5 172 q-2 10 2 15 q5 3 7.5-3 q1.5-7 0-12 Z M85.5 172 q2 10 -2 15 q-5 3 -7.5-3 q-1.5-7 0-12 Z"/>`;
 const legsFront=`
  ${P("Quadríceps","M32 176 Q28 205 31 232 Q33 250 41 251 Q48.5 250 49 228 Q49.5 198 47 178 Q39 171 32 176 Z M68 176 Q72 205 69 232 Q67 250 59 251 Q51.5 250 51 228 Q50.5 198 53 178 Q61 171 68 176 Z")}
  ${P("Adutores","M47.5 184 Q49.5 205 48.8 226 Q47 232 45 226 Q43.5 205 44.5 186 Z M52.5 184 Q50.5 205 51.2 226 Q53 232 55 226 Q56.5 205 55.5 186 Z")}
  ${P("Panturrilha","M33 256 Q30 282 33.5 306 Q35.5 320 41 319 Q46.5 318 46 296 Q45.5 272 43 257 Q37.5 251 33 256 Z M67 256 Q70 282 66.5 306 Q64.5 320 59 319 Q53.5 318 54 296 Q54.5 272 57 257 Q62.5 251 67 256 Z")}
  <path class="bm-skin" d="M34 322 h13 q4 0 4 5 q0 4 -6 4 h-13 q-3 0 -2.5-4 q.5-5 4.5-5 Z M66 322 h-13 q-4 0 -4 5 q0 4 6 4 h13 q3 0 2.5-4 q-.5-5 -4.5-5 Z"/>`;
 const legsBack=`
  ${P("Glúteos","M30 168 Q29 188 37 196 Q46 201 49.5 191 Q50.5 176 46 167 Q36 161 30 168 Z M70 168 Q71 188 63 196 Q54 201 50.5 191 Q49.5 176 54 167 Q64 161 70 168 Z")}
  ${P("Posteriores","M32 200 Q29 226 32 244 Q34 254 41 253 Q48 252 48.5 230 Q49 212 47 199 Q39 194 32 200 Z M68 200 Q71 226 68 244 Q66 254 59 253 Q52 252 51.5 230 Q51 212 53 199 Q61 194 68 200 Z")}
  ${P("Panturrilha","M32.5 259 Q28.5 282 32 304 Q34 319 40 318.5 Q45.5 318 45.5 298 Q45.5 276 42.5 260 Q36.5 253 32.5 259 Z M67.5 259 Q71.5 282 68 304 Q66 319 60 318.5 Q54.5 318 54.5 298 Q54.5 276 57.5 260 Q63.5 253 67.5 259 Z")}
  <path class="bm-skin" d="M34 322 h13 q4 0 4 5 q0 4 -6 4 h-13 q-3 0 -2.5-4 q.5-5 4.5-5 Z M66 322 h-13 q-4 0 -4 5 q0 4 6 4 h13 q3 0 2.5-4 q-.5-5 -4.5-5 Z"/>`;
 const front=`<g transform="translate(8,4)">${head}${armsFront}
  ${P("Trapézio","M40 47 Q50 42 60 47 L66 56 Q50 50 34 56 Z")}
  ${P("Peitoral","M31 58 Q40 52 49 57 L49 82 Q39 86 32.5 78 Q29.5 66 31 58 Z M69 58 Q60 52 51 57 L51 82 Q61 86 67.5 78 Q70.5 66 69 58 Z")}
  ${P("Oblíquos","M32 88 Q35 112 37.5 140 Q38.5 150 42 148 Q44 124 42.5 96 Q37 85 32 88 Z M68 88 Q65 112 62.5 140 Q61.5 150 58 148 Q56 124 57.5 96 Q63 85 68 88 Z")}
  ${[0,1,2].map(r=>[0,1].map(c=>`<rect class="${cls("Abdômen")}" x="${c?51:40.5}" y="${92+r*19}" width="8.5" height="15.5" rx="4"/>`).join("")).join("")}
  <path class="bm-skin" d="M36 152 Q50 146 64 152 L68 176 Q50 184 32 176 Z"/>
  ${legsFront}</g>`;
 const back=`<g transform="translate(124,4)">${head}${armsBack}
  ${P("Trapézio","M38 46 Q50 41 62 46 L72 62 Q60 78 50 92 Q40 78 28 62 Z")}
  ${P("Costas","M30 66 Q38 76 44 92 Q42 122 36 146 Q31 138 29.5 112 Q28.5 84 30 66 Z M70 66 Q62 76 56 92 Q58 122 64 146 Q69 138 70.5 112 Q71.5 84 70 66 Z")}
  ${P("Lombar","M40 128 Q50 124 60 128 L62 156 Q50 162 38 156 Z")}
  <path class="bm-skin" d="M36 156 Q50 150 64 156 L68 172 Q50 178 32 172 Z"/>
  ${legsBack}</g>`;
 const label=muscles.join(", ");
 return `<div class="body-map ${compact?"compact":""}" role="img" aria-label="Mapa corporal, frente e costas. Músculos trabalhados: ${esc(label)}">
 <svg viewBox="0 0 232 356" aria-hidden="true">${front}${back}
 <text class="bm-label" x="58" y="350" text-anchor="middle">FRENTE</text>
 <text class="bm-label" x="174" y="350" text-anchor="middle">COSTAS</text></svg>
 <div class="muscle-chips">${muscles.map(m=>`<span>${esc(m)}</span>`).join("")}</div></div>`;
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
function showModal(title,html,actions=""){
 closeModal();
 const wrap=document.createElement("div"); wrap.id="modal"; wrap.className="sheet modal-sheet";
 wrap.innerHTML=`<div class="sheet-card modal-card"><h2>${esc(title)}</h2><div>${html}</div><div class="row">${actions}<button class="ghost" id="modalClose" type="button">Fechar</button></div></div>`;
 document.body.appendChild(wrap);
 $("#modalClose").addEventListener("click",closeModal);
 wrap.addEventListener("click",e=>{if(e.target===wrap)closeModal()});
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
   <div class="draft-head"><b>Treino ${w.letter}</b><input data-focus="${wi}" value="${esc(w.focus)}" placeholder="Foco (ex.: Costas)" aria-label="Foco do treino ${w.letter}">
   ${draftWorkouts.length>1?`<button class="icon-btn" data-remove-workout="${wi}" type="button" aria-label="Remover treino">×</button>`:""}</div>
   ${bodyMapSVG([...new Set(w.exercises.flatMap(musclesForExercise))],true,true)}
   ${w.exercises.map((ex,ei)=>`<div class="draft-ex">
     <input data-ex="${wi}:${ei}:name" value="${esc(ex.name)}" placeholder="Exercício" aria-label="Nome do exercício">
     <div class="draft-fields">
      <input data-ex="${wi}:${ei}:sets_reps" value="${esc(ex.sets_reps)}" placeholder="Séries x reps">
      <input data-ex="${wi}:${ei}:rest" value="${esc(ex.rest)}" placeholder="Descanso">
      <input data-ex="${wi}:${ei}:technique" value="${esc(ex.technique)}" placeholder="Técnica">
     </div><button class="icon-btn" data-remove-ex="${wi}:${ei}" type="button" aria-label="Remover exercício">×</button>
   </div>`).join("")||`<p class="small muted">Nenhum exercício ainda.</p>`}
   <button class="ghost" data-add-ex="${wi}" type="button">+ Exercício em branco</button>
 </section>`).join("")}
 ${draftWorkouts.length<6?`<button class="ghost" id="addWorkout" type="button">+ Adicionar Treino ${"ABCDEF"[draftWorkouts.length]}</button>`:""}
 ${manual?libraryHTML():""}
 <button class="primary wide save-draft" id="saveDraft" type="button" ${draftCount()?"":"disabled"}>Salvar meu treino</button></div>`;
}
function libraryHTML(){
 const groups=Object.keys(LIBRARY);
 return `<section class="library"><h3>Biblioteca de exercícios</h3>
 <div class="library-groups">${groups.map(g=>`<button class="chip ${g===libraryGroup?"active":""}" data-library-group="${esc(g)}" type="button">${esc(g)}</button>`).join("")}</div>
 <label class="field-label">Adicionar ao treino
 <select id="manualLetter">${draftWorkouts.map(w=>`<option value="${w.letter}" ${w.letter===manualLetter?"selected":""}>Treino ${w.letter}</option>`).join("")}</select></label>
 ${bodyMapSVG(musclesForExercise(LIBRARY[libraryGroup][0]),true)}
 <div class="library-list">${LIBRARY[libraryGroup].map(name=>`<button type="button" data-library-ex="${esc(name)}"><span>${esc(name)}</span><small>${esc(musclesForExercise(name).join(" · "))}</small><b>+</b></button>`).join("")}</div></section>`;
}
function syncDraftFromInputs(){
 document.querySelectorAll("[data-focus]").forEach(input=>{draftWorkouts[Number(input.dataset.focus)].focus=input.value.trim()});
 document.querySelectorAll("[data-ex]").forEach(input=>{
  const [wi,ei,field]=input.dataset.ex.split(":"); draftWorkouts[Number(wi)].exercises[Number(ei)][field]=input.value.trim();
 });
}
function setDraftFromParsed(parsed,source){
 draftWorkouts=parsed.workouts; draftSource=source; onboardingStep="review"; onboardingMessage="";
 manualLetter=draftWorkouts[0]?.letter||"A"; render();
}
async function saveDraft(){
 syncDraftFromInputs();
 draftWorkouts=draftWorkouts.map(w=>({...w,exercises:w.exercises.filter(e=>e.name.trim()).map((e,i)=>({...e,workout:w.letter,position:i+1,key:window.TGAWorkoutParser.slug(e.name),plan_load:e.plan_load||"",video_url:e.video_url||"",video_author:e.video_author||""}))})).filter(w=>w.exercises.length);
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
 deriveWorkouts(); tab="Resumo"; onboardingStep="choose"; draftWorkouts=[]; render();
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
  script.onerror=()=>reject(new Error("Não consegui carregar o leitor de PDF. Confira a conexão e tente de novo."));
  document.head.appendChild(script);
 });
 return pdfJsPromise;
}
async function extractPdfText(file){
 const pdfjs=await loadPdfJs();
 const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
 const pages=[];
 for(let p=1;p<=pdf.numPages;p++){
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
 if(!file)return;
 pdfBusy=true; onboardingMessage=""; render();
 try{
  const text=await extractPdfText(file);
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
function bindOnboarding(){
 document.querySelectorAll("[data-onboard]").forEach(b=>b.addEventListener("click",()=>{
  syncDraftFromInputs(); onboardingStep=b.dataset.onboard; onboardingMessage="";
  if(onboardingStep==="manual"&&!draftWorkouts.length)draftWorkouts=emptyDraft();
  render();
 }));
 $("#onboardLogin")?.addEventListener("click",()=>$("#authBtn").click());
 $("#seedImport")?.addEventListener("click",importSeed);
 $("#pdfInput")?.addEventListener("change",e=>onPdfChosen(e.target.files[0]));
 $("#copyPrompt")?.addEventListener("click",async()=>{
  const text=$("#aiPrompt").value;
  try{await navigator.clipboard.writeText(text);showBanner("✓ Prompt copiado.",true)}
  catch(e){$("#aiPrompt").select();document.execCommand("copy");showBanner("✓ Prompt copiado.",true)}
 });
 $("#parseAi")?.addEventListener("click",()=>{
  const parsed=window.TGAWorkoutParser.parseWorkoutText($("#aiResponse").value);
  if(!parsed.exerciseCount){onboardingMessage="Não reconheci exercícios nessa resposta. Confira se ela segue o formato do prompt.";render();return}
  setDraftFromParsed(parsed,"ai");
 });
 document.querySelectorAll("[data-remove-workout]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();draftWorkouts.splice(Number(b.dataset.removeWorkout),1);render()}));
 document.querySelectorAll("[data-remove-ex]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();const[wi,ei]=b.dataset.removeEx.split(":").map(Number);draftWorkouts[wi].exercises.splice(ei,1);render()}));
 document.querySelectorAll("[data-add-ex]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();draftWorkouts[Number(b.dataset.addEx)].exercises.push({name:"",sets_reps:"",rest:"",technique:""});render()}));
 $("#addWorkout")?.addEventListener("click",()=>{syncDraftFromInputs();const letter="ABCDEF"[draftWorkouts.length];draftWorkouts.push({letter,day:"",focus:"",exercises:[]});manualLetter=letter;render()});
 document.querySelectorAll("[data-library-group]").forEach(b=>b.addEventListener("click",()=>{syncDraftFromInputs();libraryGroup=b.dataset.libraryGroup;render()}));
 $("#manualLetter")?.addEventListener("change",e=>manualLetter=e.target.value);
 document.querySelectorAll("[data-library-ex]").forEach(b=>b.addEventListener("click",()=>{
  syncDraftFromInputs(); const workout=draftWorkouts.find(w=>w.letter===manualLetter)||draftWorkouts[0];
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
function weekStrip(){
  const mon=mondayOf(todayISO());
  return `<div class="week">${[0,1,2,3,4,5,6].map(n=>{
    const d=new Date(mon); d.setDate(mon.getDate()+n); const iso=isoOf(d);
    const done=logs.some(l=>l.date===iso), prot=PROTECTED.has(iso)&&!done;
    return `<div class="day ${done?"done":""} ${prot?"protected":""} ${iso===todayISO()?"today":""}" title="${fmtDate(iso)}${prot?" · descanso de Natal protegido":""}">${prot?"☾":d.getDate()}</div>`;
  }).join("")}</div>`;
}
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
  for(let i=0;i<startOffset;i++) cells+=`<button class="day empty" type="button">.</button>`;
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
      detail=`<details open><summary>${fmtDate(selectedDay)} · Treino ${esc(dayLogs[0].workout)} · ${Object.keys(byEx).length} exercícios</summary>${
        Object.entries(byEx).map(([name,sets])=>`<div class="logline"><span>${esc(name)}</span><span class="nowrap">${sets.map(s=>esc(s.set_label||"")+" "+esc(s.load_kg)+" kg"+(s.reps?" × "+esc(s.reps):"")).join(" · ")}</span></div>`).join("")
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
  const pr=prOf(ex), hist=historyOf(ex), muscles=musclesForExercise(ex);
  const primary=muscles[0], secondary=muscles.slice(1);
  return `<section class="view detail-view">
    <button class="back" id="detailBack" type="button">‹ Treino ${esc(ex.workout)}</button>
    <div class="hero detail-hero"><div class="kicker">Treino ${esc(ex.workout)} · exercício ${esc(ex.position||"")}</div>
      <h1 class="detail-title">${esc(ex.name)}</h1>
      <p>${esc(ex.sets_reps||"")}${ex.rest?" · descanso "+esc(ex.rest):""}</p>
    </div>
    <div class="card"><h2>O que ele trabalha</h2>
      ${bodyMapSVG(muscles)}
      <div class="muscle-roles"><p><b>Principal:</b> ${esc(primary)}</p>${secondary.length?`<p><b>Também trabalha:</b> ${esc(secondary.join(", "))}</p>`:""}</div>
    </div>
    <div class="card"><h2>Execução</h2>
      ${ex.video_url?`<div class="row video-row"><a class="video big" href="${esc(ex.video_url)}" target="_blank" rel="noopener">Ver execução · ${esc(ex.video_author||"")}</a><button class="ghost" data-copy-video="${esc(ex.video_url)}" type="button">Copiar link</button></div>
      <p class="small muted">Toque para abrir; se preferir, segure o botão ou copie o link.</p>`:`<p class="small muted">Sem vídeo de execução cadastrado para este exercício.</p>`}
      ${partVideosHTML(ex)}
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
    <div class="card"><h2>Progressão</h2>${chartSVG(ex)}
      ${hist.length?`<details><summary>Histórico (${hist.length} ${hist.length===1?"sessão":"sessões"})</summary>${
        hist.map(h=>`<div class="logline"><span class="nowrap">${fmtShort(h.date)}</span><span>${h.sets.map(s=>esc(s.load_kg)+" kg"+(s.reps?" × "+esc(s.reps):"")).join(" · ")}</span><button class="icon-btn" data-delete-day="${esc(ex.name)}|${h.date}" type="button" title="Apagar registros deste dia" aria-label="Apagar registros deste dia">×</button></div>`).join("")
      }</details>`:`<p class="small muted">Sem registro ainda.</p>`}
    </div>
  </section>`;
}
function bindExerciseActions(scope){
 bindTechniques(scope); bindChart(scope);
 scope.querySelectorAll("[data-delete-day]").forEach(btn=>btn.addEventListener("click",async()=>{
  const [name,date]=btn.dataset.deleteDay.split("|");
  if(!confirm("Apagar os registros de "+name+" em "+fmtDate(date)+"?"))return;
  if(sb&&user){const {error}=await sb.from("logs").delete().eq("user_id",user.id).eq("exercise_name",name).eq("date",date);if(error){showBanner("Erro ao apagar: "+esc(error.message));return}}
  logs=logs.filter(l=>!(l.exercise_name===name&&l.date===date)); if(!sb)saveLocalData(); render(); showBanner("Registros apagados.",true);
 }));
 scope.querySelectorAll("[data-copy-video]").forEach(btn=>btn.addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(btn.dataset.copyVideo);showBanner("✓ Link de execução copiado.",true)}
  catch(e){showBanner("Copie o link: "+esc(btn.dataset.copyVideo))}
 }));
 scope.querySelectorAll("[data-pr]").forEach(btn=>btn.addEventListener("click",()=>{
  const ex=exercises.find(e=>e.name===btn.dataset.pr); const hist=historyOf(ex);
  showModal("Recorde · "+ex.name,`<div class="pr"><span>Melhor carga</span><b>${prOf(ex)} kg</b></div><p>${hist.length} sessão(ões) registradas. Toque em Histórico no exercício para ver série a série.</p>`);
 }));
 scope.querySelectorAll("[data-repeat]").forEach(btn=>btn.addEventListener("click",async()=>{
  const ex=exercises.find(e=>e.name===btn.dataset.repeat); if(ex) await saveSet(ex,Number(lastLoadFor(ex)),"","1");
 }));
  scope.querySelectorAll("[data-register]").forEach(btn=>btn.addEventListener("click",()=>{
    const ex=exercises.find(e=>e.name===btn.dataset.register); if(!ex) return;
    const slot=document.getElementById("reg-"+CSS.escape(ex.name));
    slot.innerHTML=`<form class="form">
      <input name="load" type="number" inputmode="decimal" step="0.5" min="0" placeholder="Carga (kg)" required>
      <input name="reps" type="text" placeholder="Reps (ex.: 10)">
      <input name="label" type="text" placeholder="Série (ex.: 1)">
      <button class="primary" type="submit">Salvar série de hoje</button>
    </form>`;
    slot.querySelector("form").addEventListener("submit",async ev=>{
      ev.preventDefault();
      const f=new FormData(ev.target);
      await saveSet(ex,Number(f.get("load")),String(f.get("reps")||""),String(f.get("label")||"1"));
    });
  }));
}

async function saveSet(ex,load,reps,label,force=false){
  if(!Number.isFinite(load)||load<0){showBanner("Informe uma carga válida.");return}
  if(!force&&load>mutantThreshold(ex)){
    showModal("Carga de mutante?",`<p><b>${load} kg</b> em ${esc(ex.name)} passou do limite de segurança deste exercício.</p><p>Confira se não foi erro de digitação.</p>`,
      `<button class="primary" id="mutantConfirm" type="button">Registrar mesmo assim</button>`);
    $("#mutantConfirm").addEventListener("click",async()=>{closeModal();await saveSet(ex,load,reps,label,true)});
    return;
  }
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
function renderResumo(){
  const nx=nextWorkout();
  return `<section class="view">
    <div class="hero">
      <div class="kicker">Próximo treino · ${esc(nx.day)}</div>
      <h1>Treino ${esc(nx.letter)}</h1>
      <p>${esc(nx.focus)}</p>${bodyMapSVG(musclesForWorkout(nx.letter),true,true)}<div class="row"><button class="primary" data-go-screen="${esc(nx.letter)}" type="button">Abrir Treino ${esc(nx.letter)}</button></div>
      <div class="metrics">
        <div class="metric"><b data-count="${exerciseCountInWeek(todayISO())}">0</b><span>exercícios na semana</span></div>
        <div class="metric"><b data-count="${sessionsInWeek(todayISO())}">0</b><span>sessões na semana</span></div>
        <div class="metric"><b data-count="${weekStreak()}">0</b><span>semanas de ofensiva</span></div>
      </div>
    </div>
    <div class="card"><h2>Esta semana</h2>${weekStrip()}
      <p class="small muted">${esc(streakPhrase())}</p></div>
    <div class="card"><h2>Calendário</h2><p class="small muted">Veja seus dias de treino e o resumo de cada dia.</p><button class="primary" data-go-screen="Calendario" type="button">Abrir calendário</button></div>
    <div class="card"><h2>Buscar exercício</h2>
      <div class="search-row"><input id="search" class="search" type="search" placeholder="Ex.: supino inclinado" value="${esc(searchTerm)}">${searchTerm?'<button class="ghost" id="searchClear" type="button">Limpar</button>':""}</div>
      <div id="searchResults">${searchTerm?searchResultsHTML():""}</div>
    </div>
  </section>`;
}
function searchResultsHTML(){
  const q=searchTerm.trim().toLowerCase(); if(!q) return "";
  const found=exercises.filter(e=>e.name.toLowerCase().includes(q));
  if(!found.length) return `<p class="small muted">Nada encontrado para “${esc(searchTerm)}”.</p>`;
  return found.map((ex,i)=>exerciseCard(ex,i)).join("");
}
function renderWorkout(letter){
  const w=workouts.find(x=>x.letter===letter);
  const list=exercises.filter(e=>e.workout===letter).sort((a,b)=>a.position-b.position);
  return `<section class="view">
    <div class="hero"><div class="kicker">${esc(w.day||"Seu treino")}</div><h1>Treino ${esc(letter)}</h1><p>${esc(w.focus)} · ${list.length} exercícios</p>${bodyMapSVG(musclesForWorkout(letter),false,true)}</div>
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
    $("#app").innerHTML=onboardingHTML(); bindOnboarding(); return;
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
  app.querySelectorAll("[data-open-ex]").forEach(b=>b.addEventListener("click",()=>openExercise(b.dataset.openEx)));
  app.querySelectorAll("[data-go-screen]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.goScreen)));
  $("#detailBack")?.addEventListener("click",()=>{detailExercise=null;render();window.scrollTo({top:0});});
  bindExerciseActions(app);
  const prev=$("#calPrev"), next=$("#calNext");
  if(prev) prev.addEventListener("click",()=>{calCursor.m--; if(calCursor.m<0){calCursor.m=11;calCursor.y--;} render();});
  if(next) next.addEventListener("click",()=>{calCursor.m++; if(calCursor.m>11){calCursor.m=0;calCursor.y++;} render();});
  document.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{selectedDay=b.dataset.day;render();}));
  $("#searchClear")?.addEventListener("click",()=>{searchTerm="";render();$("#search")?.focus()});
  const search=$("#search");
  if(search) search.addEventListener("input",()=>{
    searchTerm=search.value;
    $("#searchResults").innerHTML=searchResultsHTML();
    $("#searchResults").querySelectorAll("[data-open-ex]").forEach(b=>b.addEventListener("click",()=>openExercise(b.dataset.openEx)));
  });
}

// Timer
let timerSecs=60, timerLeft=60, timerId=null, wakeLock=null;
let timerSettings={beep:false,awake:true}; try{timerSettings={...timerSettings,...JSON.parse(localStorage.getItem("tga-timer-settings")||"{}")}}catch(e){}
function drawTimer(){
  const m=String(Math.floor(timerLeft/60)).padStart(2,"0"), s=String(timerLeft%60).padStart(2,"0");
  $("#timerDisplay").textContent=`${m}:${s}`;
  $("#timerToggle").textContent=timerId?"Pausar":(timerLeft<timerSecs&&timerLeft>0?"Continuar":"Iniciar");
}
function stopTimer(){ if(timerId){clearInterval(timerId);timerId=null;} drawTimer(); }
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
 const settings=document.createElement("div"); settings.className="timer-settings";
 settings.innerHTML=`<label><input id="timerBeep" type="checkbox" ${timerSettings.beep?"checked":""}> Bip ao terminar</label><label><input id="timerAwake" type="checkbox" ${timerSettings.awake?"checked":""}> Manter tela acesa</label>`;
 document.querySelector(".sheet-card").appendChild(settings);
 settings.addEventListener("change",()=>{
  timerSettings={beep:$("#timerBeep").checked,awake:$("#timerAwake").checked};
  try{localStorage.setItem("tga-timer-settings",JSON.stringify(timerSettings))}catch(e){}
  if(timerId&&timerSettings.awake)requestWake(); if(!timerSettings.awake)releaseWake();
 });
  $("#timerBtn").addEventListener("click",()=>{const s=$("#timerSheet");s.classList.remove("closing");s.hidden=false;drawTimer();});
  $("#timerClose").addEventListener("click",()=>{
    const s=$("#timerSheet");
    if(REDUCED){ s.hidden=true; return; }
    s.classList.add("closing");
    setTimeout(()=>{s.hidden=true;s.classList.remove("closing");},220);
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
    timerId=setInterval(()=>{
      timerLeft--; drawTimer();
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
    if(user){ await sb.auth.signOut(); location.reload(); }
    else await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
  });
  sb.auth.onAuthStateChange(async(_event,session)=>{
    const was=user; user=session?session.user:null;
    btn.textContent=user?"Sair":"Entrar com Google";
    if(user && !was){ await loadProfile(); await loadFromSupabase(); render(); }
    if(!user && was){ exercises=[];logs=[];workouts=[];profile={display_name:"Seu nome",avatar_url:""};renderProfileHead();render(); }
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
function isBlockedName(v){const n=" "+normalizeName(v)+" ";return BLOCKED_WORDS.some(w=>n.includes(w))}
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
 $("#exportData").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify({profile:{display_name:profile.display_name},workouts,exercises,logs,exported_at:new Date().toISOString()},null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="tga-fit-meu-treino.json";a.click();URL.revokeObjectURL(a.href);
 });
 $("#clearName").addEventListener("click",async()=>{profile.display_name="Seu nome";await saveProfile();closeModal();showBanner("Nome apagado.",true)});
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
document.addEventListener("visibilitychange",async()=>{
 if(document.visibilityState==="visible"&&sb&&user){try{await loadFromSupabase();render()}catch(e){}}
});
setInterval(async()=>{if(sb&&user&&document.visibilityState==="visible"){try{await loadFromSupabase();render()}catch(e){}}},60000);

(async function init(){
  loadLocalProfile();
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
