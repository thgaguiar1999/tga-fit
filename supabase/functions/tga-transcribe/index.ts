// TGA Fit — transcrição de voz no servidor (pair43, 2026-12-28).
// Função publicada; só transcreve de verdade com o secret GROQ_API_KEY
// colado pelo Thiago no Supabase Dashboard (Edge Functions > Secrets).
// Sem a chave responde 503 e o app usa a voz do navegador (fallback).
// Por quê: Whisper large-v3 no servidor acerta mais que o reconhecimento
// do Safari/iPhone (números/carga em academia barulhenta) e não tem o
// "aborted" entre séries. Áudio NÃO é guardado: entra, transcreve, some.
// Sem GROQ_API_KEY a função responde 503 e o app segue no navegador.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY") ?? "";
const MAX_BYTES = 2_000_000; // ~20s de áudio curto; teto anti-abuso/custo

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed =
    origin === "https://tgafit.vercel.app" ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://tgafit.vercel.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-tga-exercise",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { status: "invalid" }, 405);
  if (!GROQ_API_KEY) return json(req, { status: "not_configured" }, 503);

  // Só usuário logado do TGA Fit: valida o JWT no Auth do Supabase.
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ") || !SUPABASE_URL || !SUPABASE_ANON_KEY)
    return json(req, { status: "unauthorized" }, 401);
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth },
  });
  if (!userRes.ok) return json(req, { status: "unauthorized" }, 401);

  const audio = await req.arrayBuffer();
  if (!audio.byteLength || audio.byteLength > MAX_BYTES)
    return json(req, { status: "invalid_audio" }, 400);
  const mime = (req.headers.get("content-type") ?? "audio/mp4").split(";")[0];
  const ext = mime.includes("webm") ? "webm" : mime.includes("wav") ? "wav" : "m4a";
  // Cliente manda encodeURIComponent (header é Latin-1; nome tem acento).
  let exercise = "";
  try { exercise = decodeURIComponent(req.headers.get("x-tga-exercise") ?? ""); }
  catch { exercise = req.headers.get("x-tga-exercise") ?? ""; }
  exercise = exercise.slice(0, 80);

  // Prompt de viés = o que mais ajuda acurácia em carga: vocabulário da
  // academia + nome do exercício atual. language=pt, temperature=0.
  const prompt =
    `Registro de carga de academia em português brasileiro. ` +
    `Exercício atual: ${exercise || "musculação"}. ` +
    `A pessoa fala números, quilos, repetições, séries, drop, rest pause. ` +
    `Exemplos: quarenta quilos, doze e meio, cinquenta quilos dez repetições.`;

  const form = new FormData();
  form.append("file", new Blob([audio], { type: mime }), `carga.${ext}`);
  form.append("model", "whisper-large-v3"); // mais acurado; turbo é o barato/rápido
  form.append("language", "pt");
  form.append("prompt", prompt);
  form.append("temperature", "0");
  form.append("response_format", "verbose_json");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
    body: form,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) return json(req, { status: "upstream_error", code: res.status }, 502);

  // Anti-alucinação: segmento com no_speech_prob alto e texto genérico
  // vira vazio; o app pede pra falar de novo em vez de inventar carga.
  const segments = Array.isArray(data.segments) ? data.segments : [];
  const noSpeech = segments.length
    ? Math.max(...segments.map((s: { no_speech_prob?: number }) => s.no_speech_prob ?? 0))
    : 0;
  const text = noSpeech > 0.85 ? "" : String(data.text ?? "").trim();
  return json(req, { status: "ok", text });
});
