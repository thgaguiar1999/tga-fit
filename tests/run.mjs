// Suíte de testes do TGA Fit — sem dependências: `node tests/run.mjs`
// Princípio (Flow #663, Fabio Akita): todo bug corrigido vira teste de
// regressão; antes de publicar, roda a suíte inteira.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(root, f), "utf8");
const require = createRequire(import.meta.url);
const parser = require(join(root, "workout-parser.js"));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("ok -", name); }
  catch (e) { failed++; console.error("FALHOU -", name, "\n  ", e.message); }
}

// ---------- Parser de treino (unidade) ----------
test("parser reconhece treino A/B com séries, descanso e técnica", () => {
  const r = parser.parseWorkoutText(
    "Treino A - Costas\nRemada curvada | 4x8-12 | 2 min | progressão de carga\nSerrote | 3x8-12 | 90s |\nTreino B - Peito\nSupino reto com halteres | 4x8-12 | 1 min | drop");
  assert.equal(r.exerciseCount, 3);
  assert.equal(r.workouts[0].exercises[0].sets_reps, "4x8-12");
});
test("parser tolera erro de digitação e palavra grudada", () => {
  const r = parser.parseWorkoutText("TreinoA\nSupinoinclinado | 3x10 | 60s |\nAgachameto livre | 4x8 | 2 min |");
  assert.ok(r.exerciseCount >= 1);
});
test("parser não inventa exercício de lixo/XSS/vazio", () => {
  assert.equal(parser.parseWorkoutText("").exerciseCount, 0);
  assert.equal(parser.parseWorkoutText("<script>alert(1)</script> blah blah").exerciseCount, 0);
  assert.equal(parser.parseWorkoutText("lorem ipsum dolor sit amet consectetur").exerciseCount, 0);
});
test("spider: parser aguenta texto longo e aleatório sem travar", () => {
  let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const words = ["supino", "3x10", "|", "treino", "A", "<b>", "çãõ", "99999", "drop", "\n"];
  let s = ""; for (let i = 0; i < 20000; i++) s += words[Math.floor(rnd() * words.length)] + " ";
  const t0 = Date.now(); const r = parser.parseWorkoutText(s);
  assert.ok(Date.now() - t0 < 5000, "parser lento demais");
  assert.ok(r.exerciseCount <= 240, "exercícios acima do limite");
});

// ---------- Regressões de bugs reais (ticket vira teste) ----------
const app = read("app.js"), index = read("index.html");
test("regressão: seed/SQL pessoal nunca volta pro site", () => {
  assert.ok(!existsSync(join(root, "seed.json")));
  assert.ok(!existsSync(join(root, "importa-thiago.sql")));
  assert.ok(!app.includes("Sou o Thiago, importar"));
});
test("regressão: Demo local silencioso não volta (fallback Recarregar)", () => {
  assert.ok(app.includes("Recarregar"));
  assert.ok(index.includes('src="supabase.js'), "supabase hospedado no próprio site");
  assert.ok(!index.includes("cdn.jsdelivr.net"), "sem CDN pra biblioteca do banco");
});
test("regressão: pareamento fala navegador, não Safari", () => {
  assert.ok(app.includes("Gerar código via navegador"));
  assert.ok(!app.includes("Gerar código via Safari"));
});
test("regressão: pareamento iOS não reinicia app; link direto abre navegador", () => {
  const fn = app.slice(app.indexOf("async function createPairing()"),
    app.indexOf("function openApprovePairing"));
  assert.ok(!fn.includes('browserWin=window.open'),
    "about:blank + mesmo domínio é recapturado pelo PWA e reinicia");
  assert.ok(!fn.includes("open.click()"),
    "clique programático depois da rede não é gesto confiável no iOS");
  assert.ok(fn.includes('pairingPaint("Código pronto. Toque em Abrir navegador.")'));
  assert.ok(fn.includes('open.href="https://tgafit.vercel.app/?aprovar="+encodeURIComponent(data.code)'));
  assert.ok(app.includes('id="pairOpenSafari" href="https://tgafit.vercel.app/" target="_blank" rel="noopener">Abrir navegador</a>'),
    "toque direto em link target=_blank sai do app da tela inicial");
});
test("regressão: chave pessoal no menu, conectado dinâmico, problemas", () => {
  assert.ok(app.includes("Conecte-se com seu Muse via WhatsApp") && app.includes("Conectado"));
  assert.ok(app.includes("Problemas?"));
});
test("regressão: tela principal instalável (manifest + ícones + sw sem cache)", () => {
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.ok(manifest.icons.length >= 2);
  for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png", "sw.js"])
    assert.ok(existsSync(join(root, f)), f);
  assert.ok(!read("sw.js").includes("caches.open"), "sw não pode servir versão antiga");
});
test("versão exibida congelada v3.0", () => {
  assert.ok(app.includes("v3.0") || index.includes("v3.0"));
});

