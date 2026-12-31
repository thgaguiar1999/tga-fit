"use strict";
const CFG = window.TGA_CONFIG || {};
const configured = CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY &&
  !String(CFG.SUPABASE_URL).includes("SEU-PROJETO") && !String(CFG.SUPABASE_ANON_KEY).includes("SUA-ANON-KEY");
let sb=null, sbLoadError=false;
if(configured){
  try{
    if(window.supabase&&typeof window.supabase.createClient==="function")
      sb=window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    else sbLoadError=true;
  }catch(e){ sb=null; sbLoadError=true; }
}
function reloadFresh(){
  try{ const u=new URL(location.href); u.searchParams.set("atualizar",Date.now().toString(36)); location.replace(u.toString()); }
  catch(e){ location.reload(); }
}
function sbLoadErrorBanner(){
  showBanner("Não consegui carregar a conexão com a sua conta. Seus dados estão salvos — feche e abra o app de novo, ou toque em <b>Recarregar</b>. <button class=\"ghost\" type=\"button\" data-reload-fresh>Recarregar</button>");
  const b=document.querySelector("[data-reload-fresh]"); if(b)b.addEventListener("click",reloadFresh);
}
const PROTECTED = new Set(["2026-12-25","2026-12-26","2026-12-27"]);
const $ = s => document.querySelector(s);
const safeUrl=u=>{const v=String(u||"").trim();return /^(https:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(v)?v:""};
const safeVideoUrl=u=>{const v=typeof u==="string"?u.trim():"";return /^https:\/\/(www\.)?instagram\.com\/reel\/[A-Za-z0-9_-]+\/?(\?[^\s"'<>]*)?$/i.test(v)?v:""};
document.addEventListener("error",e=>{if(e.target&&e.target.tagName==="IMG")e.target.remove()},true);
const clamp=(v,n)=>(typeof v==="string"?v:typeof v==="number"&&Number.isFinite(v)?String(v):"").slice(0,n);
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

// Campo focado visível acima do teclado (pedido de Thiago, 2026-12-28):
// ao tocar num campo digitável (carga, reps, busca, login, código...), o
// teclado mobile subia e o campo ficava escondido atrás dele. Agora, no
// focusin e quando o visualViewport encolhe (teclado abrindo), rolamos só
// o necessário para o campo caber entre o cabeçalho e o teclado. O --kb
// (altura do teclado) vira espaço extra no fim da página/modal, senão
// campo no fim da tela não teria para onde rolar.
function isEditableField(el){
  if(!el || !el.tagName) return false;
  if(el.isContentEditable) return true;
  if(el.tagName==="TEXTAREA" || el.tagName==="SELECT") return true;
  if(el.tagName!=="INPUT") return false;
  return !["checkbox","radio","file","hidden","range","color","button","submit","reset","image"].includes((el.type||"text").toLowerCase());
}
function keyboardInset(){
  const vv=window.visualViewport;
  if(!vv) return 0;
  return Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
}
let vvCache={top:-1,height:-1,kb:-1};
function setRootVar(name,value){
  const el=document.documentElement;
  const cur=typeof el.style.getPropertyValue==="function"?el.style.getPropertyValue(name):null;
  if(cur!==value) el.style.setProperty(name,value);
}
function syncVisualViewport(){
  const vv=window.visualViewport;
  const top=vv?Math.max(0,Math.round(vv.offsetTop)):0;
  const height=vv?Math.max(0,Math.round(vv.height)):(window.innerHeight||0);
  // Só escreve quando muda: var no :root a cada evento de scroll do
  // visualViewport força recálculo de estilo da página inteira e fazia
  // a barra de cima tremer rolando no iPhone (Thiago, 2026-12-29).
  if(top!==vvCache.top){ vvCache.top=top; setRootVar("--vv-top", top+"px"); }
  if(height!==vvCache.height){ vvCache.height=height; setRootVar("--vv-height", height+"px"); }
  return {top,height};
}
function isQuickInput(el){ return !!el && el.id==="quickLogInput"; }
function syncKeyboardInset(){
  const vv=syncVisualViewport();
  const kb=isEditableField(document.activeElement) ? keyboardInset() : 0;
  if(kb!==vvCache.kb){ vvCache.kb=kb; setRootVar("--kb", kb+"px"); }
  if(document.body&&document.body.classList){
    const typing=isQuickInput(document.activeElement);
    document.body.classList.toggle("kb-open", kb>0);
    document.body.classList.toggle("quick-typing", typing);
    // Área visível curta (landscape/teclado grande): painel compacto
    // e rolado até o campo, senão OK nasce abaixo da dobra interna.
    const short=typing&&vv.height>0&&vv.height<440;
    document.body.classList.toggle("quick-kb-short", short);
    if(short){ const panel=document.querySelector(".quick-log-panel");
      if(panel) panel.scrollTop=panel.scrollHeight; }
  }
  if(typeof clampQuickPanel==="function") clampQuickPanel();
  return kb;
}
let kbTimers=[];
function clearKbTimers(){ kbTimers.forEach(clearTimeout); kbTimers=[]; }
function scrollFieldIntoView(el){
  if(!el || !el.isConnected || document.activeElement!==el) return;
  syncKeyboardInset();
  // Campo da bolinha vive num painel fixo ancorado no visualViewport:
  // rolar a página no iPhone desloca a área visível e joga o painel
  // para trás do teclado (print Thiago 2026-12-28 23:23). Nunca rola.
  if(isQuickInput(el)) return;
  const vv=window.visualViewport;
  const viewTop=vv ? vv.offsetTop : 0;
  const viewBottom=viewTop + (vv ? vv.height : window.innerHeight);
  const rect=el.getBoundingClientRect();
  const header=84, margin=16; // cabeçalho fixo ~80px + respiro
  let delta=0;
  if(rect.bottom > viewBottom-margin) delta=rect.bottom-(viewBottom-margin);
  else if(rect.top < viewTop+header) delta=rect.top-(viewTop+header);
  if(!delta) return; // já visível: não mexe (não briga com a rolagem da pessoa)
  // Não empurra o topo do campo para baixo do cabeçalho; campo mais alto
  // que a área visível (textarea grande) prioriza o topo visível.
  if(delta>0) delta=Math.min(delta, Math.max(0, rect.top-(viewTop+header)));
  if(!delta) return;
  let scroller=null;
  for(let p=el.parentElement; p && p!==document.body; p=p.parentElement){
    const oy=getComputedStyle(p).overflowY;
    if((oy==="auto"||oy==="scroll") && p.scrollHeight>p.clientHeight+4){ scroller=p; break; }
  }
  const behavior=REDUCED ? "auto" : "smooth";
  if(scroller) scroller.scrollBy({top:delta, behavior});
  else window.scrollBy({top:delta, behavior});
}
function scheduleFieldVisible(el){
  clearKbTimers();
  // O teclado leva ~300ms para abrir; confere em etapas e para no blur.
  [60,320,650].forEach(ms=>kbTimers.push(setTimeout(()=>scrollFieldIntoView(el),ms)));
}
document.addEventListener("focusin",e=>{
  if(!isEditableField(e.target)) return;
  syncKeyboardInset();
  if(!isQuickInput(e.target)) scheduleFieldVisible(e.target);
});
document.addEventListener("focusout",e=>{
  if(!isEditableField(e.target)) return;
  clearKbTimers();
  setTimeout(()=>syncKeyboardInset(),80);
});
if(window.visualViewport){
  // resize = teclado abrindo/fechando; scroll = iPhone deslocando a
  // área visível. Os dois atualizam a âncora do painel da bolinha.
  window.visualViewport.addEventListener("resize",()=>{
    // Toolbar do Safari colapsando na rolagem também dispara resize:
    // sem campo/painel, nada a sincronizar (vetor residual da tremida).
    if(!isEditableField(document.activeElement)&&!document.querySelector(".quick-log-panel")) return;
    syncKeyboardInset();
    if(isEditableField(document.activeElement)&&!isQuickInput(document.activeElement))
      scheduleFieldVisible(document.activeElement);
  });
  window.visualViewport.addEventListener("scroll",()=>{
    // Rolagem comum da página: nada a sincronizar (sem teclado/painel,
    // mexer no DOM aqui só fazia a barra de cima tremer).
    if(isEditableField(document.activeElement)||document.querySelector(".quick-log-panel"))
      syncKeyboardInset();
  },{passive:true});
window.addEventListener("resize",()=>{
  if(isEditableField(document.activeElement)||document.querySelector(".quick-log-panel"))
    syncKeyboardInset();
});
}
const MUTANT='<svg class="mutant" viewBox="0 0 120 110" aria-hidden="true" focusable="false"><path d="M28 38 L14 14 L40 26 Z" fill="#2f5bff"/><path d="M92 38 L106 14 L80 26 Z" fill="#2f5bff"/><rect x="24" y="30" width="72" height="62" rx="24" fill="#2f5bff"/><circle cx="44" cy="56" r="6" fill="#0b0e14"/><circle cx="76" cy="56" r="6" fill="#0b0e14"/><path d="M40 76 Q60 88 80 76 L74 76 L69 84 L63 76 L57 84 L51 76 L46 84 Z" fill="#0b0e14"/></svg>';
const TROPHY='<svg class="trophy" data-trophy viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4.6H4.7c0 2.7 1.1 4.2 2.9 4.8" fill="none" stroke="#d4af37" stroke-width="1.7" stroke-linecap="round"/><path d="M17 4.6h2.3c0 2.7-1.1 4.2-2.9 4.8" fill="none" stroke="#d4af37" stroke-width="1.7" stroke-linecap="round"/><path d="M7 3h10v5c0 2.8-2.2 5-5 5s-5-2.2-5-5V3z" fill="#d4af37"/><rect x="11" y="13" width="2" height="3.6" fill="#d4af37"/><rect x="7.6" y="16.6" width="8.8" height="1.9" rx="0.95" fill="#d4af37"/></svg>';
function confettiFrom(el){
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  if(REDUCED){try{el.animate([{transform:"scale(1)"},{transform:"scale(1.25)"},{transform:"scale(1)"}],{duration:10})}catch(e){} return;}
  const cv=document.createElement("canvas");cv.className="confetti-canvas";cv.width=innerWidth*devicePixelRatio;cv.height=innerHeight*devicePixelRatio;
  cv.style.width=innerWidth+"px";cv.style.height=innerHeight+"px";document.body.appendChild(cv);
  const ctx=cv.getContext("2d");ctx.scale(devicePixelRatio,devicePixelRatio);
  const colors=["#d4af37","#f2d06b","#2f5bff","#7494dd"];
  const parts=Array.from({length:42},(_,i)=>{const a=Math.random()*Math.PI*2,v=2.2+Math.random()*4.2;
    return{x:cx,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3.2,s:3+Math.random()*4,c:colors[i%4],rot:Math.random()*6.28,vr:(Math.random()-.5)*.3,star:i%3===0};});
  const t0=performance.now();
  (function frame(t){const k=(t-t0)/1100;ctx.clearRect(0,0,innerWidth,innerHeight);
    parts.forEach(pt=>{pt.x+=pt.vx;pt.y+=pt.vy;pt.vy+=.16;pt.vx*=.985;pt.rot+=pt.vr;
      ctx.save();ctx.translate(pt.x,pt.y);ctx.rotate(pt.rot);ctx.globalAlpha=Math.max(0,1-k);ctx.fillStyle=pt.c;
      if(pt.star){ctx.beginPath();for(let j=0;j<10;j++){const rr=j%2?pt.s*.45:pt.s,aa=j*Math.PI/5-Math.PI/2;ctx[j?"lineTo":"moveTo"](Math.cos(aa)*rr,Math.sin(aa)*rr);}ctx.closePath();ctx.fill();}
      else ctx.fillRect(-pt.s/2,-pt.s/3,pt.s,pt.s*.66);
      ctx.restore();});
    if(k<1)requestAnimationFrame(frame);else cv.remove();})(t0);
}
let trophySuppressClick=false;
document.addEventListener("pointerdown",e=>{
  const el=e.target.closest&&e.target.closest("[data-trophy]");if(!el)return;
  const x0=e.clientX,y0=e.clientY;let fired=false;
  const timer=setTimeout(()=>{fired=true;trophySuppressClick=true;confettiFrom(el);
    if(navigator.vibrate)try{navigator.vibrate(12)}catch(err){}
    setTimeout(()=>trophySuppressClick=false,600);},450);
  const cancel=ev=>{if(ev.type==="pointermove"&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<10)return;
    clearTimeout(timer);["pointerup","pointercancel","pointermove","scroll"].forEach(t=>removeEventListener(t,cancel,true));};
  ["pointerup","pointercancel","pointermove","scroll"].forEach(t=>addEventListener(t,cancel,true));
},{passive:true});
document.addEventListener("click",e=>{if(trophySuppressClick&&e.target.closest&&e.target.closest("[data-trophy]")){e.preventDefault();e.stopPropagation();}},true);
document.addEventListener("contextmenu",e=>{if(e.target.closest&&e.target.closest("[data-trophy]"))e.preventDefault();});

function countUp(el,target,dur=1600,fmt){
  if(!el) return;
  const format=fmt||(v=>String(Math.round(v)));
  if(REDUCED || !target){ el.textContent=format(target); return; }
  // NumberFlow vanilla (motion-tga.js): métrica inteira rola dígito a
  // dígito; volume formatado conta com a curva bezier da casa.
  if(!fmt && window.TGAMotion){ window.TGAMotion.rollNumber(el,target,{duration:dur}); return; }
  const ease=(window.TGAMotion&&window.TGAMotion.EASE.enter)||(p=>1-Math.pow(1-p,3));
  const t0=performance.now();
  (function frame(t){
    const p=Math.min(1,(t-t0)/dur);
    el.textContent=format(target*ease(p));
    if(p<1) requestAnimationFrame(frame); else el.textContent=format(target);
  })(t0);
}
// Troca de aba/tela: UM movimento só (CSS .view + cascata curta dos cartões).
// Sem View Transitions: o snapshot de tela inteira custava um frame inteiro
// no iPhone e, somado à cascata, virava o "segundo balanço"/mini travada.
function transitionTo(fn){ fn(); }
// Fim da página (Thiago, 2026-12-31): elemento no rodapé nunca passa
// de 1/3 da tela; se a página acabou e ele está visível, anima mesmo assim.
// Topo já visível anima na entrada, como sempre.
function atPageBottomVisible(el){
  const r=el.getBoundingClientRect(), doc=document.documentElement;
  const nearBottom=window.scrollY+window.innerHeight>=doc.scrollHeight-8;
  return nearBottom&&r.top<window.innerHeight&&r.bottom>0;
}
function bottomFallback(el,fn){
  const iv=setInterval(()=>{ if(!el.isConnected){clearInterval(iv);return;} if(atPageBottomVisible(el)){clearInterval(iv);fn();} },500);
  setTimeout(()=>clearInterval(iv),30000);
}
// WAAPI: cascata visível dos cartões/itens da tela que acabou de renderizar.
function animateIn(scope){
  if(REDUCED || !scope || !scope.querySelectorAll) return;
  // Reveal ao rolar (whileInView estilo Motion, Thiago 2026-12-29):
  // cartão/exercício abaixo da dobra entra subindo quando aparece,
  // em cascata curta. Acima da dobra mantém a cascata CSS de entrada.
  // Trava de segurança: só revela quem já está na tela; abaixo da dobra espera o scroll.
  if("IntersectionObserver" in window){
    const vh=window.innerHeight||800;
    const targets=[...scope.querySelectorAll(".view>.card,.ex,.pr,.onboard-card,.ex-item,.library-list button,.next-ex-list button,.history-item")]
      .filter(el=>el.getBoundingClientRect().top>vh*0.92);
    if(targets.length){
      try{
      targets.forEach(el=>el.classList.add("reveal"));
      const io=new IntersectionObserver(es=>{
        es.filter(en=>en.isIntersecting).forEach((en,i)=>{
          en.target.style.transitionDelay=Math.min(i*70,280)+"ms";
          en.target.classList.add("inview"); io.unobserve(en.target);
        });
      },{threshold:0,rootMargin:"0px 0px -33% 0px"});
      targets.forEach(el=>io.observe(el));
      targets.forEach(el=>bottomFallback(el,()=>el.classList.add("inview")));
      }catch(e){ targets.forEach(el=>el.classList.remove("reveal")); }
    }
  }
  // Cartões/itens: só a cascata CSS (420ms, delay teto 140ms). Nada de WAAPI
  // por cima nos mesmos elementos — era o segundo balanço.
  // gráfico se desenhando de verdade (SVG + WAAPI)
  scope.querySelectorAll(".chart-line").forEach(line=>{
    const draw=()=>{ try{
      line.style.strokeDasharray="1"; line.style.strokeDashoffset="1";
      line.animate([{strokeDashoffset:1},{strokeDashoffset:0}],
        {duration:900,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
    }catch(e){} };
    if("IntersectionObserver" in window){
      line.style.strokeDasharray="1"; line.style.strokeDashoffset="1";
      const io=new IntersectionObserver(es=>{es.forEach(en=>{if(en.isIntersecting){draw();io.disconnect()}})},{threshold:0,rootMargin:"0px 0px -33% 0px"});
      io.observe(line);
    } else draw();
  });
  // Pontos do gráfico e músculo: só quando aparecem na tela
  // (Thiago, 2026-12-31: animação em todo o site só ao aparecer).
  const whenVisible=(el,fn)=>{
    if(!("IntersectionObserver" in window)){ fn(); return; }
    let done=false; const run=()=>{ if(done) return; done=true; fn(); };
    const io=new IntersectionObserver(es=>es.forEach(en=>{ if(en.isIntersecting){ run(); io.disconnect(); } }),{threshold:0,rootMargin:"0px 0px -33% 0px"});
    io.observe(el); bottomFallback(el,run);
  };
  scope.querySelectorAll(".chart-dot").forEach((d,i)=>{
    whenVisible(d,()=>{ try{ d.animate([{opacity:0,transform:"scale(.6)"},{opacity:1,transform:"scale(1)"}],
      {duration:320,delay:240+Math.min(i*50,350),easing:"cubic-bezier(.32,.72,0,1)",fill:"backwards"}); }catch(e){} });
  });
  scope.querySelectorAll(".bm-primary").forEach(p=>{
    whenVisible(p,()=>{ try{ p.animate([{opacity:.15},{opacity:1}],{duration:500,delay:120,easing:"cubic-bezier(.4,0,.2,1)",fill:"backwards"}); }catch(e){} });
  });
}
let exercises=[], logs=[], workouts=[], user=null, tab="Resumo", calCursor=null, selectedDay=null, searchTerm="", nextExpanded=false;
let lastTabIndex=0;
let detailExercise=null, drawerOpen=false;
let aiConnection={userId:null,checked:false,active:0,name:""};
let aiConnectionSeq=0, aiConnectionAt=0;
let profile={display_name:"Seu nome", avatar_url:""};
let onboardingStep="choose", draftWorkouts=[], draftSource="", onboardingMessage="", manualLetter="A", libraryGroup="Peito", pdfBusy=false;
let replacingWorkout=false;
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
      ${safeUrl(profile.avatar_url)?`<img src="${esc(safeUrl(profile.avatar_url))}" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
      <span class="avatar-plus">☰</span>
    </button>
    <div class="profile-text">
      <button id="nameBtn" class="profile-name" type="button" title="Editar nome">${esc(profile.display_name||"Seu nome")}</button>
      <div class="sub">v3.0</div>
    </div>
    <input id="avatarInput" type="file" accept="image/*" hidden>`;
  $("#avatarBtn").addEventListener("click",openDrawer);
  $("#avatarInput").addEventListener("change",onAvatarChosen);
  $("#nameBtn").addEventListener("click",async()=>{
    const name=prompt("Como você quer aparecer no app?",profile.display_name||"");
    if(name===null) return;
    if(isBlockedName(name)){showBanner("Esse nome não pode ser usado aqui.");return}
    profile.display_name=clamp(name.trim(),80)||"Seu nome";
    await saveProfile(); checkNameEasterEgg(profile.display_name);
  });
}
function changePhoto(){ const i=$("#avatarInput"); if(i) i.click(); }
function aiDrawerState(){
  const connected=!!(user&&aiConnection.userId===user.id&&aiConnection.active>0);
  if(!connected) return {connected:false,label:"Conecte-se com seu Muse via WhatsApp",sub:""};
  const sub=aiConnection.active>1?aiConnection.active+" chaves ativas":("Chave ativa"+(aiConnection.name?" · "+aiConnection.name:""));
  return {connected:true,label:"Conectado",sub:sub+" · Muse via WhatsApp"};
}
function paintAiDrawerItem(){
  const btn=$("#drawerApiKeys"); if(!btn) return;
  const state=aiDrawerState();
  btn.classList.toggle("is-connected",state.connected);
  btn.setAttribute("aria-label",state.sub?state.label+". "+state.sub:state.label);
  const label=btn.querySelector(".drawer-label");
  if(label) label.innerHTML=esc(state.label)+(state.sub?"<small>"+esc(state.sub)+"</small>":"");
}
function setAiConnection(active,name){
  aiConnection={userId:user?user.id:null,checked:true,active:Math.max(0,Number(active)||0),name:name||""}; aiConnectionAt=Date.now();
  paintAiDrawerItem();
}
async function refreshAiConnection(force){
  const uid=user?user.id:null;
  if(!force&&uid&&aiConnection.userId===uid&&aiConnection.checked&&Date.now()-aiConnectionAt<30000)
    return aiConnection.active>0;
  const seq=++aiConnectionSeq;
  if(!sb||!uid){
    aiConnection={userId:null,checked:true,active:0,name:""};
    paintAiDrawerItem();
    return false;
  }
  try{
    const {data,error,count}=await sb.from("api_keys")
      .select("name,last_used_at,created_at",{count:"exact"})
      .eq("user_id",uid).is("revoked_at",null)
      .order("last_used_at",{ascending:false,nullsFirst:false})
      .order("created_at",{ascending:false}).limit(1);
    if(seq!==aiConnectionSeq||!user||user.id!==uid) return false;
    if(error) throw error;
    const active=Number.isFinite(count)?count:(data||[]).length;
    aiConnection={userId:uid,checked:true,active,name:(data&&data[0]&&data[0].name)||""}; aiConnectionAt=Date.now();
    paintAiDrawerItem();
    return active>0;
  }catch(e){
    // Sem confirmar no banco, não afirma conexão; preserva um estado já
    // confirmado desta mesma conta se a falha for só de rede.
    if(seq===aiConnectionSeq&&user&&user.id===uid&&aiConnection.userId!==uid){
      aiConnection={userId:uid,checked:false,active:0,name:""};
      paintAiDrawerItem();
    }
    return false;
  }
}
function openDrawer(){ drawerOpen=true; renderDrawer(); document.body.classList.add("drawer-open"); renderBottomNav(); refreshAiConnection();
  if(!REDUCED) document.querySelectorAll("#drawer .drawer-item,#drawer .drawer-profile").forEach((el,i)=>{
    try{ el.animate([{opacity:0,transform:"translateX(-12px)"},{opacity:1,transform:"none"}],
      {duration:320,delay:Math.min(50+i*30,230),easing:"cubic-bezier(.32,.72,0,1)",fill:"backwards"}); }catch(e){}
  });
}
function closeDrawer(){ drawerOpen=false; document.body.classList.remove("drawer-open"); const d=$("#drawer"),sc=$("#drawerScrim"); if(d)d.classList.remove("open"); if(sc)sc.classList.remove("open"); renderBottomNav(); }
function goTo(screen){ closeDrawer(); transitionTo(()=>{ tab=screen; detailExercise=null; searchTerm=""; render(); window.scrollTo({top:0}); }); }
function openExercise(name){ closeDrawer(); transitionTo(()=>{ detailExercise=name; render(); window.scrollTo({top:0}); }); }

// Barra inferior flutuante (aprovada por Thiago, 2026-12-28):
// Menu · Início · Treino · Calendário. Deslizar o dedo sobre ela acende
// o item sob o dedo (indicador segue o dedo, tipo WhatsApp) e soltar
// navega. Some com teclado/campo focado, modal/folha, drawer e registro
// de série abertos (CSS :has + classes) — nunca cobre campo nem botão.
let bottomNavSliding=false, bottomNavSuppressClickUntil=0;
function bottomNavActiveKey(){
  if(drawerOpen) return "menu";
  if(detailExercise) return "treino";
  if(tab==="Resumo") return "resumo";
  if(tab==="Treinos") return "treino";
  if(tab==="Calendario") return "calendario";
  if(workouts.some(w=>w.letter===tab)) return "treino";
  return "";
}
function renderBottomNav(){
  const nav=$("#bottomNav"); if(!nav) return;
  const active=bottomNavActiveKey();
  const items=[...nav.querySelectorAll("[data-bottom-nav]")];
  items.forEach(b=>{
    const on=b.dataset.bottomNav===active;
    b.classList.toggle("active",on);
    if(on) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current");
  });
  const idx=items.findIndex(b=>b.dataset.bottomNav===active);
  nav.classList.toggle("no-active",idx<0);
  if(!bottomNavSliding && idx>=0) bottomNavSpringTo(nav,idx);
}
// Motion (mola física, motion-tga.js): indicador assenta no item ativo
// com stiffness/damping, interrompível — deslizar o dedo cancela a mola
// e o dedo manda. Sem TGAMotion/reduced-motion: posição direta (CSS).
let bottomNavSpringCancel=null, bottomNavPos=1;
function bottomNavSpringTo(nav,idx){
  const current=parseFloat(nav.style.getPropertyValue("--nav-pos"));
  const from=Number.isFinite(current)?current:bottomNavPos;
  bottomNavPos=idx;
  if(bottomNavSpringCancel){ bottomNavSpringCancel(); bottomNavSpringCancel=null; }
  if(REDUCED || !window.TGAMotion || Math.abs(from-idx)<0.001){
    nav.classList.remove("nav-spring");
    nav.style.setProperty("--nav-pos",String(idx));
    return;
  }
  nav.classList.add("nav-spring");
  bottomNavSpringCancel=window.TGAMotion.springTo({
    from, to:idx, stiffness:330, damping:25,
    onUpdate:v=>nav.style.setProperty("--nav-pos",String(v)),
    onRest:()=>{ bottomNavSpringCancel=null; nav.classList.remove("nav-spring"); }
  });
}
function bottomNavGo(key){
  if(key==="menu"){ openDrawer(); return; }
  if(key==="resumo"){ goTo("Resumo"); return; }
  if(key==="calendario"){ goTo("Calendario"); return; }
  if(key==="treino"){ goTo(workouts.length?"Treinos":"Resumo"); }
}
function bindBottomNav(){
  const nav=$("#bottomNav"); if(!nav||nav.dataset.bound) return;
  nav.dataset.bound="1";
  const items=[...nav.querySelectorAll("[data-bottom-nav]")];
  const posFromX=x=>{
    const r=nav.getBoundingClientRect(), pad=8;
    const itemW=(r.width-pad*2)/items.length;
    return Math.max(0,Math.min(items.length-1,(x-r.left-pad)/itemW-.5));
  };
  const preview=x=>{
    const pos=posFromX(x), near=Math.round(pos);
    nav.style.setProperty("--nav-pos",String(pos));
    items.forEach((b,i)=>b.classList.toggle("preview",i===near));
    return items[near].dataset.bottomNav;
  };
  const clearPreview=()=>items.forEach(b=>b.classList.remove("preview"));
  let pointerId=null;
  nav.addEventListener("pointerdown",e=>{
    if(e.pointerType==="mouse"&&e.button!==0) return;
    pointerId=e.pointerId; bottomNavSliding=true;
    if(bottomNavSpringCancel){ bottomNavSpringCancel(); bottomNavSpringCancel=null; }
    nav.classList.remove("nav-spring");
    nav.classList.add("is-sliding");
    try{nav.setPointerCapture(e.pointerId)}catch(err){}
    preview(e.clientX);
  });
  nav.addEventListener("pointermove",e=>{
    if(!bottomNavSliding||e.pointerId!==pointerId) return;
    preview(e.clientX);
  });
  const finish=(e,activate)=>{
    if(e.pointerId!==pointerId) return;
    const key=activate?preview(e.clientX):null;
    pointerId=null; bottomNavSliding=false;
    nav.classList.remove("is-sliding"); clearPreview();
    if(key){ bottomNavSuppressClickUntil=Date.now()+450; bottomNavGo(key); }
    renderBottomNav();
  };
  nav.addEventListener("pointerup",e=>finish(e,true));
  nav.addEventListener("pointercancel",e=>finish(e,false));
  items.forEach(b=>b.addEventListener("click",()=>{
    if(Date.now()<bottomNavSuppressClickUntil) return; // já navegou no soltar
    bottomNavGo(b.dataset.bottomNav);
  }));
  renderBottomNav();
}

// ===== Bolinha/aba lateral de registro rápido (Thiago, 2026-12-28) =====
// Aba transparente na lateral; tocar/arrastar abre o painel do exercício
// atual (nome + série), com microfone (voz pt-BR) e campo de texto para a
// carga. Antes de gravar, confirmação: exercício · série · carga, ✓ ou ✕.
// Sem treino iniciado, o painel pede para iniciar o próximo sugerido ou
// outro. Não é o Muse: é registro direto no app, sem sair da tela.
let quickLogOpen=false, quickLogPending=null, quickLogOverride="", quickLogSig="", quickLogStatus="", quickLogPick="", quickLogText="";
let quickLogListening=false, quickLogSaving=false;
// Instância NOVA de reconhecimento a cada segurar (Thiago, 2026-12-28,
// print série 3 "Gravação cancelada"): reutilizar a mesma instância e
// abortar ao finalizar envenenava a sessão seguinte no Safari/iPhone —
// a 2ª/3ª série recebia erro "aborted". Se a sessão anterior ainda está
// encerrando, a próxima entra na fila e começa no onend dela (ou após
// 900ms, com instância nova; handlers velhos são ignorados por sessão).
let quickRecognition=null, quickRecognitionBusy=false, quickRecognitionQueued=null, quickRecognitionGen=0, quickRecognitionWatchdog=null;
let quickVoice=null; // segurar-para-falar: estado da gravação (Thiago, 2026-12-28)
// Transcrição no servidor (Groq Whisper via Edge Function tga-transcribe,
// pair43): segurar grava com MediaRecorder e soltar envia o áudio — que
// NÃO é guardado em lugar nenhum. Sem chave no servidor a função responde
// 503; a sondagem abaixo descobre isso ANTES de gravar (POST vazio nunca
// chama o Groq) e a bolinha segue na voz do navegador, sem gastar a fala
// da pessoa. Qualquer erro no caminho do servidor cai pro mesmo fallback
// na próxima segurada, sem quebrar o fluxo das séries seguintes.
let quickTranscribeState="unknown"; // unknown|ready|unavailable
let quickTranscribeProbeAt=0, quickTranscribeProbing=false, quickRecorderBlocked=false;
async function quickTranscribeToken(){
  if(!sb||!sb.auth) return "";
  try{ const {data}=await sb.auth.getSession(); return (data&&data.session&&data.session.access_token)||""; }
  catch(e){ return ""; }
}
function quickTranscribeProbe(){
  if(quickTranscribeProbing||quickRecorderBlocked||!configured||!sb) return;
  if(quickTranscribeState==="ready") return;
  const now=Date.now();
  if(now-quickTranscribeProbeAt<60000) return;
  quickTranscribeProbeAt=now; quickTranscribeProbing=true;
  (async()=>{
    const token=await quickTranscribeToken();
    if(!token){ quickTranscribeState="unavailable"; return; }
    const res=await fetch(CFG.SUPABASE_URL+"/functions/v1/tga-transcribe",{method:"POST",
      headers:{apikey:CFG.SUPABASE_ANON_KEY,Authorization:"Bearer "+token,"Content-Type":"audio/mp4"},
      body:new Blob([],{type:"audio/mp4"})});
    // 503 = sem GROQ_API_KEY no servidor; 400 = ligada (áudio vazio da sondagem)
    quickTranscribeState=res.status===400?"ready":"unavailable";
  })().catch(()=>{ quickTranscribeState="unknown"; quickTranscribeProbeAt=0; })
    .finally(()=>{ quickTranscribeProbing=false; });
}
function quickRecorderMime(){
  if(typeof MediaRecorder==="undefined") return null;
  // iOS/Safari grava audio/mp4; Chrome/Android, webm/opus.
  for(const m of ["audio/mp4","audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus"]){
    try{ if(MediaRecorder.isTypeSupported(m)) return m; }catch(e){}
  }
  return ""; // construtor sem mimeType decide o formato
}
function quickCanRecordServer(){
  return quickTranscribeState==="ready"&&!quickRecorderBlocked&&
    typeof MediaRecorder!=="undefined"&&!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
}
function quickRecorderStopTracks(v){
  if(v&&v.stream){ try{ v.stream.getTracks().forEach(t=>t.stop()); }catch(e){} v.stream=null; }
}
const QUICK_NUM_WORDS={zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100,duzentos:200,trezentos:300,quatrocentos:400,quinhentos:500};
function quickNormText(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9.,x\s]/g," ").replace(/\s+/g," ").trim();}
function quickWordNumber(tokens){
  let total=0, seen=false;
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i];
    if(t==="e") continue;
    if(t==="meio"||t==="meia"){ if(seen) total+=0.5; continue; }
    if(t in QUICK_NUM_WORDS){ total+=QUICK_NUM_WORDS[t]; seen=true; continue; }
    if(seen) break;
  }
  return seen?total:null;
}
// Entende "42,5", "42,5x10", "quarenta e dois e meio", "vinte quilos",
// "50 quilos 10 repetições", "doze virgula cinco". Devolve {load,reps} ou null.
function parseQuickLoad(raw){
  let s=quickNormText(raw); if(!s) return null;
  let reps="";
  const repsDigit=s.match(/(\d{1,3})\s*(?:repeticoes|reps|rep)\b/);
  if(repsDigit){ reps=repsDigit[1]; s=s.replace(repsDigit[0]," ").trim(); }
  else{
    const tokens=s.split(" "), ri=tokens.findIndex(t=>["repeticoes","reps","rep"].includes(t));
    if(ri>0){
      // só palavras de número coladas no "repetições" (não a carga antes)
      let k=0;
      while(ri-k-1>=0&&(tokens[ri-k-1] in QUICK_NUM_WORDS||tokens[ri-k-1]==="e")) k++;
      const v=k?quickWordNumber(tokens.slice(ri-k,ri)):null;
      if(v!==null&&v>0&&v<=999){ reps=String(Math.round(v)); tokens.splice(ri-k,k+1); s=tokens.join(" "); }
    }
  }
  const xMatch=s.match(/(\d+(?:[.,]\d{1,2})?)\s*x\s*(\d{1,3})\b/);
  if(xMatch) return {load:Number(xMatch[1].replace(",",".")),reps:reps||xMatch[2]};
  const virgula=s.match(/(\d+)\s*virgula\s*(\d{1,2})\b/);
  if(virgula) return {load:Number(virgula[1]+"."+virgula[2]),reps};
  if(s.includes(" virgula ")){
    const [left,right]=s.split(" virgula ");
    const whole=/^\d+$/.test(left.trim())?Number(left):quickWordNumber(left.split(" "));
    const fracTokens=right.split(" ").filter(t=>t in QUICK_NUM_WORDS||/^\d$/.test(t));
    if(whole!==null&&fracTokens.length){
      const frac=fracTokens.map(t=>/^\d$/.test(t)?t:String(QUICK_NUM_WORDS[t])).join("").slice(0,2);
      return {load:Number(whole+"."+frac),reps};
    }
  }
  const digit=s.match(/\d+(?:[.,]\d{1,2})?/);
  if(digit){
    let load=Number(digit[0].replace(",","."));
    if(/\be meio\b|\be meia\b/.test(s.slice(s.indexOf(digit[0])+digit[0].length))) load+=0.5;
    return {load,reps};
  }
  const tokens=s.split(" ").filter(t=>!["quilos","quilo","kg","carga","registra","registrar","serie"].includes(t));
  const wordLoad=quickWordNumber(tokens);
  if(wordLoad!==null&&wordLoad>0) return {load:wordLoad,reps};
  return null;
}

// Bolinha registra técnica (Thiago, 2026-12-29, pair49): exercício com
// drop/strip/rest pause prescrito NÃO termina nas séries numeradas.
// A sequência da bolinha é: séries prescritas -> Drop 1, Drop 2... /
// Strip 1... / Rest pause 1... conforme sets_reps (fonte precisa) ou
// technique (quando sets_reps não traz a técnica). Rótulo começa com a
// palavra ("Drop 1") para não poluir contagem de séries/PR/calendário.
function quickTechniqueSteps(ex){
  const fromText=txt=>{
    // Token a token: em "1x6-10 + strip set" o 10 é rep, não 10 strips;
    // contagem só vale como "+ 2 drop" ou "2 drops" solto.
    const t=String(txt||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/rest[-\s]*pause/g,"restpause").replace(/(drop|strip)\s*set/g,"$1")
      .replace(/[^a-z0-9+]/g," ").replace(/\s+/g," ").trim();
    const tokens=t?t.split(" "):[], steps=[];
    tokens.forEach((tok,i)=>{
      const glued=tok.match(/^\+?(\d)(drop|strip|restpause)s?$/); // "+2drop"
      const kind=glued?(glued[2]==="restpause"?"rest":glued[2])
        :tok==="restpause"||tok==="restpauses"?"rest"
        :tok==="drop"||tok==="drops"?"drop":tok==="strip"||tok==="strips"?"strip":null;
      if(!kind) return;
      const prev=tokens[i-1]||"", before=tokens[i-2]||"";
      if(prev==="sem"||prev==="nao"||before==="sem"||before==="nao") return; // "sem drop" não prescreve
      let n=glued?Number(glued[1]):1;
      // "série 4 drop" = drop na série 4, não 4 drops: contagem só
      // depois de "+", no início, após e/com/mais ou após "3x10".
      const wordCount={dois:2,duas:2,tres:3,quatro:4}[prev];
      if(wordCount&&(before==="+"||before===""||["e","com","mais"].includes(before))) n=wordCount;
      else if(/^\d{1,2}$/.test(prev)&&(before==="+"||before===""||["e","com","mais"].includes(before)||/^\d+x\d+$/.test(before))) n=Number(prev);
      if(n===0) return; // "+ 0 drop" não inventa técnica
      n=Math.min(6,n);
      for(let k=0;k<n;k++) steps.push(kind);
    });
    return steps;
  };
  const inSets=fromText(ex&&ex.sets_reps), inTech=fromText(ex&&ex.technique);
  if(!inSets.length) return inTech;
  // sets_reps manda na contagem; técnica que só está no campo
  // technique (ex.: rest pause) entra no fim, sem duplicar as demais.
  const present=new Set(inSets), extra=inTech.filter(k=>!present.has(k));
  return inSets.concat(extra);
}
function quickStepLabel(kind,index){
  return kind==="drop"?"Drop "+index:kind==="strip"?"Strip "+index:"Rest pause "+index;
}
function quickDoneTechniqueKeys(ex){
  const keys=new Set();
  logs.filter(l=>l.date===todayISO()&&logMatchesExercise(l,ex)).forEach(l=>{
    const raw=quickNormText(l.set_label);
    const m=raw.match(/(drop|strip|rest\s*pause|restpause)(?:\s*(\d+))?/);
    if(m) keys.add((m[1].startsWith("rest")?"rest":m[1])+(m[2]?Number(m[2]):1));
  });
  return keys;
}
// Passos que faltam hoje, na ordem: séries prescritas que faltam e
// depois cada drop/strip/rest pause prescrito que ainda não foi feito.
function quickRemainingSteps(ex){
  const prescribed=prescribedSets(ex), done=doneSetNumbers(ex), steps=[];
  if(prescribed){ for(let n=1;n<=prescribed;n++) if(!done.has(n)) steps.push({kind:"set",index:n,label:String(n),display:"Série "+n}); }
  else if(!done.size) steps.push({kind:"set",index:1,label:"1",display:"Série 1"});
  const doneTech=quickDoneTechniqueKeys(ex), counters={};
  quickTechniqueSteps(ex).forEach(kind=>{
    counters[kind]=(counters[kind]||0)+1;
    if(!doneTech.has(kind+counters[kind]))
      steps.push({kind,index:counters[kind],label:quickStepLabel(kind,counters[kind]),display:quickStepLabel(kind,counters[kind])});
  });
  return steps;
}
function quickExerciseDone(ex){ return quickRemainingSteps(ex).length===0; }
// Fala/texto composto: "70 drop 40 drop 20", "30 rest pause 30",
// "drop 40" (já no passo do drop) ou carga simples "42,5".
// Devolve [{kind,load,reps}] na ordem falada, ou null se incompleto.
function parseQuickEntries(raw){
  const s=quickNormText(raw); if(!s) return null;
  const kw=/\b(drop|strip|rest\s*pause|restpause)(?:\s*set)?s?\b/g;
  const marks=[]; let m;
  while((m=kw.exec(s))) marks.push({kind:m[1].startsWith("rest")?"rest":m[1],start:m.index,end:m.index+m[0].length});
  if(!marks.length){
    const one=parseQuickLoad(raw);
    return one?[{kind:"set",load:one.load,reps:one.reps}]:null;
  }
  if(marks.length>6) return null;
  const entries=[];
  const head=s.slice(0,marks[0].start).trim();
  if(head){
    const one=parseQuickLoad(head);
    if(!one) return null;
    entries.push({kind:"set",load:one.load,reps:one.reps});
  }
  for(let i=0;i<marks.length;i++){
    const seg=s.slice(marks[i].end,i+1<marks.length?marks[i+1].start:s.length).trim();
    const one=seg?parseQuickLoad(seg):null;
    if(!one) return null; // técnica falada sem carga: não inventa
    entries.push({kind:marks[i].kind,load:one.load,reps:one.reps});
  }
  return entries.length?entries:null;
}
// Casa cada carga falada com o passo certo que falta (série/drop/
// strip/rest), sem duplicar rótulo já feito hoje. Técnica falada além
// do prescrito vira o próximo número (Drop 3), nunca repete o mesmo.
function quickAssignEntries(ex,parsed){
  if(!parsed||!parsed.length) return null;
  const remaining=quickRemainingSteps(ex);
  const prescribedCount={}, doneKeys=quickDoneTechniqueKeys(ex), used=new Set();
  quickTechniqueSteps(ex).forEach(k=>{prescribedCount[k]=(prescribedCount[k]||0)+1;});
  const entries=[];
  for(const p of parsed){
    if(!(p.load>0&&p.load<=2000)) return null;
    let label, display;
    if(parsed.length===1&&p.kind==="set"&&remaining.length){
      label=remaining[0].label; display=remaining[0].display; // carga simples cai no passo atual (pode ser Drop 1)
    }else{
      const at=remaining.findIndex(st=>st.kind===p.kind&&!used.has(st.label));
      if(at>=0){ label=remaining[at].label; display=remaining[at].display; }
      else if(p.kind==="set"){ const n=nextSetNumber(ex); label=String(n); display="Série "+n; }
      else{
        let n=(prescribedCount[p.kind]||0)+1;
        while(doneKeys.has(p.kind+n)||used.has(quickStepLabel(p.kind,n))) n++;
        label=display=quickStepLabel(p.kind,n);
      }
    }
    if(used.has(label)) return null;
    used.add(label);
    // label é o que grava ("3", "Drop 1"); display é só exibição.
    entries.push({label,display,load:p.load,reps:p.reps||""});
  }
  return entries;
}
function quickMakePending(ctx,raw){
  const parsed=parseQuickEntries(raw);
  const entries=parsed?quickAssignEntries(ctx.ex,parsed):null;
  if(!entries) return null;
  return {exName:ctx.ex.name,entries,load:entries[0].load,reps:entries[0].reps,
    setNumber:ctx.setNumber,transcript:raw};
}
function quickStartedLetter(){
  try{
    const v=JSON.parse(localStorage.getItem("tga-quick-started")||"null");
    if(v&&v.date===todayISO()&&workouts.some(w=>w.letter===v.letter)) return v.letter;
  }catch(e){}
  const today=logs.filter(l=>l.date===todayISO());
  return today.length?today[today.length-1].workout:"";
}
function quickIsStarted(letter){
  return !!letter&&(quickStartedLetter()===letter||logs.some(l=>l.date===todayISO()&&l.workout===letter));
}
function quickLogContext(){
  if(!workouts.length||!exercises.length||replacingWorkout) return null;
  const detail=detailExercise?exercises.find(e=>e.name===detailExercise):null;
  const pageLetter=detail?detail.workout:(workouts.some(w=>w.letter===tab)?tab:"");
  if(!pageLetter&&tab!=="Resumo"&&tab!=="Treinos") return null;
  // Fluxo do Thiago (2026-12-28): sempre iniciar o treino primeiro.
  // Mini-abas escolhem o treino; só depois da iniciação aparece o
  // exercício (com setinhas vai/volta). Treino já iniciado hoje abre
  // direto no exercício, mas as mini-abas ficam para trocar/iniciar outro.
  const suggested=nextWorkout().letter;
  const letter=(quickLogPick&&workouts.some(w=>w.letter===quickLogPick))?quickLogPick
    :(pageLetter||quickStartedLetter()||suggested);
  if(quickIsStarted(letter)){
    const ctx=quickExerciseContext(letter,letter===pageLetter?detail:null);
    ctx.suggested=suggested; return ctx;
  }
  return {mode:"start",letter,suggested};
}
function quickMiniTabs(ctx){
  return `<div class="quick-mini-tabs" role="tablist" aria-label="Escolher treino">${workouts.map(w=>{
    const active=w.letter===ctx.letter, started=quickIsStarted(w.letter), sug=w.letter===ctx.suggested;
    return `<button class="quick-mini-tab${active?" active":""}" data-quick-pick="${esc(w.letter)}" type="button" role="tab" aria-selected="${active}" aria-label="Treino ${esc(w.letter)}${sug?", próximo sugerido":""}${started?", iniciado":""}">${esc(w.letter)}${sug?'<span class="quick-mini-dot" aria-hidden="true"></span>':""}</button>`;
  }).join("")}</div>`;
}
function quickExerciseContext(letter,detail){
  const list=exercises.filter(e=>e.workout===letter).sort((a,b)=>(a.position||0)-(b.position||0));
  if(!list.length) return {mode:"start",letter:"",suggested:nextWorkout().letter};
  const override=list.find(e=>e.name===quickLogOverride);
  const ex=override||(detail&&!quickExerciseDone(detail)?detail:null)
    ||list.find(e=>!quickExerciseDone(e))||list[list.length-1];
  const prescribed=prescribedSets(ex), setNumber=nextSetNumber(ex);
  const remaining=quickRemainingSteps(ex);
  const step=remaining[0]||{kind:"set",index:setNumber,label:String(setNumber),display:"Série "+setNumber,extra:true};
  const techTotal=quickTechniqueSteps(ex).filter(k=>k===step.kind).length;
  const stepLabel=step.kind==="set"
    ?"Série "+step.index+(prescribed?" de "+prescribed:"")+(step.extra?" (extra)":"")
    :step.display+(techTotal>1?" de "+techTotal:"");
  return {mode:"exercise",letter,list,ex,setNumber,prescribed,step,stepLabel,
    complete:list.every(e=>quickExerciseDone(e))};
}
// Bolinha arrastável na vertical (Thiago, 2026-12-28): fica onde soltar,
// posição guardada no aparelho. Topo em fração da altura da tela.
function quickClampTop(ratio){
  const r=Number(ratio);
  return Number.isFinite(r)?Math.min(0.82,Math.max(0.16,r)):0.44;
}
function quickLogTopRatio(){
  try{ return quickClampTop(parseFloat(localStorage.getItem("tga-quick-top"))); }
  catch(e){ return 0.44; }
}
function applyQuickTop(root,ratio){
  root.style.setProperty("--quick-top",(quickClampTop(ratio)*100)+"%");
}
// Bolinha no topo (Thiago, 2026-12-28 23:56): painel centrado na
// bolinha passava do limite da tela e o X ficava tampado, sem fechar.
// Painel é preso à área visível: topo entre 12px e fundo-12px, com
// rolagem interna se for mais alto que a tela; X sempre alcançável.
function clampQuickPanel(){
  const panel=document.querySelector(".quick-log-panel"); if(!panel) return;
  if(document.body.classList.contains("quick-typing")||document.body.classList.contains("kb-open")){
    panel.style.top=""; positionQuickVoicePop(); return; // teclado ancora no fundo do vv
  }
  const vv=syncVisualViewport();
  const margin=12, safeTop=parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--safe-top"))||0, h=panel.offsetHeight||0;
  const center=vv.top+quickLogTopRatio()*vv.height;
  const minTop=vv.top+margin+safeTop, maxTop=Math.max(minTop,vv.top+vv.height-h-margin);
  const top=Math.min(maxTop,Math.max(minTop,center-h/2));
  panel.style.top=Math.round(top)+"px";
  positionQuickVoicePop();
}
// Popup de voz FORA do painel rolável (overflow clipava o absoluto):
// fixed, preso à área visível, acima se couber, senão abaixo/clampado.
function positionQuickVoicePop(){
  const pop=document.querySelector("#quickVoicePop"), panel=document.querySelector(".quick-log-panel");
  if(!pop||!panel||pop.hidden) return;
  const vv=syncVisualViewport(), pr=panel.getBoundingClientRect(), ph=pop.offsetHeight||96;
  const above=pr.top-12-ph, below=pr.bottom+12;
  const top=above>=vv.top+12?above:(below+ph<=vv.top+vv.height-12?below:Math.max(vv.top+12,vv.top+vv.height-ph-12));
  pop.style.top=Math.round(top)+"px";
}
function quickMicSVG(){
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>`;
}
function paintQuickLog(force){
  const root=$("#quickLog"); if(!root) return;
  const ctx=quickLogContext();
  root.hidden=!ctx;
  if(!ctx){ quickLogSig=""; return; }
  if(quickLogOpen&&ctx.mode==="exercise") quickTranscribeProbe();
  const sig=[ctx.mode,ctx.letter,ctx.suggested||"",ctx.ex?ctx.ex.name:"",ctx.stepLabel||ctx.setNumber||"",
    quickLogPending?(quickLogPending.entries||[]).map(e=>e.label+":"+e.load+"/"+e.reps).join(","):"",quickLogOpen?"open":"closed",
].join("|");
  if(!force&&sig===quickLogSig) return;
  quickLogSig=sig;
  applyQuickTop(root,quickLogTopRatio());
  root.classList.toggle("open",quickLogOpen);
  const tabBtn=`<button class="quick-log-tab" id="quickLogTab" type="button" aria-expanded="${quickLogOpen}" aria-label="${quickLogOpen?"Fechar registro rápido":"Abrir registro rápido de carga"}">${quickMicSVG()}<span aria-hidden="true">‹</span></button>`;
  if(!quickLogOpen){ root.innerHTML=tabBtn; bindQuickLog(root,ctx); return; }
  let body="";
  if(ctx.mode==="start"){
    const isSug=ctx.letter===ctx.suggested;
    body=`<div class="quick-log-head"><div><div class="quick-log-kicker">Registro rápido</div>
      <b class="quick-log-title">Iniciar treino</b></div>
      <button class="quick-log-x" id="quickLogClose" type="button" aria-label="Fechar">×</button></div>
      ${quickMiniTabs(ctx)}
      <p class="quick-log-sub">Escolha o treino nas mini-abas e inicie. Depois aparecem os exercícios.${isSug?" Este é o próximo sugerido.":""}</p>
      <button class="primary quick-log-start" data-quick-start="${esc(ctx.letter)}" type="button">Iniciar Treino ${esc(ctx.letter)}${isSug?" · próximo sugerido":""}</button>`;
  }else if(quickLogPending){
    const p=quickLogPending;
    body=`<div class="quick-log-head"><div><div class="quick-log-kicker">Confirmar registro</div>
      <b class="quick-log-title">${esc(p.exName)}</b></div>
      <button class="quick-log-x" id="quickLogClose" type="button" aria-label="Fechar">×</button></div>
      ${p.transcript?`<p class="quick-log-heard">Ouvi: “${esc(p.transcript)}”</p>`:""}
      ${(p.entries||[{label:"Série "+p.setNumber,load:p.load,reps:p.reps}]).map(e=>`<div class="quick-log-confirm"><span>${esc(e.display||e.label)}</span>
      <b>${esc(fmtKg(e.load))}</b><span>${e.reps?esc(e.reps)+" reps":"reps do plano"}</span></div>`).join("")}
      <div class="quick-log-actions">
        <button class="quick-log-no" id="quickLogNo" type="button" aria-label="Declinar e falar de novo">✕</button>
        <button class="quick-log-yes" id="quickLogYes" type="button" aria-label="Confirmar registro">✓</button>
      </div>`;
  }else{
    const ex=ctx.ex;
    const exIndex=ctx.list.findIndex(e=>e.name===ex.name);
    body=`<div class="quick-log-head"><div><div class="quick-log-kicker">Treino ${esc(ctx.letter)} · exercício ${exIndex+1} de ${ctx.list.length}</div></div>
      <button class="quick-log-x" id="quickLogClose" type="button" aria-label="Fechar">×</button></div>
      ${quickMiniTabs(ctx)}
      <div class="quick-ex-nav">
        <button class="quick-ex-arrow" id="quickLogPrev" type="button" aria-label="Exercício anterior" ${ctx.list.length<2?"disabled":""}>‹</button>
        <div class="quick-ex-mid"><b class="quick-log-title">${esc(ex.name)}</b>
        <div class="quick-log-sub">${esc(ctx.stepLabel||("Série "+ctx.setNumber))}${ctx.complete?" · completo":""} · ${esc(ex.sets_reps||"")}${ex.technique?" · "+esc(ex.technique):""}${lastLoadFor(ex)?" · última "+esc(fmtKg(lastLoadFor(ex))):""}</div></div>
        <button class="quick-ex-arrow" id="quickLogNext" type="button" aria-label="Próximo exercício" ${ctx.list.length<2?"disabled":""}>›</button>
      </div>
      <div class="quick-log-form">
        <button class="quick-log-mic" id="quickLogMic" type="button" aria-label="Segure para falar a carga, solte para confirmar" aria-pressed="false">${quickMicSVG()}</button>
        <input class="quick-log-recognized${quickLogText?" has-text":""}" id="quickLogInput" type="text" inputmode="text" enterkeyhint="done" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="${esc(quickLogText)}" placeholder="${ctx.step&&ctx.step.kind!=="set"?"Carga do "+esc(ctx.step.display):"Fale ou digite a carga"}" aria-label="Carga: fale segurando o microfone ou digite e toque OK">
        <button class="quick-log-ok" id="quickLogOk" type="button" aria-label="Usar carga digitada">OK</button>
      </div>
      <p class="quick-log-status" id="quickLogStatus" aria-live="polite">${esc(quickLogStatus||"Segure o microfone e fale, ou toque no campo, digite a carga e toque OK.")}</p>`;
  }
  const voicePop=(ctx.mode==="exercise"&&!quickLogPending)?`<div class="quick-voice-pop" id="quickVoicePop" hidden role="status" aria-label="Gravando áudio">
        <span class="quick-voice-dot" id="quickVoiceDot" aria-hidden="true"></span>
        <span class="quick-voice-wave" id="quickVoiceWave" aria-hidden="true">${"<i></i>".repeat(24)}</span>
        <span class="quick-voice-time" id="quickVoiceTime">0:00</span>
        <p class="quick-voice-text" id="quickVoiceText">Ouvindo… solte para confirmar</p>
      </div>`:"";
  root.innerHTML=tabBtn+`<section class="quick-log-panel" aria-label="Registro rápido de carga">${body}</section>`+voicePop;
  clampQuickPanel();
  bindQuickLog(root,ctx);
}
function quickSetStatus(msg){
  quickLogStatus=msg||"";
  const el=$("#quickLogStatus"); if(el) el.textContent=quickLogStatus;
  clampQuickPanel(); // status longo cresce o painel: re-prende
}
function quickVoiceCleanup(){
  if(!quickVoice) return;
  clearInterval(quickVoice.tick); clearInterval(quickVoice.waveTick); clearTimeout(quickVoice.finishTimer);
  clearTimeout(quickVoice.restartTimer); clearTimeout(quickVoice.queueTimer);
  quickRecorderStopTracks(quickVoice);
  quickVoice=null; quickLogListening=false;
  const pop=$("#quickVoicePop"); if(pop) pop.hidden=true;
  const mic=$("#quickLogMic"); if(mic){ mic.classList.remove("listening"); mic.setAttribute("aria-pressed","false"); }
}
function quickRecognitionDiscard(rec){
  // Novo input de verdade: desliga TODOS os handlers da sessão velha e
  // solta a referência. No iPhone, sessão anterior ainda "encerrando"
  // (onend que nunca vem) deixava busy=true e a 2ª emissão nascia via
  // timer, fora do gesto do dedo — o Safari abre o mic mas não devolve
  // texto. Descartar aqui permite start() síncrono no pointerdown.
  if(!rec) return;
  rec.onaudiostart=rec.onspeechstart=rec.onspeechend=rec.onresult=rec.onerror=rec.onend=null;
  if(quickRecognition===rec){ quickRecognition=null; quickRecognitionBusy=false; }
}
function quickStopVoice(){
  // Cancelamento explícito (fechar/declinar/salvar): único lugar com
  // abort(). A instância é descartada; nunca reutilizada na próxima série.
  quickRecognitionQueued=null;
  if(quickVoice){ quickVoice.userCancelled=true;
    if(quickVoice.recorder){ quickVoice.recorder.onstop=null;
      try{ if(quickVoice.recorder.state!=="inactive") quickVoice.recorder.stop(); }catch(e){} }
    quickRecorderStopTracks(quickVoice); }
  if(quickRecognition&&quickRecognitionBusy){ const old=quickRecognition; try{old.abort()}catch(e){} quickRecognitionDiscard(old); }
  quickVoiceCleanup();
}
function quickVoiceErrorMessage(code,audioStarted){
  if(code==="not-allowed"||code==="service-not-allowed")
    return "Microfone sem permissão para reconhecer voz. No iPhone: Ajustes > Safari > Microfone (Permitir) e Ajustes > Geral > Teclado > Ativar Ditado. Segure e fale de novo.";
  if(code==="audio-capture") return "O iPhone não entregou o áudio do microfone. Feche outros apps que usam o microfone e tente de novo, ou fale de novo.";
  if(code==="network") return "Reconhecimento de voz sem rede agora. Tente de novo ou fale de novo.";
  if(code==="no-speech"||code==="aborted") return "Não ouvi nada dessa vez. Segure o microfone, fale a carga perto do aparelho e só então solte.";
  if(audioStarted) return "O microfone abriu, mas o iPhone não devolveu texto (limite do reconhecimento no app da tela principal). Confira Ajustes > Geral > Teclado > Ativar Ditado, tente pelo Safari, ou fale de novo.";
  return "Não consegui ouvir agora. Segure o microfone para tentar de novo ou fale de novo.";
}
function quickVoiceFinalize(){
  const v=quickVoice; if(!v||v.done) return; v.done=true;
  const transcript=(v.transcript||"").trim(), ctx=v.ctx, code=v.error, audioStarted=v.audioStarted;
  // SEM abort() aqui: abortar a sessão que acabou de entregar o texto
  // fazia a próxima série nascer "cancelada" no iPhone. Só stop() se
  // ainda estiver aberta; a instância é descartada de qualquer jeito.
  if(v.rec&&!v.ended){ try{v.rec.stop()}catch(e){} }
  // Watchdog: se o onend da sessão velha não vier em 1s (iPhone às
  // vezes não entrega), descarta à força — a próxima emissão nunca
  // herda busy/handlers desta.
  const oldRec=v.rec; clearTimeout(quickRecognitionWatchdog);
  if(oldRec) quickRecognitionWatchdog=setTimeout(()=>quickRecognitionDiscard(oldRec),1000);
  quickVoiceCleanup();
  if(transcript) quickLogText=transcript; // ditado volta editável p/ corrigir
  const pending=transcript?quickMakePending(ctx,transcript):null;
  if(pending){
    quickLogPending=pending;
    quickLogStatus=""; paintQuickLog(true);
  }else if(transcript){
    paintQuickLog(true);
    quickSetStatus("Não entendi a carga em “"+transcript+"”. Corrija no campo e toque OK, ou fale de novo.");
  }else if(v.serverFailed){
    // Fallback honesto: nada foi registrado; próxima segurada usa a voz
    // do navegador (fluxo das séries seguintes intacto).
    paintQuickLog(true);
    quickSetStatus("Transcrição no servidor indisponível agora. Segure o microfone de novo — vou usar a voz do navegador.");
  }else{
    paintQuickLog(true);
    quickSetStatus(quickVoiceErrorMessage(code,audioStarted));
  }
}
function quickVoiceRelease(){
  const v=quickVoice; if(!v||v.released) return; v.released=true;
  const text=$("#quickVoiceText"); if(text) text.textContent="Entendendo…";
  if(v.mode==="server"){
    if(!v.started){ // soltou enquanto o microfone ainda abria/permissão
      v.finishTimer=setTimeout(()=>{ if(quickVoice===v&&!v.done){ v.error=v.error||"no-speech"; quickVoiceFinalize(); } },4000);
      return;
    }
    if(v.recorder&&v.recorder.state!=="inactive"){
      v.recorder.onstop=()=>quickTranscribeSend(v);
      try{ v.recorder.stop(); }catch(e){ quickTranscribeSend(v); }
      v.finishTimer=setTimeout(()=>{ if(quickVoice===v&&!v.done){ v.serverFailed=true; quickVoiceFinalize(); } },20000);
    }else quickTranscribeSend(v);
    return;
  }
  if(!v.started){ // soltou antes de a sessão anterior liberar
    if(quickRecognitionQueued===v) quickRecognitionQueued=null;
    v.error=v.error||"no-speech"; v.finishTimer=setTimeout(quickVoiceFinalize,50); return;
  }
  if(v.rec&&!v.ended){ try{v.rec.stop()}catch(e){} }
  // iPhone às vezes entrega o texto final depois do stop; espera um pouco
  v.finishTimer=setTimeout(quickVoiceFinalize,1600);
}
async function quickRecorderStart(v){
  let stream;
  try{ stream=await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch(e){
    // Sem permissão/sem microfone: servidor fora nesta sessão e a
    // próxima segurada cai pra voz do navegador (fallback).
    quickRecorderBlocked=true;
    if(quickVoice===v&&!v.done){ v.serverFailed=true; quickVoiceFinalize(); }
    return;
  }
  if(quickVoice!==v||v.done||v.userCancelled){ try{ stream.getTracks().forEach(t=>t.stop()); }catch(e){} return; }
  v.stream=stream;
  if(v.released){ // soltou antes de o microfone abrir: não grava o silêncio
    clearTimeout(v.finishTimer); v.error="no-speech"; quickVoiceFinalize(); return;
  }
  try{
    const mime=quickRecorderMime();
    const rec=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
    v.recorder=rec; v.mime=rec.mimeType||mime||"audio/mp4"; v.chunks=[];
    rec.ondataavailable=ev=>{ if(ev.data&&ev.data.size) v.chunks.push(ev.data); };
    rec.onerror=()=>{ if(quickVoice===v&&!v.done&&v.released){ v.serverFailed=true; quickRecorderStopTracks(v); quickVoiceFinalize(); } };
    rec.start();
    v.started=true; v.audioStarted=true; v.speaking=true;
    const d=$("#quickVoiceDot"); if(d) d.classList.add("live");
  }catch(e){
    quickRecorderBlocked=true;
    if(quickVoice===v&&!v.done){ v.serverFailed=true; quickVoiceFinalize(); }
  }
}
async function quickTranscribeSend(v){
  if(v.done) return;
  clearTimeout(v.finishTimer);
  quickRecorderStopTracks(v); // microfone desliga já; áudio não fica guardado
  let blob=new Blob(v.chunks||[],{type:v.mime||"audio/mp4"});
  v.chunks=[];
  if(!blob.size){ blob=null; v.error="no-speech"; if(quickVoice===v&&!v.done) quickVoiceFinalize(); return; }
  try{
    const token=await quickTranscribeToken();
    if(!token) throw new Error("no-session");
    const ctrl=typeof AbortController!=="undefined"?new AbortController():null;
    const killer=ctrl?setTimeout(()=>ctrl.abort(),15000):null;
    let res;
    try{
      res=await fetch(CFG.SUPABASE_URL+"/functions/v1/tga-transcribe",{method:"POST",
        headers:{apikey:CFG.SUPABASE_ANON_KEY,Authorization:"Bearer "+token,
          "Content-Type":v.mime||"audio/mp4",
          "x-tga-exercise":encodeURIComponent((v.ctx&&v.ctx.ex&&v.ctx.ex.name)||"")},
        body:blob,signal:ctrl?ctrl.signal:undefined});
    }finally{ if(killer) clearTimeout(killer); }
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data||data.status!=="ok") throw new Error("upstream "+res.status);
    v.transcript=String(data.text||"").trim();
    if(!v.transcript) v.error="no-speech";
  }catch(e){
    // 503/erro/rede/sem sessão: fallback pra voz do navegador na próxima
    // segurada; a sondagem revalida o servidor depois de 1 min.
    quickTranscribeState="unavailable"; quickTranscribeProbeAt=Date.now();
    v.serverFailed=true;
  }finally{ blob=null; v.chunks=[]; }
  if(quickVoice===v&&!v.done) quickVoiceFinalize();
}
function quickRecognitionStart(v){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ v.error="audio-capture"; quickVoiceFinalize(); return; }
  // Instância nova a cada sessão: no Safari, reusar a anterior (ainda
  // mais após abort) devolve "aborted" para a série seguinte.
  const rec=new SR();
  const gen=++quickRecognitionGen; v.gen=gen;
  v.rec=rec; v.started=true; v.ended=false; v.sessionError="";
  quickRecognition=rec; quickRecognitionBusy=true;
  quickRecognition.lang="pt-BR"; quickRecognition.interimResults=true;
  quickRecognition.continuous=true; quickRecognition.maxAlternatives=1;
  rec.onaudiostart=()=>{ if(quickVoice!==v||v.rec!==rec) return; v.audioStarted=true; const d=$("#quickVoiceDot"); if(d) d.classList.add("live"); };
  rec.onspeechstart=()=>{ if(quickVoice===v&&v.rec===rec) v.speaking=true; };
  rec.onspeechend=()=>{ if(quickVoice===v&&v.rec===rec) v.speaking=false; };
  rec.onresult=ev=>{
    if(quickVoice!==v||v.rec!==rec) return;
    let session="";
    for(const r of ev.results) session+=r[0].transcript;
    v.transcript=((v.baseTranscript||"")+" "+session).trim(); v.speaking=true;
    const shown=$("#quickLogInput");
    if(shown&&v.transcript){ shown.value=v.transcript; quickLogText=v.transcript; shown.classList.add("has-text"); }
    const text=$("#quickVoiceText"); if(text&&v.transcript) text.textContent="“"+v.transcript+"”";
  };
  rec.onerror=ev=>{
    if(quickVoice!==v||v.rec!==rec) return;
    const code=ev.error||"";
    // "aborted"/"no-speech" enquanto segura não é cancelamento do
    // usuário: é o Safari encerrando a sessão. Não grava como erro
    // final; o onend reinicia sozinho enquanto o dedo estiver no mic.
    if(code==="aborted"||code==="no-speech"){ v.sessionError=code; return; }
    v.error=code;
  };
  rec.onend=()=>{
    v.ended=true;
    if(gen!==quickRecognitionGen) return; // sessão velha: ignora tudo
    quickRecognitionDiscard(rec);
    const queued=quickRecognitionQueued; quickRecognitionQueued=null;
    if(queued&&queued!==v&&quickVoice===queued&&!queued.released&&!queued.done){
      clearTimeout(queued.queueTimer); quickRecognitionStart(queued); return;
    }
    if(quickVoice!==v||v.done) return;
    if(v.released||v.userCancelled||v.error){ quickVoiceFinalize(); return; }
    // Safari ignora continuous e encerra sozinho (pausa/aborted): se a
    // pessoa ainda está segurando, reabre com instância nova sem ela
    // perceber — nada de "cancelada" no meio das séries.
    if(v.restarts<6&&Date.now()-v.startedAt<20000){
      v.restarts+=1; v.baseTranscript=v.transcript||"";
      v.restartTimer=setTimeout(()=>{
        if(quickVoice===v&&!v.released&&!v.done&&!v.userCancelled) quickRecognitionStart(v);
      },Math.min(400*v.restarts,1600)); // backoff: Safari limita sessões seguidas
    }else{ v.error=v.error||v.sessionError||"no-speech"; quickVoiceFinalize(); }
  };
  try{ rec.start(); }
  catch(e){
    v.ended=true; quickRecognitionDiscard(rec);
    if(quickVoice===v&&!v.released&&v.startRetries<3){
      v.startRetries+=1;
      v.restartTimer=setTimeout(()=>{
        if(quickVoice===v&&!v.released&&!v.done) quickRecognitionStart(v);
      },350);
    }else if(quickVoice===v){ v.error="audio-capture"; quickVoiceFinalize(); }
  }
}
function quickStartHold(ctx){
  if(quickVoice&&!quickVoice.done) return;
  if(quickVoice) quickVoiceCleanup(); // estado velho nunca trava a próxima série
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const useServer=quickCanRecordServer();
  if(!useServer&&!SR){ quickSetStatus("Voz não disponível neste navegador. No iPhone, abra pelo Safari e fale de novo."); return; }
  const v=quickVoice={ctx,mode:useServer?"server":"browser",transcript:"",baseTranscript:"",error:"",sessionError:"",audioStarted:false,speaking:false,
    released:false,done:false,started:false,ended:false,userCancelled:false,rec:null,recorder:null,stream:null,chunks:[],mime:"",serverFailed:false,restarts:0,
    startRetries:0,startedAt:Date.now(),tick:null,waveTick:null,finishTimer:null,restartTimer:null,queueTimer:null};
  quickLogListening=true;
  // SEM paintQuickLog aqui: re-renderizar destruiria o botão sob o dedo
  // e mataria o segurar (pointer capture) no meio da gravação.
  const pop=$("#quickVoicePop"), mic=$("#quickLogMic"), shown=$("#quickLogInput");
  if(shown&&document.activeElement===shown) shown.blur(); // teclado fecha: caixa de áudio nunca sob o campo/teclado
  if(pop){ pop.hidden=false; positionQuickVoicePop(); }
  if(mic){ mic.classList.add("listening"); mic.setAttribute("aria-pressed","true"); }
  quickLogText="";
  if(shown){ shown.value=""; shown.placeholder="Ouvindo…"; shown.classList.remove("has-text"); }
  quickSetStatus("Gravando… solte o microfone para confirmar.");
  const bars=[...document.querySelectorAll("#quickVoiceWave i")];
  let phase=0;
  v.waveTick=setInterval(()=>{
    phase+=1;
    bars.forEach((b,i)=>{
      const base=v.speaking?0.85:0.3;
      const h=Math.max(0.12,Math.min(1,base*(0.45+0.55*Math.abs(Math.sin(phase*0.9+i*0.75)))));
      b.style.transform="scaleY("+h.toFixed(2)+")";
    });
  },90);
  v.tick=setInterval(()=>{
    const el=$("#quickVoiceTime"); if(!el) return;
    const s=Math.floor((Date.now()-v.startedAt)/1000);
    el.textContent=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
    if(s>=20) quickVoiceRelease(); // teto de segurança da gravação
  },250);
  // Sessão anterior já finalizada mas busy travado (onend perdido no
  // iPhone): descarta AGORA, dentro do gesto, e a nova emissão é um
  // input limpo com start() síncrono — nunca via timer/fila, que é
  // quando o Safari abre o microfone e não devolve texto.
  if(quickRecognitionBusy) quickRecognitionDiscard(quickRecognition);
  quickRecognitionQueued=null;
  if(useServer) quickRecorderStart(v); else quickRecognitionStart(v);
}
function bindQuickLog(root,ctx){
  const tabBtn=root.querySelector("#quickLogTab");
  let startX=null, startY=null, startRatio=0.44, swiped=false, dragging=false, dragRatio=0.44;
  tabBtn.addEventListener("pointerdown",e=>{
    startX=e.clientX; startY=e.clientY; swiped=false; dragging=false;
    startRatio=quickLogTopRatio(); dragRatio=startRatio;
    try{ tabBtn.setPointerCapture(e.pointerId); }catch(err){}
  });
  tabBtn.addEventListener("pointermove",e=>{
    if(startX===null||swiped) return;
    const dx=e.clientX-startX, dy=e.clientY-startY;
    // Vertical dominante = arrastar a bolinha; ela fica onde soltar.
    if(!dragging&&Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)) dragging=true;
    if(dragging){
      e.preventDefault();
      dragRatio=quickClampTop(startRatio+dy/Math.max(1,window.innerHeight||800));
      applyQuickTop(root,dragRatio);
      return;
    }
    if(!quickLogOpen&&dx<-24){ swiped=true; quickLogOpen=true; paintQuickLog(true); }
    else if(quickLogOpen&&dx>24){ swiped=true; quickStopVoice(); quickLogOpen=false; paintQuickLog(true); }
  });
  const endDrag=()=>{
    if(!dragging) return;
    dragging=false; swiped=true; // soltar do arrasto não abre/fecha
    try{ localStorage.setItem("tga-quick-top",String(dragRatio)); }catch(e){}
    applyQuickTop(root,dragRatio);
  };
  tabBtn.addEventListener("pointerup",endDrag);
  tabBtn.addEventListener("pointercancel",endDrag);
  tabBtn.addEventListener("click",()=>{
    if(swiped){ swiped=false; return; }
    quickLogOpen=!quickLogOpen; if(!quickLogOpen) quickStopVoice();
    paintQuickLog(true);
  });
  root.querySelector("#quickLogClose")?.addEventListener("click",()=>{
    if(quickLogSaving) return;
    quickStopVoice(); quickLogOpen=false; paintQuickLog(true);
  });
  root.querySelectorAll("[data-quick-pick]").forEach(b=>b.addEventListener("click",()=>{
    quickStopVoice();
    quickLogPick=b.dataset.quickPick;
    quickLogOverride=""; quickLogPending=null; quickLogStatus=""; quickLogText="";
    paintQuickLog(true);
  }));
  root.querySelectorAll("[data-quick-start]").forEach(b=>b.addEventListener("click",()=>{
    const letter=b.dataset.quickStart;
    try{ localStorage.setItem("tga-quick-started",JSON.stringify({date:todayISO(),letter})); }catch(e){}
    quickLogPick=letter;
    quickLogOverride=""; quickLogPending=null; quickLogStatus=""; quickLogText=""; quickLogOpen=true;
    if(tab!==letter||detailExercise) goTo(letter); else paintQuickLog(true);
  }));
  const quickStep=dir=>{
    const list=ctx.list||[]; if(list.length<2) return;
    quickStopVoice();
    const i=list.findIndex(e=>e.name===ctx.ex.name);
    quickLogOverride=list[(i+dir+list.length)%list.length].name;
    quickLogPending=null; quickLogStatus=""; quickLogText=""; paintQuickLog(true);
  };
  root.querySelector("#quickLogPrev")?.addEventListener("click",()=>quickStep(-1));
  root.querySelector("#quickLogNext")?.addEventListener("click",()=>quickStep(1));
  const quickInput=root.querySelector("#quickLogInput");
  const quickSubmitText=()=>{
    const raw=(quickInput?quickInput.value:quickLogText).trim();
    quickLogText=raw;
    const pending=raw?quickMakePending(ctx,raw):null;
    if(pending){
      if(quickInput) quickInput.blur(); // fecha teclado antes da confirmação ✓/✕
      quickLogPending=pending;
      quickLogStatus=""; paintQuickLog(true);
    }else{
      quickSetStatus(raw?"Não entendi a carga em “"+raw+"”. Digite a carga, ex.: 42,5 ou 70 drop 40.":"Digite a carga no campo, ex.: 42,5, e toque OK.");
      if(quickInput){ quickInput.focus(); quickInput.select(); }
    }
  };
  if(quickInput){
    quickInput.addEventListener("input",()=>{
      quickLogText=quickInput.value;
      quickInput.classList.toggle("has-text",!!quickInput.value.trim());
    });
    // Ao clicar, painel ancorado no fundo da área visível
    // (visualViewport), acima do teclado, SEM rolar a página.
    quickInput.addEventListener("focus",()=>syncKeyboardInset());
    quickInput.addEventListener("blur",()=>setTimeout(()=>syncKeyboardInset(),80));
    quickInput.addEventListener("keydown",e=>{
      if(e.key==="Enter"){ e.preventDefault(); quickSubmitText(); }
    });
  }
  root.querySelector("#quickLogOk")?.addEventListener("click",quickSubmitText);
  const micBtn=root.querySelector("#quickLogMic");
  if(micBtn){
    micBtn.addEventListener("pointerdown",e=>{
      e.preventDefault();
      try{ micBtn.setPointerCapture(e.pointerId); }catch(err){}
      quickStartHold(ctx);
    });
    micBtn.addEventListener("pointerup",e=>{ e.preventDefault(); quickVoiceRelease(); });
    // pointercancel no iPhone (gesto do sistema, dedo escorregou) não
    // é cancelamento: trata como soltar e usa o que já foi ouvido.
    micBtn.addEventListener("pointercancel",e=>{ e.preventDefault(); quickVoiceRelease(); });
    micBtn.addEventListener("contextmenu",e=>e.preventDefault());
    micBtn.addEventListener("keydown",e=>{
      if((e.key===" "||e.key==="Enter")&&!e.repeat){ e.preventDefault(); quickStartHold(ctx); }
    });
    micBtn.addEventListener("keyup",e=>{
      if(e.key===" "||e.key==="Enter"){ e.preventDefault(); quickVoiceRelease(); }
    });
  }
  root.querySelector("#quickLogNo")?.addEventListener("click",()=>{
    if(quickLogSaving) return; // lote gravando: declinar não cancela no meio
    quickStopVoice(); quickLogPending=null;
    quickLogStatus="Declinado. Corrija no campo e toque OK, ou segure o microfone e fale de novo.";
    paintQuickLog(true);
    const inp=$("#quickLogInput"); if(inp){ inp.focus(); inp.select(); }
  });
  root.querySelector("#quickLogYes")?.addEventListener("click",async()=>{
    if(quickLogSaving||busy||!quickLogPending) return;
    const p=quickLogPending;
    const ex=exercises.find(e=>e.name===p.exName&&e.workout===ctx.letter)||ctx.ex;
    const entries=(p.entries&&p.entries.length?p.entries:[{label:String(p.setNumber),load:p.load,reps:p.reps||""}]).slice();
    let idx=0; const saved=[];
    const finish=()=>{
      quickLogSaving=false; quickStopVoice(); quickLogPending=null; quickLogText="";
      if(quickExerciseDone(ex)) quickLogOverride="";
      quickLogStatus="✓ Registrado: "+saved.map(e=>(e.display||e.label)+" · "+fmtKg(e.load)).join(" · ")+".";
      paintQuickLog(true);
    };
    const stepSave=async()=>{
      if(idx>=entries.length){ finish(); return; }
      quickLogSaving=true;
      const e=entries[idx], before=idx;
      const ok=await saveSet(ex,e.load,e.reps||"",e.label,false,{onSaved:()=>{
        idx++; saved.push(e);
        // continua fora do saveSet atual (busy já liberado): próxima
        // entrada do lote, ou fecha listando tudo que gravou.
        setTimeout(()=>{ if(idx<entries.length) stepSave(); else finish(); },60);
      }});
      if(!ok&&idx===before){
        // Mutante (modal aberto) ou erro: para sem duplicar o que já
        // gravou; confirmação fica só com o que falta. Confirmar no
        // modal chama o onSaved acima e o lote continua de onde parou.
        if(quickLogPending===p){ p.entries=entries.slice(idx); p.load=p.entries[0].load; p.reps=p.entries[0].reps; }
        if(document.querySelector("#mutantConfirm")){
          // saving segue ligado: ✓ não relança o lote na janela do
          // modal. Fechar sem confirmar destrava p/ corrigir.
          const unlock=()=>{ if(idx===before){ quickLogSaving=false; paintQuickLog(true); } };
          document.querySelector("#modalClose")?.addEventListener("click",unlock);
          document.querySelector("#modal")?.addEventListener("click",ev=>{ if(ev.target.id==="modal") unlock(); });
        }else{ quickLogSaving=false; paintQuickLog(true); }
      }
    };
    stepSave();
  });
}

function renderDrawer(){
  const d=$("#drawer"), sc=$("#drawerScrim"); if(!d) return;
  const aiState=aiDrawerState();
  const items=[["Resumo","Início","⌂"],...workouts.map(w=>[w.letter,"Treino "+w.letter,w.letter]),["Calendario","Calendário","▦"],["Recordes","Recordes","♛"]];
  d.innerHTML=`
   <div class="drawer-profile">
     <button id="drawerAvatar" class="avatar drawer-avatar" type="button" aria-label="Trocar foto de perfil" title="Trocar foto">
       ${safeUrl(profile.avatar_url)?`<img src="${esc(safeUrl(profile.avatar_url))}" alt="Foto de perfil">`:`<span>${esc(initials(profile.display_name))}</span>`}
       <span class="avatar-plus">+</span>
     </button>
     <div class="profile-text"><div class="profile-name-static">${esc(profile.display_name||"Seu nome")}</div>
     <div class="sub">${user?esc(user.email||"Sua conta"):"v3.0"}</div></div>
     <button id="drawerClose" class="icon-btn drawer-x" type="button" aria-label="Fechar menu">×</button>
   </div>
   <button class="drawer-item drawer-claude-key drawer-claude-whatsapp${aiState.connected?" is-connected":""}" id="drawerApiKeys" type="button" aria-label="${esc(aiState.sub?aiState.label+". "+aiState.sub:aiState.label)}"><span class="drawer-ico drawer-ico-duo" aria-hidden="true"><img class="ico-muse" src="muse-icon.svg?v=pair56" alt=""><img class="ico-whatsapp" src="whatsapp-icon.svg?v=pair56" alt=""></span><span class="drawer-label">${esc(aiState.label)}${aiState.sub?`<small>${esc(aiState.sub)}</small>`:""}</span><span class="drawer-chev">›</span></button>
   <nav class="drawer-nav" aria-label="Menu principal">
     ${items.map(([key,label,icon])=>`<button class="drawer-item ${tab===key&&!detailExercise?"active":""}" data-go="${key}" type="button"><span class="drawer-ico">${icon}</span><span class="drawer-label">${label}${workouts.find(w=>w.letter===key)?`<small>${esc(workouts.find(w=>w.letter===key).focus||"")}</small>`:""}</span><span class="drawer-chev">›</span></button>`).join("")}
   </nav>
   <div class="drawer-foot">
     <button class="drawer-item" id="drawerNewWorkout" type="button"><span class="drawer-ico">+</span><span class="drawer-label">Adicionar novo treino<small>Importar ou montar outro</small></span><span class="drawer-chev">›</span></button>
     <button class="drawer-item" id="drawerHistory" type="button"><span class="drawer-ico">◷</span><span class="drawer-label">Histórico de treinos<small>Versões anteriores guardadas</small></span><span class="drawer-chev">›</span></button>
     <button class="drawer-item" id="drawerExport" type="button"><span class="drawer-ico">⇩</span><span class="drawer-label">Exportar progresso<small>PDF para o seu personal</small></span><span class="drawer-chev">›</span></button>
     <button class="drawer-item" id="drawerSettings" type="button"><span class="drawer-ico">⚙</span><span class="drawer-label">Ajustes</span><span class="drawer-chev">›</span></button>
     <button class="drawer-item" id="drawerAuth" type="button"><span class="drawer-ico">⎋</span><span class="drawer-label">${user?"Sair":(sb?"Entrar":(sbLoadError?"Recarregar":"Demo local"))}</span><span class="drawer-chev">›</span></button>
     ${user?`<button class="drawer-item" id="drawerApprovePairing" type="button"><span class="drawer-ico">✓</span><span class="drawer-label">Aprovar código</span><span class="drawer-chev">›</span></button>`:""}
     <button class="drawer-item" id="drawerInstall" type="button"><span class="drawer-ico"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M12 8v6M9.5 11.5 12 14l2.5-2.5"/></svg></span><span class="drawer-label">Adicionar à tela principal<small>iPhone e Android, passo a passo</small></span><span class="drawer-chev">›</span></button>
     <p class="small muted drawer-ver">TGA Fit · v3.0</p>
   </div>`;
  d.classList.toggle("open",drawerOpen); sc.classList.toggle("open",drawerOpen);
  try{d.inert=!drawerOpen}catch(e){} d.setAttribute("aria-hidden",String(!drawerOpen));
  d.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.go)));
  $("#drawerClose").addEventListener("click",closeDrawer);
  $("#drawerApiKeys").addEventListener("click",()=>{closeDrawer();openApiKeys();});
  $("#drawerAvatar").addEventListener("click",()=>{closeDrawer();changePhoto();});
  $("#drawerNewWorkout").addEventListener("click",()=>{closeDrawer();startNewWorkout();});
  $("#drawerHistory").addEventListener("click",()=>{closeDrawer();openWorkoutHistory();});
  $("#drawerExport").addEventListener("click",()=>{closeDrawer();openExportProgress();});
  $("#drawerSettings").addEventListener("click",()=>{closeDrawer();openSettings();});
  $("#drawerAuth").addEventListener("click",()=>{closeDrawer();$("#authBtn").click();});
  $("#drawerInstall").addEventListener("click",()=>{closeDrawer();openInstallHelp();});
  $("#drawerApprovePairing")?.addEventListener("click",()=>{closeDrawer();openApprovePairing();});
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
}
function hideBanner(){ $("#banner").hidden=true; }
let successPopupTimer=null;
function showSuccessPopup(detail){
  hideBanner();
  document.querySelector(".success-popup")?.remove();
  const el=document.createElement("div");
  el.className="success-popup"; el.setAttribute("role","status"); el.setAttribute("aria-live","polite");
  el.innerHTML=`<div class="success-card"><svg class="success-check" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M20 33l8 8 16-18"/></svg><div class="success-copy"><b>Registro concluído</b><span>${detail}</span></div></div>`;
  document.body.appendChild(el);
  const close=()=>{clearTimeout(successPopupTimer);el.classList.add("leaving");setTimeout(()=>el.remove(),REDUCED?0:260)};
  el.addEventListener("click",close);
  successPopupTimer=setTimeout(close,2400);
}

function deriveWorkouts(){
  const letters=[...new Set(exercises.map(e=>e.workout).filter(Boolean))].sort();
  workouts=letters.map(letter=>({letter,day:workoutMeta[letter]?.day||"",focus:workoutMeta[letter]?.focus||inferWorkoutFocus(letter)}));
  if(tab!=="Resumo"&&tab!=="Treinos"&&tab!=="Recordes"&&tab!=="Calendario"&&!letters.includes(tab)) tab="Resumo";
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
    .map((e,i)=>({...e,name:clamp(e.name,110),key:clamp(e.key,110),position:Number(e.position)||i+1,sets_reps:clamp(e.sets_reps,60),technique:clamp(e.technique,90),rest:clamp(e.rest,30),plan_load:clamp(e.plan_load,60),video_author:clamp(e.video_author,60)})).map(withVideo);
  logs=(Array.isArray(logs)?logs:[]).filter(l=>l&&/^\d{4}-\d{2}-\d{2}$/.test(l.date)&&isoOf(parseISO(l.date))===l.date&&typeof l.exercise_name==="string").slice(-5000)
    .map(l=>({...l,exercise_name:clamp(l.exercise_name,110),key:clamp(l.key,110),workout:"ABCDEF".includes(l.workout)?l.workout:"A",set_label:clamp(l.set_label,20),reps:clamp(l.reps,30),load_kg:Math.min(Math.max(Number(l.load_kg)||0,0),2000)}));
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
    sb.from("exercises").select("id,workout,position,name,key,sets_reps,technique,rest,plan_load,video_url,video_author").order("workout").order("position"),
    sb.from("logs").select("id,date,workout,exercise_name,key,set_label,load_kg,reps,notes,created_at").order("date").order("id")
  ]);
  if(ex.error) throw ex.error; if(lg.error) throw lg.error;
  exercises=ex.data||[]; logs=lg.data||[]; sanitizeData();
  deriveWorkouts();
}

