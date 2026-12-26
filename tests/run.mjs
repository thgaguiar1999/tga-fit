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

console.log(`\n${passed} passaram, ${failed} falharam`);
process.exit(failed ? 1 : 0);
