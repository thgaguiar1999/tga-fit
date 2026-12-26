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
let profile={display_name:"Thiago Gomes", avatar_url:""};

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
  renderProfileHead();
}
function initials(name){ return String(name||"T").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase(); }
function renderProfileHead(){
  const el=$("#profileHead"); if(!el) return;
  el.innerHTML=`
    <button id="avatarBtn" class="avatar" type="button" aria-label="Trocar foto de perfil" title="Trocar foto">
      ${profile.avatar_url?`<img src="${esc(profile.avatar_url)}" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
      <span class="avatar-plus">+</span>
    </button>
    <div class="profile-text">
      <button id="nameBtn" class="profile-name" type="button" title="Editar nome">${esc(profile.display_name||"Seu nome")}</button>
      <div class="sub">Dashboard de treino · v3.0</div>
    </div>
    <input id="avatarInput" type="file" accept="image/*" hidden>`;
  $("#avatarBtn").addEventListener("click",()=>$("#avatarInput").click());
  $("#avatarInput").addEventListener("change",onAvatarChosen);
  $("#nameBtn").addEventListener("click",async()=>{
    const name=prompt("Como você quer aparecer no dashboard?",profile.display_name||"");
    if(name===null) return;
    profile.display_name=name.trim()||profile.display_name;
    await saveProfile();
  });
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
  const r=await fetch("seed.json"); seed=await r.json();
  workouts=seed.workouts; exercises=seed.exercises; logs=seed.logs;
}
async function loadFromSupabase(){
  const [ex,lg]=await Promise.all([
    sb.from("exercises").select("*").order("workout").order("position"),
    sb.from("logs").select("*").order("date").order("id")
  ]);
  if(ex.error) throw ex.error; if(lg.error) throw lg.error;
  exercises=ex.data; logs=lg.data;
  if(!exercises.length){
    showBanner(`Sua conta está vazia. <button id="importBtn" class="primary" type="button">Importar meu treino (50 exercícios e 202 registros)</button>`);
    $("#importBtn").addEventListener("click",importSeed);
    exercises=seed.exercises; logs=seed.logs; // prévia enquanto não importa
  }
}
async function importSeed(){
  if(!sb||!user) return;
  showBanner("Importando seu treino…");
  const exRows=seed.exercises.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}));
  let {error}=await sb.from("exercises").insert(exRows);
  if(error){ showBanner("Erro ao importar exercícios: "+esc(error.message)); return; }
  const logRows=seed.logs.map(l=>({user_id:user.id,date:l.date,workout:l.workout,exercise_name:l.exercise_name,key:l.key,set_label:l.set_label,load_kg:l.load_kg,reps:l.reps,notes:l.notes}));
  ({error}=await sb.from("logs").insert(logRows));
  if(error){ showBanner("Erro ao importar registros: "+esc(error.message)); return; }
  hideBanner(); await loadFromSupabase(); render();
  showBanner("Treino importado: 50 exercícios e 202 registros na sua conta.",true);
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
  if(!done.length) return workouts[0];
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
function chartSVG(ex){
  const pts=historyOf(ex).slice().reverse().map(h=>({date:h.date,max:Math.max(...h.sets.map(s=>Number(s.load_kg)||0))})).filter(p=>p.max>0);
  if(pts.length<2) return "";
  const W=640,H=150,P=26, max=Math.max(...pts.map(p=>p.max))*1.1, min=Math.min(...pts.map(p=>p.max))*.9;
  const x=i=>P+i*(W-2*P)/(pts.length-1), y=v=>H-P-(v-min)/(max-min||1)*(H-2*P);
  const line=pts.map((p,i)=>`${x(i)},${y(p.max)}`).join(" ");
  const dots=pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.max)}" r="4" fill="var(--cobalt)" style="animation-delay:${350+i*90}ms"><title>${fmtDate(p.date)} · ${p.max} kg</title></circle>`).join("");
  const area=`${P},${H-P} ${line} ${x(pts.length-1)},${H-P}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Progressão de carga"><polygon class="chart-area" points="${area}" fill="var(--cobalt)" opacity="0.12"/><polyline class="chart-line" pathLength="1" points="${line}" fill="none" stroke="var(--cobalt)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}

function renderTabs(){
  const names=["Resumo",...workouts.map(w=>w.letter),"Recordes"];
  $("#tabs").innerHTML=names.map(n=>`<button class="tab ${tab===n?"active":""}" data-tab="${n}" type="button">${n==="Resumo"||n==="Recordes"?n:"Treino "+n}</button>`).join("");
  document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{tab=b.dataset.tab;searchTerm="";render();}));
}
function weekStrip(){
  const mon=mondayOf(todayISO());
  return `<div class="week">${[0,1,2,3,4,5,6].map(n=>{
    const d=new Date(mon); d.setDate(mon.getDate()+n); const iso=isoOf(d);
    const done=logs.some(l=>l.date===iso), prot=PROTECTED.has(iso)&&!done;
    return `<div class="day ${done?"done":""} ${prot?"protected":""} ${iso===todayISO()?"today":""}" title="${fmtDate(iso)}${prot?" · descanso de Natal protegido":""}">${prot?"☾":d.getDate()}</div>`;
  }).join("")}</div>`;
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
    cells+=`<button class="day ${done?"done":""} ${prot?"protected":""} ${iso===todayISO()?"today":""} ${iso===selectedDay?"selected":""}" style="animation-delay:${Math.min((startOffset+day)*11,360)}ms" data-day="${iso}" type="button" title="${fmtDate(iso)}">${prot?"☾":day}</button>`;
  }
  let detail="";
  if(selectedDay){
    const dayLogs=logs.filter(l=>l.date===selectedDay);
    if(dayLogs.length){
      const byEx={}; dayLogs.forEach(l=>{(byEx[l.exercise_name]=byEx[l.exercise_name]||[]).push(l);});
      detail=`<details open><summary>${fmtDate(selectedDay)} · Treino ${esc(dayLogs[0].workout)} · ${Object.keys(byEx).length} exercícios</summary>${
        Object.entries(byEx).map(([name,sets])=>`<div class="logline"><span>${esc(name)}</span><span class="nowrap">${sets.map(s=>esc(s.load_kg)+" kg").join(" · ")}</span></div>`).join("")
      }</details>`;
    }else{
      detail=`<p class="small muted">${fmtDate(selectedDay)}: ${PROTECTED.has(selectedDay)?"descanso de Natal protegido — sem cobrança e sem quebrar a ofensiva.":"nenhum treino registrado."}</p>`;
    }
  }
  return `<div class="card"><div class="cal-head"><button class="ghost" id="calPrev" type="button">‹</button><h2 style="margin:0;text-transform:capitalize">${esc(monthName)}</h2><button class="ghost" id="calNext" type="button">›</button></div>
  <div class="cal">${cells}</div>
  <p class="small muted">☾ descanso de Natal protegido (25–27/12). Toque num dia para ver o resumo.</p>${detail}</div>`;
}
function exerciseCard(ex,i){
  const pr=prOf(ex), hist=historyOf(ex);
  return `<article class="ex" style="animation-delay:${Math.min(i*45,360)}ms">
    <h3>${esc(ex.name)}</h3>
    <div class="meta">${esc(ex.sets_reps||"")}${ex.technique?" · "+esc(ex.technique):""}${ex.rest?" · descanso "+esc(ex.rest):""}${ex.plan_load?"<br>Carga do plano: "+esc(ex.plan_load):""}</div>
    ${pr?`<div class="pr"><span>Recorde</span><b>${pr} kg</b></div>`:""}
    <div class="row">
      ${ex.video_url?`<a class="video" href="${esc(ex.video_url)}" target="_blank" rel="noopener">Ver execução · ${esc(ex.video_author||"")}</a>`:""}
      <button class="ghost" data-register="${esc(ex.name)}" type="button">Registrar série</button>
    </div>
    <div class="register-slot" id="reg-${CSS.escape(ex.name)}"></div>
    ${chartSVG(ex)}
    ${hist.length?`<details><summary>Histórico (${hist.length} ${hist.length===1?"sessão":"sessões"})</summary>${
      hist.map(h=>`<div class="logline"><span class="nowrap">${fmtShort(h.date)}</span><span>${h.sets.map(s=>esc(s.load_kg)+" kg"+(s.reps?" × "+esc(s.reps):"")).join(" · ")}</span></div>`).join("")
    }</details>`:`<p class="small muted">Sem registro ainda.</p>`}
  </article>`;
}
function bindExerciseActions(scope){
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
      const row={date:todayISO(),workout:ex.workout,exercise_name:ex.name,key:ex.key,set_label:String(f.get("label")||"1"),load_kg:Number(f.get("load")),reps:String(f.get("reps")||""),notes:null};
      if(sb&&user){
        const {data,error}=await sb.from("logs").insert({user_id:user.id,...row}).select().single();
        if(error){ showBanner("Erro ao salvar: "+esc(error.message)); return; }
        logs.push(data);
      }else{
        logs.push(row);
        try{ localStorage.setItem("tga-demo-logs",JSON.stringify(logs)); }catch(e){}
      }
      render(); showBanner(`✓ Série registrada: ${esc(ex.name)} · ${row.load_kg} kg.`,true);
    });
  }));
}
function renderResumo(){
  const nx=nextWorkout();
  return `<section class="view">
    <div class="hero">
      <div class="kicker">Próximo treino · ${esc(nx.day)}</div>
      <h1>Treino ${esc(nx.letter)}</h1>
      <p>${esc(nx.focus)}</p>
      <div class="metrics">
        <div class="metric"><b data-count="${exerciseCountInWeek(todayISO())}">0</b><span>exercícios na semana</span></div>
        <div class="metric"><b data-count="${sessionsInWeek(todayISO())}">0</b><span>sessões na semana</span></div>
        <div class="metric"><b data-count="${weekStreak()}">0</b><span>semanas de ofensiva</span></div>
      </div>
    </div>
    <div class="card"><h2>Esta semana</h2>${weekStrip()}
      <p class="small muted">25 a 27 de dezembro protegidos: sem cobrança e sem quebrar a sequência. Volta segunda, 28/12.</p></div>
    ${calendarHTML()}
    <div class="card"><h2>Buscar exercício</h2>
      <input id="search" class="search" type="search" placeholder="Ex.: supino inclinado" value="${esc(searchTerm)}">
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
    <div class="hero"><div class="kicker">${esc(w.day)}</div><h1>Treino ${esc(letter)}</h1><p>${esc(w.focus)} · ${list.length} exercícios</p></div>
    ${list.map((ex,i)=>exerciseCard(ex,i)).join("")}
  </section>`;
}
function renderRecordes(){
  const rows=exercises.map(ex=>({ex,pr:prOf(ex)})).filter(r=>r.pr).sort((a,b)=>b.pr-a.pr);
  return `<section class="view">
    <div class="hero"><div class="kicker">Recordes</div><h1 data-count="${rows.length}">0</h1><p>exercícios com recorde registrado</p></div>
    <div class="card">${rows.map((r,i)=>`<div class="pr" style="animation-delay:${Math.min(i*40,360)}ms"><span>${esc(r.ex.name)}<br><small>Treino ${esc(r.ex.workout)}</small></span><b>${r.pr} kg</b></div>`).join("")||'<p class="muted">Sem recordes ainda.</p>'}</div>
  </section>`;
}
function render(){
  renderTabs();
  const app=$("#app");
  const names=["Resumo",...workouts.map(w=>w.letter),"Recordes"];
  const idx=names.indexOf(tab), dir=idx===lastTabIndex?0:(idx>lastTabIndex?1:-1);
  lastTabIndex=idx;
  app.innerHTML = tab==="Resumo" ? renderResumo() : tab==="Recordes" ? renderRecordes() : renderWorkout(tab);
  const view=app.querySelector(".view"); if(view && dir) view.dataset.dir=dir;
  app.querySelectorAll("[data-count]").forEach(el=>countUp(el,Number(el.dataset.count)));
  bindExerciseActions(app);
  const prev=$("#calPrev"), next=$("#calNext");
  if(prev) prev.addEventListener("click",()=>{calCursor.m--; if(calCursor.m<0){calCursor.m=11;calCursor.y--;} render();});
  if(next) next.addEventListener("click",()=>{calCursor.m++; if(calCursor.m>11){calCursor.m=0;calCursor.y++;} render();});
  document.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{selectedDay=b.dataset.day;render();}));
  const search=$("#search");
  if(search) search.addEventListener("input",()=>{
    searchTerm=search.value;
    $("#searchResults").innerHTML=searchResultsHTML();
    bindExerciseActions($("#searchResults"));
  });
}

// Timer
let timerSecs=60, timerLeft=60, timerId=null;
function drawTimer(){
  const m=String(Math.floor(timerLeft/60)).padStart(2,"0"), s=String(timerLeft%60).padStart(2,"0");
  $("#timerDisplay").textContent=`${m}:${s}`;
  $("#timerToggle").textContent=timerId?"Pausar":(timerLeft<timerSecs&&timerLeft>0?"Continuar":"Iniciar");
}
function stopTimer(){ if(timerId){clearInterval(timerId);timerId=null;} drawTimer(); }
function bindTimer(){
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
    if(timerId){stopTimer();return;}
    if(timerLeft<=0) timerLeft=timerSecs;
    timerId=setInterval(()=>{
      timerLeft--; drawTimer();
      const d=$("#timerDisplay"); d.classList.add("tick"); setTimeout(()=>d.classList.remove("tick"),180);
      if(timerLeft<=0){ stopTimer(); d.classList.add("done"); if(navigator.vibrate) navigator.vibrate([200,100,200]); }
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
  });
}

(async function init(){
  loadLocalProfile();
  // injeta o cabeçalho de perfil no canto superior esquerdo
  const top=document.querySelector(".top");
  const old=top.firstElementChild;
  const head=document.createElement("div"); head.id="profileHead"; head.className="profile-head";
  top.replaceChild(head,old);
  renderProfileHead();
  bindTimer();
  try{
    await loadSeed();
    await bindAuth();
    if(sb && user){ await loadProfile(); await loadFromSupabase(); }
    else{
      if(sb && !user) showBanner("Entre com Google para ver e registrar <b>seu</b> treino. Enquanto isso, esta é uma prévia com os dados de exemplo.");
      if(!sb) showBanner("Modo demo local (sem Supabase configurado): visual e funções para julgar no celular. Veja o README para publicar com login.");
      try{
        const saved=JSON.parse(localStorage.getItem("tga-demo-logs")||"null");
        if(!sb && saved && saved.length>=logs.length) logs=saved;
      }catch(e){}
    }
  }catch(err){
    showBanner("Erro ao carregar: "+esc(err.message||err));
  }
  render();
})();