function exerciseCountInWeek(iso){
  const mon=isoOf(mondayOf(iso)), sun=addDays(mon,6);
  const set=new Set(logs.filter(l=>l.date>=mon&&l.date<=sun).map(l=>l.date+"|"+logIdentity(l)));
  return set.size;
}
function sessionsInWeek(iso){
  const mon=isoOf(mondayOf(iso)), sun=addDays(mon,6);
  return new Set(logs.filter(l=>l.date>=mon&&l.date<=sun).map(l=>l.date)).size;
}
// ===== Consistência e aderência à planilha =====
// Aderência = séries numeradas feitas (limitadas ao prescrito por exercício)
// ÷ séries prescritas do treino naquele dia. Exercício sem prescrição
// legível fica fora da conta — nada é inventado.
function validISODate(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso||"")))return false;
  const d=parseISO(iso); return isoOf(d)===iso;
}
function workoutAdherence(date,letter,dayLogs){
  const prescribed=exercises.filter(e=>e.workout===letter).sort((a,b)=>(a.position||0)-(b.position||0));
  let expected=0,done=0,doneRaw=0,unprescribed=0,skipped=0,partial=0;
  prescribed.forEach(ex=>{
    const mine=(dayLogs||logs).filter(l=>l.date===date&&l.workout===letter&&logMatchesExercise(l,ex));
    const numbered=new Set(mine.map(l=>parseInt(l.set_label,10)).filter(n=>Number.isFinite(n)&&n>0));
    const pres=prescribedSets(ex);
    if(!pres){unprescribed++;return;}
    expected+=pres; done+=Math.min(numbered.size,pres); doneRaw+=numbered.size;
    if(!mine.length)skipped++; else if(numbered.size<pres)partial++;
  });
  return {date,letter,focus:(workouts.find(w=>w.letter===letter)||{}).focus||"",
    expected,done,extraSets:Math.max(0,doneRaw-expected),unprescribed,skipped,partial,
    pct:expected?Math.round(done/expected*100):null};
}
function sessionAdherences(start,end){
  const inRange=logs.filter(l=>validISODate(l.date)&&l.date>=start&&l.date<=end);
  const dates=[...new Set(inRange.map(l=>l.date))].sort();
  const out=[];
  dates.forEach(date=>{
    const dayLogs=inRange.filter(l=>l.date===date);
    [...new Set(dayLogs.map(l=>l.workout).filter(Boolean))].sort()
      .forEach(letter=>out.push(workoutAdherence(date,letter,dayLogs)));
  });
  return out;
}
// Treinos por semana do calendário (seg–dom) dentro do período.
// Semana cortada pelo início do período ou ainda em andamento = parcial.
function weeklyTrainingCounts(start,end){
  if(!validISODate(start)||!validISODate(end)||start>end)return[];
  const weeks=[];
  for(let mon=isoOf(mondayOf(start));mon<=end;mon=addDays(mon,7)){
    const sun=addDays(mon,6);
    const from=mon<start?start:mon, to=sun>end?end:sun;
    const sessions=new Set(logs.filter(l=>validISODate(l.date)&&l.date>=from&&l.date<=to).map(l=>l.date)).size;
    weeks.push({start:mon,end:sun,from,to,sessions,partial:mon<start||sun>end});
  }
  return weeks;
}
// Tendência só com semanas completas: média das 2 últimas vs. 2 anteriores
// (ou última vs. anterior, se só houver 2–3). Diferença <0,5 = mantendo.
function consistencyTrend(weeks){
  const complete=(weeks||[]).filter(w=>!w.partial);
  if(complete.length<2)return{label:"sem semanas completas suficientes",detail:"",complete:complete.length};
  const n=complete.length>=4?2:1;
  const recent=complete.slice(-n), prior=complete.slice(-2*n,-n);
  const avg=a=>a.reduce((s,w)=>s+w.sessions,0)/a.length;
  const r=avg(recent),q=avg(prior),diff=r-q;
  const label=diff>=0.5?"subindo":diff<=-0.5?"caindo":"mantendo";
  const fmt=v=>v.toLocaleString("pt-BR",{maximumFractionDigits:1});
  return{label,complete:complete.length,
    detail:n>1
      ?"média de "+fmt(r)+" treino(s)/semana nas 2 últimas semanas completas, contra "+fmt(q)+" nas 2 anteriores"
      :"média de "+fmt(r)+" treino(s)/semana na última semana completa, contra "+fmt(q)+" na anterior"};
}
function weekdayName(iso){
  const n=parseISO(iso).toLocaleDateString("pt-BR",{weekday:"long"});
  return n.charAt(0).toUpperCase()+n.slice(1);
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
  const mine=logsOfExercise(ex).filter(l=>Number(l.load_kg)>0 && Number(l.load_kg)<=2000);
  if(!mine.length) return null;
  return Math.max(...mine.map(l=>Number(l.load_kg)));
}

