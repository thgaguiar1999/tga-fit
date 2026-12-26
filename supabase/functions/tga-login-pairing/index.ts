// TGA Fit — resgate do pareamento de login (app da tela principal <-> Safari).
// O PWA manda { id, wait_secret }; esta função confere o hash do segredo no
// banco (RPC só service_role), marca o pareamento como usado uma única vez e
// gera o token_hash de magic link da conta aprovada. A service_role key vive
// só no ambiente da função — nunca vai ao cliente nem ao Git.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed =
    origin === "https://tgafit.vercel.app" ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://tgafit.vercel.app",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "apikey": SERVICE_ROLE_KEY,
      "Authorization": `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`rpc ${name} ${res.status}`);
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { status: "invalid" }, 405);
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return json(req, { status: "error" }, 500);
  if (!req.headers.get("apikey")) return json(req, { status: "invalid" }, 401);

  let id = "";
  let waitSecret = "";
  try {
    const body = await req.json();
    id = String(body?.id ?? "");
    waitSecret = String(body?.wait_secret ?? "");
  } catch {
    return json(req, { status: "invalid" }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(id) || waitSecret.length < 32 || waitSecret.length > 200) {
    return json(req, { status: "invalid" }, 400);
  }

  const waitSecretHash = await sha256Hex(waitSecret);
  let claim: { status?: string; email?: string; expires_at?: string };
  try {
    claim = (await rpc("tga_claim_login_pairing", {
      p_id: id,
      p_wait_secret_hash: waitSecretHash,
    })) as typeof claim;
  } catch {
    return json(req, { status: "error" }, 502);
  }

  if (claim.status === "pending") {
    return json(req, { status: "pending", expires_at: claim.expires_at ?? null });
  }
  if (claim.status === "expired") return json(req, { status: "expired" }, 410);
  if (claim.status !== "approved" || !claim.email) {
    return json(req, { status: claim.status ?? "invalid" }, 403);
  }

  // Aprovado e já marcado como usado: gera a sessão real da conta aprovada.
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
      method: "POST",
      headers: {
        "apikey": SERVICE_ROLE_KEY,
        "Authorization": `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ type: "magiclink", email: claim.email }),
    });
    const data = await res.json().catch(() => null);
    const tokenHash =
      data?.hashed_token ?? data?.properties?.hashed_token ?? null;
    if (!res.ok || !tokenHash) throw new Error(`generate_link ${res.status}`);
    return json(req, { status: "approved", token_hash: tokenHash, type: "magiclink" });
  } catch {
    // Devolve o pareamento para "approved" para o PWA tentar de novo
    // dentro da validade, em vez de queimar o código.
    await rpc("tga_unclaim_login_pairing", {
      p_id: id,
      p_wait_secret_hash: waitSecretHash,
    }).catch(() => null);
    return json(req, { status: "error" }, 502);
  }
});
