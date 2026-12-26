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
test("regressão: chave pessoal no menu, conectado dinâmico, problemas", () => {
  assert.ok(app.includes("Conecte-se com sua IA") && app.includes("Conectado"));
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
    sliceBetween("function validateWorkoutFileData", "async function onWorkoutFileChosen"),
    sliceBetween("function onboardingHTML", "function reviewHTML"),
    sliceBetween("function maybeWhatsNew", "applyTheme();"),
    "return {safeVideoUrl, clamp, fmtKg, validateWorkoutFileData, onboardingHTML, maybeWhatsNew};",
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
  assert.equal(r.rows[0].video_url, "");
  assert.equal(r.rows[0].video_author, "");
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

console.log(`\n${passed} passaram, ${failed} falharam`);
process.exit(failed ? 1 : 0);