// Ordem de execução das séries de um exercício num dia (só exibição;
// nunca reordena o banco). O id do banco é uuid aleatório e a importação
// em lote grava created_at igual p/ tudo — por isso strip 3 aparecia na
// frente da série 1. Regra: série 1,2,3,4 e drop/strip/rest pause logo
// DEPOIS da série a que pertencem (sem pai no rótulo = depois da última
// série numerada, que é onde drop/strip sempre acontecem). Quando o
// registro foi feito série a série no app, created_at distinto e coerente
// com a numeração manda (drop no meio fica no meio). "Não contar" (—) é
// aquecimento: antes da série 1, salvo created_at confiável dizendo outra
// coisa. Rótulo vazio/pulado vai pro fim.
function setExecutionRank(label,maxNumbered){
  const raw=String(label==null?"":label).trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(!raw) return [maxNumbered+1,2,0];
  if(raw==="—"||raw==="-"||/aquecimento|warm/.test(raw)) return [0,0,0];
  const plain=raw.match(/^(\d+)$/);
  if(plain) return [Number(plain[1]),0,0];
  const tech=raw.match(/(drop|strip|rest\s*pause|cluster|parcial)/);
  if(tech){
    // pai explícito: "4 + drop", "drop da série 4", "série 4 drop 1"
    const parent=raw.match(/^(\d+)\s*(?:\+|-|–|—)?\s*(?:drop|strip|rest|cluster|parcial)/)
      ||raw.match(/(?:serie|s)\s*(\d+)/);
    const after=raw.slice(raw.indexOf(tech[1])+tech[1].length);
    const k=after.match(/(\d+)/);
    return [parent?Number(parent[1]):maxNumbered,1,k?Number(k[1]):0];
  }
  const numbered=raw.match(/(\d+)/);
  if(numbered) return [Number(numbered[1]),1,0];
  return [maxNumbered+1,2,0];
}
function sortSetsExecution(sets){
  const list=(Array.isArray(sets)?sets:[]).map((l,i)=>({l,i,
    t:Date.parse(l&&l.created_at||""),
    idNum:/^\d+$/.test(String(l&&l.id==null?"":l.id))?Number(l.id):NaN}));
  if(list.length<2) return list.map(o=>o.l);
  const maxNumbered=Math.max(0,...list.map(o=>{
    const m=String(o.l.set_label==null?"":o.l.set_label).trim().match(/^(\d+)$/);
    return m?Number(m[1]):0;
  }));
  list.forEach(o=>{o.rank=setExecutionRank(o.l.set_label,maxNumbered)});
  const cmpRank=(a,b)=>a.rank[0]-b.rank[0]||a.rank[1]-b.rank[1]||a.rank[2]-b.rank[2];
  // created_at só manda se for registro real série a série: todos com
  // horário, horários distintos e numeração crescente no tempo. Lote
  // importado (mesmo instante) e uuid aleatório não mandam em nada.
  const numbered=list.filter(o=>o.rank[1]===0&&o.rank[0]>0)
    .sort((a,b)=>a.rank[0]-b.rank[0]);
  const trustTime=list.every(o=>Number.isFinite(o.t))
    &&new Set(list.map(o=>o.t)).size===list.length
    &&numbered.every((o,i)=>i===0||o.t>numbered[i-1].t);
  list.sort((a,b)=>{
    if(trustTime) return a.t-b.t||cmpRank(a,b)||a.i-b.i;
    return cmpRank(a,b)
      ||((Number.isFinite(a.t)&&Number.isFinite(b.t))?a.t-b.t:0)
      ||((Number.isFinite(a.idNum)&&Number.isFinite(b.idNum))?a.idNum-b.idNum:0)
      ||a.i-b.i;
  });
  return list.map(o=>o.l);
}
function historyOf(ex){
  const byDate={};
  logsOfExercise(ex).forEach(l=>{ (byDate[l.date]=byDate[l.date]||[]).push(l); });
  return Object.keys(byDate).sort().reverse().map(date=>({date,sets:sortSetsExecution(byDate[date])}));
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
  const deltaTxt=pts.length<2?"1 sessão registrada":(delta>0?`+${fmtKg(delta)} desde ${fmtDate(first.date).slice(0,5)}`:delta<0?`${fmtKg(delta)} desde ${fmtDate(first.date).slice(0,5)}`:"—");
  const lastLabelX=Math.min(Math.max(x(pts.length-1),L+34),W-R-34);
  return `<div class="chart-wrap">
    <div class="chart-summary">
      <span class="chart-chip"><small>Última</small><b>${fmtKg(last.max)}</b></span>
      <span class="chart-chip pr-chip"><small>${TROPHY} Recorde</small><b>${fmtKg(pr)}</b></span>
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
    <p class="chart-readout" aria-live="polite"><b>${esc(fmtDate(last.date))}</b> · ${esc(fmtKg(last.max))}${last.max===pr?" · recorde":""} <span>— toque num ponto para ver a sessão</span></p>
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
        if(readout){ readout.innerHTML=`<b>${esc(pt.dataset.date)}</b> · ${esc(pt.dataset.load)}${pt.dataset.isPr==="1"?" · recorde":""}`;
        if(!REDUCED)try{readout.animate([{opacity:.3,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:240,easing:"cubic-bezier(.32,.72,0,1)"})}catch(e){} }
      };
      pt.addEventListener("click",show);
      pt.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show();}});
    });
  });
}


// ===== Biblioteca, músculos e mapa corporal =====
const LIBRARY={
 "Peito":["Supino reto com halteres","Supino inclinado com halteres","Supino declinado","Crucifixo inclinado","Voador / peck deck","Chest press","Flexão de braços","Supino reto com barra","Crucifixo no cross","Crossover inclinado no banco"],
 "Costas":["Remada curvada","Remada baixa","Remada unilateral / serrote","Puxada alta","Pulley frente aberto","Pulley frente supinado","Barra fixa","Meio terra","Pullover","Remada cavalinho","Puxada triângulo","Levantamento terra","Pulldown na polia com corda","Pulldown unilateral na polia","Remada unilateral na máquina"],
 "Ombros":["Desenvolvimento com halteres","Elevação lateral","Elevação frontal","Crucifixo invertido","Face pull","Encolhimento","Desenvolvimento Arnold","Elevação lateral na máquina","Manguito rotador na polia"],
 "Braços":["Rosca direta","Rosca alternada","Rosca martelo","Rosca scott","Tríceps corda","Tríceps francês","Tríceps testa","Mergulho nas paralelas","Rosca concentrada","Tríceps banco","Rosca unilateral na máquina","Flexão de punho na máquina"],
 "Pernas":["Agachamento livre","Leg press 45°","Hack squat","Afundo","Agachamento búlgaro","Cadeira extensora","Mesa flexora","Flexor sentado","Stiff","Elevação pélvica / hip thrust","Cadeira abdutora","Cadeira adutora","Terra romeno","Agachamento sumô","Coice na polia","Flexão nórdica"],
 "Panturrilha e core":["Panturrilha em pé","Panturrilha sentada","Abdominal supra","Abdominal infra","Prancha","Lombar no banco romano","Panturrilha no leg press"]
};
function normalizeName(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ")}
// ===== Vídeos de execução: catálogo real verificado =====
// Importado/biblioteca casam por nome normalizado, alias PT/EN e typo leve;
// sem casamento seguro, fica sem vídeo (botão honesto, sem link inventado).
const VIDEO_CATALOG={"panturrilha em pe na maquina ou smith com step": ["https://www.instagram.com/reel/DLSShOnMrM4/", "@fernandocantarelli_"], "remada curvada pronada": ["https://www.instagram.com/reel/DcgKChBRUkt/", "@zanelato.vitor"], "remada baixa pegada aberta + remada curvada com halteres": ["https://www.instagram.com/reel/DP2R-6vD36W/", "@nagatapersonal"], "serrote": ["https://www.instagram.com/reel/DRm0qnkEffK/", "@matheus.bortoluzzi"], "pulley frente aberto": ["https://www.instagram.com/reel/DOUaI5ngSJD/", "@eupedraooficial"], "pulley frente supinado": ["https://www.instagram.com/reel/DYAqmMoBqP8/", "@nagatapersonal"], "meio terra": ["https://www.instagram.com/reel/De-afJKxKHA/", "@andredoriapowerlifting"], "lombar no banco romano": ["https://www.instagram.com/reel/DHPBdlbRUMt/", "@thiagovarella_"], "abdominal supra na prancha": ["https://www.instagram.com/reel/DVO-x9wD_MN/", "@nagatapersonal"], "abdominal infra na torre": ["https://www.instagram.com/reel/DVqtlHOxJer/", "@nagatapersonal"], "supino inclinado smith ou maquina": ["https://www.instagram.com/reel/DdjsApux7eR/", "@escariao"], "supino reto com halteres": ["https://www.instagram.com/reel/DNS140COdvR/", "@caionsignoretti"], "crucifixo inclinado halteres + supino inclinado halteres + chest press": ["https://www.instagram.com/reel/DY0NWbuO7zP/", "@mauriciomtor"], "supino declinado": ["https://www.instagram.com/reel/DeHdIszO3ia/", "@mauriciomtor"], "voador": ["https://www.instagram.com/reel/DZ57netPeDd/", "@breno.aceti"], "elevacao frontal com halteres": ["https://www.instagram.com/reel/Dale9Dpxc9p/", "@mauriciomtor"], "elevacao lateral sentado com halteres": ["https://www.instagram.com/reel/DfiSvsfypJt/", "@escariao"], "agachamento livre": ["https://www.instagram.com/reel/DbqFB4nxSMQ/", "@brunavilaverde"], "leg 45°": ["https://www.instagram.com/reel/DNN84AbN2LD/", "@nat.villaschi"], "hack machine": ["https://www.instagram.com/reel/DUAyihgjhKC/", "@cavallipersonal"], "cadeira extensora": ["https://www.instagram.com/reel/DHHEG9xxwZF/", "@kaiquerovaloti"], "flexor sentado": ["https://www.instagram.com/reel/DaNpH84AGDq/", "@nat.villaschi"], "adutor + abdutor": ["https://www.instagram.com/reel/Dcb5CAZSDyg/", "@escariao"], "panturrilha sentada": ["https://www.instagram.com/reel/DTi5t8tj4uI/", "@nagatapersonal"], "desenvolvimento sentado com halteres": ["https://www.instagram.com/reel/Dg511LbhTR7/", "@breno.aceti"], "elevacao frontal corda": ["https://www.instagram.com/reel/DbnTP-gR63A/", "@jhessica.personal"], "elevacao lateral": ["https://www.instagram.com/reel/DgfFFdFRZaw/", "@caionsignoretti"], "elevacao lateral unilateral banco 45": ["https://www.instagram.com/reel/DecuZZqRIQy/", "@vinibarqueta"], "elevacao lateral unilateral no cabo": ["https://www.instagram.com/reel/DfADBkUNSuI/", "@nat.villaschi"], "crucifixo invertido cross": ["https://www.instagram.com/reel/Dd1V2ONR5g2/", "@nagatapersonal"], "supino inclinado com halteres": ["https://www.instagram.com/reel/DfMyvrNM3o9/", "@thiagovarella_"], "rosca direta barra em pe": ["https://www.instagram.com/reel/DWEfz5Eh3yI/", "@amandalaupersonal"], "rosca scott na maquina ou no cross": ["https://www.instagram.com/reel/DfuO-ewB5Ed/", "@thiagovarella_"], "rosca direta com halteres no banco 45°": ["https://www.instagram.com/reel/DL7tn7yMilh/", "@laerciorefundini"], "rosca martelo corda": ["https://www.instagram.com/reel/DKCSq4LRXkF/", "@laerciorefundini"], "triceps testa com corda no banco 45": ["https://www.instagram.com/reel/DeK6ieiTKxw/", "@gh.scheuermann"], "triceps corda": ["https://www.instagram.com/reel/DEamG4pRQUv/", "@cavallipersonal"], "triceps frances sentado com halteres": ["https://www.instagram.com/reel/DLpfo2gARZo/", "@nat.villaschi"], "flexor deitado": ["https://www.instagram.com/reel/DgvKOptBH-B/", "@breno.aceti"], "stiff": ["https://www.instagram.com/reel/DadFCVgg4DB/", "@nat.villaschi"], "afundo smith com step": ["https://www.instagram.com/reel/DgbCZewhRp9/", "@thiagovarella_"], "elevacao de quadril": ["https://www.instagram.com/reel/Dga8KftP2Rk/", "@nagatapersonal"], "terra sumo": ["https://www.instagram.com/reel/DgpRpZHz7pC/", "@joicymaromba"], "abdutor": ["https://www.instagram.com/reel/Db8NOi7uvTK/", "@taymilamiranda"], "chest press": ["https://www.instagram.com/reel/DMDZty7xOTV/", "@yumon_eaton"], "flexao de bracos": ["https://www.instagram.com/reel/DMvCkoCsr9_/", "@nat.villaschi"], "barra fixa": ["https://www.instagram.com/reel/DbLUva1Oinb/", "@taymilamiranda"], "face pull": ["https://www.instagram.com/reel/DXXwJhVhQff/", "@breno.aceti"], "prancha": ["https://www.instagram.com/reel/DEsx4VqxJ2m/", "@mauriciomtor"], "levantamento terra": ["https://www.instagram.com/reel/DFYf5D8vJzh/", "@isabelladuarrt"], "terra romeno": ["https://www.instagram.com/reel/DX9cw4JR1qB/", "@nat.villaschi"], "agachamento bulgaro": ["https://www.instagram.com/reel/DbAyD5yzFAX/", "@joicymaromba"], "encolhimento": ["https://www.instagram.com/reel/DZSmTUfheRl/", "@ponei.lucas"], "coice na polia": ["https://www.instagram.com/reel/Db3OEojxD2y/", "@nat.villaschi"], "panturrilha no leg press": ["https://www.instagram.com/reel/DRPgiJggYfz/", "@gohomeacademia"], "pullover": ["https://www.instagram.com/reel/DOMUrAjkW0R/", "@mauriciomtor"], "rosca alternada": ["https://www.instagram.com/reel/DKkiobtSRRj/", "@oficialfarma"], "mergulho nas paralelas": ["https://www.instagram.com/reel/DPKaawSCe57/", "@matheus.bortoluzzi"], "supino reto com barra": ["https://www.instagram.com/reel/DMsh_ZPR4xa/", "@nagatapersonal"], "remada cavalinho": ["https://www.instagram.com/reel/DhLFTgnRQKR/", "@igorsenem.treinador"], "puxada triangulo": ["https://www.instagram.com/reel/Db0teBWBhIA/", "@cariani.trechos"], "desenvolvimento arnold": ["https://www.instagram.com/reel/DbveehhR0WI/", "@nat.villaschi"], "elevacao lateral na maquina": ["https://www.instagram.com/reel/DeQRzWnApnP/", "@wilson.manhaes.personal"], "rosca concentrada": ["https://www.instagram.com/reel/Dgkqb0BhaRI/", "@juliobalestrinoficial"], "triceps banco": ["https://www.instagram.com/reel/DIJm92PMO5E/", "@laerciorefundini"], "agachamento sumo": ["https://www.instagram.com/reel/DbCAALfSwPW/", "@yaboccanera"], "crucifixo no cross": ["https://www.instagram.com/reel/DalAUlFgK57/", "@juliobalestrinoficial"], "crossover inclinado no banco": ["https://www.instagram.com/reel/DbVJxmFDFzm/", "@juliobalestrinoficial"], "pulldown na polia com corda": ["https://www.instagram.com/reel/Df-cgQAD3_n/", "@juliobalestrinoficial"], "pulldown unilateral na polia": ["https://www.instagram.com/reel/DeCN17MiiFn/", "@juliobalestrinoficial"], "flexao nordica": ["https://www.instagram.com/reel/DaSPqYqgKws/", "@juliobalestrinoficial"], "manguito rotador na polia": ["https://www.instagram.com/reel/DfGImkuolxV/", "@feliperalim"], "flexao de punho na maquina": ["https://www.instagram.com/reel/DOMVw2skRzN/", "@r1equipamento"], "remada unilateral na maquina": ["https://www.instagram.com/reel/DGDQ6HDxr2L/", "@fabriciopacholok"], "rosca unilateral na maquina": ["https://www.instagram.com/reel/DLGqvb_MPZh/", "@fabriciopacholok.es"]};
const VIDEO_ALIASES={"crucifixo inclinado": "crucifixo inclinado halteres + supino inclinado halteres + chest press", "voador / peck deck": "voador", "peck deck": "voador", "remada curvada": "remada curvada pronada", "remada baixa": "remada baixa pegada aberta + remada curvada com halteres", "remada unilateral / serrote": "serrote", "remada unilateral": "serrote", "remada serrote": "serrote", "puxada alta": "pulley frente aberto", "puxada frente": "pulley frente aberto", "lat pulldown": "pulley frente aberto", "desenvolvimento com halteres": "desenvolvimento sentado com halteres", "elevacao frontal": "elevacao frontal com halteres", "elevacao frontal sentado com halteres": "elevacao frontal com halteres", "crucifixo invertido": "crucifixo invertido cross", "rosca direta": "rosca direta barra em pe", "rosca martelo": "rosca martelo corda", "rosca scott": "rosca scott na maquina ou no cross", "triceps frances": "triceps frances sentado com halteres", "triceps testa": "triceps testa com corda no banco 45", "leg press 45°": "leg 45°", "leg press": "leg 45°", "hack squat": "hack machine", "hack": "hack machine", "afundo": "afundo smith com step", "mesa flexora": "flexor deitado", "leg curl": "flexor deitado", "cadeira flexora": "flexor sentado", "elevacao pelvica / hip thrust": "elevacao de quadril", "elevacao pelvica": "elevacao de quadril", "hip thrust": "elevacao de quadril", "cadeira abdutora": "abdutor", "cadeira adutora": "adutor + abdutor", "adutor": "adutor + abdutor", "panturrilha em pe": "panturrilha em pe na maquina ou smith com step", "calf raises": "panturrilha em pe na maquina ou smith com step", "calf raise": "panturrilha em pe na maquina ou smith com step", "panturrilha sentado": "panturrilha sentada", "panturrilha sentada": "panturrilha sentada", "abdominal supra": "abdominal supra na prancha", "abdominal infra": "abdominal infra na torre", "incline dumbbell press": "supino inclinado com halteres", "barbell row": "remada curvada pronada", "squat": "agachamento livre", "lateral raise": "elevacao lateral", "side raise": "elevacao lateral", "overhead press": "desenvolvimento sentado com halteres", "shoulder press": "desenvolvimento sentado com halteres", "desenvolvimento militar": "desenvolvimento sentado com halteres", "bicep curl": "rosca direta barra em pe", "biceps curl": "rosca direta barra em pe", "rosca biceps": "rosca direta barra em pe", "tricep pushdown": "triceps corda", "triceps pushdown": "triceps corda", "triceps pulley": "triceps corda", "remada curvada com barra": "remada curvada pronada", "agachamento": "agachamento livre", "supino inclinado halteres": "supino inclinado com halteres", "supino reto halteres": "supino reto com halteres", "elevacao lateral sentado": "elevacao lateral sentado com halteres", "rosca direta barra": "rosca direta barra em pe", "triceps testa com barra": "triceps testa com corda no banco 45", "flexor": "flexor deitado", "terra sumo": "terra sumo", "rosca banco 45": "rosca direta com halteres no banco 45°", "rosca direta com halteres banco 45": "rosca direta com halteres no banco 45°", "supino inclinado smith": "supino inclinado smith ou maquina", "supino inclinado maquina": "supino inclinado smith ou maquina", "rosca scott maquina": "rosca scott na maquina ou no cross", "triceps frances sentado": "triceps frances sentado com halteres", "desenvolvimento sentado": "desenvolvimento sentado com halteres", "elevacao lateral unilateral": "elevacao lateral unilateral banco 45", "remada baixa pegada aberta": "remada baixa pegada aberta + remada curvada com halteres"};
const VIDEO_ALIASES_EXTRA={"supino reto":"supino reto com halteres","supino reto com barra":"supino reto com halteres","supino reto barra":"supino reto com halteres","supino maquina":"chest press","chest press maquina":"chest press","crucifixo reto":"voador","crucifixo maquina":"voador","voador maquina":"voador","crucifixo inverso":"crucifixo invertido cross","crucifixo inverso maquina":"crucifixo invertido cross","remada maquina":"remada baixa pegada aberta + remada curvada com halteres","remada baixa na maquina":"remada baixa pegada aberta + remada curvada com halteres","remada baixa com barra":"remada baixa pegada aberta + remada curvada com halteres","puxada alta aberta":"pulley frente aberto","puxada alta fechada":"pulley frente aberto","puxada frente aberta":"pulley frente aberto","pulldown":"pulley frente aberto","puxada supinada":"pulley frente supinado","puxada alta supinada":"pulley frente supinado","desenvolvimento maquina":"desenvolvimento sentado com halteres","desenvolvimento com barra":"desenvolvimento sentado com halteres","desenvolvimento sentado maquina":"desenvolvimento sentado com halteres","elevacao lateral na polia":"elevacao lateral unilateral no cabo","elevacao lateral no cabo":"elevacao lateral unilateral no cabo","elevacao lateral com halteres":"elevacao lateral","elevacao lateral halteres":"elevacao lateral","elevacao frontal na polia":"elevacao frontal corda","elevacao frontal no cabo":"elevacao frontal corda","rosca direta na barra w":"rosca direta barra em pe","rosca direta barra w":"rosca direta barra em pe","rosca alternada":"rosca direta com halteres no banco 45°","rosca alternada com halteres":"rosca direta com halteres no banco 45°","rosca martelo com halteres":"rosca martelo corda","rosca martelo halteres":"rosca martelo corda","triceps na polia":"triceps corda","triceps pulley corda":"triceps corda","triceps polia":"triceps corda","triceps frances com halter":"triceps frances sentado com halteres","triceps frances com halteres":"triceps frances sentado com halteres","agachamento no smith":"agachamento livre","agachamento smith":"agachamento livre","agachamento hack":"hack machine","leg press horizontal":"leg 45°","extensora":"cadeira extensora","cadeira extensora unilateral":"cadeira extensora","mesa flexora unilateral":"flexor deitado","flexora":"flexor deitado","stiff com halteres":"stiff","stiff com barra":"stiff","elevacao pelvica com barra":"elevacao de quadril","hip thrust na maquina":"elevacao de quadril","elevacao pelvica na maquina":"elevacao de quadril","abducao de quadril":"abdutor","abdutora":"abdutor","adutora":"adutor + abdutor","panturrilha em pe na maquina":"panturrilha em pe na maquina ou smith com step","panturrilha maquina":"panturrilha em pe na maquina ou smith com step","afundo com halteres":"afundo smith com step","afundo livre":"afundo smith com step","passada":"afundo smith com step","abdominal crunch":"abdominal supra na prancha","crunch":"abdominal supra na prancha","supino inclinado":"supino inclinado com halteres","supino inclinado com barra":"supino inclinado smith ou maquina","rosca scott maquina":"rosca scott na maquina ou no cross","panturrilha":"panturrilha em pe na maquina ou smith com step","flexao de braco":"flexao de bracos","flexao":"flexao de bracos","push up":"flexao de bracos","push-up":"flexao de bracos","barra fixa pronada":"barra fixa","pull up":"barra fixa","pull-up":"barra fixa","puxada na barra fixa":"barra fixa","facepull":"face pull","prancha abdominal":"prancha","plank":"prancha","terra":"levantamento terra","deadlift":"levantamento terra","levantamento terra convencional":"levantamento terra","rdl":"terra romeno","romanian deadlift":"terra romeno","stiff romeno":"terra romeno","terra romeno com barra":"terra romeno","terra romeno com halteres":"terra romeno","bulgaro":"agachamento bulgaro","bulgarian split squat":"agachamento bulgaro","encolhimento de ombros":"encolhimento","encolhimento com halteres":"encolhimento","encolhimento com barra":"encolhimento","shrug":"encolhimento","shrugs":"encolhimento","gluteo na polia":"coice na polia","coice no cross":"coice na polia","kickback":"coice na polia","gluteo coice":"coice na polia","extensao de quadril na polia":"coice na polia","panturrilha leg press":"panturrilha no leg press","panturrilha no leg":"panturrilha no leg press","pullover com halteres":"pullover","pullover halter":"pullover","pullover na polia":"pullover","rosca alternada com halteres":"rosca alternada","mergulho paralelas":"mergulho nas paralelas","paralelas":"mergulho nas paralelas","dips":"mergulho nas paralelas","mergulho":"mergulho nas paralelas","supino com barra":"supino reto com barra","bench press":"supino reto com barra","remada t-bar":"remada cavalinho","remada t bar":"remada cavalinho","t-bar row":"remada cavalinho","puxada fechada":"puxada triangulo","puxada alta fechada":"puxada triangulo","puxada com triangulo":"puxada triangulo","arnold press":"desenvolvimento arnold","elevacao lateral maquina":"elevacao lateral na maquina","triceps no banco":"triceps banco","mergulho no banco":"triceps banco","sumo":"agachamento sumo","agachamento sumo com halter":"agachamento sumo","triceps corda combinado com triceps testa com barra":"triceps corda","rosca direta barra + rosca direta corda":"rosca direta barra em pe","aducao de quadril maquina":"adutor + abdutor","aducao de quadril com caneleira":"adutor + abdutor","aducao de quadril":"adutor + abdutor","banco supino reto":"supino reto com halteres","puxada aberta barra reta":"pulley frente aberto","remada curvada com barra reta":"remada curvada pronada","triceps na polia com corda":"triceps corda","abdominal prancha isometrica":"prancha","abdominal supra com corda na polia":"abdominal supra na prancha","stiff pes afastados com barra livre":"stiff","agachamento sumo no step com halteres":"agachamento sumo","gluteos 4 apoios coice":"coice na polia","gluteos coice na polia pernas estendidas":"coice na polia","panturrilha no leg press horizontal":"panturrilha no leg press","crossover":"crucifixo no cross","crossover na polia":"crucifixo no cross","crucifixo no cross over":"crucifixo no cross","cable crossover":"crucifixo no cross","crossover inclinado":"crossover inclinado no banco","crucifixo inclinado no cross":"crossover inclinado no banco","pulldown com corda":"pulldown na polia com corda","pull down com corda":"pulldown na polia com corda","pulldown unilateral":"pulldown unilateral na polia","pull down unilateral":"pulldown unilateral na polia","nordica":"flexao nordica","nordic curl":"flexao nordica","posterior russo":"flexao nordica","rotacao externa na polia":"manguito rotador na polia","rotacao interna na polia":"manguito rotador na polia","manguito rotador":"manguito rotador na polia","flexao de punho":"flexao de punho na maquina","wrist curl":"flexao de punho na maquina","remada unilateral maquina":"remada unilateral na maquina","rosca unilateral maquina":"rosca unilateral na maquina"};
Object.assign(VIDEO_ALIASES,VIDEO_ALIASES_EXTRA);
function videoForExercise(name){
 const raw=normalizeName(name).replace(/\([^)]*\)/g," ").replace(/\s+/g," ").trim();
 if(!raw) return null;
 const candidates=[raw];
 const first=raw.split(/\+| combinado com | e depois /)[0].trim();
 if(first&&first!==raw)candidates.push(first);
 // Variacao comum de ficha: mesmo exercicio + equipamento/pegada no fim
 // ("cadeira extensora unilateral", "stiff com halteres"). Tira sufixos
 // um a um e tenta de novo; sem casamento seguro, segue sem video.
 const suffix=/\s+(unilateral|bilateral|assistido|assistida|aberto|aberta|fechado|fechada|supinado|supinada|pronado|pronada|neutro|neutra|na maquina|no smith|na polia|no cabo|no cross|com barra|com halteres|com halter|com anilha|em pe|sentado|sentada|deitado|deitada)$/;
 for(const base of [...candidates]){let c=base;while(suffix.test(c)){c=c.replace(suffix,"").trim();if(c&&!candidates.includes(c))candidates.push(c);}}
 for(const c of candidates){
  const hit=VIDEO_CATALOG[c]||VIDEO_CATALOG[VIDEO_ALIASES[c]];
  if(hit)return{url:hit[0],author:hit[1]};
 }
 // typo leve / palavra colada: distância pequena contra catálogo+aliases
 const spaceless=s=>s.replace(/[^a-z0-9]/g,"");
 const lev=(x,y)=>{const d=Array.from({length:y.length+1},(_,i)=>i);
  for(let i=1;i<=x.length;i++){let prev=d[0];d[0]=i;
   for(let j=1;j<=y.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(x[i-1]===y[j-1]?0:1));prev=t;}}
  return d[y.length];};
 for(const c of candidates){
  const target=spaceless(c); if(target.length<6)continue;
  let best=null,bestD=99;
  for(const k of [...Object.keys(VIDEO_CATALOG),...Object.keys(VIDEO_ALIASES)]){
   const dist=lev(target,spaceless(k)); if(dist<bestD){bestD=dist;best=k;}
  }
  if(best&&bestD<=Math.max(1,Math.floor(target.length/7))){
   const hit=VIDEO_CATALOG[best]||VIDEO_CATALOG[VIDEO_ALIASES[best]];
   if(hit)return{url:hit[0],author:hit[1]};
  }
 }
 return null;
}
function withVideo(e){
 if(safeVideoUrl(e.video_url))return e;
 const v=videoForExercise(e.name);
 return v?{...e,video_url:v.url,video_author:v.author}:e;
}

// Casamento log↔exercício: por KEY quando os dois têm key (o nome do log
// pode divergir do nome do exercício — ex.: exercício "Supino inclinado
// smith ou máquina" × log "Supino inclinado smith", mesma key). Sem key
// de um dos lados, fallback por nome normalizado (sem acento/caixa/espaços).
function logMatchesExercise(l,ex){
  if(!l||!ex) return false;
  if(l.key&&ex.key) return l.key===ex.key;
  const n=normalizeName(ex.name);
  return !!n&&normalizeName(l.exercise_name)===n;
}
function logsOfExercise(ex){ return logs.filter(l=>logMatchesExercise(l,ex)); }
function logIdentity(l){ return l.key?"k:"+l.key:"n:"+normalizeName(l.exercise_name); }
function exerciseForLog(l){
  if(l.key){
    const byKey=exercises.filter(e=>e.key===l.key);
    const same=byKey.find(e=>e.workout===l.workout);
    if(same||byKey.length) return same||byKey[0];
  }
  const n=normalizeName(l.exercise_name);
  const byName=exercises.filter(e=>normalizeName(e.name)===n);
  return byName.find(e=>e.workout===l.workout)||byName[0]||null;
}
// ===== Mapa corporal — corpo contínuo único, como o dashboard principal =====
// UMA silhueta atlética contínua por vista (cabeça-pescoço-ombros-braços-
// mãos-tronco-quadril-pernas-pés conectados). Os músculos são regiões
// INTERNAS recortadas pela silhueta (clipPath): compartilham bordas com
// os vizinhos e com o contorno do corpo — sem gaps, sem cápsulas soltas.
// Principal azul vivo e opaco dos dois lados, secundário azul translúcido,
// neutro grafite com linhas anatômicas sutis. SÓ no detalhe do exercício.
// Coordenadas: figura 200x360, metade direita definida e espelhada.
// Proporções clássicas (referência vitruviana de proporção, sem copiar o
// desenho): altura total 340 ≈ 7,7 cabeças (cabeça 44); ombros largos
// (largura 116) e cintura estreita (56); cotovelo na altura do umbigo
// (y≈150), punho no início da coxa (y≈212) e ponta dos dedos no meio da
// coxa (y≈234); púbis no meio da altura (y≈190); joelho no meio da perna
// (y≈262, entre quadril 190 e tornozelo 330). Braços levemente afastados
// do tronco, com vão visível e mãos separadas da coxa, como no dashboard.
function bmSmooth(pts){
 const n=pts.length, mid=i=>[(pts[i][0]+pts[(i+1)%n][0])/2,(pts[i][1]+pts[(i+1)%n][1])/2];
 let d=`M${mid(n-1)[0]} ${mid(n-1)[1]}`;
 for(let i=0;i<n;i++){const m=mid(i);d+=` Q${pts[i][0]} ${pts[i][1]} ${m[0]} ${m[1]}`;}
 return d+"Z";
}
function bmMirrorPts(pts){return pts.map(([x,y])=>[200-x,y]).reverse()}
// Contorno direito do corpo, do topo da cabeça ao centro do quadril.
// Traçado contínuo: cabeça -> pescoço -> trapézio -> ombro -> braço ->
// mão -> axila -> tronco -> quadril -> perna -> pé -> entrepernas.
const BM_OUTLINE_R=[
 [100,4],[113,6],[120,14],[121,26],[118,38],[112,46],[111,52],[114,57],[122,59],[136,62],[148,68],[156,78],[159,94],[158,116],[159,138],
 [160,158],[161,180],[160,200],[161,212],[159,228],[153,235],[146,231],[144,216],[147,198],[146,176],[145,156],[143,134],
 [140,116],[134,104],[133,120],[130,140],[127,156],[128,172],
 [133,188],[135,208],[133,232],[129,254],[130,276],[126,300],
 [121,320],[127,334],[123,342],[108,343],[103,336],[102,320],
 [102,298],[101,276],[101,252],[100,228],[100,206],[100,192]
];
const BM_SILHOUETTE_D=bmSmooth([...BM_OUTLINE_R,...bmMirrorPts(BM_OUTLINE_R.slice(1,-1))]);
// Regiões musculares internas (metade direita; espelhadas ao desenhar).
// Estendem-se até além do contorno e são recortadas pela silhueta, então
// encostam flush no corpo e umas nas outras, como no dashboard principal.
// Braço angulado para fora: deltoide/bíceps/antebraço acompanham o afastamento.
const BM_REGIONS_FRONT={
 neck:[[100,42],[112,42],[114,60],[100,62]],
 trapezius:[[100,52],[118,54],[140,66],[132,76],[112,66],[100,62]],
 deltoids:[[128,62],[146,64],[158,76],[161,96],[154,112],[138,110],[130,96],[128,78]],
 chest:[[100,68],[118,64],[133,70],[136,86],[130,100],[116,108],[100,108]],
 biceps:[[137,108],[155,106],[158,130],[155,152],[141,152],[137,130]],
 forearm:[[141,152],[155,152],[157,180],[156,202],[144,202],[142,176]],
 abs:[[100,104],[112,104],[111,158],[100,160]],
 pelvis:[[100,156],[119,162],[129,180],[128,196],[100,198]],
 obliques:[[112,106],[127,112],[128,140],[123,162],[111,156]],
 quadriceps:[[101,184],[118,180],[132,190],[134,216],[128,248],[118,262],[106,260],[101,230]],
 adductors:[[100,196],[108,208],[107,244],[100,246]],
 calves:[[102,260],[120,256],[128,276],[124,304],[114,322],[106,318],[102,292]]
};
const BM_REGIONS_BACK={
 neck:[[100,42],[112,42],[114,60],[100,62]],
 trapezius:[[100,52],[119,54],[142,72],[130,94],[100,116]],
 deltoids:[[128,62],[146,64],[158,76],[161,96],[154,112],[138,110],[130,96],[128,78]],
 triceps:[[137,108],[155,106],[158,130],[155,152],[141,152],[137,130]],
 forearm:[[141,152],[155,152],[157,180],[156,202],[144,202],[142,176]],
 "upper-back":[[100,88],[118,78],[136,88],[138,112],[128,142],[112,160],[100,164]],
 "lower-back":[[100,146],[113,148],[113,182],[100,184]],
 gluteal:[[100,178],[122,174],[135,188],[132,210],[110,218],[100,204]],
 hamstring:[[102,212],[125,212],[131,238],[124,260],[106,258],[101,234]],
 adductors:[[100,212],[108,222],[107,248],[100,248]],
 calves:[[101,258],[120,254],[129,276],[122,306],[112,320],[104,314],[100,288]]
};
// Linhas anatômicas sutis dentro do corpo (gominhos, esterno, coluna).
const BM_LINES_FRONT=["M100 68V104","M89 120H111","M89 136H111","M90 152H110","M100 108V156"];
const BM_LINES_BACK=["M100 56V184","M100 198V212"];
let bmClipSeq=0;
function bmRegionPaths(regions,slug){
 const pts=regions[slug]; if(!pts) return "";
 const full=slug==="trapezius"||slug==="neck"
   ? [...pts,...bmMirrorPts(pts.slice(1,-1))] : null;
 if(full) return `<path d="${bmSmooth(full)}"/>`;
 return `<path d="${bmSmooth(pts)}"/><path d="${bmSmooth(bmMirrorPts(pts))}"/>`;
}
function bmFigure(regions,lines,primarySlug,secondarySlugs,tx){
 const clipId=`bmClip${++bmClipSeq}`;
 const neutral=Object.keys(regions).map(s=>`<g class="bm-neutral">${bmRegionPaths(regions,s)}</g>`).join("");
 const secondary=secondarySlugs.map(s=>`<g class="bm-secondary">${bmRegionPaths(regions,s)}</g>`).join("");
 const primary=primarySlug?`<g class="bm-primary">${bmRegionPaths(regions,primarySlug)}</g>`:"";
 const detail=lines.map(d=>`<path class="bm-detail" d="${d}"/>`).join("");
 return `<g transform="translate(${tx} 0)">
 <clipPath id="${clipId}"><path d="${BM_SILHOUETTE_D}"/></clipPath>
 <path class="bm-sil" d="${BM_SILHOUETTE_D}"/>
 <g clip-path="url(#${clipId})">${neutral}${secondary}${primary}${detail}</g>
 <path class="bm-outline" d="${BM_SILHOUETTE_D}"/></g>`;
}
function bodyMapSVG(muscles){
 const primary=muscles[0], primarySlug=bmSlugOf(primary);
 if(!primarySlug) return "";
 const secondarySlugs=[...new Set(muscles.slice(1).map(bmSlugOf).filter(s=>s&&s!==primarySlug))];
 return `<div class="body-map" role="img" aria-label="Mapa corporal, frente e costas. Músculo principal: ${esc(primary)}. Também trabalha: ${esc(muscles.slice(1).join(", ")||"nenhum outro")}">
 <svg viewBox="0 0 420 362" aria-hidden="true" focusable="false">
 ${bmFigure(BM_REGIONS_FRONT,BM_LINES_FRONT,primarySlug,secondarySlugs,5)}
 ${bmFigure(BM_REGIONS_BACK,BM_LINES_BACK,primarySlug,secondarySlugs,215)}
 <text class="bm-label" x="105" y="356" text-anchor="middle">FRENTE</text>
 <text class="bm-label" x="315" y="356" text-anchor="middle">COSTAS</text></svg></div>`;
}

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
 [/bench press|push[- ]?ups?|incline.*press|decline.*press|chest press|dumbbell press/,["Peitoral maior","Deltoide anterior","Tríceps"]],
 [/barbell row|dumbbell row|seated row|cable row/,["Dorsais (latíssimo do dorso)","Trapézio médio e romboides","Deltoide posterior","Bíceps braquial"]],
 [/pull[- ]?ups?|chin[- ]?ups?|lat pulldown/,["Dorsais (latíssimo do dorso)","Bíceps braquial","Deltoide posterior"]],
 [/romanian deadlift|rdl/,["Posteriores de coxa (isquiotibiais)","Glúteo máximo","Eretores da espinha (lombar)"]],
 [/deadlift/,["Posteriores de coxa (isquiotibiais)","Glúteo máximo","Eretores da espinha (lombar)","Trapézio"]],
 [/leg curl|hamstring curl/,["Posteriores de coxa (isquiotibiais)","Gastrocnêmio"]],
 [/leg extension/,["Quadríceps (reto femoral e vastos)"]],
 [/squat|lunge|leg press/,["Quadríceps","Glúteo máximo","Adutores da coxa"]],
 [/overhead press|shoulder press|military press/,["Deltoide anterior e lateral","Tríceps","Trapézio superior"]],
 [/lateral raise|side raise/,["Deltoide lateral","Trapézio superior"]],
 [/front raise/,["Deltoide anterior","Peitoral superior"]],
 [/rear delt|reverse fly/,["Deltoide posterior","Trapézio médio e romboides"]],
 [/bicep curl|hammer curl|preacher curl/,["Bíceps braquial","Braquial","Antebraços"]],
 [/tricep|skull crusher/,["Tríceps — cabeça lateral","Tríceps — cabeça longa"]],
 [/calf raise|calf press/,["Gastrocnêmio (panturrilha)","Sóleo"]],
 [/plank|crunch|sit[- ]?ups?|leg raise/,["Reto abdominal","Oblíquos","Transverso do abdômen"]],
 [/hip thrust|glute bridge/,["Glúteo máximo","Posteriores de coxa (isquiotibiais)"]],
 [/shrug/,["Trapézio superior","Pescoço"]],
 [/panturrilha.*(sentad|soleo)|soleo/,["Sóleo (panturrilha)","Gastrocnêmio"]],
 [/panturrilha|gemeos/,["Gastrocnêmio (panturrilha)","Sóleo"]],
 [/abdominal infra|infra na torre|elevacao de pernas|abdominal.*inferior/,["Reto abdominal inferior","Oblíquos","Flexores do quadril"]],
 [/abdominal|prancha|core|crunch/,["Reto abdominal","Oblíquos","Transverso do abdômen"]],
 [/obliquo|rotacao.*tronco|lenhador/,["Oblíquos","Reto abdominal"]],
 [/lombar|banco romano|hiperextensao/,["Eretores da espinha (lombar)","Glúteo máximo","Posteriores de coxa (isquiotibiais)"]],
 [/meio terra|rack pull/,["Eretores da espinha (lombar)","Glúteo máximo","Posteriores de coxa (isquiotibiais)","Trapézio"]],
 [/terra sumo/,["Glúteo máximo","Quadríceps","Adutores da coxa","Eretores da espinha (lombar)","Trapézio"]],
 [/stiff|romeno|good morning/,["Posteriores de coxa (isquiotibiais)","Glúteo máximo","Eretores da espinha (lombar)"]],
 [/levantamento terra|terra/,["Posteriores de coxa (isquiotibiais)","Glúteo máximo","Eretores da espinha (lombar)","Quadríceps","Trapézio"]],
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
 [/triceps.*(pulley|corda|pushdown)|pushdown/,["Tríceps — cabeça lateral","Tríceps — cabeça longa"]],
 [/pulley|puxada|barra fixa|pulldown|pull up|chin up/,["Dorsais (latíssimo do dorso)","Bíceps braquial","Deltoide posterior","Trapézio"]],
 [/supino inclinado|crucifixo inclinado/,["Peitoral superior","Deltoide anterior","Tríceps"]],
 [/supino declinado|crucifixo declinado/,["Peitoral inferior","Deltoide anterior","Tríceps"]],
 [/supino.*fechado/,["Tríceps","Peitoral maior","Deltoide anterior"]],
 [/crossover inclinado/,["Peitoral superior","Deltoide anterior"]],
 [/crossover|crucifixo no cross/,["Peitoral maior","Deltoide anterior"]],
 [/flexao nordica|nordic/,["Posteriores de coxa (isquiotibiais)","Gastrocnêmio"]],
 [/manguito|rotacao (externa|interna)/,["Manguito rotador","Deltoide posterior"]],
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
 let n=normalizeName(typeof ex==="string"?ex:ex?.name);
 // Typos e espaços colados: corrige o óbvio antes de mapear, sem inventar
 n=n.replace(/\b(elvacao|elevcao)\b/g,"elevacao").replace(/\bflxora\b/g,"flexora")
    .replace(/\btera\b/g,"terra").replace(/\bflxao\b/g,"flexao").replace(/\btrceps\b/g,"triceps").replace(/\bdubbell\b/g,"dumbbell")
    .replace(/\b(legpress|barrafixa|tricepspulley|levantamentoterra|benchpress|supinoinclinado|supinoreto|cadeiraextensora|mesaflexora|elevacaolateral|elevacaofrontal|roscadireta|agachamentolivre|panturrilhaempe|crucifixoinvertido|meioterra)\b/g,
      m=>({"legpress":"leg press","barrafixa":"barra fixa","tricepspulley":"triceps pulley","levantamentoterra":"levantamento terra","benchpress":"bench press","supinoinclinado":"supino inclinado","supinoreto":"supino reto","cadeiraextensora":"cadeira extensora","mesaflexora":"mesa flexora","elevacaolateral":"elevacao lateral","elevacaofrontal":"elevacao frontal","roscadireta":"rosca direta","agachamentolivre":"agachamento livre","panturrilhaempe":"panturrilha em pe","crucifixoinvertido":"crucifixo invertido","meioterra":"meio terra"}[m]||m));
 const firstPart=n.split("+")[0].trim();
 for(const [re,muscles] of MUSCLE_RULES){ if(re.test(firstPart)) return [...muscles]; }
 // Fuzzy: typo/colado -> exercício conhecido mais próximo (biblioteca + aliases EN).
 // Só aceita distância pequena; lixo continua "Corpo todo", sem inventar.
 const canon=[...Object.values(LIBRARY).flat(),
  "Bench Press","Incline Dumbbell Press","Push-ups","Barbell Row","Pull-ups","Lat Pulldown","Squat","Deadlift",
  "Romanian Deadlift","Leg Press","Overhead Press","Lateral Raise","Bicep Curl","Tricep Pushdown","Plank",
  "Face Pulls","Calf Raises","Leg Curl","Supino reto com barra","Tríceps pulley","Levantamento terra","Stiff"];
 const spaceless=s=>s.replace(/[^a-z0-9]/g,"");
 const target=spaceless(firstPart);
 const lev=(x,y)=>{const d=Array.from({length:y.length+1},(_,i)=>i);
   for(let i=1;i<=x.length;i++){let prev=d[0];d[0]=i;
     for(let j=1;j<=y.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(x[i-1]===y[j-1]?0:1));prev=t;}}
   return d[y.length];};
 let best=null,bestD=99;
 for(const c of canon){const cn=spaceless(normalizeName(c));const dist=lev(target,cn);
   if(dist<bestD){bestD=dist;best=c;}}
 if(best&&bestD<=Math.max(1,Math.floor(target.length/6))){
   const bn=normalizeName(best);
   for(const [re,muscles] of MUSCLE_RULES){ if(re.test(bn)) return [...muscles]; }
 }
 return ["Corpo todo"];
}
function exerciseParts(ex){
 const name=typeof ex==="string"?ex:(ex?.name||"");
 return String(name).split("+").map(p=>p.trim()).filter(Boolean);
}
function bodyMapCardHTML(ex,partIndex=0){
 const parts=exerciseParts(ex);
 const idx=Math.min(Math.max(partIndex,0),Math.max(parts.length-1,0));
 const muscles=musclesForExercise(parts[idx]||ex);
 if(!bmSlugOf(muscles[0])) return "";
 const secondary=muscles.slice(1);
 const selector=parts.length>1?`<div class="bm-parts" role="group" aria-label="Parte do exercício composto">${parts.map((p,i)=>`<button type="button" class="bm-part ${i===idx?"active":""}" data-bm-part="${i}" aria-pressed="${i===idx}">${i+1}ª parte · ${esc(p)}</button>`).join("")}</div>`:"";
 return `<div class="bodymap" id="bodymapCard">${selector}${bodyMapSVG(muscles)}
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
 "isometria":"Isometria: mantenha a posição e a contração sem movimentar a carga.",
 "3/7":"3/7: faça 3 repetições, descanse 15 segundos, depois 4, 5, 6 e 7 repetições, sempre descansando 15 segundos entre elas. Use um peso desafiador, mas que você consiga controlar (cerca de 70% do seu máximo). Depois descanse bem e repita tudo por 3 rodadas."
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
 const mine=logsOfExercise(ex).filter(l=>Number(l.load_kg)>0).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 return mine[0]?.load_kg||"";
}