// ---------- Segurança estática ----------
test("nenhum segredo no cliente (service_role / client secret / chave real)", () => {
  for (const f of ["app.js", "index.html", "llms.txt", "conector.html", "config.js"]) {
    const t = read(f);
    assert.ok(!/service_role|GOCSPX-|sb_secret/.test(t), f);
    assert.ok(!/tga_(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{32,}/.test(t), f + " com chave real");
  }
});
test("headers de segurança no vercel.json", () => {
  const v = read("vercel.json");
  for (const h of ["Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy"])
    assert.ok(v.includes(h), h);
});
test("schema: RLS ligado e chave só como hash", () => {
  const s = read("supabase/schema.sql").toLowerCase();
  assert.ok(s.includes("enable row level security"));
  assert.ok(s.includes("api_keys") && s.includes("key_hash"));
  assert.ok(s.includes("login_pairings"));
});
test("llms.txt ensina conector sem pedir chave no chat", () => {
  const t = read("llms.txt");
  assert.ok(t.includes("X-TGA-Key"));
  assert.ok(/nunca|não peça|nao peca/i.test(t));
});

// ---------- Akita: sabotagem/vigilância (benchmark v4) ----------
// O agente não pode "consertar" afrouxando a segurança: estes testes
// plantam as sabotagens clássicas como proibidas.
test("sabotagem proibida: sem eval/document.write/javascript: no cliente", () => {
  for (const f of ["app.js", "workout-parser.js", "index.html"]) {
    const s = read(f);
    assert.ok(!/\beval\s*\(|document\.write|new Function/.test(s), f);
    assert.ok(!/href\s*=\s*["']javascript:/i.test(s), f);
  }
});
test("sabotagem proibida: CSP fecha frame/object/base", () => {
  const v = read("vercel.json");
  for (const h of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "Permissions-Policy"])
    assert.ok(v.includes(h), h);
});
test("sabotagem proibida: chave revogada e rate limit no schema", () => {
  const s = read("supabase/schema.sql");
  assert.ok(s.includes("revoked_at is null"));
  assert.ok(s.includes(">= 120"), "rate limit 120/hora");
  assert.ok(s.includes("interval '10 minutes'"), "pareamento expira");
  assert.ok(!/grant\s+all/i.test(s), "sem grant all");
});
test("cache-busting em app/styles/config (PWA não serve velho)", () => {
  for (const f of ["app.js?v=", "styles.css?v=", "config.js?v=", "workout-parser.js?v="])
    assert.ok(index.includes(f), f);
});
test("README ensina rodar, testar e não promete seed público", () => {
  const r = read("README.md");
  assert.ok(r.includes("node tests/run.mjs"));
  assert.ok(!r.includes("seed.json` — migração"), "README desatualizado");
  assert.ok(r.includes("AGENTS.md") && r.includes("TESTES.md"));
});
test("escape HTML existe e é usado em massa", () => {
  assert.ok(app.includes("const esc ="));
  assert.ok((app.match(/esc\(/g) || []).length >= 50);
});
test("parser: limite de exercícios e letras A-F", () => {
  const many = Array.from({length: 60}, (_, i) =>
    `Treino ${"ABCDEF"[i % 6]}\nSupino reto | 3x10 | 60s |`).join("\n");
  const r = parser.parseWorkoutText(many);
  assert.ok(r.exerciseCount <= 240);
  assert.ok(r.workouts.every(w => "ABCDEF".includes(w.letter || w.workout || "A")));
});

test("AGENTS.md tem invariantes e 4 blocos", () => {
  const a = read("AGENTS.md");
  for (const s of ["Invariantes duras", "4 blocos", "expand-contract", "node tests/run.mjs"])
    assert.ok(a.includes(s), s);
});
test(".gitignore barra segredo e seed pessoal", () => {
  const g = read(".gitignore");
  for (const s of [".env", "seed.json", "importa-*.sql"]) assert.ok(g.includes(s), s);
});
test("TESTES.md cita fontes Akita além do Flow", () => {
  const t2 = read("TESTES.md");
  assert.ok(t2.includes("akitaonrails.com/2026/04/20/clean-code-para-agentes-de-ia"));
  assert.ok(t2.includes("github.com/akitaonrails/ai-memory"));
});

// ---------- Stress test 2026-12-26: bugs seguros viram regressão ----------
test("stress: lista só de nomes (um por linha) não perde exercícios", () => {
  const r = parser.parseWorkoutText("Treino A\nSupino reto\nRemada curvada\nAgachamento livre\nRosca direta");
  assert.deepEqual(r.workouts[0].exercises.map(e => e.name),
    ["Supino reto", "Remada curvada", "Agachamento livre", "Rosca direta"]);
  const semCab = parser.parseWorkoutText("Supino reto\nRemada curvada\nAgachamento livre");
  assert.equal(semCab.exerciseCount, 3);
  const comDetalhe = parser.parseWorkoutText("Treino A\nSupino reto\n4x10\nRemada curvada\n90s");
  assert.equal(comDetalhe.workouts[0].exercises[0].sets_reps, "4x10");
  assert.equal(comDetalhe.workouts[0].exercises[1].rest, "90s");
});
test("stress: inglês solto comum reconhece, lixo/XSS não vira exercício", () => {
  const r = parser.parseWorkoutText("Treino A\nBench press\nLat pulldown\nSquat\nDeadlift\nBicep curl\nShoulder press\nPlank");
  assert.equal(r.exerciseCount, 7);
  assert.equal(parser.parseWorkoutText("the quick brown fox jumps over the lazy dog").exerciseCount, 0);
  const xss = parser.parseWorkoutText("Treino A\nSupino reto <script>alert(1)</script> | 4x10\nRemada curvada");
  assert.deepEqual(xss.workouts[0].exercises.map(e => e.name), ["Remada curvada"]);
});
test("stress: Treino Z não cai no A nem no atual; avisa e ignora a seção", () => {
  const so = parser.parseWorkoutText("Treino Z\nSupino reto | 4x10");
  assert.equal(so.exerciseCount, 0);
  assert.ok(so.warnings.some(w => /Treino Z ignorado/.test(w)));
  const depois = parser.parseWorkoutText("Treino B\nRemada curvada | 3x12\nTreino Z\nSupino reto | 4x10\nTreino C\nRosca direta");
  assert.deepEqual(depois.workouts.map(w => w.letter), ["B", "C"]);
  assert.equal(depois.exerciseCount, 2);
  const pipe = parser.parseWorkoutText("Treino Z - Peito | Supino reto | 4x10 | 60s | drop | Remada curvada | 3x12 | 60s |");
  assert.equal(pipe.exerciseCount, 0);
});
test("stress: PDF curto válido (2 exercícios) é meaningful; scan vazio não", () => {
  const curto = parser.parseWorkoutText("Treino A\nSupino reto | 3x10\nRemada curvada | 3x10");
  assert.equal(curto.exerciseCount, 2);
  assert.equal(curto.stats.meaningful, true);
  assert.equal(parser.meaningfulTextStats("   \n  ").meaningful, false);
  assert.equal(parser.meaningfulTextStats("Ficha de treino\nAluno: Fulano").meaningful, false);
  assert.ok(app.includes("parsed.exerciseCount<2"), "gate do PDF usa exercícios reconhecidos");
});

// Executa funções reais do app.js em Node (stubs mínimos, sem jsdom).
function sliceBetween(start, end) {
  const i = app.indexOf(start); assert.ok(i >= 0, start);
  const j = app.indexOf(end, i); assert.ok(j > i, end);
  return app.slice(i, j);
}
function makeApp(env = {}) {
  const line = (re) => { const m = app.match(re); assert.ok(m, String(re)); return m[0]; };
  const code = [
    line(/^const safeVideoUrl=.*$/m),
    line(/^const clamp=.*$/m),
    line(/^const esc = .*$/m),
    line(/^const parseISO = .*$/m),
    line(/^function isoOf.*$/m),
    sliceBetween("function validISODate", "function workoutAdherence"),
    line(/^function normalizeName.*$/m),
    line(/^const BLOCKED_WORDS=.*$/m),
    line(/^function isBlockedName.*$/m),
    app.slice(app.lastIndexOf("function fmtKg")).split("\n")[0],
    line(/^const VIDEO_CATALOG=.*$/m),
    line(/^const VIDEO_ALIASES=.*$/m),
    line(/^const VIDEO_ALIASES_EXTRA=.*$/m),
    "Object.assign(VIDEO_ALIASES,VIDEO_ALIASES_EXTRA);",
    sliceBetween("function videoForExercise", "// Casamento log"),
    sliceBetween("function validateWorkoutFileData", "async function onWorkoutFileChosen"),
    sliceBetween("function onboardingHTML", "function reviewHTML"),
    sliceBetween("function prescribedRepsForSet", "function doneSetNumbers"),
    sliceBetween("function maybeWhatsNew", "applyTheme();"),
    "return {safeVideoUrl, clamp, fmtKg, validateWorkoutFileData, onboardingHTML, maybeWhatsNew, prescribedRepsForSet, videoForExercise, withVideo};",
  ].join("\n");
  const fn = new Function(
    "window", "localStorage", "location", "document", "exercises", "showModal",
    "profile", "sb", "user", "replacingWorkout", "onboardingStep", "onboardingMessage", code);
  return fn(
    { TGAWorkoutParser: parser },
    env.localStorage || { getItem: () => null, setItem: () => {} },
    env.location || { search: "" },
    env.document || { querySelector: () => null },
    env.exercises || [],
    env.showModal || (() => {}),
    env.profile || { display_name: "Seu nome" },
    null, null, false,
    env.onboardingStep || "choose",
    env.onboardingMessage || "");
}
test("stress: JSON validate — name não-string fora, objeto não vira [object Object]", () => {
  const { validateWorkoutFileData } = makeApp();
  const r = validateWorkoutFileData({ type: "tga-fit-treino", exercises: [
    { workout: "A", name: { x: 1 }, sets_reps: "4x10" },
    { workout: "A", name: 123, sets_reps: "4x10" },
    { workout: "A", name: "Supino reto", sets_reps: { sets: 4 }, technique: ["drop"], rest: 90,
      video_url: "https://www.instagram.com/p/ABC123/", video_author: { nome: "x" } },
  ]});
  assert.equal(r.rows.length, 1);
  assert.equal(r.rows[0].name, "Supino reto");
  assert.equal(r.rows[0].sets_reps, "");
  assert.equal(r.rows[0].technique, "");
  assert.equal(r.rows[0].rest, "90");
  assert.ok(/^https:\/\/www\.instagram\.com\/reel\//.test(r.rows[0].video_url),
    "url invalida fora, catalogo preenche: " + r.rows[0].video_url);
  assert.ok(!r.rows[0].video_url.includes("ABC123"));
  assert.throws(() => validateWorkoutFileData({ exercises: [{ name: {} }] }));
});
test("stress: safeVideoUrl só aceita https instagram.com/reel/<id>/", () => {
  const { safeVideoUrl } = makeApp();
  assert.ok(safeVideoUrl("https://www.instagram.com/reel/DEamG4pRQUv/"));
  assert.ok(safeVideoUrl("https://instagram.com/reel/ABC-123_x/?igsh=abc"));
  for (const bad of [
    "http://www.instagram.com/reel/ABC123/",
    "https://www.instagram.com/p/ABC123/",
    "https://www.instagram.com/reels/ABC123/",
    "https://www.instagram.com/usuario/",
    "https://instagram.com.evil.com/reel/ABC123/",
    "https://evil.com/instagram.com/reel/ABC123/",
    "javascript:alert(1)", {}, null, 42,
  ]) assert.equal(safeVideoUrl(bad), "", String(bad));
});
test("stress: export JSON captura botão antes do setTimeout (currentTarget null)", () => {
  assert.ok(app.includes("const btn=e.currentTarget;if(btn.disabled)return;btn.disabled=true;setTimeout(()=>{btn.disabled=false},1500)"));
  assert.ok(!app.includes("setTimeout(()=>e.currentTarget"));
});
test("stress: novidades v3.0 não sobrescrevem aprovar pendente nem modal aberto", () => {
  let shown = 0; const store = {};
  const localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  makeApp({ exercises: [{}], location: { search: "?aprovar=ABC123" },
    localStorage, showModal: () => shown++ }).maybeWhatsNew();
  assert.equal(shown, 0); assert.equal(store["tga-whatsnew"], undefined);
  makeApp({ exercises: [{}], document: { querySelector: () => ({}) },
    localStorage, showModal: () => shown++ }).maybeWhatsNew();
  assert.equal(shown, 0); assert.equal(store["tga-whatsnew"], undefined);
  makeApp({ exercises: [{}], localStorage, showModal: () => shown++ }).maybeWhatsNew();
  assert.equal(shown, 1); assert.equal(store["tga-whatsnew"], "3.0");
});
test("stress: salvar deslogado mostra mensagem no passo choose", () => {
  const html = makeApp({ onboardingStep: "choose",
    onboardingMessage: "Entre na sua conta para salvar o treino." }).onboardingHTML();
  assert.ok(html.includes('class="notice"') && html.includes("Entre na sua conta para salvar o treino."));
});
test("stress: .vercelignore tira supabase/ e *.example do deploy", () => {
  const lines = read(".vercelignore").split("\n").map(l => l.trim());
  assert.ok(lines.includes("supabase/"));
  assert.ok(lines.includes("*.example"));
});
test("stress: pair-code fluido 361-375px e PR em pt-BR (fmtKg)", () => {
  const css = read("styles.css");
  assert.ok(/\.pair-code\{font-size:clamp\(32px,11vw,52px\)/.test(css));
  assert.ok(css.includes("@media (max-width:375px){.pair-code{"));
  const { fmtKg } = makeApp();
  assert.equal(fmtKg(22.5), "22,5 kg");
  assert.equal(fmtKg(100), "100 kg");
  assert.ok(!/\$\{[^}]*\} kg/.test(app), "nenhum kg cru sem fmtKg");
});

// ---------- Eficiência (2026-12-26, Akita supervisor) ----------
test("eficiência: código morto do seed fora do app", () => {
  assert.ok(!/seed/i.test(app), "nenhum resquício de seed/importSeed");
});
test("eficiência: scripts defer em ordem + preconnect Supabase", () => {
  const order = ["supabase.js", "config.js", "workout-parser.js", "app.js"]
    .map(f => index.indexOf('defer src="' + f));
  assert.ok(order.every(i => i >= 0), "todos os scripts com defer");
  assert.deepEqual(order, [...order].sort((a, b) => a - b), "ordem supabase>config>parser>app");
  assert.ok(index.includes('rel="preconnect"'), "preconnect pro banco");
  assert.ok(!/<script src=/.test(index), "nenhum script bloqueante");
});
test("eficiência: consultas sem select(*) e perfil+treino em paralelo", () => {
  assert.ok(!app.includes('.select("*")'), "colunas explícitas");
  assert.ok(app.includes('select("id,workout,position,name,key'));
  assert.ok(app.includes('select("id,date,workout,exercise_name,key'));
  assert.equal((app.match(/Promise\.all\(\[loadProfile\(\),loadFromSupabase\(\)\]\)/g) || []).length, 2);
});
test("eficiência: cache imutável só com ?v= e poll pausa escondido", () => {
  const v = JSON.parse(read("vercel.json"));
  const cache = v.headers.find(h => JSON.stringify(h).includes("immutable"));
  assert.ok(cache && cache.has?.some(h => h.type === "query" && h.key === "v"),
    "immutable exige cache-busting na URL");
  assert.ok(app.includes('document.visibilityState==="hidden")return'),
    "poll de pareamento não gasta rede com app escondido");
  assert.ok(app.includes("Date.now()-aiConnectionAt<30000"),
    "drawer não reconsulta chave IA a cada abertura");
});

// ---------- Plano novo pela chave (2026-12-26) ----------
test("plano via chave: RPC valida, arquiva antigo, logs intactos", () => {
  const schema = read("supabase/schema.sql");
  assert.ok(schema.includes("tga_import_plan_h"), "RPC header existe");
  assert.ok(schema.includes("security definer"), "security definer");
  assert.ok(/jsonb_array_length\(v_w -> 'exercises'\) > 40/.test(schema), "cap 40/treino");
  assert.ok(schema.includes("v_total > 240"), "cap 240 total");
  assert.ok(schema.includes("instagram\\.com/reel"), "video so reel Instagram");
  assert.ok(schema.includes("insert into public.workout_history"), "arquiva antigo");
  assert.ok(!/delete from public\.logs/.test(schema.split("tga_import_plan")[1] || ""), "logs nunca apagados");
  assert.ok(schema.includes("10 importações") || schema.includes(">= 10"), "rate limit plano");
  assert.ok(schema.includes("plano novo via chave só em plano pago"), "futuro pago anotado, sem paywall");
});
test("plano via chave: llms/conector/prompt ensinam importar plano", () => {
  assert.ok(read("llms.txt").includes("tga_import_plan_h"));
  assert.ok(read("conector.html").includes("Importar plano novo"));
  assert.ok(app.includes("importar um plano de treino novo"));
});

test("IA: menuzinho o que sua IA pode fazer com dicas e limites", () => {
  for (const s of ["O que seu Muse pode fazer","Registrar cargas falando","Implementar treino novo",
    "Listar seu treino","Ver histórico e progresso","Exportar o que já está nela",
    "registra supino 40 kg","Só o seu treino","Chave revogável"]) assert.ok(app.includes(s), s);
});

test("reps padrão: sem reps usa referência da série prescrita (site e chave)", () => {
  const { prescribedRepsForSet } = makeApp();
  const ag = { sets_reps: "1x15-20 · 1x10-15 · 1x8-12 · 1x6-10 + 2 drop" };
  assert.deepEqual([1,2,3,4].map(n => prescribedRepsForSet(ag, n)),
    ["15-20","10-15","8-12","6-10"]);
  assert.equal(prescribedRepsForSet(ag, 5), "6-10", "extra repete a última");
  assert.equal(prescribedRepsForSet({sets_reps:"3x8-12"}, 2), "8-12");
  assert.equal(prescribedRepsForSet({sets_reps:"2x15-20 (30s) · 2x8-12 (90s)"}, 3), "8-12");
  assert.equal(prescribedRepsForSet({sets_reps:"3x RM (máx. reps)"}, 1), "RM");
  assert.equal(prescribedRepsForSet({sets_reps:""}, 1), "");
  assert.ok(app.includes("if(!reps&&/^\\d+$/.test(label)) reps=prescribedRepsForSet"), "site preenche reps só em série numerada, drop/rest vazia");
  const schema = read("supabase/schema.sql");
  assert.ok(schema.includes("tga_prescribed_reps"), "RPC chave tem helper");
  assert.ok(schema.includes("if v_reps is null then"), "chave preenche só sem reps");
  assert.ok(schema.includes("'reps',v_reps"), "RPC devolve reps gravadas");
});

test("cabeçalho: TGA FIT Archivo Black branco/cobalto margeado esquerda, sem símbolo", () => {
  const html = read("index.html"), css = read("styles.css");
  const appJs = read("app.js");
  assert.ok(appJs.indexOf('brand resumo-brand') < appJs.indexOf('Buscar exercício'), "marca antes da busca");
  assert.ok(appJs.includes('<span><i>F</i><i>I</i><i>T</i></span>'), "TGA FIT escrito");
  assert.ok(!/<header[\s\S]*?<img/.test(html.split("</header>")[0]), "sem símbolo no cabeçalho");
  assert.ok(css.includes('font-family:"Archivo Black"'), "Archivo Black");
  assert.ok(css.includes("@keyframes brand-rise") && css.includes("translateY(16px)") && css.includes("brand-shine") && appJs.includes("<i>T</i><i>G</i><i>A</i>") && css.includes("prefers-reduced-motion:reduce"), "margeado esquerda, não centralizado");
  assert.ok(/\.brand\{[^}]*color:var\(--ink\)/.test(css), "TGA branco no escuro");
  assert.ok(css.includes('.brand span{color:#1763ff}'), "FIT cobalto");
  assert.ok(html.includes('?v=pair56'), "cache pair56");
});

test("motion site inteiro: telas/cards/listas/drawer/modal um movimento sem bounce", () => {
  const css = read("styles.css");
  assert.ok(css.includes("@keyframes motion-rise") && css.includes(".drawer.open .drawer-item") && css.includes(".modal-card>*") && css.includes(".ex-item:nth-child(2)"), "cascata listas drawer modal");
  assert.ok(css.includes("prefers-reduced-motion:reduce"), "reduced motion");
  // pair48 (Thiago pediu muito mais movimento): settle só no pop do
  // ícone ativo; cascata/reveal seguem sem bounce.
  const pair48=css.split("Motion ampliado")[1]||"";
  assert.equal((pair48.match(/ease-settle/g)||[]).length,1,"settle só no nav-pop");
});

test("registro sucesso pop-up check motion substitui banner topo", () => {
  const appJs=read("app.js"), css=read("styles.css");
  assert.ok(appJs.includes("showSuccessPopup") && appJs.includes("Registro concluído") && appJs.includes("success-check"), "popup check");
  assert.ok(!appJs.includes("✓ Registro finalizado") && !appJs.includes("✓ Série ${esc(label)} registrada"), "sem banner topo registro");
  assert.ok(css.includes("@keyframes check-draw") && css.includes("prefers-reduced-motion:reduce"), "motion reduced");
  assert.ok(css.includes(".success-popup{position:fixed;top:") && css.includes("pointer-events:none") && css.includes(".success-card{display:flex;align-items:center"), "retangular topo nao bloqueia");
  assert.ok(appJs.includes("success-copy") && appJs.indexOf("success-check") < appJs.indexOf("Registro concluído"), "check ao lado texto");
});

test("voltar margem superior esquerda motion onde falta, sem duplicar",()=>{
 const a=read("app.js"),css=read("styles.css");
 assert.ok((a.match(/backToResumoHTML\(\)/g)||[]).length===5,"treinos workout recordes calendario + helper");
 assert.ok(a.includes('data-back-resumo')&&a.includes('goTo("Resumo")'),"volta resumo");
 assert.ok(css.includes(".back-motion")&&css.includes("prefers-reduced-motion:reduce"),"motion reduced");
 assert.equal((a.match(/id="detailBack"/g)||[]).length,1,"detalhe um voltar");
});

test("regressão: exercício importado sem vídeo ganha catálogo (variação de nome/equipamento)", () => {
  const { videoForExercise, withVideo, validateWorkoutFileData } = makeApp();
  for (const n of ["Supino reto", "Supino reto com barra", "Voador máquina", "Pulldown",
    "Desenvolvimento máquina", "Rosca alternada com halteres", "Tríceps na polia",
    "Agachamento hack", "Leg press horizontal", "Cadeira extensora unilateral",
    "Stiff com halteres", "Hip thrust na máquina", "Abdução de quadril",
    "Afundo com halteres", "Puxada supinada", "Chest press máquina"])
    assert.ok(videoForExercise(n)?.url.includes("instagram.com/reel/"), n);
  // base ampliada 2026-12-27: os 11 que faltavam + novos reconhecidos têm reel real
  for (const n of ["Flexão de braços", "Barra fixa", "Face pull", "Prancha", "Levantamento terra",
    "Terra romeno", "RDL", "Agachamento búlgaro", "Encolhimento", "Coice na polia",
    "Glúteo na polia", "Panturrilha no leg press", "Pullover", "Rosca alternada",
    "Mergulho nas paralelas", "Supino reto com barra", "Remada cavalinho", "Puxada triângulo",
    "Desenvolvimento Arnold", "Elevação lateral na máquina", "Rosca concentrada",
    "Tríceps banco", "Agachamento sumô"])
    assert.ok(videoForExercise(n)?.url.includes("instagram.com/reel/"), n);
  // exercício inventado continua sem vídeo, nada fabricado
  assert.equal(videoForExercise("Exercício xyz inexistente"), null);
  // importação de arquivo sem video_url preenche do catálogo
  const r = validateWorkoutFileData({ exercises: [
    { workout: "A", name: "Cadeira extensora unilateral", sets_reps: "3x12" }] });
  assert.ok(r.rows[0].video_url.includes("instagram.com/reel/"));
  // linha vinda do banco (plano via IA) sem vídeo: withVideo/sanitizeData preenchem
  assert.ok(withVideo({ name: "Supino reto", video_url: "" }).video_url.includes("/reel/"));
  assert.ok(app.includes("})).map(withVideo);"), "sanitizeData é o ponto único de preenchimento");
});

test("regressão: toda conta/importação nasce com vídeo (biblioteca, onboarding, arquivo, plano via chave)", () => {
  const { videoForExercise } = makeApp();
  // biblioteca inteira com vídeo
  const lib = JSON.parse(app.match(/const LIBRARY=(\{[\s\S]*?\n\});/)[1]);
  const names = Object.values(lib).flat();
  assert.equal(names.length, 69);
  for (const n of names) assert.ok(videoForExercise(n)?.url.includes("instagram.com/reel/"), "biblioteca: " + n);
  // onboarding PDF/IA/manual: saveDraft preenche do catálogo ao gravar
  assert.ok(app.includes("video_url:safeVideoUrl(e.video_url)||(videoForExercise(e.name)?.url||\"\")"),
    "saveDraft grava vídeo do catálogo");
  // biblioteca manual entra já com vídeo
  assert.ok(app.includes("workout.exercises.push(withVideo({name:b.dataset.libraryEx"),
    "biblioteca entra com withVideo");
  // arquivo: fallback do catálogo
  assert.ok(app.includes("video_url:safeVideoUrl(item.video_url)||(videoForExercise(name)?.url||\"\")"),
    "arquivo preenche do catálogo");
  // plano via chave: banco preenche na inserção + backfill de contas existentes
  const schema = read("supabase/schema.sql");
  assert.ok(schema.includes("create or replace function public.tga_video_for_exercise"), "função de catálogo no banco");
  assert.ok(schema.includes("(select video_url from public.tga_video_for_exercise(v_name))"),
    "tga_import_plan nasce com vídeo");
  assert.ok(schema.includes("exists (select 1 from public.tga_video_for_exercise(e.name))"),
    "backfill de contas existentes");
  // catálogo do banco espelha o do app (nenhuma URL fora dele)
  const appUrls = new Set([...app.matchAll(/instagram\.com\/reel\/[A-Za-z0-9_-]+/g)].map(m => m[0]));
  for (const m of schema.matchAll(/instagram\.com\/reel\/[A-Za-z0-9_-]+/g))
    assert.ok(appUrls.has(m[0]), "URL do banco fora do catálogo do app: " + m[0]);
});

test("regressão: canais grandes sem duplicar exercício/vídeo (2026-12-28)", () => {
  const app = read("app.js");
  const cat = JSON.parse(app.match(/const VIDEO_CATALOG=(\{.*\});/)[1]);
  const urls = Object.values(cat).map(v => v[0]);
  assert.equal(new Set(urls).size, urls.length, "vídeo duplicado no catálogo");
  const lib = JSON.parse(app.match(/const LIBRARY=(\{[\s\S]*?\n\});/)[1]);
  const names = Object.values(lib).flat().map(n => n.toLowerCase());
  assert.equal(new Set(names).size, names.length, "exercício duplicado na biblioteca");
  for (const n of ["Crucifixo no cross","Crossover inclinado no banco","Pulldown na polia com corda","Pulldown unilateral na polia","Flexão nórdica","Manguito rotador na polia","Flexão de punho na máquina","Remada unilateral na máquina","Rosca unilateral na máquina"])
    assert.ok(names.includes(n.toLowerCase()), "novo na biblioteca: " + n);
});

test("anti-slop: skills novas aplicadas sem redesenhar (2026-12-28)", () => {
  const css = read("styles.css"), html = read("index.html");
  assert.ok(css.includes("ANTI-SLOP 2026-12-28"), "bloco anti-slop presente");
  assert.ok(css.includes("body{font-variant-numeric:tabular-nums}"), "Emil: números tabulares");
  assert.ok(css.includes("button:active,.file-card:active{transform:scale(.97)"), "Emil: press 0,97");
  assert.ok(css.includes(":focus-visible{transition:none!important}"), "Hallmark: foco instantâneo");
  assert.ok(css.includes("grid-template-columns:repeat(7,minmax(0,1fr))"), "Hallmark: grades minmax");
  assert.ok(css.includes(".bm-kicker,.chart-chip small"), "sem eyebrow caixa-alta");
  assert.ok(css.includes("max-width:65ch"), "texto até 65ch");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
});

test("regressão: campo focado rola para cima do teclado (2026-12-28)", () => {
  const css = read("styles.css"), html = read("index.html");
  assert.ok(css.includes("TECLADO MOBILE 2026-12-28"), "bloco teclado presente");
  assert.ok(css.includes("body{padding-bottom:var(--kb)}"), "espaço extra p/ rolar");
  assert.ok(css.includes("scroll-margin-top:96px"), "campo não some sob o cabeçalho");
  assert.ok(css.includes(".sheet{padding-bottom:calc(16px + var(--kb))}"), "modal acima do teclado");
  assert.ok(app.includes('document.addEventListener("focusin"'), "focusin em todo campo");
  assert.ok(app.includes("visualViewport"), "mede teclado pelo visualViewport");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
  // Unidade: lógica de rolagem extraída do app, com teclado aberto/fechado.
  const src = app.slice(app.indexOf("function isEditableField"),
    app.indexOf("function scheduleFieldVisible"));
  const run = (rect, vvH) => {
    let scrolled = null;
    const el = { tagName: "INPUT", type: "number", isConnected: true,
      parentElement: null, getBoundingClientRect: () => rect };
    const doc = { activeElement: el, body: {},
      documentElement: { style: { setProperty() {} } } };
    const win = { innerHeight: 800,
      visualViewport: { height: vvH, offsetTop: 0 },
      scrollBy: (o) => { scrolled = o.top; } };
    const api = new Function("document", "window", "getComputedStyle", "REDUCED",
      src + ";return {isEditableField,scrollFieldIntoView,keyboardInset};")(
      doc, win, () => ({ overflowY: "visible" }), true);
    api.scrollFieldIntoView(el);
    return { scrolled, api };
  };
  // Campo atrás do teclado (vv 450, campo 600–648): rola 648-(450-16)=214.
  assert.equal(run({ top: 600, bottom: 648 }, 450).scrolled, 214);
  // Já visível acima do teclado: não mexe.
  assert.equal(run({ top: 200, bottom: 248 }, 450).scrolled, null);
  // Sem teclado e visível: não mexe.
  assert.equal(run({ top: 600, bottom: 648 }, 800).scrolled, null);
  const { api } = run({ top: 200, bottom: 248 }, 450);
  assert.equal(api.keyboardInset(), 350, "teclado = innerHeight - visualViewport");
  assert.ok(api.isEditableField({ tagName: "INPUT", type: "number" }), "carga é digitável");
  assert.ok(api.isEditableField({ tagName: "TEXTAREA" }));
  assert.ok(api.isEditableField({ tagName: "SELECT" }));
  assert.ok(!api.isEditableField({ tagName: "INPUT", type: "checkbox" }), "checkbox sem teclado");
  assert.ok(!api.isEditableField({ tagName: "BUTTON" }), "botão não rola à toa");
});


test("motivacional: frase rotativa sob o calendário, sem citação antiga (2026-12-28)", () => {
  const html = read("index.html"), css = read("styles.css");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
  // Citações removidas, sem simples troca de palavra.
  assert.ok(!/ofensiva/i.test(app), "sem citação no app");
  assert.ok(!app.includes("semanas de constância"), "sem renomear métrica");
  assert.ok(!app.includes("Constância atual"), "sem renomear no PDF");
  assert.ok(css.includes(".metrics-2{grid-template-columns:repeat(2,minmax(0,1fr))}"),
    "métricas restantes em 2 colunas");
  // Lógica interna e calendário/funções preservados.
  assert.ok(app.includes("function weekStreak()"), "weekStreak interno preservado");
  assert.ok(app.includes("streak:weekStreak()"), "dado interno preservado");
  assert.ok(app.includes("function miniCalendarHTML()"), "mini-calendário presente");
  assert.ok(app.includes("data-mini-day="), "dia do mini-calendário clicável");
  assert.ok(app.includes('data-go-screen="Calendario"'), "abre calendário completo");
  assert.ok(app.includes("mini-cal-foot"), "frase sob o calendário");
  // Unidade: rotação diária determinística, com e sem nome.
  const src = app.slice(app.indexOf("function motivationalPhrase"),
    app.indexOf("// Calendário minimalista"));
  const mk = (profile) => new Function("profile", src + ";return motivationalPhrase;")(profile);
  const withName = mk({ display_name: "Thiago Gomes" });
  const noName = mk({ display_name: "Seu nome" });
  const d = (y, m, day) => new Date(y, m, day);
  assert.ok(withName(d(2026, 11, 28)).startsWith("Thiago, "), "primeiro nome na frase");
  assert.ok(!noName(d(2026, 11, 28)).includes("Seu nome"), "sem nome placeholder");
  assert.equal(withName(d(2026, 11, 28)), withName(d(2026, 11, 28)), "mesma frase no dia");
  const seen = new Set();
  for (let i = 0; i < 28; i++) seen.add(noName(new Date(2026, 11, 28 + i)));
  assert.ok(seen.size >= 14, "frases rotacionam ao longo dos dias: " + seen.size);
});

test("diretrizes design X: escala, sem cápsula geral, sem glow (2026-12-28)", () => {
  const css = read("styles.css"), html = read("index.html"), design = read("DESIGN.md");
  assert.ok(css.includes("DIRETRIZES DE DESIGN 2026-12-28"), "bloco presente");
  assert.ok(css.includes("--r-sm:8px; --r-md:12px; --r-lg:16px; --r-xl:24px"), "escala de raio");
  assert.ok(css.includes("--s-1:4px; --s-2:8px; --s-3:12px; --s-4:16px"), "escala de espaço");
  const block = css.slice(css.indexOf("DIRETRIZES DE DESIGN"));
  assert.ok(block.includes(".primary,.ghost,.tab,.chip,.video"), "botões fora da cápsula");
  assert.ok(block.includes("border-radius:var(--r-md)"), "botão/campo raio md");
  assert.ok(block.includes(".hero::after{display:none}"), "sem glow no hero");
  assert.ok(block.includes(".drawer-ico,.install-ico{background:transparent"), "ícone sem fundo");
  assert.ok(block.includes(".tab.active{font-weight:800;text-decoration:underline"), "estado não só cor");
  assert.ok(block.includes("width:36px;height:36px"), "ícone padronizado");
  assert.ok(design.includes("Cantos arredondados"), "regras no DESIGN.md");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
});

test("técnica 3/7: definição simples e correta", () => {
  assert.ok(app.includes('"3/7":"3/7: faça 3 repetições'));
  assert.ok(app.includes("depois 4, 5, 6 e 7 repetições"));
  assert.ok(app.includes("descansando 15 segundos"));
  assert.ok(app.includes("cerca de 70% do seu máximo"));
  assert.ok(app.includes("repita tudo por 3 rodadas"));
});

test("conexão ética: Muse direto hoje, outras IA copiar/colar", () => {
  assert.ok(app.includes("Conexão direta hoje: Muse"));
  assert.ok(app.includes("ainda não aceitam essa chave direta"));
  assert.ok(app.includes("importe aqui por copiar e colar"));
  assert.ok(!app.includes("Cole o prompt</strong> na sua IA (Muse, ChatGPT ou outra)"));
  assert.ok(read("llms.txt").includes("Não prometa conexão direta onde ela não existe"));
  assert.ok(read("conector.html").includes("ainda não aceitam essa chave direta"));
});

test("botão Muse via WhatsApp: ícones menores SVG sólido cobalto, formas oficiais separadas, abre fluxo existente", () => {
  const css = read("styles.css");
  assert.ok(app.includes('drawer-claude-whatsapp') && app.includes('src="muse-icon.svg?v=pair56"') && app.includes('src="whatsapp-icon.svg?v=pair56"'), "ícones Muse+WhatsApp cache pair48");
  const museSvg=read("muse-icon.svg"), whatsSvg=read("whatsapp-icon.svg");
  assert.ok(museSvg.includes('fill="#1763FF"') && whatsSvg.includes('fill="#1763FF"'), "SVG cor sólida cobalto da casa");
  assert.ok(!/gradient/i.test(museSvg+whatsSvg) && !whatsSvg.includes("#60D669") && !museSvg.includes("#0082FB"), "sem gradiente nem cor fora do design");
  assert.ok(css.includes(".drawer-ico-duo img{width:18px;height:18px;flex:0 0 18px"), "ícones menores 18px");
  assert.ok(css.includes(".drawer-ico-duo{width:40px;height:24px;flex:0 0 40px"), "duo compacto 40px");
  assert.ok(!css.includes(".drawer-ico-duo .ico-muse{background:#fff"), "sem fundo branco no Muse");
  const drawer = app.slice(app.indexOf("function renderDrawer()"), app.indexOf("function onAvatarChosen"));
  assert.ok(drawer.indexOf('drawer-profile') < drawer.indexOf('drawerApiKeys') && drawer.indexOf('drawerApiKeys') < drawer.indexOf('drawer-nav'), "abaixo da foto, antes do menu");
  assert.ok(app.includes('$("#drawerApiKeys").addEventListener("click",()=>{closeDrawer();openApiKeys();})'), "abre fluxo existente");
  assert.ok(app.includes("o TGA Fit não se conecta à sua conta do WhatsApp"), "canal honesto, sem prometer integração WhatsApp");
  assert.ok(css.includes(".drawer-claude-whatsapp{min-height:48px"), "botão pequeno/clean");
  assert.ok(css.includes("gap:4px"), "ícones separados, não combinados num logo só");
});


test("barra inferior flutuante: ordem, deslizar acende, some na interação", () => {
  const css = read("styles.css"), html = read("index.html");
  const order = ["menu","resumo","treino","calendario"].map(k=>html.indexOf(`data-bottom-nav="${k}"`));
  assert.ok(order.every(i=>i>=0) && order[0]<order[1] && order[1]<order[2] && order[2]<order[3],
    "ordem Menu Resumo Treino Calendário");
  assert.ok(html.includes('id="bottomNav"') && html.includes("bottom-nav-indicator"), "barra + indicador");
  assert.ok(html.includes('<path d="M5.8 12.5 12 5.9l6.2 6.6v5.6H5.8z"/>'), "Resumo = casinha aprovada, contorno único sem beiral");
  assert.ok(!html.includes("M4.5 11.2 12 4l7.5 7.2"), "sem telhado sobrando do pair33");
  // deslizar o dedo acende e soltar navega (tipo WhatsApp)
  assert.ok(app.includes('nav.addEventListener("pointermove"') && app.includes("preview(e.clientX)"), "deslizar acende sob o dedo");
  assert.ok(app.includes('nav.addEventListener("pointerup"') && app.includes("bottomNavGo(key)"), "soltar navega");
  assert.ok(app.includes("setPointerCapture"), "captura o dedo fora do item");
  assert.ok(app.includes("bottomNavSuppressClickUntil"), "sem clique duplicado após soltar");
  assert.ok(css.includes("touch-action:none"), "deslizar não rola a página");
  assert.ok(css.includes("--nav-pos") && css.includes(".bottom-nav-item.preview"), "indicador segue + preview aceso");
  // transparente flutuante, grafite/cobalto, só celular
  assert.ok(css.includes("color-mix(in srgb,var(--surface) 72%,transparent)"), "transparente");
  assert.ok(css.includes("backdrop-filter:blur(22px)"), "vidro flutuante");
  assert.ok(css.includes("@media(max-width:760px)") && css.includes(".bottom-nav{display:none}"), "só celular");
  assert.ok(css.includes("env(safe-area-inset-bottom"), "área segura iPhone");
  // some: teclado/texto, modal/folha, drawer, registro, onboarding
  assert.ok(css.includes("body:has(.sheet:not([hidden])) .bottom-nav"), "some com modal/folha");
  assert.ok(css.includes("body:has(.register-slot form) .bottom-nav"), "some registrando série");
  assert.ok(css.includes("input:focus,textarea:focus,select:focus"), "some com teclado/texto");
  assert.ok(css.includes("body.drawer-open .bottom-nav"), "some com drawer");
  assert.ok(app.includes('classList.toggle("bottom-nav-hidden",needsOnboarding||replacingWorkout)'), "some no onboarding");
  // destinos reaproveitam navegação existente
  assert.ok(app.includes('if(key==="menu"){ openDrawer();'), "Menu abre drawer");
  assert.ok(app.includes('goTo(workouts.length?"Treinos":"Resumo")'), "Treino = todos os treinos");
  assert.ok(html.includes("<span>Início</span>") && !html.includes("<span>Resumo</span>"), "Resumo renomeado Início");
  assert.ok(app.includes("function renderTreinos()") && app.includes("Próximo sugerido") && app.includes("workout-card${sug?"), "todos treinos, próximo destacado");
  assert.ok(app.includes('aria-current","page"'), "estado acessível, não só cor");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
});

test("bolinha lateral: voz/texto, confirmação ✓/✕, iniciar sugerido ou outro", () => {
  const css = read("styles.css"), html = read("index.html");
  assert.ok(html.includes('id="quickLog"'), "container da bolinha");
  // parser de carga falada/digitada (unidade, extraído do app)
  const src = app.slice(app.indexOf("const QUICK_NUM_WORDS"), app.indexOf("function quickStartedLetter"));
  const parseQuickLoad = new Function(src + "; return parseQuickLoad;")();
  assert.deepEqual(parseQuickLoad("42,5"), {load:42.5, reps:""});
  assert.deepEqual(parseQuickLoad("42,5x10"), {load:42.5, reps:"10"});
  assert.deepEqual(parseQuickLoad("quarenta e dois e meio"), {load:42.5, reps:""});
  assert.deepEqual(parseQuickLoad("vinte quilos"), {load:20, reps:""});
  assert.deepEqual(parseQuickLoad("50 quilos 10 repetições"), {load:50, reps:"10"});
  assert.deepEqual(parseQuickLoad("cinquenta quilos dez repetições"), {load:50, reps:"10"});
  assert.deepEqual(parseQuickLoad("doze virgula cinco"), {load:12.5, reps:""});
  assert.deepEqual(parseQuickLoad("dois e meio"), {load:2.5, reps:""});
  assert.equal(parseQuickLoad(""), null);
  assert.equal(parseQuickLoad("banana"), null);
  // voz pt-BR com fallback honesto sem reconhecimento
  assert.ok(app.includes("webkitSpeechRecognition") && app.includes('quickRecognition.lang="pt-BR"'), "voz pt-BR");
  assert.ok(app.includes("Voz não disponível neste navegador"), "fallback honesto sem voz");
  assert.ok(app.includes("Microfone sem permissão"), "permissão negada tratada");
  // segurar-para-falar (Thiago, 2026-12-28): toque simples não ouvia no
  // iPhone; agora segura grava, solta confirma, com popup de ondas.
  assert.ok(app.includes('addEventListener("pointerdown"') && app.includes("quickStartHold(ctx)"), "segurar inicia gravação");
  assert.ok(app.includes('addEventListener("pointerup"') && app.includes("quickVoiceRelease()"), "soltar para e confirma");
  assert.ok(app.includes("setPointerCapture"), "dedo não perde o botão");
  assert.ok(app.includes("quickRecognition.continuous=true"), "não encerra antes de falar");
  assert.ok(app.includes('id="quickVoicePop"') && app.includes('id="quickVoiceWave"') && app.includes('id="quickVoiceDot"'), "popup bolinha+ondas");
  assert.ok(css.includes(".quick-voice-dot.live") && css.includes("#ff3b30"), "bolinha vermelha ao captar");
  assert.ok(css.includes(".quick-voice-wave i"), "ondas sonoras");
  assert.ok(css.includes("touch-action:none") && css.includes("-webkit-touch-callout:none"), "segurar sem rolar/selecionar");
  assert.ok(app.includes("Ativar Ditado") && app.includes("service-not-allowed"), "diagnóstico iPhone permissão/ditado");
  assert.ok(app.includes("não devolveu texto"), "diagnóstico honesto sem transcrição");
  assert.ok(!app.includes("quickStartVoice"), "clique-para-ouvir removido");
  // vidro igual barrinha inferior + motion referências (Thiago, 2026-12-28)
  const glass="color-mix(in srgb,var(--surface) 72%,transparent)";
  assert.ok((css.match(new RegExp(glass.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g"))||[]).length>=4, "vidro 72% barrinha+aba+painel+popup");
  assert.ok((css.match(/blur\(22px\) saturate\(1\.6\)/g)||[]).length>=8, "blur vidro igual barrinha");
  assert.ok(css.includes("animation:quick-log-in 280ms") && css.includes("@keyframes quick-ex-in"), "motion entrada/troca exercício");
  assert.ok(css.includes(".quick-ex-nav,.quick-ex-arrow,.quick-mini-tab{animation:none"), "reduced-motion cobre bolinha");
  // confirmação exercício/série/carga antes de gravar; ✕ corrige sem gravar
  assert.ok(app.includes("Confirmar registro") && app.includes('id="quickLogYes"') && app.includes('id="quickLogNo"'), "✓/✕");
  assert.ok(app.includes("quickMakePending(ctx,transcript)") && app.includes("quickMakePending(ctx,raw)"), "pendente antes de salvar (voz e texto)");
  assert.ok(app.includes("await saveSet(ex,e.load,e.reps"), "✓ reaproveita saveSet por entrada (mutante/PR/sync)");
  // exercício atual = primeiro incompleto; série = próxima numerada
  assert.ok(app.includes("list.find(e=>!quickExerciseDone(e))"), "próximo exercício incompleto");
  assert.ok(app.includes("setNumber=nextSetNumber(ex)"), "série atual automática");
  // sem treino iniciado: pede iniciar próximo sugerido ou outro
  assert.ok(app.includes("Iniciar treino") && app.includes("próximo sugerido"), "iniciar sugerido");
  assert.ok(app.includes("data-quick-start") && app.includes("Escolha o treino nas mini-abas e inicie"), "iniciar primeiro, mini-abas");
  assert.ok(app.includes("quickMiniTabs") && app.includes("data-quick-pick") && css.includes(".quick-mini-tab.active"), "mini aba escolher treino");
  assert.ok(app.includes('id="quickLogPrev"') && app.includes('id="quickLogNext"') && app.includes("quickStep(-1)") && app.includes("quickStep(1)"), "setinhas vai/volta exercício");
  assert.ok(app.includes("exercício ${exIndex+1} de ${ctx.list.length}"), "posição do exercício");
  assert.ok(app.includes("tga-quick-started"), "iniciado persiste no aparelho");
  // aba lateral transparente, painel vidro, some na interação, acima do teclado
  assert.ok(css.includes(".quick-log-tab") && css.includes("color-mix(in srgb,var(--surface) 72%,transparent)"), "aba vidro igual barrinha");
  assert.ok(css.includes(".quick-log-panel") && css.includes("backdrop-filter:blur(22px)"), "painel flutuante");
  assert.ok(css.includes("body:has(.sheet:not([hidden])) .quick-log"), "some com modal");
  assert.ok(css.includes("body.drawer-open .quick-log"), "some com drawer");
  assert.ok(css.includes("body.quick-typing .quick-log-panel"), "acima do teclado");
  assert.ok(app.includes('classList.toggle("kb-open", kb>0)'), "classe do teclado");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
  // Campo da carga editável de novo (Thiago, 2026-12-28, última do dia):
  // ditado cai no input, tocar abre teclado com painel acima dele
  // (kb-open + max-height), OK/Enter vai para a confirmação ✓/✕, e o
  // texto da caixa de áudio fica no fluxo dela, sem sobrepor o campo.
  assert.ok(app.includes('id="quickLogInput"') && app.includes('inputmode="text"'), "campo texto editável (letras p/ '70 drop 40')");
  assert.ok(app.includes('id="quickLogOk"') && app.includes("quickSubmitText"), "OK usa carga digitada");
  assert.ok(app.includes("shown.value=v.transcript"), "ditado preenche o campo editável");
  assert.ok(app.includes("if(transcript) quickLogText=transcript"), "transcrição preservada p/ corrigir");
  assert.ok(!app.includes("scheduleFieldVisible(quickInput)"), "foco da bolinha nunca rola a página");
  assert.ok(css.includes("max-height:calc(var(--vv-height) - 24px)"), "painel cabe na área visível, sem piso que joga X fora");
  assert.ok(css.includes(".quick-log-recognized:focus"), "foco visível no campo");
  assert.ok(css.includes(".quick-voice-text{flex:1 0 100%;position:static"), "texto do áudio no fluxo, sem sobrepor");
  assert.ok(!css.includes(".quick-voice-text{position:absolute"), "sem texto absoluto sobre o painel");
  // Caixa sumindo ao digitar (print Thiago 2026-12-28 23:23): pai com
  // transform vira containing block do painel fixed + rolagem da
  // página deslocava a área visível do iPhone. Painel ancora no
  // visualViewport, sem transform no pai e sem rolar a página.
  assert.ok(!/\.quick-log\{[^}]*transform:/.test(css), "pai da bolinha sem transform (fixed é da tela)");
  assert.ok(css.includes(".quick-log-tab{transform:translateY(-50%)}"), "aba carrega a centralização");
  assert.ok(css.includes("top:calc(var(--vv-top) + var(--vv-height) - 12px)"), "painel no fundo da área visível");
  assert.ok(css.includes("transform:translateY(-100%)"), "painel acima do teclado, não atrás");
  assert.ok(app.includes("syncVisualViewport") && app.includes('"--vv-height"'), "JS sincroniza visualViewport");
  assert.ok(app.includes('visualViewport.addEventListener("scroll"'), "deslocamento da área visível atualiza âncora");
  assert.ok(app.includes("if(isQuickInput(el)) return;"), "campo da bolinha nunca rola a página");
  assert.ok(app.includes("const typing=isQuickInput(document.activeElement)") && app.includes('classList.toggle("quick-typing", typing)'), "quick-typing só com campo da bolinha focado");
  assert.ok(app.includes("Ouvi:") && app.includes("esc(p.transcript)"), "pendente mostra o que ouviu");
  assert.ok(app.includes("Declinado. Corrija no campo e toque OK"), "✕ declina e fala de novo");
  // Todas as séries aceitam áudio (print Thiago série 3, 2026-12-28:
  // "Gravação cancelada"): instância NOVA por segurar, sem abort ao
  // finalizar, aborted/no-speech reinicia sozinho enquanto segura,
  // pointercancel vira soltar. Reusar instância+abort envenenava a
  // série seguinte no Safari.
  assert.ok(app.includes("quickRecognitionQueued") && app.includes("quickRecognitionBusy"), "fila entre séries");
  assert.ok(app.includes("const rec=new SR()"), "instância nova a cada segurar");
  assert.ok(!app.includes('return "Gravação cancelada'), "nunca mostra cancelada por aborted do Safari");
  const fin=app.slice(app.indexOf("function quickVoiceFinalize"),app.indexOf("function quickVoiceRelease"));
  assert.ok(!fin.includes(".abort()"), "finalizar não aborta (não envenena próxima série)");
  assert.ok(app.includes("v.restarts<6") && app.includes('code==="aborted"||code==="no-speech"'), "aborted/no-speech reinicia enquanto segura");
  assert.ok(app.includes('addEventListener("pointercancel",e=>{ e.preventDefault(); quickVoiceRelease(); })'), "pointercancel = soltar, usa o que ouviu");
  assert.ok(app.includes("if(quickVoice) quickVoiceCleanup(); // estado velho"), "estado velho não trava próxima série");
  assert.ok(app.includes("quickStopVoice(); quickLogPending=null;"), "✓/✕ liberam voz para próxima série");
  // 2ª emissão sem texto (print Thiago série 4, 2026-12-28): sessão
  // velha com onend perdido travava busy e a nova nascia via timer,
  // fora do gesto — Safari abre mic e não devolve texto. Contorno:
  // cada emissão é input novo, handlers velhos desligados, descarte
  // síncrono no pointerdown, watchdog e geração anti-sessão-velha.
  assert.ok(app.includes("quickRecognitionDiscard") && app.includes("rec.onresult=rec.onerror=rec.onend=null"), "handlers velhos desligados");
  assert.ok(app.includes("quickRecognitionGen") && app.includes("gen!==quickRecognitionGen"), "geração ignora sessão velha");
  assert.ok(app.includes("quickRecognitionWatchdog"), "watchdog descarta onend perdido");
  const hold=app.slice(app.indexOf("function quickStartHold"),app.indexOf("function bindQuickLog"));
  assert.ok(hold.includes("quickRecognitionDiscard(quickRecognition)") && hold.includes("quickRecognitionStart(v);"), "start síncrono no gesto, sem fila/timer");
  assert.ok(!hold.includes("quickRecognitionQueued=v"), "nova emissão nunca espera fila");
  // Bolinha arrastável na vertical, fica onde soltar (Thiago, 2026-12-28)
  assert.ok(app.includes("quickClampTop") && app.includes("tga-quick-top"), "posição arrastada guardada");
  assert.ok(app.includes("Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx)"), "vertical dominante arrasta, horizontal abre/fecha");
  assert.ok(app.includes('localStorage.setItem("tga-quick-top",String(dragRatio))'), "soltou, ficou");
  assert.ok(css.includes("top:var(--quick-top,44%)") && css.includes(".quick-log-tab{touch-action:none;cursor:grab"), "aba/painel seguem posição, sem rolar página");
});


test("transcrição servidor Groq: MediaRecorder + fallback navegador (pair43)", () => {
  const html = read("index.html");
  const fn = read("supabase/functions/tga-transcribe/index.ts");
  assert.ok(html.includes("?v=pair56"), "cache pair56");
  // cliente: segurar grava (iOS audio/mp4), soltar envia pra função
  assert.ok(app.includes("new MediaRecorder(stream"), "segurar grava MediaRecorder");
  assert.ok(app.includes('"audio/mp4"') && app.includes("MediaRecorder.isTypeSupported"), "iOS audio/mp4 primeiro");
  assert.ok(app.includes("navigator.mediaDevices.getUserMedia({audio:true})"), "microfone via getUserMedia");
  assert.ok(app.includes('CFG.SUPABASE_URL+"/functions/v1/tga-transcribe"'), "POST functions/v1/tga-transcribe");
  assert.ok(app.includes("sb.auth.getSession()"), "JWT da sessão");
  assert.ok(app.includes("apikey:CFG.SUPABASE_ANON_KEY") && app.includes('Authorization:"Bearer "+token'), "apikey anon + Bearer JWT");
  assert.ok(app.includes('"x-tga-exercise":encodeURIComponent'), "exercício atual no header (acento seguro)");
  // resposta ok cai no mesmo parseQuickLoad -> confirmação ✓/✕ existente
  assert.ok(app.includes('data.status!=="ok"') && app.includes("v.transcript=String(data.text"), "ok vira transcript");
  assert.ok(app.includes("quickMakePending(ctx,transcript)"), "parseQuickLoad reaproveitado");
  assert.ok(app.includes("return {exName:ctx.ex.name,entries"), "✓/✕ existente, nada grava sem confirmar");
  // fallback: sondagem 503 antes de gravar + erro/sem MediaRecorder/sem permissão
  assert.ok(app.includes("quickTranscribeProbe") && app.includes('res.status===400?"ready":"unavailable"'), "sondagem: 503 sem chave não gasta a fala");
  assert.ok(app.includes("quickCanRecordServer") && app.includes('typeof MediaRecorder!=="undefined"'), "sem MediaRecorder = voz do navegador");
  assert.ok(app.includes("quickRecorderBlocked=true"), "sem permissão = fallback na próxima segurada");
  assert.ok(app.includes("v.serverFailed=true") && app.includes("vou usar a voz do navegador"), "erro/503 = fallback honesto");
  assert.ok(app.includes("webkitSpeechRecognition") && app.includes("quickRecognitionStart(v)"), "voz do navegador continua no código");
  assert.ok(app.includes('if(useServer) quickRecorderStart(v); else quickRecognitionStart(v);'), "escolha servidor x navegador por segurada");
  // áudio nunca guardado: sem storage/download do blob
  const send=app.slice(app.indexOf("async function quickTranscribeSend"),app.indexOf("function quickRecognitionStart"));
  assert.ok(!send.includes("localStorage") && !send.includes("sessionStorage") && !send.includes("createObjectURL"), "áudio não é guardado");
  assert.ok(send.includes("v.chunks=[]") && send.includes("blob=null"), "blob descartado após envio");
  assert.ok(app.includes("quickRecorderStopTracks"), "microfone desliga ao soltar/cancelar");
  // função: sem chave 503, só logado, teto, Whisper pt, segredo só do ambiente
  assert.ok(fn.includes('Deno.env.get("GROQ_API_KEY")') && fn.includes('{ status: "not_configured" }, 503'), "sem GROQ_API_KEY = 503");
  assert.ok(fn.includes("/auth/v1/user"), "só usuário logado (JWT validado)");
  assert.ok(fn.includes("MAX_BYTES = 2_000_000"), "teto anti-abuso/custo");
  assert.ok(fn.includes('"whisper-large-v3"') && fn.includes('form.append("language", "pt")'), "Whisper large-v3 pt");
  assert.ok(fn.includes("decodeURIComponent"), "header do exercício decodificado");
  assert.ok(!/gsk_[A-Za-z0-9]/.test(fn) && !/gsk_[A-Za-z0-9]/.test(app), "nenhuma chave Groq no código/cliente");
});

test("UX/debug pair46: stress site inteiro (alvos, aria, vv curto)", () => {
  const css = read("styles.css");
  // alvos de toque da bolinha e do site >= 44px (dedo na academia)
  assert.ok(css.includes(".quick-log-x,.quick-log-next{flex:0 0 44px;width:44px;height:44px"), "fechar bolinha 44px");
  assert.ok(css.includes(".quick-mini-tab{position:relative;flex:1;min-height:44px"), "mini-abas 44px");
  assert.ok(css.includes(".quick-ex-arrow{flex:0 0 44px;width:44px"), "setinhas 44px");
  assert.ok(css.includes(".mini-day{min-height:44px}") && css.includes(".icon-btn{width:44px;height:44px"), "calendário/ícones 44px");
  // botões só-símbolo do calendário com nome acessível
  assert.ok(app.includes('id="calPrev" type="button" aria-label="Mês anterior"'), "calPrev aria-label");
  assert.ok(app.includes('id="calNext" type="button" aria-label="Próximo mês"'), "calNext aria-label");
  // tortura pair46: vv curto compacta e rola até o campo; outro campo
  // focado também ancora o painel acima do teclado (kb-open)
  assert.ok(app.includes('classList.toggle("quick-kb-short", short)'), "vv curto detectado");
  assert.ok(app.includes("panel.scrollTop=panel.scrollHeight"), "campo/OK visíveis no vv curto");
  assert.ok(css.includes("body.quick-kb-short .quick-mini-tabs"), "painel compacto no vv curto");
  assert.ok(css.includes("body.kb-open .quick-log-panel"), "painel não some atrás do teclado de outro campo");
  // nenhum botão só-símbolo sem aria-label no app inteiro
  const semAria=[...app.matchAll(/<button([^>]*)>(.*?)<\/button>/gs)]
    .filter(m=>m[2].replace(/<[^>]+>/g,"").trim().length<=1 && !m[1].includes("aria-label"));
  const vercel=read("vercel.json");
  assert.ok(vercel.includes("microphone=(self)"), "microfone liberado p/ própria origem (voz fora do Safari)");
  assert.ok(app.includes('aria-label="${fmtDate(iso)}${done?", treinado":prot?", descanso protegido":""}"'), "dia protegido com aria-label");
  assert.ok(app.includes('aria-label="Séries e repetições"') && app.includes('aria-label="Descanso"') && app.includes('aria-label="Técnica"'), "rascunho com aria-labels");
  assert.ok(read(".vercelignore").includes("tests/") && read(".vercelignore").includes("previews/"), "tests/previews fora do deploy");
  assert.equal(semAria.length,0,"botão só-símbolo sem aria-label: "+semAria.map(m=>m[0].slice(0,80)).join(" | "));
});

test("bolinha no topo: painel preso à tela, X sempre visível (pair46)", () => {
  const css = read("styles.css");
  assert.ok(app.includes("function clampQuickPanel()"), "clamp do painel existe");
  assert.ok(app.includes("const minTop=vv.top+margin+safeTop, maxTop=Math.max(minTop,vv.top+vv.height-h-margin)"), "topo preso à área visível + safe-area");
  assert.ok(app.includes("clampQuickPanel();"), "clamp ao pintar e ao redimensionar");
  assert.ok(css.includes("max-height:calc(min(100dvh,var(--vv-height)) - 24px);overflow-y:auto"), "painel nunca maior que a área visível");
  assert.ok(!css.includes(".quick-log-panel{position:fixed;right:12px;top:var(--quick-top,44%);transform:translateY(-50%)"), "sem centrar na bolinha p/ fora da tela");
  assert.ok(css.includes(".quick-log-head{display:flex;align-items:flex-start;gap:8px;position:sticky"), "cabeçalho/X grudado visível na rolagem interna");
  assert.ok(css.includes(".quick-voice-pop{position:fixed;z-index:57"), "popup de voz fixed fora do painel rolável (overflow não clipa)");
  assert.ok(app.includes('</section>`+voicePop'), "popup é irmão do painel, não filho");
  assert.ok(app.includes("function positionQuickVoicePop()") && app.includes("above>=vv.top+12"), "popup preso à área visível, acima ou abaixo");
  // matemática do clamp: bolinha em 16% de tela 700px, painel 420px
  const clamp=(ratio,vvTop,vvH,h)=>{const m=12,min=vvTop+m,max=Math.max(min,vvTop+vvH-h-m);
    return Math.min(max,Math.max(min,vvTop+ratio*vvH-h/2));};
  assert.equal(clamp(0.16,0,700,420),12,"topo: X a 12px da tela");
  assert.equal(clamp(0.82,0,700,420),268,"fundo: painel inteiro na tela");
  assert.equal(clamp(0.44,0,700,420),98,"meio: centrado na bolinha");
  assert.equal(clamp(0.16,0,300,420),12,"tela menor que painel: topo visível, rola dentro");
});

test("motion vanilla pair48: bezier, mola e NumberFlow sem React", () => {
  const motion = require(join(root, "motion-tga.js"));
  const css = read("styles.css");
  // bezier igual ao CSS: extremos exatos, monotônica, settle overshoot
  const enter = motion.EASE.enter;
  assert.equal(enter(0), 0); assert.equal(enter(1), 1);
  let prev = -1;
  for (let i = 0; i <= 20; i++) { const y = enter(i / 20); assert.ok(y >= prev); prev = y; }
  assert.ok(motion.EASE.settle(0.7) > 1, "settle passa de 1 (overshoot mínimo)");
  assert.throws(() => motion.bezierEasing(-0.1, 0, 1, 1), /\[0, 1\]/);
  assert.equal(motion.bezierEasing(0.5, 0.5, 0.5, 0.5)(0.3), 0.3, "linear exata");
  // mola sem rAF (node): assenta direto no alvo, sem travar
  let got = null, rested = null;
  motion.springTo({ from: 0, to: 3, onUpdate: v => got = v, onRest: v => rested = v });
  assert.equal(got, 3); assert.equal(rested, 3);
  // fiação no app: métrica rola, volume usa bezier, barra usa mola
  assert.ok(app.includes("window.TGAMotion.rollNumber(el,target"), "métrica NumberFlow");
  assert.ok(app.includes("window.TGAMotion.EASE.enter"), "volume com bezier da casa");
  assert.ok(app.includes("function bottomNavSpringTo(nav,idx)"), "mola do indicador");
  assert.ok(app.includes("stiffness:330, damping:25"), "mola firme, sem balanço exagerado");
  assert.ok(index.includes('src="motion-tga.js?v=pair56"'), "motion carregado antes do app");
  assert.ok(index.indexOf("motion-tga.js") < index.indexOf("app.js"), "ordem de carga");
  assert.ok(css.includes(".nf-col{display:inline-block;height:1em;overflow:hidden;vertical-align:top;line-height:1}"), "dígito rolando clipado");
  assert.ok(css.includes(".metric .nf span{font-size:inherit;color:inherit}"), "regressão 2026-12-31: dígito NumberFlow não encolhe pelo .metric span");
  assert.ok(css.includes(".metric .nf .nf-col{display:inline-block}"), "regressão 2026-12-31: colunas de dígito lado a lado, não empilhadas pelo .metric span display block");
  assert.ok(app.includes('querySelectorAll("[data-count],[data-count-volume]")') && app.includes('rootMargin:"0px 0px -33% 0px"'), "regressão 2026-12-31: contagem só anima quando o número entra na tela");
  assert.ok(css.includes(".bottom-nav.nav-spring .bottom-nav-indicator{transition:opacity 200ms}"), "CSS não briga com a mola");
  assert.ok(read("THIRD-PARTY.md").includes("MIT"), "licenças registradas");
  // nada de React/catálogo pesado no cliente
  assert.ok(!app.includes("liquid-glass") && !index.includes("react"), "sem React no vanilla");
});

test("pair48: barra sem tremida + motion ampliado clean", () => {
  const css = read("styles.css");
  // tremida: cabeçalho sólido sem blur repintando a cada frame
  assert.ok(css.includes(".top{background:var(--bg);backdrop-filter:none"), "topo sólido sem backdrop-filter");
  // scroll do visualViewport não mexe no DOM na rolagem comum
  assert.ok(app.includes('if(isEditableField(document.activeElement)||document.querySelector(".quick-log-panel"))'), "vv scroll guardado");
  assert.ok(app.includes("if(top!==vvCache.top)"), "var só escreve quando muda");
  // motion ampliado: reveal ao rolar com trava de segurança
  assert.ok(app.includes('el.classList.add("reveal")') && app.includes("1400"), "reveal com trava 1,4s");
  assert.ok(css.includes(".reveal.inview{opacity:1;transform:none}"), "reveal assenta visível");
  assert.ok(css.includes("@keyframes nav-pop"), "ícone ativo pula");
  assert.ok(css.includes("@keyframes quick-breathe"), "bolinha respira");
  assert.ok(css.includes(".reveal{opacity:1;transform:none;transition:none!important}"), "reduced-motion sem reveal escondido");
  assert.ok(app.includes("Toolbar do Safari colapsando"), "resize vv guardado");
  assert.ok(app.includes('el.classList.remove("reveal")'), "IO falhando não esconde conteúdo");
  assert.ok(css.includes(".top .sub{color:var(--muted)}"), "v3.0 legível no claro");

  assert.ok(index.includes("?v=pair56"), "cache pair56");
});


test("pair49 regressão bolinha: drop/strip/rest pause após séries, fala composta, sem duplicar", () => {
  // Bug Thiago 2026-12-29: bolinha só pedia séries prescritas e os
  // drops do Treino D (Desenvolvimento/Elevação frontal) não registravam.
  const code = [
    sliceBetween("const QUICK_NUM_WORDS", "function quickStartedLetter"),
    sliceBetween("function nextSetNumber", "function setProgressHTML"),
    "return {parseQuickEntries,quickTechniqueSteps,quickRemainingSteps,quickExerciseDone,quickAssignEntries};",
  ].join("\n");
  const logs = [];
  const fn = new Function("logs", "todayISO", "logMatchesExercise", code);
  const q = fn(logs, () => "2026-12-29", (l, ex) => l.exercise_name === ex.name);
  const dev = { name: "Desenvolvimento", sets_reps: "1x15-20 · 1x10-15 · 1x8-12 · 1x6-10 + 1 drop + 1 rest pause", technique: "Progressão de carga + drop + rest pause" };
  const front = { name: "Elevação frontal corda", sets_reps: "1x10-15 · 1x8-12 · 1x6-10 + 2 drop", technique: "Progressão de carga e drop" };
  const pant = { name: "Panturrilha sentada", sets_reps: "4x8-12 + 2 rest pause", technique: "Pico de contração 2s e rest pause" };
  const strip = { name: "Supino inclinado", sets_reps: "1x15-20 · 1x10-15 · 1x8-12 · 1x6-10 + strip set", technique: "strip set" };
  const voador = { name: "Voador", sets_reps: "3x8-12", technique: "Pico de contração 2s e rest pause" };
  const plain = { name: "Elevação lateral", sets_reps: "3x8-12", technique: "Reps parciais após a falha" };
  assert.deepEqual(q.quickTechniqueSteps(dev), ["drop", "rest"]);
  assert.deepEqual(q.quickTechniqueSteps(front), ["drop", "drop"]);
  assert.deepEqual(q.quickTechniqueSteps(pant), ["rest", "rest"]);
  assert.deepEqual(q.quickTechniqueSteps(strip), ["strip"]);
  assert.deepEqual(q.quickTechniqueSteps(voador), ["rest"], "técnica sem sets_reps conta 1");
  assert.deepEqual(q.quickTechniqueSteps(plain), []);
  const labels = ex => q.quickRemainingSteps(ex).map(s => s.label);
  assert.deepEqual(q.quickRemainingSteps(dev).map(s => s.display), ["Série 1", "Série 2", "Série 3", "Série 4", "Drop 1", "Rest pause 1"]);
  const log = (ex, label, load) => logs.push({ date: "2026-12-29", exercise_name: ex.name, set_label: label, load_kg: load });
  ["1", "2", "3", "4"].forEach(n => log(dev, n, 30));
  assert.equal(q.quickExerciseDone(dev), false, "séries feitas não encerram com drop pendente");
  assert.deepEqual(labels(dev), ["Drop 1", "Rest pause 1"]);
  // carga simples no passo do drop cai no Drop 1
  assert.deepEqual(q.quickAssignEntries(dev, q.parseQuickEntries("20")).map(e => e.label), ["Drop 1"]);
  assert.deepEqual(q.quickAssignEntries(dev, q.parseQuickEntries("drop 20")).map(e => e.label), ["Drop 1"]);
  log(dev, "Drop 1", 20);
  assert.deepEqual(labels(dev), ["Rest pause 1"]);
  log(dev, "Rest pause 1", 30);
  assert.equal(q.quickExerciseDone(dev), true);
  // fala composta numa vez só: última série + drops
  log(front, "1", 50); log(front, "2", 60);
  const comp = q.quickAssignEntries(front, q.parseQuickEntries("70 drop 40 drop 20"));
  assert.deepEqual(comp.map(e => e.label + ":" + e.load), ["3:70", "Drop 1:40", "Drop 2:20"], "label gravado é número puro");
  // rest pause composto
  ["1", "2", "3"].forEach(n => log(pant, n, 30));
  const rp = q.quickAssignEntries(pant, q.parseQuickEntries("30 rest pause 30"));
  assert.deepEqual(rp.map(e => e.label + ":" + e.load), ["4:30", "Rest pause 1:30"]);
  // palavras por extenso e incompleto não inventa
  assert.deepEqual(q.parseQuickEntries("setenta drop quarenta").map(e => e.load), [70, 40]);
  assert.equal(q.parseQuickEntries("70 drop"), null, "drop sem carga não inventa");
  assert.equal(q.parseQuickEntries("lixo"), null);
  // sem duplicar: drop 1 antigo (minúsculo) já conta, próximo é Drop 2
  const front2 = { name: "Elevação frontal 2", sets_reps: front.sets_reps, technique: front.technique };
  log(front2, "1", 50); log(front2, "2", 60); log(front2, "3", 70); log(front2, "drop 1", 40);
  assert.deepEqual(labels(front2), ["Drop 2"]);
  assert.deepEqual(q.quickAssignEntries(front2, q.parseQuickEntries("drop 20")).map(e => e.label), ["Drop 2"]);
  // sem técnica: termina nas séries (comportamento antigo intacto)
  ["1", "2", "3"].forEach(n => log(plain, n, 12));
  assert.equal(q.quickExerciseDone(plain), true);
  // fiação: confirmação lista entradas, passo atual no painel, lote sequencial
  assert.ok(app.includes("p.entries") && app.includes("esc(e.display||e.label)"), "confirmação lista tudo");
  assert.ok(app.includes("ctx.stepLabel") && app.includes("Carga do "), "bolinha pede Drop/Rest pelo nome");
  assert.ok(app.includes("entries.slice(idx)"), "mutante/erro mantém só o que falta, sem duplicar");
  // round-trip (Akita): gravar os labels que o assign gerou fecha o
  // exercício — "Série 3" gravado não era reconhecido e duplicava.
  comp.forEach(e => log(front, e.label, e.load));
  assert.equal(q.quickExerciseDone(front), true, "round-trip fecha sem duplicar");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"4x10",technique:"na série 4 drop set"}), ["drop"], "série 4 drop = 1 drop");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"4x10 (sem drop)",technique:""}), [], "sem drop não prescreve");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"4x10 + 0 drop",technique:""}), [], "+0 drop não inventa");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"4x10 + drop",technique:"drop + rest pause"}), ["drop","rest"], "técnica só no technique entra");
  assert.ok(app.includes("if(quickLogSaving) return; // lote gravando"), "declinar não cancela lote");
  assert.ok(app.includes('document.querySelector("#mutantConfirm")'), "mutante mantém saving, sem janela de duplicação");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"3x10 + rest-pause",technique:""}), ["rest"], "rest-pause com hífen");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"3x10, 2 drops",technique:""}), ["drop","drop"], "2 drops após 3x10");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"3x10 + dois drops",technique:""}), ["drop","drop"], "dois drops por extenso");
  assert.deepEqual(q.quickTechniqueSteps({sets_reps:"3x10 +2drop",technique:""}), ["drop","drop"], "+2drop grudado");
  assert.ok(index.includes("?v=pair56"), "cache pair56");
});

// ---------- Comportamental: animação só ao aparecer (2026-12-31) ----------
// Método aprovado por Thiago (veio do PECLAT): conferir texto de CSS prova
// que a regra foi escrita, não que a animação aconteceu na hora certa.
// Aqui roda o animateIn de verdade com IO/DOM falsos e relógio controlado.
test("comportamental: reveal espera passar de 1/3, fim da página revela", () => {
  const app = read("app.js");
  const start = app.indexOf("function atPageBottomVisible");
  const end = app.indexOf("let exercises=[]");
  assert.ok(start > 0 && end > start, "trecho de animação localizado");
  const code = app.slice(start, end);
  // DOM falso mínimo
  const mkEl = (top) => {
    const classes = new Set();
    return { top, style: {}, isConnected: true,
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      getBoundingClientRect() { return { top: this.top, bottom: this.top + 100 }; },
      animate() { this.animated = true; } };
  };
  const card = mkEl(1500); // abaixo da dobra
  const scope = { querySelectorAll: (sel) =>
    sel.includes(".view>.card") ? [card] : [] };
  let ioCb = null, ioOpts = null; const observed = [];
  class FakeIO { constructor(cb, opts) { ioCb = cb; ioOpts = opts; }
    observe(el) { observed.push(el); } unobserve() {} disconnect() {} }
  const intervals = [];
  const fakeWindow = { innerHeight: 900, scrollY: 0, IntersectionObserver: FakeIO };
  const fakeDoc = { documentElement: { scrollHeight: 5000 } };
  const fn = new Function("window", "document", "IntersectionObserver",
    "setInterval", "clearInterval", "setTimeout", "REDUCED",
    code + "; return { animateIn, atPageBottomVisible };");
  const api = fn(fakeWindow, fakeDoc, FakeIO,
    (cb) => { intervals.push(cb); return intervals.length; },
    () => {}, () => {}, false);
  api.animateIn(scope);
  assert.equal(ioOpts.rootMargin, "0px 0px -33% 0px", "dispara só após 1/3 da tela");
  assert.ok(card.classList.contains("reveal"), "abaixo da dobra nasce aguardando");
  assert.ok(!card.classList.contains("inview"), "antes de intersectar, sem animar");
  // relógio anda, página não acabou: continua esperando
  intervals.forEach(cb => cb());
  assert.ok(!card.classList.contains("inview"), "timeout não revela abaixo da dobra");
  // intersectou (passou de 1/3): anima
  ioCb([{ isIntersecting: true, target: card }]);
  assert.ok(card.classList.contains("inview"), "ao intersectar, anima");
  // fim da página: elemento visível no rodapé revela pelo fallback
  const foot = mkEl(800);
  fakeWindow.scrollY = 4100; // 4100+900 = 5000 = fim
  assert.ok(api.atPageBottomVisible(foot), "rodapé visível no fim da página");
  fakeWindow.scrollY = 0;
  assert.ok(!api.atPageBottomVisible(foot), "fora do fim, fallback não dispara");
});

console.log(`\n${passed} passaram, ${failed} falharam`);
process.exit(failed ? 1 : 0);