// ===== Histórico de treinos e troca de treino =====
// Versões anteriores ficam na tabela workout_history do banco (RLS por
// pessoa), com cache/fallback neste aparelho. Logs/cargas nunca são
// apagados numa troca — só os exercícios atuais são substituídos.
let workoutHistoryCache=null, workoutHistoryFromDb=false;
const WORKOUT_HISTORY_MAX_BYTES=240*1024;
function accountKey(prefix){return prefix+"-"+(user&&user.id?user.id:"local")}
function exercisesSignature(list){
 const raw=(list||[]).map(e=>[e.workout,e.position,e.name,e.sets_reps].join("|")).sort().join(";");
 let h=0; for(let i=0;i<raw.length;i++){h=((h<<5)-h+raw.charCodeAt(i))|0}
 return "v"+(list||[]).length+"-"+(h>>>0).toString(36);
}
function loadWorkoutHistory(){
 try{const v=JSON.parse(localStorage.getItem(accountKey("tga-workout-history"))||"[]");
  return Array.isArray(v)?v.filter(x=>x&&Array.isArray(x.exercises)).slice(0,10):[]}catch(e){return[]}
}
function saveWorkoutHistory(list){
 try{localStorage.setItem(accountKey("tga-workout-history"),JSON.stringify(list.slice(0,10)));return true}catch(e){return false}
}
function snapshotCurrentWorkout(reason){
 return {id:Date.now()+"-"+Math.random().toString(36).slice(2,8),
  saved_at:new Date().toISOString(),date:todayISO(),reason:reason||"substituído",
  signature:exercisesSignature(exercises),logs_count:logs.length,
  workout_meta:JSON.parse(JSON.stringify(workoutMeta||{})),
  exercises:exercises.map(e=>({workout:e.workout,position:e.position,name:e.name,key:e.key||"",
    sets_reps:e.sets_reps||"",technique:e.technique||"",rest:e.rest||"",plan_load:e.plan_load||"",
    video_url:e.video_url||"",video_author:e.video_author||""}))};
}
function historyKeyOf(h){return (h&&h.id)||((h&&h.signature||"")+"|"+(h&&h.date||""))}
async function fetchWorkoutHistory(){
 const local=loadWorkoutHistory();
 if(!sb||!user){workoutHistoryCache=local;workoutHistoryFromDb=false;return local}
 try{
  const {data,error}=await sb.from("workout_history")
   .select("id,created_at,snapshot,label").eq("user_id",user.id)
   .order("created_at",{ascending:false}).limit(10);
  if(error)throw error;
  let db=(data||[]).map(r=>({...r.snapshot,db_id:r.id,
    saved_at:r.snapshot&&r.snapshot.saved_at||r.created_at,
    date:(r.snapshot&&r.snapshot.date)||String(r.created_at).slice(0,10)}))
   .filter(h=>h&&Array.isArray(h.exercises));
  // Migra histórico local antigo uma vez, sem duplicar (id do snapshot)
  const known=new Set(db.map(historyKeyOf));
  const missing=local.filter(h=>!known.has(historyKeyOf(h))&&
    JSON.stringify(h).length<=WORKOUT_HISTORY_MAX_BYTES);
  if(missing.length){
   const ins=await sb.from("workout_history").insert(missing.map(h=>({
    user_id:user.id,snapshot:h,label:(h.reason||"treino anterior").slice(0,120)})));
   if(!ins.error){
    const again=await sb.from("workout_history")
     .select("id,created_at,snapshot,label").eq("user_id",user.id)
     .order("created_at",{ascending:false}).limit(10);
    if(!again.error&&again.data)db=again.data.map(r=>({...r.snapshot,db_id:r.id,
      saved_at:r.snapshot&&r.snapshot.saved_at||r.created_at,
      date:(r.snapshot&&r.snapshot.date)||String(r.created_at).slice(0,10)}))
      .filter(h=>h&&Array.isArray(h.exercises));
   }
  }
  workoutHistoryCache=db.slice(0,10); workoutHistoryFromDb=true;
  saveWorkoutHistory(workoutHistoryCache); // cache p/ fallback offline
  return workoutHistoryCache;
 }catch(e){
  workoutHistoryCache=local; workoutHistoryFromDb=false; return local;
 }
}
async function archiveCurrentWorkout(reason){
 if(!exercises.length)return true;
 const snap=snapshotCurrentWorkout(reason);
 if(JSON.stringify(snap).length>WORKOUT_HISTORY_MAX_BYTES)return false;
 const hist=workoutHistoryCache||await fetchWorkoutHistory();
 if(hist[0]&&hist[0].signature===snap.signature&&hist[0].date===snap.date)return true; // retry não duplica
 if(sb&&user){
  const {data,error}=await sb.from("workout_history").insert({
   user_id:user.id,snapshot:snap,label:(reason||"treino anterior").slice(0,120)}).select("id").single();
  if(!error){
   snap.db_id=data&&data.id;
   workoutHistoryCache=[snap,...hist].slice(0,10); workoutHistoryFromDb=true;
   saveWorkoutHistory(workoutHistoryCache); return true;
  }
  // banco falhou: fallback local, troca não perde o anterior
 }
 const ok=saveWorkoutHistory([snap,...loadWorkoutHistory()]);
 if(ok)workoutHistoryCache=[snap,...hist].slice(0,10);
 return ok;
}
// ===== Arquivo do treino (salvar no celular / enviar de volta) =====
const WORKOUT_FILE_MAX_BYTES=1024*1024;
function workoutFilePayload(snap){
 return {app:"TGA Fit",type:"tga-fit-treino",version:1,
  exported_at:new Date().toISOString(),date:snap.date||todayISO(),
  workout_meta:snap.workout_meta||{},exercises:snap.exercises||[]};
}
function workoutFileName(snap){
 const d=validISODate(snap&&snap.date)?snap.date:todayISO();
 return "tga-fit-treino-"+d+".json";
}
async function saveWorkoutFile(snap){
 if(!snap||!snap.exercises||!snap.exercises.length){showBanner("Não há treino para salvar em arquivo.");return false}
 const filename=workoutFileName(snap);
 const blob=new Blob([JSON.stringify(workoutFilePayload(snap),null,2)],{type:"application/json"});
 try{
  const file=new File([blob],filename,{type:"application/json"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
   await navigator.share({files:[file],title:"Treino - TGA Fit"});
   showBanner("Arquivo do treino pronto: "+esc(filename),true); return true;
  }
 }catch(err){
  if(err&&err.name==="AbortError")return false; // cancelou: não força download
 }
 const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename;
 document.body.appendChild(a); a.click(); a.remove();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 showBanner("Arquivo do treino baixado: "+esc(filename)+". Guarde no celular para enviar de volta quando quiser.",true);
 return true;
}
// Valida e limpa um arquivo de treino enviado. Nunca confia no conteúdo:
// limites, letras A-F, campos cortados, vídeo só Instagram, nome ofensivo fora.
function validateWorkoutFileData(data){
 if(!data||typeof data!=="object"||Array.isArray(data))throw new Error("esse arquivo não é um treino do TGA Fit.");
 if(data.type&&data.type!=="tga-fit-treino")throw new Error("esse arquivo não é um treino do TGA Fit.");
 const raw=Array.isArray(data.exercises)?data.exercises:null;
 if(!raw||!raw.length)throw new Error("não encontrei exercícios nesse arquivo.");
 if(raw.length>240)throw new Error("arquivo com exercícios demais (máx. 240).");
 const metaIn=(data.workout_meta&&typeof data.workout_meta==="object"&&!Array.isArray(data.workout_meta))?data.workout_meta:{};
 const workout_meta={};
 for(const letter of ["A","B","C","D","E","F"]){
  const m=metaIn[letter];
  if(m&&typeof m==="object")workout_meta[letter]={day:clamp(m.day,30),focus:clamp(m.focus,60)};
 }
 const byWorkout={};
 for(const item of raw){
  if(!item||typeof item!=="object"||Array.isArray(item))continue;
  const letter=String(item.workout||"A").trim().toUpperCase();
  if(!/^[A-F]$/.test(letter))continue;
  if(typeof item.name!=="string")continue; // nome não-string não vira exercício
  const name=clamp(item.name.trim(),110);
  if(!name)continue;
  if(isBlockedName(name))throw new Error("o arquivo tem nome de exercício ofensivo; remova para importar.");
  byWorkout[letter]=byWorkout[letter]||[];
  if(byWorkout[letter].length>=40)continue;
  if(byWorkout[letter].some(e=>normalizeName(e.name)===normalizeName(name)))continue;
  byWorkout[letter].push({
   workout:letter,position:byWorkout[letter].length+1,name,
   key:window.TGAWorkoutParser?window.TGAWorkoutParser.slug(name):normalizeName(name).replace(/[^a-z0-9]+/g,"-"),
   sets_reps:clamp(item.sets_reps,60),technique:clamp(item.technique,90),
   rest:clamp(item.rest,30),plan_load:clamp(item.plan_load,60),
   video_url:safeVideoUrl(item.video_url)||(videoForExercise(name)?.url||""),video_author:clamp(item.video_author,60)||(videoForExercise(name)?.author||"")});
 }
 const rows=["A","B","C","D","E","F"].flatMap(l=>byWorkout[l]||[]);
 if(!rows.length)throw new Error("não encontrei exercícios válidos nesse arquivo.");
 for(const l of Object.keys(workout_meta))if(!byWorkout[l])delete workout_meta[l];
 if(Object.values(workout_meta).some(m=>isBlockedName(m.focus)))throw new Error("o arquivo tem foco de treino ofensivo; remova para importar.");
 const date=validISODate(String(data.date||"").slice(0,10))?String(data.date).slice(0,10):null;
 return {rows,workout_meta,date};
}
async function onWorkoutFileChosen(file){
 if(!file)return;
 if(sb&&!user){showBanner("Entre na sua conta primeiro para importar o arquivo na sua conta.");return}
 if(file.size>WORKOUT_FILE_MAX_BYTES){showBanner("Arquivo muito grande para um treino (máx. 1 MB). Nada foi importado.");return}
 if(!/\.json$/i.test(file.name)&&file.type&&file.type!=="application/json"){
  showBanner("Envie o arquivo .json do treino que você salvou. Nada foi importado.");return}
 let parsed;
 try{
  parsed=validateWorkoutFileData(JSON.parse(await file.text()));
 }catch(err){
  showBanner("Não consegui importar esse arquivo: "+esc(err&&err.message?err.message:"arquivo inválido.")+" Nada foi alterado.");
  return;
 }
 const letters=[...new Set(parsed.rows.map(e=>e.workout))].sort();
 const focus=letters.map(l=>{const f=parsed.workout_meta[l]&&parsed.workout_meta[l].focus;
  return "Treino "+l+(f?" ("+f+")":"")}).join(" · ");
 const list=parsed.rows.map(e=>`<li>Treino ${esc(e.workout)} · ${esc(e.name)}${e.sets_reps?" — "+esc(e.sets_reps):""}</li>`).join("");
 confirmWorkoutSwap({
  title:"Importar treino do arquivo?",
  text:"Arquivo"+(parsed.date?" de "+fmtDate(parsed.date):"")+": "+parsed.rows.length+" exercício(s) em "+
       letters.length+" treino(s)"+(focus?" — "+focus:"")+". Ele vira o treino atual; "+
       (exercises.length?"o de hoje vai para o histórico da sua conta e ":"")+
       "nenhuma carga registrada é apagada. Confira a lista antes de confirmar.",
  extraHTML:`<details class="howto" open><summary>Exercícios do arquivo</summary><ul class="history-ex-list">${list}</ul></details>`,
  confirmLabel:exercises.length?"Importar e guardar o atual":"Importar este treino",
  saveCurrentFile:exercises.length>0,
  onConfirm:async()=>{
   const ok=await replaceCurrentExercises(parsed.rows,parsed.workout_meta,"substituído por arquivo");
   if(ok)finishWorkoutSwap("✓ Treino do arquivo importado. Suas cargas foram mantidas.");
  }});
}
function bindWorkoutFileInput(scope){
 (scope||document).querySelectorAll("[data-workout-file-input]").forEach(input=>{
  input.addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";onWorkoutFileChosen(f)});
 });
}
function setCurrentWorkoutSince(date){
 try{localStorage.setItem(accountKey("tga-current-workout"),
  JSON.stringify({since:date||todayISO(),signature:exercisesSignature(exercises)}))}catch(e){}
}
function currentWorkoutSince(){
 if(!exercises.length)return null;
 const sig=exercisesSignature(exercises);
 try{const v=JSON.parse(localStorage.getItem(accountKey("tga-current-workout"))||"null");
  if(v&&v.signature===sig&&validISODate(v.since))return v.since}catch(e){}
 const created=exercises.map(e=>String(e.created_at||"").slice(0,10)).filter(validISODate).sort();
 if(created.length)return created[0];
 const firstLog=logs.map(l=>l.date).filter(validISODate).sort();
 return firstLog.length?firstLog[0]:null; // sem data conhecida, não inventa
}
function addMonthsISO(iso,n){
 const d=parseISO(iso), day=d.getDate();
 d.setDate(1); d.setMonth(d.getMonth()+n);
 const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
 d.setDate(Math.min(day,last)); return isoOf(d);
}
function twoMonthNotice(){
 const since=currentWorkoutSince();
 if(!since||since>addMonthsISO(todayISO(),-2))return null;
 let dismissed=""; try{dismissed=localStorage.getItem(accountKey("tga-2month-dismissed"))||""}catch(e){}
 if(dismissed===exercisesSignature(exercises))return null; // dispensou: não volta pra este treino
 return {since};
}
function dismissTwoMonthNotice(){
 try{localStorage.setItem(accountKey("tga-2month-dismissed"),exercisesSignature(exercises))}catch(e){}
}
function startNewWorkout(){
 if(sb&&!user){showBanner("Entre na sua conta primeiro para trocar o treino da sua conta.");return}
 replacingWorkout=exercises.length>0;
 onboardingStep="choose"; draftWorkouts=[]; draftSource=""; onboardingMessage="";
 detailExercise=null; persistDraft();
 transitionTo(()=>{render();window.scrollTo({top:0})});
}
function cancelNewWorkout(){
 replacingWorkout=false; onboardingStep="choose"; draftWorkouts=[]; onboardingMessage="";
 try{localStorage.removeItem("tga-draft")}catch(e){}
 tab="Resumo"; transitionTo(()=>{render();window.scrollTo({top:0})});
}
// Substitui os exercícios atuais. Arquiva o atual antes; se a inserção
// falhar no banco, reinsere o anterior. Logs não são tocados.
async function replaceCurrentExercises(rows,newMeta,reason){
 if(!await archiveCurrentWorkout(reason)){
  showBanner("Não consegui guardar o treino atual no histórico. Nada foi substituído.");
  return false;
 }
 const oldRows=snapshotCurrentWorkout(reason).exercises;
 if(sb&&user){
  const del=await sb.from("exercises").delete().eq("user_id",user.id);
  if(del.error){showBanner("Não consegui substituir: "+esc(del.error.message)+". Seu treino atual continua como estava.");return false}
  const ins=await sb.from("exercises").insert(rows.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}))).select();
  if(ins.error){
   const back=await sb.from("exercises").insert(oldRows.map(e=>({user_id:user.id,...e})));
   try{await loadFromSupabase()}catch(_){}
   showBanner(back.error
     ?"A troca falhou e a restauração também: "+esc(ins.error.message)+". O treino anterior está no Histórico de treinos."
     :"A troca falhou ("+esc(ins.error.message)+") e seu treino anterior foi restaurado. Nada se perdeu.");
   render(); return false;
  }
  exercises=ins.data||rows;
 }else if(!sb){
  exercises=rows; saveLocalData(); // logs preservados
 }else{
  showBanner("Entre na sua conta para salvar o treino."); return false;
 }
 workoutMeta=newMeta||{}; saveWorkoutMeta(); sanitizeData(); deriveWorkouts();
 setCurrentWorkoutSince(todayISO());
 return true;
}
function finishWorkoutSwap(message){
 replacingWorkout=false; onboardingStep="choose"; draftWorkouts=[]; draftSource=""; onboardingMessage="";
 try{localStorage.removeItem("tga-draft")}catch(e){}
 tab="Resumo"; detailExercise=null; render(); window.scrollTo({top:0});
 showBanner(message,true);
}
function historySummary(h){
 const letters=[...new Set(h.exercises.map(e=>e.workout))].sort();
 const focus=letters.map(l=>{const f=h.workout_meta&&h.workout_meta[l]&&h.workout_meta[l].focus;
  return "Treino "+l+(f?" ("+f+")":"")}).join(" · ");
 return {letters,focus};
}
async function openWorkoutHistory(){
 showModal("Histórico de treinos",`<p class="muted">Carregando versões anteriores…</p>`);
 const hist=await fetchWorkoutHistory();
 const body=hist.length?hist.map((h,i)=>{
  const sum=historySummary(h);
  return `<div class="history-item">
   <p><b>${esc(fmtDate(h.date))}</b> · ${sum.letters.length} treino(s) · ${h.exercises.length} exercício(s)</p>
   <p class="small muted">${esc(sum.focus)}${h.logs_count?" · "+h.logs_count+" registro(s) de carga na época":""}</p>
   <details class="howto"><summary>Ver exercícios</summary>
    <ul class="history-ex-list">${h.exercises.slice().sort((a,b)=>String(a.workout).localeCompare(String(b.workout))||(a.position||0)-(b.position||0))
      .map(e=>`<li>Treino ${esc(e.workout)} · ${esc(e.name)}${e.sets_reps?" — "+esc(e.sets_reps):""}</li>`).join("")}</ul>
   </details>
   <div class="row">
    <button class="primary" data-restore-history="${i}" type="button">Restaurar este treino</button>
    <button class="ghost" data-download-history="${i}" type="button">Salvar em arquivo</button>
   </div></div>`;
 }).join(""):`<p class="muted">Nenhuma versão anterior guardada ainda. Ao adicionar um novo treino, o atual fica aqui.</p>`;
 showModal("Histórico de treinos",`
  <p class="small muted">${workoutHistoryFromDb?"Versões anteriores ficam guardadas na sua conta, no banco — sair da conta ou trocar de celular não apaga.":"Não consegui ler o banco agora; mostrando a cópia deste aparelho."} Suas cargas registradas nunca são apagadas numa troca.</p>
  <div class="row">
   ${exercises.length?`<button class="ghost" id="saveCurrentWorkoutFile" type="button">Salvar treino atual em arquivo</button>`:""}
   <label class="ghost file-btn">Enviar arquivo de treino<input data-workout-file-input type="file" accept="application/json,.json" hidden></label>
  </div>
  ${body}`);
 $("#saveCurrentWorkoutFile")?.addEventListener("click",e=>{
  if(e.currentTarget.disabled)return; e.currentTarget.disabled=true;
  saveWorkoutFile(snapshotCurrentWorkout("arquivo")).finally(()=>{const b=$("#saveCurrentWorkoutFile");if(b)b.disabled=false});
 });
 bindWorkoutFileInput();
 document.querySelectorAll("[data-download-history]").forEach(b=>b.addEventListener("click",()=>{
  const h=(workoutHistoryCache||[])[Number(b.dataset.downloadHistory)]; if(!h||b.disabled)return;
  b.disabled=true; saveWorkoutFile(h).finally(()=>{b.disabled=false});
 }));
 document.querySelectorAll("[data-restore-history]").forEach(b=>b.addEventListener("click",()=>{
  const h=(workoutHistoryCache||[])[Number(b.dataset.restoreHistory)]; if(!h)return;
  confirmWorkoutSwap({
   title:"Restaurar treino anterior?",
   text:"O treino de "+fmtDate(h.date)+" ("+h.exercises.length+" exercício(s)) volta a ser o atual. "+
        "O treino de hoje vai para o histórico da sua conta e nenhuma carga registrada é apagada.",
   confirmLabel:"Restaurar e guardar o atual",saveCurrentFile:exercises.length>0,
   onConfirm:async()=>{
    const ok=await replaceCurrentExercises(h.exercises.map(e=>({...e})),
      JSON.parse(JSON.stringify(h.workout_meta||{})),"restaurado");
    if(ok)finishWorkoutSwap("✓ Treino anterior restaurado. O de hoje ficou no histórico e suas cargas foram mantidas.");
   }});
 }));
}
function confirmWorkoutSwap({title,text,confirmLabel,onConfirm,extraHTML,saveCurrentFile}){
 showModal(title,`<p>${esc(text)}</p>${extraHTML||""}
  ${saveCurrentFile?`<div class="row"><button class="ghost" id="saveOldWorkoutFile" type="button">Salvar treino atual em arquivo</button></div>
  <p class="small muted">Opcional: guarde o arquivo no celular antes de trocar. Depois é só enviar esse arquivo em Histórico de treinos ou Adicionar novo treino.</p>`:""}
  <div class="row"><button class="primary" id="confirmSwap" type="button">${esc(confirmLabel)}</button></div>`);
 $("#saveOldWorkoutFile")?.addEventListener("click",e=>{
  if(e.currentTarget.disabled)return; e.currentTarget.disabled=true;
  saveWorkoutFile(snapshotCurrentWorkout("arquivo")).finally(()=>{const b=$("#saveOldWorkoutFile");if(b)b.disabled=false});
 });
 $("#confirmSwap").addEventListener("click",async e=>{
  if(busy||e.currentTarget.disabled)return;
  e.currentTarget.disabled=true; busy=true;
  try{closeModal(); await onConfirm();}
  finally{busy=false}
 });
}

// ===== Onboarding =====
function emptyDraft(){return [{letter:"A",day:"",focus:"",exercises:[]}]}
function draftCount(){return draftWorkouts.reduce((n,w)=>n+w.exercises.length,0)}
function onboardingHTML(){
 const firstName=(profile.display_name&&profile.display_name!=="Seu nome")?profile.display_name.split(" ")[0]:"";
 let body="";
 if(onboardingStep==="choose"){
  body=`${onboardingMessage?`<div class="notice" role="alert">${onboardingMessage}</div>`:""}<div class="onboard-grid">
   <button class="onboard-card" data-onboard="pdf" type="button"><span class="onboard-icon">PDF</span><b>Importar PDF com texto</b><small>Funciona em PDF com texto selecionável. Foto ou scan sem texto não é reconhecido.</small></button>
   <button class="onboard-card" data-onboard="ai" type="button"><span class="onboard-icon">IA</span><b>Usar sua IA preferida</b><small>Copie o prompt, cole a resposta e revise.</small></button>
   <button class="onboard-card" data-onboard="manual" type="button"><span class="onboard-icon">+</span><b>Montar manualmente</b><small>Crie os treinos e escolha da biblioteca.</small></button>
   <label class="onboard-card file-card"><span class="onboard-icon">JSON</span><b>Enviar arquivo de treino</b><small>Arquivo .json que você salvou antes no celular.</small><input data-workout-file-input type="file" accept="application/json,.json" hidden></label>
  </div>
  ${sb&&!user?(isStandaloneApp()?`<div class="card login-card"><p class="muted">Você está no modo tela inicial.</p><div class="row login-row"><button class="primary" id="onboardLogin" type="button">Gerar código via navegador</button></div></div>`:`<div class="card login-card"><h2>Entre para salvar na sua conta</h2><p class="muted">Seu treino fica ligado ao seu e-mail e só você enxerga.</p><div class="row login-row"><button class="primary" id="onboardLogin" type="button">Entrar com Google</button><button class="ghost" id="onboardEmailLogin" type="button">Entrar com código por e-mail</button></div></div>`):""}`;
 }else if(onboardingStep==="pdf"){
  body=`<div class="card onboard-panel"><button class="back" data-onboard="choose" type="button">‹ Voltar</button><h2>Importar PDF com texto</h2>
  <p class="muted">O arquivo é lido no seu aparelho. Só PDF com texto selecionável é reconhecido; ficha em foto/imagem escaneada não tem texto para ler — nesse caso use o caminho da sua IA, que lê a imagem.</p>
  <label class="upload-box"><input id="pdfInput" type="file" accept="application/pdf,.pdf" hidden><b>${pdfBusy?"Lendo PDF…":"Escolher PDF do treino"}</b><small>Toque para procurar nos arquivos</small></label>
  ${onboardingMessage?`<div class="notice">${onboardingMessage}</div>`:""}
  <div class="row"><button class="ghost" data-onboard="ai" type="button">Usar minha IA</button><button class="ghost" data-onboard="manual" type="button">Montar manualmente</button></div></div>`;
 }else if(onboardingStep==="ai"){
  body=`<div class="card onboard-panel"><button class="back" data-onboard="choose" type="button">‹ Voltar</button><h2>Usar sua IA preferida</h2>
  <p class="muted">Copie o prompt, complete com seu treino na IA que você usa e cole a resposta aqui.</p>
  <details class="howto"><summary>Como funciona</summary>
   <ol class="howto-steps">
    <li>Abra a IA da sua preferência (ChatGPT, Claude, Gemini…).</li>
    <li>Anexe o PDF ou uma foto da sua ficha de treino.</li>
    <li>Cole o prompt abaixo na conversa com a IA.</li>
    <li>Copie a resposta que a IA gerar.</li>
    <li>Cole a resposta aqui embaixo.</li>
    <li>Revise os exercícios e salve seu treino.</li>
   </ol>
  </details>
  <textarea id="aiPrompt" class="textarea" rows="9" readonly>${esc(window.TGAWorkoutParser.AI_PROMPT)}</textarea>
  <button class="primary" id="copyPrompt" type="button">Copiar prompt</button>
  <label class="field-label" for="aiResponse">Resposta da IA</label>
  <textarea id="aiResponse" class="textarea" rows="9" placeholder="Treino A - Costas&#10;Remada curvada | 4x8-12 | 90s | progressão de carga"></textarea>
  ${onboardingMessage?`<div class="notice">${onboardingMessage}</div>`:""}
  <button class="primary wide" id="parseAi" type="button">Revisar treino colado</button></div>`;
 }else if(onboardingStep==="manual"||onboardingStep==="review"){
  body=reviewHTML(onboardingStep==="manual");
 }
 const hero=replacingWorkout
  ?`<div class="hero onboard-hero"><div class="kicker">Novo treino</div><h1>Adicionar novo treino</h1><p>Importe ou monte o próximo treino. Antes de substituir, você confirma: o atual fica no Histórico de treinos da sua conta e nenhuma carga registrada é apagada.</p>
    <button class="ghost" id="cancelNewWorkout" type="button">‹ Voltar ao treino atual</button></div>`
  :`<div class="hero onboard-hero"><div class="kicker">Bem-vindo ao TGA Fit</div><h1>Monte seu treino${firstName?", "+esc(firstName):""}</h1><p>Seu app nasce zerado, do seu jeito. Escolha um caminho e revise tudo antes de salvar.</p></div>`;
 return `<section class="view onboarding">${hero}${body}</section>`;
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
     <p class="small muted">${videoForExercise(ex.name)?"Vídeo de execução reconhecido ✓":"Sem vídeo cadastrado para este exercício."}</p><div class="draft-fields">
      <input maxlength="60" data-ex="${wi}:${ei}:sets_reps" value="${esc(ex.sets_reps)}" placeholder="Séries x reps" aria-label="Séries e repetições">
      <input maxlength="30" data-ex="${wi}:${ei}:rest" value="${esc(ex.rest)}" placeholder="Descanso" aria-label="Descanso">
      <input maxlength="90" data-ex="${wi}:${ei}:technique" value="${esc(ex.technique)}" placeholder="Técnica" aria-label="Técnica">
     </div><button class="icon-btn" data-remove-ex="${wi}:${ei}" type="button" aria-label="Remover exercício">×</button>
   </div>`).join("")||`<p class="small muted">Nenhum exercício ainda.</p>`}
   <button class="ghost" data-add-ex="${wi}" type="button">+ Exercício em branco</button>
 </section>`).join("")}
 ${draftWorkouts.length<6?`<button class="ghost" id="addWorkout" type="button">+ Adicionar treino</button>`:""}
 ${manual?libraryHTML():""}
 <button class="primary wide save-draft" id="saveDraft" type="button" ${draftCount()?"":"disabled"}>${replacingWorkout?"Revisar e substituir treino atual":"Salvar meu treino"}</button></div>`;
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
 draftWorkouts=parsed.workouts; draftSource=source; onboardingStep="review";
 onboardingMessage=(parsed.warnings||[]).filter(w=>/ignorado/i.test(w)).map(esc).join("<br>");
 manualLetter=draftWorkouts[0]?.letter||"A"; persistDraft(); render();
}
async function saveDraft(){ if(busy)return; busy=true; try{await saveDraftInner()}finally{busy=false} }
async function saveDraftInner(){
 syncDraftFromInputs();
 draftWorkouts=draftWorkouts.slice(0,6).map(w=>({...w,focus:clamp(w.focus,60),exercises:w.exercises.filter(e=>typeof e.name==="string"&&e.name.trim()).slice(0,40).filter((e,i,a)=>a.findIndex(x=>normalizeName(x.name)===normalizeName(e.name))===i).map(e=>({name:clamp(e.name.trim(),110),sets_reps:clamp(e.sets_reps,60),rest:clamp(e.rest,30),technique:clamp(e.technique,90),plan_load:clamp(e.plan_load,60),video_url:safeVideoUrl(e.video_url)||(videoForExercise(e.name)?.url||""),video_author:clamp(e.video_author,60)||(videoForExercise(e.name)?.author||"")})).map((e,i)=>({...e,workout:w.letter,position:i+1,key:window.TGAWorkoutParser.slug(e.name),plan_load:e.plan_load||"",video_url:e.video_url||"",video_author:e.video_author||""}))})).filter(w=>w.exercises.length);
 if(draftWorkouts.some(w=>isBlockedName(w.focus)||w.exercises.some(e=>isBlockedName(e.name)))){onboardingMessage="Remova nomes ofensivos do treino para salvar.";render();return}
 if(!draftCount()){onboardingMessage="Adicione pelo menos um exercício.";render();return}
 const rows=draftWorkouts.flatMap(w=>w.exercises);
 const newMeta={}; draftWorkouts.forEach(w=>newMeta[w.letter]={day:w.day||"",focus:w.focus||""});
 if(replacingWorkout&&exercises.length){
  const oldCount=exercises.length, oldLetters=[...new Set(exercises.map(e=>e.workout))].length;
  busy=false; // libera para o clique de confirmação
  confirmWorkoutSwap({
   title:"Substituir o treino atual?",
   text:"O novo treino ("+rows.length+" exercício(s) em "+draftWorkouts.length+" treino(s)) vira o atual. "+
        "O treino de hoje ("+oldCount+" exercício(s) em "+oldLetters+" treino(s)) fica guardado no Histórico de treinos da sua conta, "+
        "e nenhuma carga registrada é apagada.",
   confirmLabel:"Confirmar substituição",saveCurrentFile:true,
   onConfirm:async()=>{
    const ok=await replaceCurrentExercises(rows,newMeta,"substituído");
    if(ok)finishWorkoutSwap("✓ Novo treino ativo. O anterior ficou no histórico da sua conta e suas cargas foram mantidas.");
   }});
  return;
 }
 if(sb&&user){
  const {data,error}=await sb.from("exercises").insert(rows.map(e=>({user_id:user.id,workout:e.workout,position:e.position,name:e.name,key:e.key,sets_reps:e.sets_reps,technique:e.technique,rest:e.rest,plan_load:e.plan_load,video_url:e.video_url,video_author:e.video_author}))).select();
  if(error){onboardingMessage="Não consegui salvar: "+esc(error.message);render();return}
  exercises=data; // logs preservados
 }else if(!sb){
  exercises=rows; saveLocalData(); // logs preservados
 }else{
  onboardingMessage="Entre na sua conta para salvar o treino."; onboardingStep="choose"; render(); return;
 }
 workoutMeta=newMeta; saveWorkoutMeta();
 sanitizeData(); deriveWorkouts(); setCurrentWorkoutSince(todayISO());
 tab="Resumo"; onboardingStep="choose"; draftWorkouts=[]; replacingWorkout=false;
 try{localStorage.removeItem("tga-draft")}catch(e){} render();
 showBanner("✓ Seu treino foi salvo. Bora treinar.",true);
}
let pdfJsPromise=null;
function loadPdfJs(){
 if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);
 if(pdfJsPromise)return pdfJsPromise;
 pdfJsPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";script.integrity="sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e";script.crossOrigin="anonymous";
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
  if(!parsed.exerciseCount||(!parsed.stats.meaningful&&parsed.exerciseCount<2)){
   const ignored=(parsed.warnings||[]).filter(w=>/ignorado/i.test(w)).map(esc).join("<br>");
   onboardingMessage=(ignored?ignored+"<br>":"")+"<b>Não encontrei texto de treino legível nesse PDF.</b><br>Ele parece ser imagem/foto ou uma ficha escaneada sem OCR. Não vou inventar exercícios: use o caminho da sua IA ou monte manualmente.";
   render(); return;
  }
  setDraftFromParsed(parsed,"pdf");
 }catch(err){
  pdfBusy=false; onboardingMessage="Não consegui ler esse PDF: "+esc(err.message||err); render();
 }
}
function persistDraft(){ try{localStorage.setItem("tga-draft",JSON.stringify({draftWorkouts,onboardingStep,manualLetter,replacing:replacingWorkout}))}catch(e){} }
function restoreDraft(){ try{const d=JSON.parse(localStorage.getItem("tga-draft")||"null");
  if(d&&Array.isArray(d.draftWorkouts)&&d.draftWorkouts.length){
   if(exercises.length&&!d.replacing)return false; // rascunho antigo não sequestra quem já tem treino
   draftWorkouts=d.draftWorkouts;onboardingStep=d.onboardingStep||"manual";manualLetter=d.manualLetter||"A";
   replacingWorkout=!!d.replacing&&exercises.length>0;return true}}catch(e){} return false }
function bindOnboarding(){
 document.querySelectorAll("[data-onboard]").forEach(b=>b.addEventListener("click",()=>{
  syncDraftFromInputs(); onboardingStep=b.dataset.onboard; onboardingMessage=""; persistDraft();
  if(onboardingStep==="manual"&&!draftWorkouts.length)draftWorkouts=emptyDraft();
  render();
 }));
 bindWorkoutFileInput();
 $("#onboardLogin")?.addEventListener("click",openLoginModal);
 $("#onboardEmailLogin")?.addEventListener("click",openLoginModal);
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
  if(!parsed.exerciseCount){const ignored=(parsed.warnings||[]).filter(w=>/ignorado/i.test(w)).map(esc).join("<br>");onboardingMessage=(ignored?ignored+"<br>":"")+"Não reconheci exercícios nessa resposta. Confira se ela segue o formato do prompt (Treino A a F).";render();const t=$("#aiResponse");if(t)t.value=raw;return}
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
   workout.exercises.push(withVideo({name:b.dataset.libraryEx,sets_reps:"3x10-12",rest:"60s",technique:""}));
  render();
 }));
 $("#saveDraft")?.addEventListener("click",saveDraft);
 $("#cancelNewWorkout")?.addEventListener("click",cancelNewWorkout);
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
    cells+=`<button class="day ${done?"done":""} ${done&&isRecordWeek(iso)?"record-week":""} ${prot?"protected":""} ${iso===todayISO()?"today":""} ${iso===selectedDay?"selected":""}" style="animation-delay:${Math.min((startOffset+day)*11,360)}ms" data-day="${iso}" type="button" title="${fmtDate(iso)}" aria-label="${fmtDate(iso)}${done?", treinado":prot?", descanso protegido":""}">${prot?"☾":day}</button>`;
  }
  let detail="";
  if(selectedDay){
    const dayLogs=logs.filter(l=>l.date===selectedDay);
    if(dayLogs.length){
      const byEx={}; dayLogs.forEach(l=>{(byEx[l.exercise_name]=byEx[l.exercise_name]||[]).push(l);});
      // Ordem de execução: position do exercício no treino (planilha),
      // nunca alfabética; desconhecido mantém ordem do primeiro registro.
      const dayOrder=Object.keys(byEx).map((name,i)=>{
        // posição pela key do log (nome do log pode divergir do exercício)
        const ex=byEx[name].map(l=>exerciseForLog(l)).find(Boolean);
        return {name,i,pos:ex?Number(ex.position)||999:999};
      }).sort((a,b)=>a.pos-b.pos||a.i-b.i).map(o=>o.name);
      detail=`<details open class="day-detail"><summary>${fmtDate(selectedDay)} · Treino ${esc(dayLogs[0].workout)} · ${Object.keys(byEx).length} ${Object.keys(byEx).length===1?"exercício":"exercícios"}</summary>${
        dayOrder.map(name=>[name,sortSetsExecution(byEx[name])]).map(([name,sets])=>`<div class="logline day-ex"><span class="day-ex-name">${esc(name)}</span><span class="day-ex-sets">${sets.map(s=>`<span class="set-pill">${s.set_label?esc(s.set_label)+" · ":""}${esc(fmtKg(Number(s.load_kg)||0))}${s.reps?" × "+esc(s.reps):""}</span>`).join("")}</span></div>`).join("")
      }</details>`;
    }else{
      detail=`<p class="small muted">${fmtDate(selectedDay)}: ${PROTECTED.has(selectedDay)?"descanso de Natal protegido — sem cobrança.":"nenhum treino registrado."}</p>`;
    }
  }
  return `<div class="card"><div class="cal-head"><button class="ghost" id="calPrev" type="button" aria-label="Mês anterior">‹</button><h2 style="margin:0;text-transform:capitalize">${esc(monthName)}</h2><button class="ghost" id="calNext" type="button" aria-label="Próximo mês">›</button></div>
  <div class="cal">${cells}</div>
  <p class="small muted">☾ Descanso de Natal protegido (25–27/12). Toque num dia para ver o resumo.</p>${detail}</div>`;
}
function exerciseListItem(ex,i){
  const pr=prOf(ex);
  return `<button class="ex-item" data-open-ex="${esc(ex.name)}" type="button" style="animation-delay:${Math.min(i*45,360)}ms">
    <span class="ex-num">${i+1}</span>
    <span class="ex-item-main"><b>${esc(ex.name)}</b>
    <small>${esc(ex.sets_reps||"")}${ex.technique?" · "+esc(ex.technique):""}</small></span>
    ${pr?`<span class="ex-pr">${TROPHY} ${fmtKg(pr)}</span>`:""}
    <span class="drawer-chev">›</span>
  </button>`;
}
function exerciseCard(ex,i){ return exerciseListItem(ex,i); }
function exerciseDetailHTML(ex){
  const pr=prOf(ex), hist=historyOf(ex);
  return `<section class="view detail-view">
    <button class="back back-motion" id="detailBack" type="button">‹ Treino ${esc(ex.workout)}</button>
    <div class="hero detail-hero"><div class="kicker">Treino ${esc(ex.workout)} · exercício ${esc(ex.position||"")}</div>
      <h1 class="detail-title">${esc(ex.name)}</h1>
      <p>${esc(ex.sets_reps||"")}${ex.rest?" · descanso "+esc(ex.rest):""}</p>
    </div>
    <div class="card"><h2>Registrar série</h2>
      ${ex.plan_load?`<div class="meta detail-meta">Carga do plano: ${esc(ex.plan_load)}</div>`:""}
      ${pr?`<button class="pr pr-button" data-pr="${esc(ex.name)}" type="button"><span class="pr-label">${TROPHY} Recorde</span><b>${fmtKg(pr)}</b></button>`:""}
      <div class="row">
        <button class="primary" data-register="${esc(ex.name)}" type="button">Registrar série</button>
        ${lastLoadFor(ex)?`<button class="ghost" data-repeat="${esc(ex.name)}" type="button">Repetir ${esc(fmtKg(lastLoadFor(ex)))}</button>`:""}
      </div>
      <div class="register-slot" id="reg-${CSS.escape(ex.name)}"></div>
    </div>
    <div class="card"><h2>Execução</h2>
      ${bodyMapCardHTML(ex)}
      ${ex.technique?`<p class="meta detail-meta">Técnica: ${techniqueHTML(ex.technique)}</p>`:""}
      ${safeVideoUrl(ex.video_url)||videoForExercise(ex.name)?`<div class="row video-row"><a class="video big" href="${esc(safeVideoUrl(ex.video_url)||videoForExercise(ex.name)?.url)}" target="_blank" rel="noopener noreferrer">Ver execução${(ex.video_author||videoForExercise(ex.name)?.author)?" · "+esc(ex.video_author||videoForExercise(ex.name)?.author):""}</a><button class="ghost" data-copy-video="${esc(safeVideoUrl(ex.video_url)||videoForExercise(ex.name)?.url)}" type="button">Copiar link</button></div>
      <p class="small muted">Toque para abrir; se preferir, segure o botão ou copie o link.</p>`:`<p class="small muted">Sem vídeo de execução cadastrado para este exercício.</p>`}
      ${partVideosHTML(ex)}
    </div>
    <div class="card"><h2>Progressão</h2>${chartSVG(ex)}
      ${hist.length?`<details><summary>Histórico (${hist.length} ${hist.length===1?"sessão":"sessões"})</summary>${
        hist.map(h=>`<div class="logline hist-line"><span class="hist-date">${fmtShort(h.date)}</span><span class="day-ex-sets">${h.sets.map(s=>`<span class="set-pill">${s.set_label&&!/^\d+$/.test(s.set_label)?esc(s.set_label)+" · ":""}${esc(fmtKg(Number(s.load_kg)||0))}${s.reps?" × "+esc(s.reps):""}</span>`).join("")}</span><button class="icon-btn hist-del" data-delete-day="${h.date}" data-delete-name="${esc(ex.name)}" data-delete-key="${esc(ex.key||"")}" data-delete-workout="${esc(ex.workout||"")}" type="button" title="Apagar registros deste dia" aria-label="Apagar registros deste dia">×</button></div>`).join("")
      }</details>`:`<p class="small muted">Sem registro ainda.</p>`}
    </div>
  </section>`;
}
function nextSetNumber(ex){
  const nums=logs.filter(l=>l.date===todayISO()&&logMatchesExercise(l,ex))
    .map(l=>parseInt(l.set_label,10)).filter(n=>Number.isFinite(n)&&n>0);
  return nums.length?Math.max(...nums)+1:1;
}
function prescribedSets(ex){
  const s=String(ex&&ex.sets_reps||"").trim(); if(!s) return 0;
  const seg=s.split("·").map(p=>p.trim()).filter(Boolean);
  if(seg.length>1){
    const heads=seg.map(p=>{const m=p.match(/^(\d{1,2})\s*[x×]/i);return m?Number(m[1]):0});
    const techOnly=seg.every((p,i)=>heads[i]>0||/drop|strip|rest\s*pause/i.test(p));
    if(heads.some(n=>n>0)&&techOnly) return Math.min(20,heads.reduce((a,b)=>a+b,0));
  }
  const m=s.match(/(\d{1,2})\s*[x×]/i)||s.match(/(\d{1,2})\s*s[ée]ries/i);
  const n=m?Number(m[1]):0;
  return n>0&&n<=20?n:0;
}
function prescribedRepsForSet(ex,setNumber){
  const s=String(ex&&ex.sets_reps||"").trim(); if(!s) return "";
  const n=Math.max(1,parseInt(setNumber,10)||1), refs=[];
  for(const seg of s.split(/[·;]/).map(x=>x.trim()).filter(Boolean)){
    const m=seg.match(/^(\d{1,2})\s*[x×]\s*(.+)$/i)||seg.match(/^(\d{1,2})\s*s[ée]ries?(?:\s+de)?\s+(.+)$/i);
    if(!m) continue;
    let ref=m[2].split("+")[0].replace(/\([^)]*\)/g," ").replace(/\s+/g," ").trim();
    ref=ref.replace(/\s+em cada posi[cç][aã]o$/i,"").replace(/\s+reps?\.?$/i,"").trim();
    const range=ref.match(/^(\d{1,3}\s*[-–]\s*\d{1,3}|\d{1,3}|RM|m[aá]x(?:imo)?\.?)$/i);
    if(range) ref=range[1].replace(/\s+/g,"").replace("–","-");
    if(!ref||ref.length>30) continue;
    for(let i=0;i<Math.min(20,Number(m[1]));i++) refs.push(ref);
  }
  return refs.length?refs[Math.min(n,refs.length)-1]:"";
}
function doneSetNumbers(ex){
  return new Set(logs.filter(l=>l.date===todayISO()&&logMatchesExercise(l,ex))
    .map(l=>parseInt(l.set_label,10)).filter(n=>Number.isFinite(n)&&n>0));
}
function setProgressHTML(ex,nocount){
  const current=nextSetNumber(ex), done=doneSetNumbers(ex), prescribed=prescribedSets(ex);
  const total=Math.max(prescribed,current,...done);
  const squares=Array.from({length:total},(_,i)=>i+1).map(n=>
    `<span class="set-square${done.has(n)?" done":n===current&&!nocount?" current":""}" aria-hidden="true">${done.has(n)?"✓":n}</span>`).join("");
  const label=nocount?`Série <b class="set-num">—</b>`
    :prescribed?`Série <b class="set-num">${current}</b> de ${prescribed}${current>prescribed?" (extra)":""}`
    :`Série <b class="set-num">${current}</b>`;
  const doneCount=[...done].filter(n=>!prescribed||n<=prescribed).length;
  const aria=nocount?"Registro sem contar série":`Série ${current}${prescribed?" de "+prescribed:""}, ${doneCount} feita${doneCount===1?"":"s"} hoje`;
  return `<span class="set-label">${label}</span><span class="set-squares" role="img" aria-label="${esc(aria)}">${squares}</span>${ex.sets_reps?`<span class="set-prescription">${esc(ex.sets_reps)}</span>`:""}`;
}
function bindExerciseActions(scope){
 bindTechniques(scope); bindChart(scope); bindBodyMapParts(scope);
 scope.querySelectorAll("[data-delete-day]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(btn.disabled)return; btn.disabled=true;
  const name=btn.dataset.deleteName, date=btn.dataset.deleteDay;
  const ex=exercises.find(e=>e.key&&e.key===btn.dataset.deleteKey&&e.workout===btn.dataset.deleteWorkout)
        ||exercises.find(e=>e.name===name)||{name,key:btn.dataset.deleteKey||""};
  if(!confirm("Apagar os registros de "+name+" em "+fmtDate(date)+"?")){btn.disabled=false;return}
  const doomed=logs.filter(l=>l.date===date&&logMatchesExercise(l,ex));
  if(sb&&user){
    const keys=[...new Set(doomed.map(l=>l.key).filter(Boolean))];
    const names=[...new Set(doomed.filter(l=>!l.key).map(l=>l.exercise_name))];
    for(const k of keys){const {error}=await sb.from("logs").delete().eq("user_id",user.id).eq("key",k).eq("date",date);if(error){btn.disabled=false;showBanner("Erro ao apagar: "+esc(error.message));return}}
    for(const n of names){const {error}=await sb.from("logs").delete().eq("user_id",user.id).eq("exercise_name",n).eq("date",date);if(error){btn.disabled=false;showBanner("Erro ao apagar: "+esc(error.message));return}}
  }
  logs=logs.filter(l=>!(l.date===date&&logMatchesExercise(l,ex))); if(!sb)saveLocalData(); render(); showBanner("Registros apagados.",true);
 }));
 scope.querySelectorAll("[data-copy-video]").forEach(btn=>btn.addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(btn.dataset.copyVideo);showBanner("✓ Link de execução copiado.",true)}
  catch(e){showBanner("Copie o link: "+esc(btn.dataset.copyVideo))}
 }));
 scope.querySelectorAll("[data-pr]").forEach(btn=>btn.addEventListener("click",()=>{
  const ex=exercises.find(e=>e.name===btn.dataset.pr); if(!ex)return; const hist=historyOf(ex);
  showModal("Recorde · "+ex.name,`<div class="pr"><span class="pr-label">${TROPHY} Melhor carga</span><b>${fmtKg(prOf(ex))}</b></div><p>${hist.length} sessão(ões) registrada(s). Toque em Histórico no exercício para ver série a série.</p>`);
 }));
 scope.querySelectorAll("[data-repeat]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(btn.disabled)return; btn.disabled=true;
  try{
   const ex=exercises.find(e=>e.name===btn.dataset.repeat); if(!ex)return;
   const slot=document.getElementById("reg-"+CSS.escape(ex.name));
   const formOpen=!!(slot&&slot.querySelector("form"));
   await saveSet(ex,Number(lastLoadFor(ex)),"",null,false,formOpen?{onSaved:({label,load:savedLoad})=>{
     const ncEl=slot.querySelector("input[name=nocount]"), fb=slot.querySelector(".save-feedback"), prog=slot.querySelector(".set-progress");
     if(ncEl)ncEl.checked=false; if(prog)prog.innerHTML=setProgressHTML(ex,false);
     if(fb)fb.textContent=`✓ Série ${label} registrada · ${fmtKg(savedLoad)}.`;
   }}:undefined);
  }finally{btn.disabled=false}
 }));
  scope.querySelectorAll("[data-register]").forEach(btn=>btn.addEventListener("click",()=>{
    const ex=exercises.find(e=>e.name===btn.dataset.register); if(!ex) return;
    const slot=document.getElementById("reg-"+CSS.escape(ex.name));
    if(slot.innerHTML){ slot.innerHTML=""; return; }
    slot.innerHTML=`<form class="form set-form" novalidate>
      <div class="set-box">
        <div class="set-progress">${setProgressHTML(ex,false)}</div>
        <div class="set-row"><span class="set-hint">Finalize cada série para avançar.</span>
        <label class="nocount"><span>Não contar</span><input name="nocount" type="checkbox" role="switch" aria-label="Não contar esta série"><span class="switch" aria-hidden="true"></span></label></div>
      </div>
      <input name="load" type="text" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="Carga (kg) ex.: 42,5" aria-label="Carga em kg">
      <input name="reps" type="text" inputmode="numeric" autocomplete="off" maxlength="30" placeholder="Reps (ex.: 10)" aria-label="Repetições">
      <div class="set-actions">
        <button class="primary" type="submit">Finalizar série</button>
        <button class="ghost" type="button" data-finish-register>Finalizar registro</button>
      </div>
      <p class="small save-feedback" aria-live="polite"></p>
    </form>`;
    const form=slot.querySelector("form"), nc=form.querySelector("input[name=nocount]"),
      prog=form.querySelector(".set-progress"), fb=form.querySelector(".save-feedback"),
      loadInput=form.querySelector("input[name=load]"), repsInput=form.querySelector("input[name=reps]"),
      submitBtn=form.querySelector("button[type=submit]"), finishBtn=form.querySelector("[data-finish-register]");
    form.dataset.savedSnapshot=JSON.stringify(["",""]);
    if(!REDUCED)try{ form.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:320,easing:"cubic-bezier(.32,.72,0,1)"}); }catch(e){}
    const refreshProgress=()=>{ prog.innerHTML=setProgressHTML(ex,!!nc.checked); };
    const typedUnsaved=()=>{
      const cur=[loadInput.value.trim(),repsInput.value.trim()];
      if(!cur[0]&&!cur[1]) return false;
      try{ return JSON.stringify(cur)!==form.dataset.savedSnapshot; }catch(e){ return true; }
    };
    const resetDiscard=()=>{ delete form.dataset.confirmDiscard; finishBtn.textContent="Finalizar registro"; };
    [loadInput,repsInput].forEach(el=>el.addEventListener("input",resetDiscard));
    nc.addEventListener("change",()=>{ refreshProgress(); resetDiscard(); });
    loadInput.focus({preventScroll:true});
    finishBtn.addEventListener("click",()=>{
      if(finishBtn.disabled||submitBtn.disabled||form.dataset.saving||busy) return;
      if(typedUnsaved()&&!form.dataset.confirmDiscard){
        form.dataset.confirmDiscard="1"; finishBtn.textContent="Descartar e finalizar";
        fb.textContent="Você digitou uma série ainda não salva. Toque em Finalizar série para salvar, ou em Descartar e finalizar para sair sem ela.";
        finishBtn.focus({preventScroll:true}); return;
      }
      const discarded=typedUnsaved();
      const done=doneSetNumbers(ex).size, prescribed=prescribedSets(ex);
      const summary=prescribed?`${Math.min(done,prescribed)} de ${prescribed} séries`
        :done?`${done} ${done===1?"série":"séries"} hoje`:"nenhuma série contada hoje";
      finishBtn.disabled=true; submitBtn.disabled=true;
      transitionTo(()=>{
        if(workouts.some(w=>w.letter===ex.workout)) tab=ex.workout;
        detailExercise=null; render(); window.scrollTo({top:0});
      });
      showSuccessPopup(`${esc(ex.name)} · ${summary}.${discarded?" Série digitada descartada.":""}`);
    });
    form.addEventListener("submit",async ev=>{
      ev.preventDefault();
      if(submitBtn.disabled||form.dataset.saving||busy) return;
      submitBtn.disabled=true; finishBtn.disabled=true; form.dataset.saving="1"; resetDiscard();
      const f=new FormData(form);
      const raw=String(f.get("load")||"").trim().replace(/\s/g,"").replace(",",".");
      const load=/^\d+(\.\d{1,2})?$/.test(raw)?Number(raw):NaN;
      try{
        await saveSet(ex,load,String(f.get("reps")||""),f.get("nocount")?"—":null,false,{onSaved:({label,load:savedLoad,previousPR})=>{
          // Finalizar série: salva, avança o quadrado e mantém o registro aberto.
          nc.checked=false; repsInput.value="";
          form.dataset.savedSnapshot=JSON.stringify([loadInput.value.trim(),""]);
          refreshProgress();
          if(!REDUCED)try{prog.animate([{opacity:.35,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:240,easing:"cubic-bezier(.32,.72,0,1)"})}catch(e){}
          const prescribed=prescribedSets(ex), current=nextSetNumber(ex);
          fb.textContent=(previousPR&&savedLoad>previousPR)?`✓ Novo recorde: ${fmtKg(savedLoad)}. Série ${current} pronta.`
            :label==="—"?`✓ Registrado sem contar. Série ${current} pronta.`
            :prescribed&&Number(label)>=prescribed?`✓ Série ${label} de ${prescribed} registrada · ${fmtKg(savedLoad)}. Prescrição completa — finalize o registro quando quiser.`
            :`✓ Série ${label} registrada · ${fmtKg(savedLoad)}.`;
          loadInput.focus({preventScroll:true}); loadInput.select?.();
        }});
      }finally{ submitBtn.disabled=false; finishBtn.disabled=false; delete form.dataset.saving; }
    });
  }));
}

async function saveSet(ex,load,reps,label,force=false,opts){
  if(busy)return false; reps=clamp(String(reps||"").trim(),30); label=label===null||label===undefined?String(nextSetNumber(ex)):(clamp(String(label).trim(),20)||String(nextSetNumber(ex)));
  if(!reps&&/^\d+$/.test(label)) reps=prescribedRepsForSet(ex,label); // drop/rest sem reps falada: vazia
  if(!Number.isFinite(load)||load<=0||load>2000){showBanner("Carga inválida: use um número maior que zero, ex.: 42,5 kg (máx. 2.000 kg).");return false}
  if(!force&&load>mutantThreshold(ex)){
    showModal("Carga de mutante?",`<div class="mutant-wrap">${MUTANT}</div><p><b>${fmtKg(load)}</b> em ${esc(ex.name)} passou do limite de segurança deste exercício.</p><p>Confira se não foi erro de digitação.</p>`,
      `<button class="primary" id="mutantConfirm" type="button">Registrar mesmo assim</button>`);
    $("#mutantConfirm").addEventListener("click",async()=>{closeModal();await saveSet(ex,load,reps,label,true,opts)});
    return false;
  }
  busy=true; try{ return await saveSetInner(ex,load,reps,label,opts); }finally{busy=false} }
async function saveSetInner(ex,load,reps,label,opts){
  const previousPR=prOf(ex);
  const row={date:todayISO(),workout:ex.workout,exercise_name:ex.name,key:ex.key,set_label:label||"1",load_kg:load,reps:reps||"",notes:null};
  if(sb&&user){
    let result; try{ result=await sb.from("logs").insert({user_id:user.id,...row}).select().single(); }
    catch(e){showBanner("Erro de rede ao salvar: "+esc(e.message||e)+". Confira a conexão e tente de novo.");return false}
    const {data,error}=result;
    if(error){showBanner("Erro ao salvar: "+esc(error.message));return false}
    logs.push(data);
  }else if(!sb){
    logs.push(row); saveLocalData();
  }else{showBanner("Entre na sua conta para registrar.");return false}
  if(opts&&opts.onSaved){ opts.onSaved({label,load,previousPR}); showSuccessPopup(label==="—"?`Sem contar série · ${esc(ex.name)} · ${fmtKg(load)}`:`${/^\d+$/.test(label)?"Série "+esc(label):esc(label)} · ${esc(ex.name)} · ${fmtKg(load)}`); return true; }
  render();
  if(previousPR&&load>previousPR) showModal("Novo recorde!",`<div class="pr"><span class="pr-label">${TROPHY} ${esc(ex.name)}</span><b>${fmtKg(load)}</b></div><p>PR anterior: ${fmtKg(previousPR)}. Comemora, mas mantém a técnica.</p>`);
  else showSuccessPopup(label==="—"?`Sem contar série · ${esc(ex.name)} · ${fmtKg(load)}`:`${/^\d+$/.test(label)?"Série "+esc(label):esc(label)} · ${esc(ex.name)} · ${fmtKg(load)}`);
  return true;
}
// Frase motivacional sob o mini-calendário (2026-12-28): sem citação ao
// conceito antigo; calendário e weekStreak() interno seguem intactos.
// Rotação determinística por dia: mesma frase o dia todo, troca no seguinte.
function motivationalPhrase(now=new Date()){
 const name=profile.display_name&&profile.display_name!=="Seu nome"?profile.display_name.split(" ")[0]:"";
 const phrases=[
  "Um treino de cada vez. É assim que o progresso se constrói.",
  "Semana boa é semana com movimento registrado.",
  "Descanso planejado também faz parte do progresso.",
  "Não precisa ser perfeito. Precisa ser frequente.",
  "O resultado mora na repetição bem feita.",
  "Hoje conta. Amanhã a gente continua.",
  "Pequenos treinos somados viram grandes mudanças.",
  "Aparecer já é metade do trabalho.",
  "Ritmo sustentável ganha de empolgação passageira.",
  "Cada registro é uma prova de que você voltou.",
  "Treinar mesmo sem dia perfeito também é vitória.",
  "Progresso de verdade se constrói semana após semana.",
  "Faça o básico bem feito, de novo e de novo.",
  "O corpo responde a quem aparece com frequência."
 ];
 const dayNumber=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
 const base=phrases[((dayNumber%phrases.length)+phrases.length)%phrases.length];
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
    <p class="small muted mini-cal-foot">${esc(motivationalPhrase())}</p>
  </div>`;
}
function renderResumo(){
  const nx=nextWorkout();
  const nxList=exercises.filter(e=>e.workout===nx.letter).sort((a,b)=>(a.position||0)-(b.position||0));
  const vol=weeklyVolume(todayISO()), volPrev=weeklyVolume(addDays(todayISO(),-7));
  const volDelta=volPrev>0?Math.round((vol-volPrev)/volPrev*100):null;
  const lastSessions=sessionAdherences("2000-01-01",todayISO());
  const lastDate=lastSessions.length?lastSessions[lastSessions.length-1].date:null;
  const lastAdh=lastDate?lastSessions.filter(a=>a.date===lastDate):[];
  const lastAdhTxt=lastAdh.length
    ?lastAdh.map(a=>"Treino "+a.letter+(a.focus?" ("+a.focus+")":"")+": "+(a.pct===null?"sem prescrição":a.pct+"% da planilha")).join(" · ")
    :"Nenhum treino registrado ainda.";
  const recentWeeks=weeklyTrainingCounts(addDays(todayISO(),-34),todayISO());
  const recentTrend=consistencyTrend(recentWeeks);
  const completeCounts=recentWeeks.filter(w=>!w.partial).map(w=>w.sessions);
  const notice=twoMonthNotice();
  const consistencyTxt="Esta semana: "+sessionsInWeek(todayISO())+" treino(s)"+
    (completeCounts.length?" · semanas completas recentes: "+completeCounts.join(" · ")+" treino(s)/semana":"")+
    " · tendência: "+recentTrend.label;
  const volNote=vol===0?"Nenhuma carga registrada nesta semana ainda."
    : volDelta===null?"Primeira semana com volume registrado. Bora empilhar."
    : volDelta>0?`▲ ${volDelta}% vs. semana passada (${fmtVolume(volPrev)})`
    : volDelta<0?`▼ ${Math.abs(volDelta)}% vs. semana passada (${fmtVolume(volPrev)})`
    :"—";
  return `<section class="view resumo-view">
    <div class="brand resumo-brand" aria-label="TGA Fit"><i>T</i><i>G</i><i>A</i><i class="brand-gap"></i><span><i>F</i><i>I</i><i>T</i></span></div>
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
    ${notice?`<div class="card notice-card" role="note">
      <h2>Hora de revisar o treino?</h2>
      <p class="small">Você está há 2 meses com o mesmo treino (desde ${esc(fmtDate(notice.since))}). Educadores físicos costumam recomendar revisar ou trocar o treino periodicamente. Procure um profissional para montar o próximo.</p>
      <div class="row"><button class="primary" id="noticeNewWorkout" type="button">Adicionar novo treino</button>
      <button class="ghost" id="noticeDismiss" type="button">Dispensar</button></div>
    </div>`:""}
    ${miniCalendarHTML()}
    <div class="card volume-card">
      <div class="volume-head"><h2>Volume semanal</h2><span class="small muted">seg–dom · soma das cargas</span></div>
      <p class="volume-value" data-count-volume="${vol}">${fmtVolume(0)}</p>
      <p class="small muted volume-note">${esc(volNote)}</p>
      <div class="metrics metrics-2 volume-metrics">
        <div class="metric"><b data-count="${exerciseCountInWeek(todayISO())}">0</b><span>exercícios na semana</span></div>
        <div class="metric"><b data-count="${sessionsInWeek(todayISO())}">0</b><span>sessões na semana</span></div>
      </div>
      <div class="consistency-lines">
        <p class="small"><b>Último treino${lastDate?" ("+esc(weekdayName(lastDate).toLowerCase())+", "+esc(fmtShort(lastDate))+")":""}:</b> ${esc(lastAdhTxt)}</p>
        <p class="small muted">${esc(consistencyTxt)}</p>
      </div>
      <button class="primary wide export-progress-btn" id="exportProgress" type="button">Exportar progresso (PDF)</button>
      <p class="small muted export-progress-hint">Informativo simples para o seu personal: consistência, aderência à planilha, volume, progressão e só os pontos de atenção.</p>
    </div>
  </section>`;
}
function searchResultsHTML(){
  const q=searchTerm.trim().toLowerCase(); if(!q) return "";
  const nq=normalizeName(q); const found=exercises.filter(e=>normalizeName(e.name).includes(nq)).slice(0,50);
  if(!found.length) return `<p class="small muted">Nada encontrado para “${esc(searchTerm)}”.</p>`;
  return found.map((ex,i)=>exerciseCard(ex,i)).join("");
}
function backToResumoHTML(){return `<button class="back back-motion" data-back-resumo type="button" aria-label="Voltar ao Início"><span class="back-arrow" aria-hidden="true">‹</span> Voltar</button>`}
function renderWorkout(letter){
  const w=workouts.find(x=>x.letter===letter)||{letter,day:"",focus:"Seu treino"};
  const list=exercises.filter(e=>e.workout===letter).sort((a,b)=>a.position-b.position);
  return `<section class="view">${backToResumoHTML()}
    <div class="hero"><div class="kicker">${esc(w.day||"Seu treino")}</div><h1>Treino ${esc(letter)}</h1><p>${esc(w.focus)} · ${list.length} exercícios</p></div>
    <div class="ex-list">${list.map((ex,i)=>exerciseListItem(ex,i)).join("")}</div><p class="small muted list-hint">Toque num exercício para ver músculos, vídeo, técnica e registrar a série.</p>
  </section>`;
}
function renderTreinos(){
  const nx=nextWorkout();
  return `<section class="view">${backToResumoHTML()}
    <div class="hero"><div class="kicker">Sua planilha</div><h1>Treinos</h1><p>Toque num treino para abrir. O próximo sugerido vem destacado.</p></div>
    <div class="workout-list">${workouts.map(w=>{const n=exercises.filter(e=>e.workout===w.letter).length;const sug=w.letter===nx.letter;return `<button class="workout-card${sug?" suggested":""}" data-go-screen="${esc(w.letter)}" type="button" aria-label="Abrir Treino ${esc(w.letter)}${sug?", próximo sugerido":""}"><span class="workout-letter">${esc(w.letter)}</span><span class="workout-info"><b>Treino ${esc(w.letter)}</b><small>${esc(w.focus||"")}${w.day?` · ${esc(w.day)}`:""} · ${n} ${n===1?"exercício":"exercícios"}</small></span>${sug?`<span class="workout-badge">Próximo sugerido</span>`:""}<span class="drawer-chev" aria-hidden="true">›</span></button>`}).join("")}</div>
  </section>`;
}
function renderRecordes(){
  const rows=exercises.map(ex=>({ex,pr:prOf(ex)})).filter(r=>r.pr).sort((a,b)=>b.pr-a.pr);
  return `<section class="view">${backToResumoHTML()}
    <div class="hero"><div class="kicker">Recordes</div><h1 data-count="${rows.length}">0</h1><p>exercícios com recorde registrado</p></div>
    ${monthlyRankingHTML()}
    <div class="card">${rows.map((r,i)=>`<button class="pr pr-button" data-open-ex="${esc(r.ex.name)}" type="button" style="animation-delay:${Math.min(i*40,360)}ms"><span>${esc(r.ex.name)}<br><small>Treino ${esc(r.ex.workout)}</small></span><b>${fmtKg(r.pr)}</b></button>`).join("")||'<p class="muted">Sem recordes ainda.</p>'}</div>
  </section>`;
}
function renderCalendario(){
  return `<section class="view">${backToResumoHTML()}<div class="hero"><div class="kicker">Seu histórico</div><h1>Calendário</h1><p>Toque num dia para ver o resumo do treino.</p></div>${calendarHTML()}</section>`;
}
function render(){
  const needsOnboarding=!exercises.length;
  document.body.classList.toggle("bottom-nav-hidden",needsOnboarding||replacingWorkout);
  renderDrawer(); renderBottomNav(); paintQuickLog();
  if(replacingWorkout&&exercises.length){
    $("#app").innerHTML=onboardingHTML(); bindOnboarding(); animateIn($("#app")); return;
  }
  if(needsOnboarding){
    if(!draftWorkouts.length) restoreDraft();
    $("#app").innerHTML=onboardingHTML(); bindOnboarding(); animateIn($("#app")); return;
  }
  const app=$("#app");
  const names=["Resumo","Treinos",...workouts.map(w=>w.letter),"Calendario","Recordes"];
  const idx=names.indexOf(tab), dir=idx===lastTabIndex?0:(idx>lastTabIndex?1:-1);
  lastTabIndex=idx;
  const detail=detailExercise?exercises.find(e=>e.name===detailExercise):null;
  if(detailExercise&&!detail) detailExercise=null;
  app.innerHTML = detail ? exerciseDetailHTML(detail)
    : tab==="Resumo" ? renderResumo()
    : tab==="Treinos" ? renderTreinos()
    : tab==="Calendario" ? renderCalendario()
    : tab==="Recordes" ? renderRecordes()
    : renderWorkout(tab);
  const view=app.querySelector(".view"); if(view && dir && !detail) view.dataset.dir=dir;
  // Animação só quando o número entra na tela (Thiago, 2026-12-31:
  // contando no render, abaixo da dobra, ele nunca via rolar).
  const countEls=[...app.querySelectorAll("[data-count],[data-count-volume]")];
  const runCount=el=>{
    if(el.dataset.countDone) return; el.dataset.countDone="1";
    if(el.hasAttribute("data-count-volume")) countUp(el,Number(el.dataset.countVolume),1600,v=>fmtVolume(v));
    else countUp(el,Number(el.dataset.count),1600);
  };
  if("IntersectionObserver" in window && !REDUCED){
    const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ runCount(e.target); io.unobserve(e.target); } }),{threshold:0,rootMargin:"0px 0px -33% 0px"});
    countEls.forEach(el=>{ io.observe(el); bottomFallback(el,()=>runCount(el)); });
  } else countEls.forEach(runCount);
  animateIn(app);
  app.querySelectorAll("[data-open-ex]").forEach(b=>b.addEventListener("click",()=>openExercise(b.dataset.openEx)));
  app.querySelectorAll("[data-go-screen]").forEach(b=>b.addEventListener("click",()=>goTo(b.dataset.goScreen)));
  app.querySelectorAll("[data-back-resumo]").forEach(b=>b.addEventListener("click",()=>goTo("Resumo")));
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
  $("#exportProgress")?.addEventListener("click",openExportProgress);
  $("#noticeNewWorkout")?.addEventListener("click",startNewWorkout);
  $("#noticeDismiss")?.addEventListener("click",()=>{dismissTwoMonthNotice();render()});
  const nextToggle=$("#nextToggle");
  if(nextToggle) nextToggle.addEventListener("click",()=>{
    nextExpanded=!nextExpanded;
    const panel=$("#nextPanel");
    nextToggle.setAttribute("aria-expanded",String(nextExpanded));
    nextToggle.setAttribute("aria-label",(nextExpanded?"Recolher":"Expandir")+" resumo do próximo treino");
    if(!panel) return;
    if(nextExpanded){ panel.hidden=false; requestAnimationFrame(()=>requestAnimationFrame(()=>panel.classList.add("open"))); }
    else{ panel.classList.remove("open"); setTimeout(()=>{ if(!nextExpanded) panel.hidden=true; },REDUCED?0:300); }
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


// ===== Login =====
// No iPhone, o app da tela principal (standalone) tem armazenamento separado
// do Safari: o login com Google volta pelo Safari e a sessão não entra aqui.
// Por isso existe o pareamento: o app gera um código, a pessoa aprova no
// Safari já logado com Google e a sessão real volta pra cá. O código por
// e-mail ficou como caminho secundário recolhido.
function isStandaloneApp(){
  return (window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
}
function isIOSDevice(){
  const ua=navigator.userAgent||"";
  return /iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
}
function otpErrorMessage(error,fallback){
  const msg=String((error&&error.message)||error||"");
  if(/rate limit|too many|security purposes|after \d+ seconds/i.test(msg))
    return "Muitas tentativas seguidas. Espere um minuto e peça um código novo.";
  if(/expired|invalid.*(token|otp|code)|token.*(invalid|expired)|otp.*expired/i.test(msg))
    return "Código inválido ou vencido. Confira os números ou peça um código novo em “Reenviar código”.";
  if(/invalid.*email|email.*invalid|unable to validate email/i.test(msg))
    return "Esse e-mail não parece válido. Confira e tente de novo.";
  if(/failed to fetch|network|load failed/i.test(msg))
    return "Sem conexão agora. Confira a internet e tente de novo.";
  return fallback+(msg?" ("+msg+")":"");
}

// Pareamento app da tela principal <-> Safari logado: o app gera um código
// curto, a pessoa aprova no Safari (onde o Google já está logado) e a sessão
// real volta pra cá pela Edge Function. O segredo de espera fica só neste
// aparelho; no banco vai só o hash. Código vale 10 minutos, resgate único.
let pairingTimer=null, pairingTicking=false, approveUrlHandled="";
function pairingStored(){
  try{
    const v=JSON.parse(localStorage.getItem("tga-login-pairing")||"null");
    if(v&&v.id&&v.secret&&v.code&&Number(v.expiresAt)>Date.now())return v;
  }catch(e){}
  return null;
}
function pairingClear(){
  try{localStorage.removeItem("tga-login-pairing")}catch(e){}
  if(pairingTimer){clearInterval(pairingTimer);pairingTimer=null;}
}
async function sha256HexClient(text){
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
function pairingPaint(message,isError){
  const st=$("#pairStatus"); if(st){st.textContent=message||"";st.classList.toggle("is-error",!!isError);}
  const stored=pairingStored();
  const box=$("#pairCodeBox"), create=$("#pairCreate"), cancel=$("#pairCancel"), open=$("#pairOpenSafari"), first=$("#pairFirst");
  if(first)first.hidden=!!stored;
  if(box)box.hidden=!stored;
  if(create){create.hidden=!!stored;create.disabled=false;create.textContent="Gerar código via navegador";}
  if(cancel)cancel.hidden=!stored;
  if(stored){
    const codeEl=$("#pairCode");
    if(codeEl)codeEl.textContent=stored.code.slice(0,3)+"-"+stored.code.slice(3);
    if(open)open.href="https://tgafit.vercel.app/?aprovar="+encodeURIComponent(stored.code);
    const left=Math.max(0,Math.round((Number(stored.expiresAt)-Date.now())/1000));
    const exp=$("#pairExpires");
    if(exp)exp.textContent="Vale "+Math.floor(left/60)+"min"+String(left%60).padStart(2,"0")+"s";
  }
}
async function pairingTick(){
  if(pairingTicking||user||document.visibilityState==="hidden")return;
  const stored=pairingStored();
  if(!stored){pairingClear();return;}
  pairingTicking=true;
  try{
    const res=await fetch(CFG.SUPABASE_URL+"/functions/v1/tga-login-pairing",{
      method:"POST",
      headers:{"apikey":CFG.SUPABASE_ANON_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({id:stored.id,wait_secret:stored.secret})
    });
    const data=await res.json().catch(()=>null);
    if(data&&data.status==="pending"){
      pairingPaint("Aguardando aprovação no navegador…");
    }else if(data&&data.status==="approved"&&data.token_hash){
      pairingPaint("Aprovado! Entrando…");
      const {data:session,error}=await sb.auth.verifyOtp({token_hash:data.token_hash,type:"magiclink"});
      if(error||!session||!session.session)throw new Error("sessão não criada");
      pairingClear(); closeModal();
      showBanner("✓ Você entrou. Seus dados estão na sua conta.",true);
    }else if(data&&(data.status==="expired"||data.status==="used"||data.status==="invalid")){
      pairingClear();
      pairingPaint("Código vencido. Gere outro.",true);
    }else{
      pairingPaint("Sem internet. Tentando…",true);
    }
  }catch(e){
    if(user){pairingClear();return;}
    pairingPaint("Sem internet. Tentando…",true);
  }finally{pairingTicking=false;}
}
function startPairingPoll(){
  if(!pairingStored())return;
  pairingTick();
  if(!pairingTimer)pairingTimer=setInterval(pairingTick,2500);
}
async function createPairing(){
  const create=$("#pairCreate");
  if(create){create.disabled=true;create.textContent="Gerando…";}
  // iOS tela inicial: window.open("about:blank") + navegar depois da rede
  // para o mesmo domínio é recapturado pelo app instalado (scope "/") e
  // reinicia na tela principal, sem abrir o navegador. Por isso são dois
  // toques honestos: gerar o código e tocar no link direto "Abrir
  // navegador" (target=_blank, gesto real da pessoa), que sai do app.
  try{
    const bytes=new Uint8Array(32); crypto.getRandomValues(bytes);
    const secret=btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
    const hash=await sha256HexClient(secret);
    const {data,error}=await sb.rpc("tga_create_login_pairing",{p_wait_secret_hash:hash});
    if(error)throw error;
    localStorage.setItem("tga-login-pairing",JSON.stringify({
      id:data.id,secret,code:data.code,expiresAt:Date.parse(data.expires_at)}));
    pairingPaint("Código pronto. Toque em Abrir navegador.");
    startPairingPoll();
    const open=$("#pairOpenSafari");
    if(open){
      open.href="https://tgafit.vercel.app/?aprovar="+encodeURIComponent(data.code);
      open.classList.add("pair-open-ready");
      try{open.focus({preventScroll:true});}catch(e){}
    }
  }catch(e){
    pairingPaint("Não consegui gerar. Tente de novo.",true);
  }
}
function openApprovePairing(prefill){
  if(!sb)return;
  if(!user){openLoginModal();return;}
  showModal("Aprovar código",`
   <p class="small muted">Digite o código do app.</p>
   <form id="approvePairForm" novalidate>
     <label class="field-label" for="approvePairCode">Código do app</label>
     <input id="approvePairCode" class="login-input login-code pair-approve-input" type="text" autocomplete="one-time-code" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABC-123" maxlength="7" value="${esc(prefill||"")}" required>
     <button class="primary wide login-submit" id="approvePairSubmit" type="submit">Aprovar</button>
   </form>
   <p class="small login-status" id="approvePairStatus" role="status" aria-live="polite"></p>`);
  const input=$("#approvePairCode"), status=$("#approvePairStatus"), submit=$("#approvePairSubmit");
  input.addEventListener("input",()=>{
    let v=input.value.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
    input.value=v.length>3?v.slice(0,3)+"-"+v.slice(3):v;
  });
  input.dispatchEvent(new Event("input"));
  setTimeout(()=>{try{input.focus({preventScroll:true})}catch(e){}},60);
  $("#approvePairForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const code=input.value.replace(/[^A-Z0-9]/gi,"").toUpperCase();
    if(code.length!==6){status.textContent="Digite o código completo.";status.classList.add("is-error");input.focus();return;}
    submit.disabled=true; submit.textContent="Aprovando…";
    status.classList.remove("is-error"); status.textContent="Aprovando…";
    try{
      const {error}=await sb.rpc("tga_approve_login_pairing",{p_code:code});
      if(error)throw error;
      try{const u=new URL(location.href);u.searchParams.delete("aprovar");history.replaceState(null,"",u.pathname+u.search+u.hash);}catch(_){}
      status.textContent="✓ Aprovado. Volte ao app.";
      submit.textContent="Aprovado ✓"; submit.disabled=true;
    }catch(error){
      const msg=String((error&&error.message)||"");
      status.textContent=/muitas tentativas/i.test(msg)
        ?"Muitas tentativas. Espere um pouco."
        :/entre na sua conta/i.test(msg)
          ?"Entre na sua conta primeiro."
          :"Código inválido ou vencido.";
      status.classList.add("is-error");
      submit.disabled=false; submit.textContent="Aprovar";
      input.select();
    }
  });
}
function maybeOpenApproveFromUrl(){
  try{
    const code=(new URLSearchParams(location.search).get("aprovar")||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
    if(!code||code===approveUrlHandled)return;
    if(user){approveUrlHandled=code;openApprovePairing(code);}
  }catch(e){}
}

function openLoginModal(){
  if(!sb){ if(sbLoadError)sbLoadErrorBanner(); else showBanner("Modo demo local: configure o Supabase no <b>config.js</b> (veja o README) para ativar o login e salvar na nuvem. Seus registros de teste ficam só neste aparelho."); return}
  if(user)return;
  const standaloneIOS=isStandaloneApp()&&isIOSDevice();
  const standalone=isStandaloneApp();
  let pendingEmail="", pendingAt=0;
  try{const saved=JSON.parse(localStorage.getItem("tga-otp-pending")||"null");
    if(saved&&saved.email&&Date.now()-Number(saved.at||0)<15*60*1000){pendingEmail=String(saved.email);pendingAt=Number(saved.at);}
  }catch(e){}
  const pairingSection=`
   <section class="pair-simple">
     <p class="pair-mode">Você está no modo tela inicial.</p>
     <button class="primary wide login-submit" id="pairCreate" type="button">Gerar código via navegador</button>
     <div id="pairCodeBox" class="pair-code-box" hidden>
       <div class="pair-code" id="pairCode" aria-label="Código de aprovação">---</div>
       <div class="small muted" id="pairExpires"></div>
       <a class="primary wide login-submit pair-open" id="pairOpenSafari" href="https://tgafit.vercel.app/" target="_blank" rel="noopener">Abrir navegador</a>
     </div>
     <p class="small login-status pair-status" id="pairStatus" role="status" aria-live="polite"></p>
     <div id="pairFirst" class="pair-first">
       <p>Primeira vez? Crie sua conta no navegador primeiro.</p>
       <a class="ghost wide login-submit pair-open" href="https://tgafit.vercel.app/" target="_blank" rel="noopener">Abrir navegador</a>
     </div>
     <button class="ghost wide login-submit" id="pairCancel" type="button" hidden>Cancelar</button>
   </section>`;
  const emailSection=`
   <details class="login-option login-details">
     <summary>Entrar com código por e-mail</summary>
     <p class="small muted">A gente manda um código pro seu e-mail e você digita aqui, sem sair do app. Use o <strong>mesmo e-mail da sua conta</strong>. Atenção: dependendo do e-mail, pode chegar um link em vez de código — nesse caso prefira aprovar no navegador.</p>
     <form id="otpEmailForm" novalidate>
       <label class="field-label" for="otpEmail">Seu e-mail</label>
       <input id="otpEmail" class="login-input" type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="voce@exemplo.com" value="${esc(pendingEmail)}" required>
       <button class="primary wide login-submit" id="otpSend" type="submit">Enviar código</button>
     </form>
     <form id="otpCodeForm" novalidate hidden>
       <p class="small">Código enviado para <strong id="otpSentTo"></strong>. Abra seu e-mail, copie o código e digite aqui — não precisa tocar em nenhum link.</p>
       <label class="field-label" for="otpCode">Código do e-mail</label>
       <input id="otpCode" class="login-input login-code" type="text" name="code" autocomplete="one-time-code" inputmode="numeric" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="000000" maxlength="10" required>
       <button class="primary wide login-submit" id="otpVerify" type="submit">Confirmar código e entrar</button>
       <div class="row login-row">
         <button class="ghost" id="otpResend" type="button">Reenviar código</button>
         <button class="ghost" id="otpChangeEmail" type="button">Trocar e-mail</button>
       </div>
     </form>
     <p class="small login-status" id="otpStatus" role="status" aria-live="polite"></p>
   </details>`;
  const googleSection=`
   <section class="login-option">
     <h3>Entrar com Google</h3>
     ${standaloneIOS
       ?`<p class="small muted">Aqui no app da tela principal, o Google abre <strong>fora do app</strong> (no navegador) e a entrada não volta pra cá — foi por isso que seus dados podem não ter aparecido. Use o código via navegador acima: você loga no Google lá e a entrada vem pra cá.</p>`
       :`<p class="small muted">Um toque e pronto, usando sua conta Google.</p>`}
     <button class="${standaloneIOS?"ghost":"primary"} wide login-submit" id="loginGoogle" type="button">Entrar com Google</button>
   </section>`;
  showModal("Entrar no TGA Fit",standalone?pairingSection:googleSection+emailSection);
  const status=$("#otpStatus"), emailForm=$("#otpEmailForm"), codeForm=$("#otpCodeForm");
  if(standalone){
    $("#pairCreate")?.addEventListener("click",createPairing);
    $("#pairCancel")?.addEventListener("click",()=>{pairingClear();pairingPaint("");});
    if(pairingStored()){pairingPaint("Aguardando…");startPairingPoll();}
  }
  if(standalone)return;
  const emailInput=$("#otpEmail"), codeInput=$("#otpCode");
  const sendBtn=$("#otpSend"), verifyBtn=$("#otpVerify"), resendBtn=$("#otpResend");
  let currentEmail=pendingEmail, sending=false, verifying=false, cooldownTimer=null;
  const setStatus=(text,isError)=>{
    status.textContent=text||"";
    status.classList.toggle("is-error",!!isError);
  };
  const startCooldown=seconds=>{
    let left=Math.max(0,Math.ceil(seconds));
    clearInterval(cooldownTimer);
    const paint=()=>{
      resendBtn.disabled=left>0||sending;
      resendBtn.textContent=left>0?"Reenviar código ("+left+"s)":"Reenviar código";
    };
    paint();
    if(left>0)cooldownTimer=setInterval(()=>{left--;paint();if(left<=0)clearInterval(cooldownTimer);},1000);
  };
  const showCodeStep=(email,focus)=>{
    currentEmail=email;
    $("#otpSentTo").textContent=email;
    emailForm.hidden=true; codeForm.hidden=false;
    if(focus)setTimeout(()=>{try{codeInput.focus({preventScroll:true})}catch(e){codeInput.focus()}},60);
  };
  const sendCode=async(email,isResend)=>{
    if(sending)return false;
    sending=true; sendBtn.disabled=true; resendBtn.disabled=true;
    sendBtn.textContent="Enviando…";
    setStatus(isResend?"Reenviando o código…":"Enviando o código…");
    try{
      const {error}=await sb.auth.signInWithOtp({email,options:{shouldCreateUser:true}});
      if(error)throw error;
      try{localStorage.setItem("tga-otp-pending",JSON.stringify({email,at:Date.now()}))}catch(e){}
      showCodeStep(email,true);
      setStatus("Código enviado para "+email+". Ele pode levar um minutinho e também pode cair no spam/lixo eletrônico.");
      startCooldown(60);
      return true;
    }catch(error){
      setStatus(otpErrorMessage(error,"Não consegui enviar o código. Tente de novo."),true);
      startCooldown(0);
      return false;
    }finally{
      sending=false; sendBtn.disabled=false; sendBtn.textContent="Enviar código";
      if(!codeForm.hidden&&resendBtn.textContent==="Reenviar código")resendBtn.disabled=false;
    }
  };
  emailForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const email=emailInput.value.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
      setStatus("Digite um e-mail válido, tipo voce@exemplo.com.",true);
      emailInput.focus(); return;
    }
    await sendCode(email,false);
  });
  resendBtn.addEventListener("click",async()=>{
    if(!currentEmail||resendBtn.disabled)return;
    codeInput.value="";
    await sendCode(currentEmail,true);
  });
  $("#otpChangeEmail").addEventListener("click",()=>{
    clearInterval(cooldownTimer);
    currentEmail=""; codeInput.value="";
    try{localStorage.removeItem("tga-otp-pending")}catch(e){}
    codeForm.hidden=true; emailForm.hidden=false;
    setStatus("");
    setTimeout(()=>{try{emailInput.focus({preventScroll:true});emailInput.select()}catch(e){emailInput.focus()}},60);
  });
  codeInput.addEventListener("input",()=>{
    codeInput.value=codeInput.value.replace(/\D/g,"").slice(0,10);
  });
  codeForm.addEventListener("submit",async e=>{
    e.preventDefault();
    if(verifying)return;
    const token=codeInput.value.replace(/\D/g,"");
    if(token.length<6){
      setStatus("Digite o código completo que chegou no e-mail.",true);
      codeInput.focus(); return;
    }
    verifying=true; verifyBtn.disabled=true; verifyBtn.textContent="Confirmando…";
    setStatus("Confirmando o código…");
    try{
      const {data,error}=await sb.auth.verifyOtp({email:currentEmail,token,type:"email"});
      if(error)throw error;
      if(!data||!data.session)throw new Error("sessão não criada");
      clearInterval(cooldownTimer);
      try{localStorage.removeItem("tga-otp-pending")}catch(e){}
      closeModal();
      showBanner("✓ Você entrou. Seus dados estão na sua conta.",true);
      // onAuthStateChange carrega perfil e treino desta conta.
    }catch(error){
      setStatus(otpErrorMessage(error,"Não consegui confirmar o código. Tente de novo."),true);
      codeInput.select();
    }finally{
      verifying=false; verifyBtn.disabled=false; verifyBtn.textContent="Confirmar código e entrar";
    }
  });
  $("#loginGoogle").addEventListener("click",async e=>{
    const btn=e.currentTarget; if(btn.disabled)return; btn.disabled=true;
    try{
      const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname+location.search}});
      if(error){setStatus("Não consegui abrir o login com Google: "+error.message,true);btn.disabled=false;}
    }catch(error){
      setStatus(otpErrorMessage(error,"Erro no login com Google."),true); btn.disabled=false;
    }
  });
  if(pendingEmail){
    showCodeStep(pendingEmail,false);
    setStatus("Você já pediu um código para "+pendingEmail+". Digite ele aqui ou reenvie.");
    startCooldown(60-(Date.now()-pendingAt)/1000);
  }else{
    setTimeout(()=>{try{$("#loginGoogle").focus({preventScroll:true})}catch(e){}},60);
  }
}

async function bindAuth(){
  const btn=$("#authBtn");
  if(!sb){
    if(sbLoadError){ btn.textContent="Recarregar"; btn.addEventListener("click",reloadFresh); sbLoadErrorBanner(); }
    else{ btn.textContent="Demo local";
      btn.addEventListener("click",()=>showBanner("Modo demo local: configure o Supabase no <b>config.js</b> (veja o README) para ativar o login e salvar na nuvem. Seus registros de teste ficam só neste aparelho.")); }
    return;
  }
  const {data}=await sb.auth.getSession();
  user=data.session?data.session.user:null;
  btn.textContent=user?"Sair":"Entrar";
  refreshAiConnection();
  if(user){pairingClear();maybeOpenApproveFromUrl();}
  else if(pairingStored())startPairingPoll();
  btn.addEventListener("click",async()=>{
    if(btn.disabled)return; btn.disabled=true;
    try{
      if(user){ try{["tga-profile","tga-workout-meta","tga-draft","tga-demo-exercises","tga-demo-logs","tga-login-pairing",
        accountKey("tga-workout-history"),accountKey("tga-current-workout"),accountKey("tga-2month-dismissed")]
        .forEach(k=>localStorage.removeItem(k))}catch(e){} await sb.auth.signOut(); location.reload(); }
      else { openLoginModal(); }
    }catch(e){ showBanner("Erro no login: "+esc(e.message||e)); }
    finally{ btn.disabled=false; }
  });
  sb.auth.onAuthStateChange(async(_event,session)=>{
    const was=user; user=session?session.user:null;
    btn.textContent=user?"Sair":"Entrar";
    refreshAiConnection();
    if(user && !was){ pairingClear(); await Promise.all([loadProfile(),loadFromSupabase()]); render(); maybeOpenApproveFromUrl(); }
    if(!user && was){ exercises=[];logs=[];workouts=[];profile={display_name:"Seu nome",avatar_url:""};
      workoutHistoryCache=null;workoutHistoryFromDb=false;tab="Resumo";detailExercise=null;selectedDay=null;searchTerm="";draftWorkouts=[];onboardingStep="choose";replacingWorkout=false;closeModal();closeDrawer();
      try{["tga-profile","tga-workout-meta","tga-draft","tga-demo-exercises","tga-demo-logs",
        "tga-workout-history-"+(was&&was.id?was.id:"local"),"tga-current-workout-"+(was&&was.id?was.id:"local"),
        "tga-2month-dismissed-"+(was&&was.id?was.id:"local")].forEach(k=>localStorage.removeItem(k))}catch(e){}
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
 return `<div class="row">${parts.map(v=>`<a class="video" href="${v.url}" target="_blank" rel="noopener noreferrer">${esc(v.label)} · ${esc(v.author)}</a><button class="ghost" data-copy-video="${v.url}" type="button">Copiar link</button>`).join("")}</div>`;
}
const BLOCKED_WORDS=["porra","caralho","puta","merda","foda","buceta","piroca","viado","bicha","macaco","crioulo","retardado","aleijado"];
function isBlockedName(v){const n=normalizeName(v);return BLOCKED_WORDS.some(w=>new RegExp("(^|[^a-z])"+w+"([^a-z]|$)").test(n))}
function monthlyRankingHTML(){
 const now=new Date(), ym=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
 const mine=logs.filter(l=>String(l.date).startsWith(ym));
 const sessions=new Set(mine.map(l=>l.date)).size;
 const exs=new Set(mine.map(l=>l.date+"|"+logIdentity(l))).size;
 const month=now.toLocaleDateString("pt-BR",{month:"long"});
 return `<div class="card"><h2 style="text-transform:capitalize">${esc(month)} em números</h2><div class="metrics metrics-2"><div class="metric"><b>${sessions}</b><span>sessões no mês</span></div><div class="metric"><b>${exs}</b><span>exercícios no mês</span></div></div></div>`;
}
// ===== Exportar progresso (PDF para o personal) =====
// PDF gerado no navegador, sem servidor/custo/biblioteca: texto Helvetica,
// secoes separadas, barras simples de volume. Compartilhar (iPhone) ou baixar.
let exportDays=30, exportBusy=false;
function groupOfExercise(name){
 const p=musclesForExercise(name)[0]||"";
 if(/Peitoral/.test(p))return "Peito";
 if(/Dorsais|Trapézio|Eretores/.test(p))return "Costas";
 if(/Deltoide|Manguito|Infraespinhal/.test(p))return "Ombros";
 if(/Bíceps|Tríceps|Braquial|Braquiorradial|Antebraço/.test(p))return "Braços";
 if(/Quadríceps|Posteriores|Glúteo|Adutores|Flexores do quadril/.test(p))return "Pernas";
 if(/Gastrocnêmio|Sóleo/.test(p))return "Panturrilha";
 if(/abdominal|Oblíquos|Transverso/i.test(p))return "Core";
 return "Outros";
}
function loadOf(l){const v=Number(l.load_kg);return Number.isFinite(v)&&v>0?Math.min(v,2000):0}
function progressReport(days){
 const end=todayISO(), start=addDays(end,-(days-1));
 const period=logs.filter(l=>l.date>=start&&l.date<=end)
   .sort((a,b)=>a.date.localeCompare(b.date)||String(a.workout).localeCompare(String(b.workout)));
 const dates=[...new Set(period.map(l=>l.date))].sort();
 const volume=period.reduce((s,l)=>s+loadOf(l),0);
 const byWorkout={}, byGroup={};
 period.forEach(l=>{
  const w=l.workout||"?", ex=exerciseForLog(l), g=groupOfExercise(ex?ex.name:l.exercise_name);
  byWorkout[w]=byWorkout[w]||{volume:0,sets:0,days:new Set()};
  byWorkout[w].volume+=loadOf(l); byWorkout[w].sets++; byWorkout[w].days.add(l.date);
  byGroup[g]=byGroup[g]||{volume:0,sets:0};
  byGroup[g].volume+=loadOf(l); byGroup[g].sets++;
 });
 // blocos de 7 dias a partir do inicio do periodo (barras simples)
 const blocks=[];
 for(let s=start;s<=end;s=addDays(s,7)){
  const e=addDays(s,6)<end?addDays(s,6):end;
  blocks.push({start:s,end:e,volume:period.filter(l=>l.date>=s&&l.date<=e).reduce((a,l)=>a+loadOf(l),0),
    sessions:new Set(period.filter(l=>l.date>=s&&l.date<=e).map(l=>l.date)).size});
 }
 // progressao/recorde por exercicio
 const byEx={};
 period.forEach(l=>{
  const id=logIdentity(l), ex=exerciseForLog(l);
  byEx[id]=byEx[id]||{name:ex?ex.name:l.exercise_name,workout:l.workout,logs:[]};
  byEx[id].logs.push(l);
 });
 const progression=Object.entries(byEx).map(([id,r])=>{
  const loads=r.logs.map(loadOf).filter(v=>v>0);
  const prior=logs.filter(l=>logIdentity(l)===id&&l.date<start).map(loadOf).filter(v=>v>0);
  const firstDay=r.logs[0].date, lastDay=r.logs[r.logs.length-1].date;
  const firstMax=Math.max(0,...r.logs.filter(l=>l.date===firstDay).map(loadOf));
  const lastMax=Math.max(0,...r.logs.filter(l=>l.date===lastDay).map(loadOf));
  const periodMax=loads.length?Math.max(...loads):0, priorMax=prior.length?Math.max(...prior):0;
  return {...r,sessions:new Set(r.logs.map(l=>l.date)).size,sets:r.logs.length,
    volume:r.logs.reduce((s,l)=>s+loadOf(l),0),firstDay,lastDay,firstMax,lastMax,periodMax,priorMax,
    isRecord:priorMax>0&&periodMax>priorMax,isFirst:priorMax===0&&periodMax>0};
 }).sort((a,b)=>a.workout.localeCompare(b.workout)||a.name.localeCompare(b.name,"pt-BR"));
 // detalhe por dia/treino: feitos, parciais e pulados vs prescricao
 let expectedSets=0,doneCapped=0,skippedCount=0,partialCount=0;
 const dayDetails=dates.map(date=>{
  const dayLogs=period.filter(l=>l.date===date);
  const letters=[...new Set(dayLogs.map(l=>l.workout))].sort();
  const workoutDetails=letters.map(letter=>{
   const prescribed=exercises.filter(e=>e.workout===letter).sort((a,b)=>(a.position||0)-(b.position||0));
   const items=prescribed.map(ex=>{
    const mine=sortSetsExecution(dayLogs.filter(l=>l.workout===letter&&logMatchesExercise(l,ex)));
    const numbered=new Set(mine.map(l=>parseInt(l.set_label,10)).filter(n=>Number.isFinite(n)&&n>0));
    const uncounted=mine.filter(l=>!(parseInt(l.set_label,10)>0)).length;
    const pres=prescribedSets(ex);
    expectedSets+=pres; doneCapped+=pres?Math.min(numbered.size,pres):0; // sem prescrição fica fora da conta
    const status=!mine.length?"pulado":(pres&&numbered.size<pres)?"parcial":"feito";
    if(status==="pulado")skippedCount++; if(status==="parcial")partialCount++;
    return {ex,logs:mine,done:numbered.size,uncounted,pres,status};
   });
   const extra=dayLogs.filter(l=>l.workout===letter&&!prescribed.some(ex=>logMatchesExercise(l,ex)));
   return {letter,focus:workouts.find(w=>w.letter===letter)?.focus||"",items,extra,
     volume:dayLogs.filter(l=>l.workout===letter).reduce((s,l)=>s+loadOf(l),0)};
  });
  return {date,workoutDetails,volume:dayLogs.reduce((s,l)=>s+loadOf(l),0),sets:dayLogs.length};
 });
 const weeksWithTraining=new Set(dates.map(d=>isoOf(mondayOf(d)))).size;
 // Pontos de atencao (PDF simples): so o discrepante, sem detalhe dia a dia.
 // - pulado/parcial: agrupado por exercicio, com as datas
 // - carga discrepante: maior carga da sessao variou >=20% E >=5 kg vs
 //   sessao anterior do mesmo exercicio (a anterior pode ser de antes do periodo)
 const attentionMap={};
 dayDetails.forEach(d=>d.workoutDetails.forEach(w=>w.items.forEach(it=>{
  if(it.status==="feito")return;
  const k=w.letter+"|"+it.ex.name+"|"+it.status;
  attentionMap[k]=attentionMap[k]||{workout:w.letter,name:it.ex.name,status:it.status,dates:[],partials:[]};
  attentionMap[k].dates.push(d.date);
  if(it.status==="parcial")attentionMap[k].partials.push(it.done+"/"+(it.pres||"?")+" séries em "+fmtShort(d.date));
 })));
 const attentionItems=Object.values(attentionMap)
   .sort((a,b)=>a.workout.localeCompare(b.workout)||a.name.localeCompare(b.name,"pt-BR"));
 const loadJumps=[];
 const historyByEx={};
 logs.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).forEach(l=>{
  const id=logIdentity(l);
  historyByEx[id]=historyByEx[id]||{name:(exerciseForLog(l)||{}).name||l.exercise_name,workout:l.workout,byDate:{}};
  const cur=historyByEx[id].byDate[l.date]||0;
  historyByEx[id].byDate[l.date]=Math.max(cur,loadOf(l));
  if(l.workout)historyByEx[id].workout=l.workout;
 });
 Object.values(historyByEx).forEach(h=>{
  const sessions=Object.entries(h.byDate).filter(([,v])=>v>0).sort((a,b)=>a[0].localeCompare(b[0]));
  for(let i=1;i<sessions.length;i++){
   const [prevDate,prevMax]=sessions[i-1], [date,max]=sessions[i];
   if(date<start||date>end)continue;
   const delta=max-prevMax, pct=prevMax?delta/prevMax*100:0;
   if(Math.abs(delta)>=5&&Math.abs(pct)>=20)
    loadJumps.push({workout:h.workout,name:h.name,date,prevDate,prevMax,max,delta,pct:Math.round(pct)});
  }
 });
 loadJumps.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,"pt-BR"));
 const attention={items:attentionItems,loadJumps};
 const weeklyCounts=weeklyTrainingCounts(start,end);
 return {days,start,end,period,dates,volume,byWorkout,byGroup,blocks,progression,dayDetails,attention,
   weeklyCounts,trend:consistencyTrend(weeklyCounts),sessionAdherence:sessionAdherences(start,end),
   sessions:dates.length,sets:period.length,expectedSets,doneCapped,skippedCount,partialCount,
   weeksWithTraining,streak:weekStreak(),
   freqPerWeek:dates.length/(days/7),consistency:Math.round(dates.length/days*100),
   adherence:expectedSets?Math.round(doneCapped/expectedSets*100):null};
}
function fmtKg(v){return (Math.round((Number(v)||0)*10)/10).toLocaleString("pt-BR",{maximumFractionDigits:1})+" kg"}
function reportLines(r){
 const L=[], add=(t,o={})=>L.push({t,...o});
 const name=(profile.display_name&&profile.display_name!=="Seu nome")?profile.display_name:"Aluno";
 add("TGA Fit - Progresso de treino",{size:20,bold:1,color:[.07,.14,.55]});
 add(name+"  ·  "+fmtDate(r.start)+" a "+fmtDate(r.end)+"  ("+r.days+" dias)",{size:12,bold:1});
 add("Gerado em "+fmtDate(todayISO())+". Volume = soma das cargas registradas (kg), como no app.",{size:9,color:[.35,.38,.45]});
 add("1. Resumo e consistência",{size:14,bold:1,color:[.07,.14,.55],space:14});
 add("Treinos (dias com registro): "+r.sessions+" em "+r.days+" dias ("+r.consistency+"% dos dias)");
 add("Frequência média: "+r.freqPerWeek.toLocaleString("pt-BR",{maximumFractionDigits:1})+" treinos/semana  ·  Semanas com treino no período: "+r.weeksWithTraining);
 add("Séries registradas: "+r.sets+(r.adherence!==null?"  ·  Aderência à prescrição: "+r.adherence+"% ("+r.doneCapped+" de "+r.expectedSets+" séries prescritas nos treinos feitos)":""));
 add("Exercícios pulados: "+r.skippedCount+"  ·  Exercícios parciais (menos séries que o prescrito): "+r.partialCount);
 add("Treinos por semana (segunda a domingo):",{bold:1,space:6});
 if(r.weeklyCounts&&r.weeklyCounts.length){
  r.weeklyCounts.forEach(w=>add("  "+fmtShort(w.start)+" a "+fmtShort(w.end)+": "+w.sessions+" treino(s)"+(w.partial?" (semana parcial no período)":"")));
 }else add("  Sem semanas no período.");
 add("Tendência da frequência: "+(r.trend?r.trend.label:"-")+(r.trend&&r.trend.detail?" ("+r.trend.detail+")":""));
 add("Aderência à planilha por treino (séries feitas x prescritas):",{bold:1,space:6});
 if(r.sessionAdherence&&r.sessionAdherence.length){
  r.sessionAdherence.forEach(a=>{
   add("  "+weekdayName(a.date)+", "+fmtDate(a.date)+" - Treino "+a.letter+(a.focus?" ("+a.focus+")":"")+": "+
     (a.pct===null?"sem prescrição cadastrada para calcular":a.pct+"% ("+a.done+" de "+a.expected+" séries)"+
      (a.extraSets?" + "+a.extraSets+" série(s) extra(s)":"")+
      (a.unprescribed?" - "+a.unprescribed+" exercício(s) sem prescrição fora da conta":"")));
  });
 }else add("  Nenhum treino registrado no período.");
 add("2. Volume semanal",{size:14,bold:1,color:[.07,.14,.55],space:14});
 add("Volume total no período: "+fmtKg(r.volume)+"  ·  comparativo semana a semana, sem volume por dia",{bold:1});
 const maxBlock=Math.max(1,...r.blocks.map(b=>b.volume));
 r.blocks.forEach((b,i)=>{
  const prev=i>0?r.blocks[i-1].volume:null;
  const varTxt=prev===null?"":prev===0?(b.volume?" (semana anterior zerada)":" (— vs. semana anterior)")
    :b.volume===prev?" (— vs. semana anterior)"
    :" ("+(b.volume>prev?"+":"")+Math.round((b.volume-prev)/prev*100)+"% vs. semana anterior)";
  const partial=(parseISO(b.end)-parseISO(b.start))/86400000<6?", semana parcial":"";
  add("",{bar:{label:"Semana "+(i+1)+" ("+fmtShort(b.start)+"-"+fmtShort(b.end)+", "+b.sessions+" treino(s)"+partial+")",
   value:b.volume,max:maxBlock,text:fmtKg(b.volume)+varTxt}});
 });
 add("Por treino:",{bold:1,space:6});
 Object.entries(r.byWorkout).sort().forEach(([w,v])=>{
  const focus=workouts.find(x=>x.letter===w)?.focus||"";
  add("Treino "+w+(focus?" ("+focus+")":"")+": "+fmtKg(v.volume)+"  ·  "+v.days.size+" dia(s)  ·  "+v.sets+" séries");
 });
 add("Por grupo muscular (músculo principal do exercício):",{bold:1,space:6});
 Object.entries(r.byGroup).sort((a,b)=>b[1].volume-a[1].volume).forEach(([g,v])=>
  add(g+": "+fmtKg(v.volume)+" ("+(r.volume?Math.round(v.volume/r.volume*100):0)+"%)  ·  "+v.sets+" séries"));
 add("3. Progressão e recordes por exercício",{size:14,bold:1,color:[.07,.14,.55],space:14});
 r.progression.forEach(p=>{
  const delta=p.lastMax-p.firstMax;
  add("Treino "+p.workout+" · "+p.name,{bold:1,space:6});
  add("  "+p.sessions+" sessão(ões), "+p.sets+" séries");
  add("  Maior carga: "+fmtKg(p.firstMax)+" ("+fmtDate(p.firstDay)+") -> "+fmtKg(p.lastMax)+" ("+fmtDate(p.lastDay)+")"+
    (delta?"  ("+(delta>0?"+":"")+fmtKg(delta)+")":"  (sem mudança)"));
  add("  Recorde no período: "+fmtKg(p.periodMax)+
    (p.isRecord?"  ** NOVO RECORDE (antes: "+fmtKg(p.priorMax)+") **":
     p.isFirst?"  (primeira carga registrada deste exercício)":
     p.priorMax?"  (recorde anterior: "+fmtKg(p.priorMax)+")":""));
 });
 add("4. Pontos de atenção",{size:14,bold:1,color:[.07,.14,.55],space:14});
 add("Só o que fugiu do normal: exercício pulado/parcial e carga discrepante. "+
     "Carga discrepante = maior carga da sessão variou pelo menos 20% e 5 kg em relação à sessão anterior do mesmo exercício.",
     {size:9.5,color:[.35,.38,.45]});
 const att=r.attention||{items:[],loadJumps:[]};
 if(!att.items.length&&!att.loadJumps.length){
  add("Nenhum ponto de atenção no período: nenhum exercício pulado ou parcial e nenhuma carga discrepante pelo critério acima.",{space:6});
 }else{
  add("Faltou ou ficou parcial:",{bold:1,space:6});
  if(!att.items.length)add("  Nenhum exercício pulado ou parcial.");
  att.items.forEach(it=>{
   const vezes=it.dates.length>1?" ("+it.dates.length+"x: "+it.dates.map(fmtShort).join(", ")+")":" em "+fmtDate(it.dates[0]);
   add("  ["+(it.status==="pulado"?"PULADO":"PARCIAL")+"] Treino "+it.workout+" · "+it.name+vezes+
     (it.partials.length?" - "+it.partials.join("; "):""));
  });
  add("Cargas discrepantes:",{bold:1,space:6});
  if(!att.loadJumps.length)add("  Nenhuma carga discrepante pelo critério acima.");
  att.loadJumps.forEach(j=>{
   add("  ["+(j.delta>0?"SUBIDA FORTE":"QUEDA FORTE")+"] Treino "+j.workout+" · "+j.name+" em "+fmtDate(j.date)+
     ": "+fmtKg(j.prevMax)+" ("+fmtShort(j.prevDate)+") -> "+fmtKg(j.max)+
     " ("+(j.delta>0?"+":"")+fmtKg(j.delta)+", "+(j.pct>0?"+":"")+j.pct+"%)");
  });
 }
 add("Designed by Thiago Gomes · TGA Fit v3.0",{size:9,color:[.35,.38,.45],space:16});
 return L;
}
function pdfEscape(s){
 return String(s).replace(/—|–/g,"-").replace(/·/g,"-").replace(/✓/g,"ok").replace(/▲/g,"+").replace(/▼/g,"-")
  .replace(/[^\x20-\xFF]/g,"?")
  .replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)")
  .replace(/[\x80-\xFF]/g,c=>"\\"+c.charCodeAt(0).toString(8).padStart(3,"0"));
}
function buildProgressPDF(r){
 const lines=reportLines(r), pages=[]; let cur=[],y=792;
 const pushPage=()=>{pages.push(cur);cur=[];y=792};
 lines.forEach(line=>{
  const size=line.size||10.5, lh=size*1.45;
  if(line.bar){
   if(y<86)pushPage();
   y-=16;
   cur.push("BT /F1 9 Tf 0.16 0.18 0.24 rg 48 "+y.toFixed(1)+" Td ("+pdfEscape(line.bar.label)+") Tj ET");
   const bw=Math.max(2,300*(line.bar.value/line.bar.max));
   cur.push("0.88 0.90 0.96 rg 48 "+(y-13).toFixed(1)+" 300 8 re f");
   cur.push("0.14 0.28 0.84 rg 48 "+(y-13).toFixed(1)+" "+bw.toFixed(1)+" 8 re f");
   cur.push("BT /F2 9 Tf 0.07 0.14 0.55 rg 356 "+(y-11).toFixed(1)+" Td ("+pdfEscape(line.bar.text)+") Tj ET");
   y-=22; return;
  }
  const maxChars=Math.max(30,Math.floor(499/(size*(line.bold?.56:.52))));
  const words=String(line.t).split(/\s+/).filter(Boolean); const wrapped=[]; let row="";
  words.forEach(w=>{ if((row+" "+w).trim().length>maxChars&&row){wrapped.push(row);row=w}else row=(row+" "+w).trim(); });
  if(row||!wrapped.length)wrapped.push(row);
  y-=(line.space||0);
  wrapped.forEach((rowText,i)=>{
   if(y<64)pushPage();
   y-=lh;
   const c=line.color||[.1,.12,.16];
   cur.push("BT /"+(line.bold?"F2":"F1")+" "+size+" Tf "+c.join(" ")+" rg 48 "+y.toFixed(1)+" Td ("+pdfEscape(rowText)+") Tj ET");
  });
 });
 pushPage();
 const objs=[];
 const addObj=s=>{objs.push(s);return objs.length};
 const font1=addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
 const font2=addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
 const pageIds=[];
 pages.forEach((content,i)=>{
  const footer="BT /F1 8 Tf 0.45 0.48 0.55 rg 48 36 Td ("+pdfEscape("TGA Fit - progresso - página "+(i+1)+" de "+pages.length)+") Tj ET";
  const stream=[...content,footer].join("\n");
  const cid=addObj("<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream");
  pageIds.push(addObj("<< /Type /Page /Parent PAGES /MediaBox [0 0 595 842] /Resources << /Font << /F1 "+font1+" 0 R /F2 "+font2+" 0 R >> >> /Contents "+cid+" 0 R >>"));
 });
 const pagesId=addObj("<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pageIds.length+" >>");
 const catalogId=addObj("<< /Type /Catalog /Pages "+pagesId+" 0 R >>");
 let pdf="%PDF-1.4\n"; const offsets=[0];
 objs.forEach((body,i)=>{
  offsets.push(pdf.length);
  pdf+=(i+1)+" 0 obj\n"+body.replace(/PAGES/g,pagesId+" 0 R")+"\nendobj\n";
 });
 const xref=pdf.length;
 pdf+="xref\n0 "+(objs.length+1)+"\n0000000000 65535 f \n";
 for(let i=1;i<=objs.length;i++)pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
 pdf+="trailer\n<< /Size "+(objs.length+1)+" /Root "+catalogId+" 0 R >>\nstartxref\n"+xref+"\n%%EOF";
 const bytes=new Uint8Array(pdf.length);
 for(let i=0;i<pdf.length;i++)bytes[i]=pdf.charCodeAt(i)&0xff;
 return new Blob([bytes],{type:"application/pdf"});
}
function openExportProgress(){
 const periods=[[7,"1 semana"],[15,"15 dias"],[20,"20 dias"],[30,"1 mês"]];
 showModal("Exportar progresso",`
  <p class="small muted">PDF simples para o seu personal: treinos por semana com tendência, aderência à planilha por treino, volume, progressão, recordes e pontos de atenção. Sem detalhe dia a dia.</p>
  <label class="field-label">Período</label>
  <div class="row export-periods">${periods.map(([d,label])=>`<button class="chip ${exportDays===d?"active":""}" data-export-days="${d}" type="button" aria-pressed="${exportDays===d}">${label}</button>`).join("")}</div>
  <div id="exportPreview" class="export-preview" aria-live="polite"></div>
  <div class="row">
    <button class="primary" id="exportShare" type="button">Compartilhar PDF</button>
    <button class="ghost" id="exportDownload" type="button">Baixar PDF</button>
  </div>`);
 const refresh=()=>{
  const r=progressReport(exportDays);
  document.querySelectorAll("[data-export-days]").forEach(b=>{
   const on=Number(b.dataset.exportDays)===exportDays;
   b.classList.toggle("active",on); b.setAttribute("aria-pressed",String(on));
  });
  $("#exportPreview").innerHTML=r.sessions
   ?`<b>${fmtDate(r.start)} a ${fmtDate(r.end)}</b><span>${r.sessions} treino(s) · ${r.sets} séries · volume ${fmtKg(r.volume)}${r.adherence!==null?" · aderência "+r.adherence+"%":""} · tendência ${esc(r.trend?r.trend.label:"-")}</span>`
   :`<b>Nenhum treino registrado nesse período.</b><span>Registre uma série ou escolha um período maior.</span>`;
  $("#exportShare").disabled=!r.sessions; $("#exportDownload").disabled=!r.sessions;
  return r;
 };
 let report=refresh();
 document.querySelectorAll("[data-export-days]").forEach(b=>b.addEventListener("click",()=>{
  exportDays=Number(b.dataset.exportDays); report=refresh();
 }));
 const makeFile=()=>{
  const blob=buildProgressPDF(report);
  const safe=(profile.display_name||"aluno").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-zA-Z0-9]+/g,"-").replace(/^-|-$/g,"").toLowerCase()||"aluno";
  return {blob,filename:"tga-fit-progresso-"+safe+"-"+report.days+"dias.pdf"};
 };
 $("#exportDownload").addEventListener("click",e=>{
  if(exportBusy||e.currentTarget.disabled)return; exportBusy=true;
  try{
   const {blob,filename}=makeFile();
   const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename;
   document.body.appendChild(a); a.click(); a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),4000);
   showBanner("PDF gerado: "+esc(filename),true);
  }catch(err){showBanner("Não consegui gerar o PDF: "+esc(err.message||err))}
  finally{exportBusy=false}
 });
 $("#exportShare").addEventListener("click",async e=>{
  if(exportBusy||e.currentTarget.disabled)return; exportBusy=true; e.currentTarget.disabled=true;
  try{
   const {blob,filename}=makeFile();
   const file=new File([blob],filename,{type:"application/pdf"});
   if(navigator.canShare&&navigator.canShare({files:[file]})){
    await navigator.share({files:[file],title:"Progresso de treino - TGA Fit"});
   }else{
    const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    showBanner("Compartilhar arquivo não disponível aqui; baixei o PDF.",true);
   }
  }catch(err){
   if(err&&err.name!=="AbortError")showBanner("Não consegui compartilhar o PDF: "+esc(err.message||err));
  }finally{exportBusy=false; const b=$("#exportShare"); if(b)b.disabled=!report.sessions}
 });
}
let prefs={theme:"auto",gender:""}; try{prefs={...prefs,...JSON.parse(localStorage.getItem("tga-prefs")||"{}")}}catch(e){}
function applyTheme(){document.documentElement.dataset.theme=prefs.theme}
function savePrefs(){try{localStorage.setItem("tga-prefs",JSON.stringify(prefs))}catch(e){} applyTheme()}
// ===== Chave pessoal para o Muse da pessoa =====
async function sha256Hex(text){
 const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
 return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
function newApiKey(){
 const bytes=new Uint8Array(32); crypto.getRandomValues(bytes);
 const body=btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 return "tga_"+body;
}
function openAiHelp(){
 document.querySelector("#aiHelpModal")?.remove();
 const items=[
  ["A chave não foi aceita","Confira se copiou a chave inteira, sem espaço no começo ou no fim. Ela começa com <strong>tga_</strong>. Se continuar recusando, gere uma chave nova e troque a antiga na página segura do seu Muse."],
  ["A IA pediu a chave no chat","<strong>Não cole a chave no chat.</strong> Responda: “Abra a página segura do cofre para eu colar a chave.” Se você já colou no chat, volte aqui, revogue essa chave e gere outra."],
  ["Registrou, mas não aparece","Confira se está na mesma conta Google da chave. Feche e reabra o TGA Fit, ou atualize a página. Depois confira o Calendário na data certa e peça para a IA confirmar o exercício e a carga registrados."],
  ["Chave revogada ou perdida","Chave revogada ou perdida não volta. Gere uma nova, coloque a nova no seu Muse e revogue a antiga se ela ainda estiver ativa."],
  ["Exercício não encontrado","Use o nome igual ao que está no seu treino e diga a letra do treino, por exemplo: “Treino B, supino reto com halteres, 40 kg”. Se ainda não achar, peça para a IA listar seu treino antes de registrar."],
  ["Limite de 120 usos por hora","Você bateu o limite de segurança da chave. Espere um pouco e tente de novo mais tarde, sem ficar repetindo o mesmo registro."],
  ["O site parece antigo","Feche a aba ou o app do navegador e abra o TGA Fit de novo. Se continuar antigo, atualize a página. Em último caso, abra em uma aba anônima/privada e entre com sua conta Google."],
  ["Entrei na conta Google errada","Abra o menu lateral e confira o e-mail embaixo do seu nome. Se não for a conta certa, toque em <strong>Sair</strong> e entre com a conta onde você gerou a chave e montou o treino."]
 ];
 const wrap=document.createElement("div");
 wrap.id="aiHelpModal"; wrap.className="sheet modal-sheet ai-help-sheet";
 wrap.setAttribute("role","dialog"); wrap.setAttribute("aria-modal","true"); wrap.setAttribute("aria-labelledby","aiHelpTitle");
 wrap.innerHTML=`<div class="sheet-card modal-card ai-help-card">
  <h2 id="aiHelpTitle"><span class="ai-help-mark" aria-hidden="true">?</span> Problemas?</h2>
  <p class="small muted">Toque no problema parecido com o seu e siga os passos curtos.</p>
  ${items.map(([title,body])=>`<details class="ai-help-item"><summary>${title}</summary><p class="small">${body}</p></details>`).join("")}
  <div class="row"><button class="primary" id="aiHelpBack" type="button">Voltar</button></div>
 </div>`;
 document.body.appendChild(wrap);
 const close=()=>{wrap.remove(); const b=$("#openAiHelp"); if(b) b.focus({preventScroll:true});};
 $("#aiHelpBack").addEventListener("click",close);
 wrap.addEventListener("click",e=>{if(e.target===wrap)close()});
 wrap.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close()}});
 try{$("#aiHelpBack").focus({preventScroll:true})}catch(e){}
}
async function openApiKeys(){
 if(!sb||!user){showBanner("Entre na sua conta para gerar a chave.");return}
 showModal("Conecte-se com seu Muse via WhatsApp",`<p class="small muted">Carregando suas chaves…</p>`);
 const {data,error}=await sb.from("api_keys").select("id,name,prefix,created_at,last_used_at,revoked_at")
  .eq("user_id",user.id).order("created_at",{ascending:false});
 if(error){showModal("Conecte-se com seu Muse via WhatsApp",`<p class="small">Não consegui carregar: ${esc(error.message)}</p><div class="row"><button class="ghost ai-help-btn" id="openAiHelp" type="button"><span aria-hidden="true">?</span> Problemas?</button></div>`);$("#openAiHelp").addEventListener("click",openAiHelp);return}
 const activeKeys=(data||[]).filter(k=>!k.revoked_at);
 setAiConnection(activeKeys.length,activeKeys[0]&&activeKeys[0].name);
 const fmt=d=>d?new Date(d).toLocaleDateString("pt-BR"):"nunca";
 const rows=(data||[]).map(k=>`<div class="row" style="justify-content:space-between;align-items:center">
   <span class="small"><strong>${esc(k.name)}</strong> · ${esc(k.prefix)}…<br><span class="muted">Criada em ${fmt(k.created_at)} · último uso: ${fmt(k.last_used_at)}${k.revoked_at?" · revogada":""}</span></span>
   ${k.revoked_at?"":`<button class="ghost" data-revoke-key="${k.id}" type="button">Revogar</button>`}</div>`).join("");
 const aiPrompt='Crie um conector com o TGA Fit para registrar meu treino direto na minha conta. Leia as instruções em https://tgafit.vercel.app/llms.txt e siga exatamente. Nunca me peça a chave no chat: quando precisar, abra a página segura do cofre para eu colar. Depois de conectar, teste listando meu treino e me confirme. Você também pode registrar minhas cargas e, se eu pedir e confirmar, importar um plano de treino novo direto para minha conta.';
 showModal("Conecte-se com seu Muse via WhatsApp",`
  <div class="ai-connect-head"><p class="small muted"><strong>Conexão direta hoje: Muse.</strong> Você conversa com ele pelo WhatsApp e ele registra direto na sua conta — o TGA Fit não se conecta à sua conta do WhatsApp. ChatGPT, Gemini e outras IAs ainda não aceitam essa chave direta — nelas, gere o treino e importe aqui por copiar e colar. São 5 passos:</p>
  <button class="ghost ai-help-btn" id="openAiHelp" type="button"><span aria-hidden="true">?</span> Problemas?</button></div>
  <ol class="howto-steps small">
   <li><strong>Gere sua chave</strong> aqui embaixo e copie — ela aparece uma única vez.</li>
   <li><strong>Copie o prompt</strong> pronto abaixo.</li>
   <li><strong>Cole o prompt</strong> no seu Muse.</li>
   <li>Quando ela pedir, <strong>cole a chave só na página segura</strong> — nunca no chat.</li>
   <li><strong>Teste:</strong> fale “registra supino 40 kg” ou “como tá meu treino?”.</li></ol>
  <details class="howto ai-can"><summary>O que seu Muse pode fazer</summary>
   <ul class="howto-steps small">
    <li><strong>Registrar cargas falando</strong> — “registra supino 40 kg, 10 reps”.</li>
    <li><strong>Implementar treino novo</strong> — “monta meu treino novo e joga no TGA Fit”.</li>
    <li><strong>Listar seu treino</strong> — “como tá meu treino B?”.</li>
    <li><strong>Ver histórico e progresso</strong> — “quanto eu fiz de supino mês passado?”.</li>
    <li><strong>Exportar o que já está nela</strong> — “manda pro TGA Fit os registros que você já tem meus”.</li>
   </ul>
   <p class="small muted">Só o seu treino, nada além. Chave revogável: revogou, parou na hora.</p>
  </details>
  <label class="field-label">Prompt pronto para seu Muse</label>
  <textarea class="textarea" id="aiPromptBox" readonly rows="5" aria-label="Prompt pronto para seu Muse">${esc(aiPrompt)}</textarea>
  <div class="row"><button class="primary" id="copyAiPrompt" type="button">Copiar prompt</button>
  <button class="ghost" id="copyAiInstructions" type="button">Copiar link das instruções</button></div>
  <p class="small muted">A chave só acessa o seu treino. Revogue quando quiser e ela para na hora. Instruções: <a href="https://tgafit.vercel.app/llms.txt" target="_blank" rel="noopener noreferrer">tgafit.vercel.app/llms.txt</a></p>
  <label class="field-label">Nome da chave</label>
  <div class="row"><input id="apiKeyName" maxlength="80" value="Meu Muse" aria-label="Nome da chave">
  <button class="primary" id="genApiKey" type="button">Gerar chave</button></div>
  <div id="newApiKeyBox"></div>
  <label class="field-label">Suas chaves</label>
  ${rows||'<p class="small muted">Nenhuma chave ainda.</p>'}`);
 const helpBtn=$("#openAiHelp");
 if(helpBtn)helpBtn.addEventListener("click",openAiHelp);
 const copyPrompt=$("#copyAiPrompt");
 if(copyPrompt)copyPrompt.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(aiPrompt);showBanner("Prompt copiado. Cole no seu Muse.",true)}catch(_){$("#aiPromptBox").select();showBanner("Selecione e copie o prompt.")}});
 const copyAi=$("#copyAiInstructions");
 if(copyAi)copyAi.addEventListener("click",async()=>{try{await navigator.clipboard.writeText("https://tgafit.vercel.app/llms.txt");showBanner("Link das instruções copiado.",true)}catch(_){showBanner("Não consegui copiar. O link é tgafit.vercel.app/llms.txt")}});
 $("#genApiKey").addEventListener("click",async e=>{
  const btn=e.currentTarget; if(btn.disabled)return; btn.disabled=true;
  try{
   const key=newApiKey(); const hash=await sha256Hex(key);
   const name=($("#apiKeyName").value||"Meu Muse").trim().slice(0,80)||"Meu Muse";
   const {error:err}=await sb.from("api_keys").insert({user_id:user.id,name,key_hash:hash,prefix:key.slice(0,12)});
   if(err)throw err;
   setAiConnection((aiConnection.userId===user.id?aiConnection.active:0)+1,name);
   $("#newApiKeyBox").innerHTML=`<p class="small"><strong>Copie agora — não aparece de novo:</strong></p>
    <div class="row"><input id="newApiKey" readonly value="${esc(key)}" aria-label="Sua chave">
    <button class="primary" id="copyApiKey" type="button">Copiar</button></div>`;
   $("#copyApiKey").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(key);showBanner("Chave copiada.",true)}catch(_){$("#newApiKey").select()}});
   showBanner("Chave criada. Copie antes de fechar.",true);
  }catch(err){showBanner("Não consegui gerar: "+esc(err.message||err));btn.disabled=false}
 });
 document.querySelectorAll("[data-revoke-key]").forEach(b=>b.addEventListener("click",async()=>{
  if(!confirm("Revogar esta chave? O Muse que usa ela perde o acesso na hora."))return;
  const {error:err}=await sb.from("api_keys").update({revoked_at:new Date().toISOString()})
   .eq("id",b.dataset.revokeKey).eq("user_id",user.id);
  if(err){showBanner("Não consegui revogar: "+esc(err.message));return}
  const remaining=aiConnection.userId===user.id?Math.max(0,aiConnection.active-1):0;
  setAiConnection(remaining,remaining?aiConnection.name:"");
  showBanner("Chave revogada.",true); openApiKeys();
 }));
}
// ===== Adicionar à tela principal (iPhone/Android) =====
let deferredInstallPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstallPrompt=e;});
window.addEventListener("appinstalled",()=>{deferredInstallPrompt=null;});
if("serviceWorker" in navigator&&location.protocol==="https:"){
  window.addEventListener("load",()=>{navigator.serviceWorker.register("sw.js").catch(()=>{});});
}
const INSTALL_ICONS={
 share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8.5 7 12 3.5 15.5 7"/><path d="M6 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1"/></svg>',
 scroll:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v13M7 12.5 12 17.5l5-5"/><path d="M5 21h14"/></svg>',
 plusSquare:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
 dots:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
 install:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v10M8 10.5 12 14.5l4-4"/><path d="M4.5 19.5h15"/></svg>',
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5 10 18 19.5 6.5"/></svg>'
};
function installSteps(steps){
 return `<ol class="install-steps">${steps.map(([icon,text],i)=>`<li><span class="install-ico">${INSTALL_ICONS[icon]}</span><span class="install-step-text"><b>${i+1}.</b> ${text}</span></li>`).join("")}</ol>`;
}
function openInstallHelp(){
 const standalone=(window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
 const ua=navigator.userAgent||"";
 const isIOS=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
 const isAndroid=/Android/i.test(ua);
 const iphone=`<section class="install-card${isIOS?" is-current":""}">
   <h3>iPhone ${isIOS?'<span class="install-badge">seu aparelho</span>':""}</h3>
   <p class="small muted">Abra este site no <strong>Safari</strong> e faça:</p>
   ${installSteps([
     ["share","Toque em <strong>Compartilhar</strong> — o quadradinho com a seta pra cima, embaixo da tela."],
     ["scroll","<strong>Role a lista pra baixo</strong> com o dedo."],
     ["plusSquare","Toque em <strong>Adicionar à Tela de Início</strong>."],
     ["check","Toque em <strong>Adicionar</strong>, no canto de cima. Pronto: o ícone do TGA Fit aparece na tela principal."]
   ])}
 </section>`;
 const android=`<section class="install-card${isAndroid?" is-current":""}">
   <h3>Android ${isAndroid?'<span class="install-badge">seu aparelho</span>':""}</h3>
   <p class="small muted">Abra este site no <strong>Chrome</strong> e faça:</p>
   ${installSteps([
     ["dots","Toque nos <strong>três pontinhos ⋮</strong>, no canto de cima."],
     ["install","Toque em <strong>Instalar app</strong>. Se não aparecer, toque em <strong>Adicionar à tela inicial</strong>."],
     ["check","Confirme em <strong>Instalar</strong> ou <strong>Adicionar</strong>. Pronto: o ícone do TGA Fit aparece na tela principal."]
   ])}
 </section>`;
 showModal("Adicionar à tela principal",`
  ${standalone?`<p class="small"><strong>Você já está usando o TGA Fit pela tela principal.</strong> Não precisa fazer nada.</p>`:`<p class="small muted">O TGA Fit vira um ícone no seu celular, igual a um app — sem baixar nada de loja.</p>`}
  ${deferredInstallPrompt&&!standalone?`<div class="row"><button class="primary wide" id="installNow" type="button">Instalar agora</button></div>`:""}
  ${isAndroid?android+iphone:iphone+android}`);
 const btn=$("#installNow");
 if(btn)btn.addEventListener("click",async()=>{
   if(!deferredInstallPrompt)return;
   const promptEvent=deferredInstallPrompt; deferredInstallPrompt=null;
   try{ await promptEvent.prompt(); const choice=await promptEvent.userChoice;
     if(choice&&choice.outcome==="accepted"){closeModal();showBanner("TGA Fit adicionado à tela principal.",true);}
     else openInstallHelp();
   }catch(e){ openInstallHelp(); }
 });
}
function openSettings(){
 showModal("Ajustes",`
  <label class="field-label">Tema</label>
  <div class="row">${["auto","light","dark"].map(t=>`<button class="chip ${prefs.theme===t?"active":""}" data-theme-pref="${t}" type="button">${{auto:"Automático",light:"Diurno",dark:"Noturno"}[t]}</button>`).join("")}</div>
  <label class="field-label">Gênero (opcional)</label>
  <div class="row">${["Feminino","Masculino","Prefiro não identificar"].map(g=>`<button class="chip ${prefs.gender===g?"active":""}" data-gender-pref="${g}" type="button">${g}</button>`).join("")}</div>
  <label class="field-label">Seus dados</label>
  <div class="row"><button class="primary" id="exportProgressSettings" type="button">Exportar progresso (PDF)</button>
  <button class="ghost" id="exportData" type="button">Exportar meu treino (JSON)</button>
  <button class="ghost" id="clearName" type="button">Apagar meu nome</button></div>
  <p class="small muted">v3.0 · Designed by Thiago Gomes</p>`);
 document.querySelectorAll("[data-theme-pref]").forEach(b=>b.addEventListener("click",()=>{prefs.theme=b.dataset.themePref;savePrefs();openSettings()}));
 document.querySelectorAll("[data-gender-pref]").forEach(b=>b.addEventListener("click",()=>{prefs.gender=prefs.gender===b.dataset.genderPref?"":b.dataset.genderPref;savePrefs();openSettings()}));
 $("#exportProgressSettings").addEventListener("click",openExportProgress);
 $("#exportData").addEventListener("click",e=>{const btn=e.currentTarget;if(btn.disabled)return;btn.disabled=true;setTimeout(()=>{btn.disabled=false},1500);
  const blob=new Blob([JSON.stringify({profile:{display_name:profile.display_name},workouts,exercises,logs,exported_at:new Date().toISOString()},null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="tga-fit-meu-treino.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
 });
 $("#clearName").addEventListener("click",async()=>{if(!confirm("Apagar seu nome do app?"))return;profile.display_name="Seu nome";document.body.classList.remove("secret-theme");easterShownFor="";await saveProfile();closeModal();showBanner("Nome apagado.",true)});
}
function maybeWhatsNew(){
 try{
  // Aprovação pendente (?aprovar=) ou outro modal aberto: adia as novidades
  // sem marcar como vistas — nunca sobrescreve o modal de aprovar.
  const approvePending=(new URLSearchParams(location.search).get("aprovar")||"").replace(/[^A-Z0-9]/gi,"");
  if(approvePending||document.querySelector("#modal"))return;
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
 if(replacingWorkout)return;
 if(!exercises.length&&draftWorkouts.length)return;
 if(document.querySelector(".register-slot form"))return;
 if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||""))return;
 try{ await loadFromSupabase(); const sig=sigOf();
   if(sig!==dataSig){ dataSig=sig; document.body.classList.add("no-anim"); render();
     requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove("no-anim"))); }
 }catch(e){}
}
document.addEventListener("visibilitychange",()=>{silentRefresh(); if(document.visibilityState==="visible"&&pairingTimer)pairingTick();});
setInterval(silentRefresh,60000);

(async function init(){
  loadLocalProfile();
  const prog=document.createElement("div"); prog.className="scroll-progress"; prog.setAttribute("aria-hidden","true");
  document.body.appendChild(prog);
  // Toque: só o :active do CSS. O pop WAAPI global brigava com ele (2 scales).
  // injeta o cabeçalho de perfil no canto superior esquerdo
  // perfil já está no header; marca fica no Resumo, antes da busca
  renderProfileHead(); bindBottomNav();
  $("#drawerScrim")?.addEventListener("click",closeDrawer);
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeDrawer()});
  bindTimer();
  try{
    await bindAuth();
    if(sb && user){ await Promise.all([loadProfile(),loadFromSupabase()]); }
    else if(!sb){ loadLocalData(); if(sbLoadError)sbLoadErrorBanner(); else if(exercises.length) showBanner("Modo demo local: seu treino fica salvo neste aparelho."); }
    else { exercises=[]; logs=[]; workouts=[]; }
  }catch(err){
    showBanner("Erro ao carregar: "+esc(err.message||err));
  }
  restoreDraft(); render(); maybeWhatsNew();
})();
