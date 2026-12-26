# TGA Fit off-Muse — v1 (v3.0)

App de treino fora do Muse: **um link único, login com Google, cada
pessoa enxerga só o próprio treino**. App estático (HTML/CSS/JS puro, sem
build) na Vercel + banco/login no Supabase, os dois no plano grátis.

Decisões do Thiago (2026-12-26): migrar só ele primeiro; login com Google;
Vercel Hobby + Supabase Free; registro pelo chat com o mlk doido continua em
paralelo (o dashboard do Muse segue como espelho).

Conta nova nasce zerada e cai em **Monte seu treino**, com três caminhos:
importar PDF com texto, usar a IA preferida com prompt copiável ou montar
manualmente pela biblioteca. Tudo passa por revisão editável antes de salvar.
O treino pessoal do Thiago não é padrão para ninguém e não fica no site:
nenhum seed/SQL pessoal é publicado. Sem Supabase configurado, o modo demo
salva o treino montado apenas no aparelho.

## Passo a passo (você faz as contas; ninguém loga por você)

### 1. Supabase (banco + login) — grátis
1. Crie conta em supabase.com e um **New project** (plano Free, região
   South America/São Paulo se aparecer).
2. No projeto: **SQL Editor → New query**, cole o conteúdo inteiro de
   `supabase/schema.sql` e clique **Run**. Isso cria as tabelas
   `profiles`, `exercises` e `logs` com isolamento por usuário (RLS).
3. **Authentication → Providers → Google**: ative. Ele pede um Client ID e
   Client Secret do Google (passo 2 abaixo). Deixe a tela aberta: copie a
   **Callback URL** que o Supabase mostra
   (`https://SEU-PROJETO.supabase.co/auth/v1/callback`).
4. **Project Settings → API**: copie a **Project URL** e a chave
   **anon public**. São esses dois valores que vão no `config.js`.

### 2. Google (login) — grátis
1. Em console.cloud.google.com, crie um projeto (ex.: "TGA Fit").
2. **APIs e serviços → Tela de consentimento OAuth**: tipo Externo, nome do
   app "TGA Fit", seu e-mail nos campos pedidos. Salve.
3. **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da
   Web**. Em **URIs de redirecionamento autorizados**, cole a Callback URL
   do Supabase (passo 1.3).
4. Copie o **Client ID** e o **Client Secret** e cole na tela do Google no
   Supabase (passo 1.3). Salve.

### 3. Configurar o app
Edite `config.js` e troque os dois placeholders:
```js
window.TGA_CONFIG = {
  SUPABASE_URL: "https://SEU-PROJETO.supabase.co",
  SUPABASE_ANON_KEY: "sua-chave-anon-public"
};
```
A chave anon é pública por desenho: quem protege os dados é o RLS do banco
(cada linha tem dono; sem login, ninguém lê nada).

### 4. Vercel (publicar o link) — grátis
1. Crie conta em vercel.com (pode entrar com o GitHub ou e-mail).
2. **Add New → Project** e suba esta pasta: arrastando os arquivos ou
   conectando um repositório Git com esta pasta. Sem framework, sem build:
   é site estático, **Deploy** direto.
3. Copie o endereço publicado (ex.: `https://tga-fit.vercel.app`).

### 5. Amarrar os redirects
1. No Supabase: **Authentication → URL Configuration**:
   - **Site URL**: o endereço da Vercel.
   - **Redirect URLs**: adicione o mesmo endereço (e
     `http://localhost:8000` se for testar local).
2. Abra o link da Vercel no celular → **Entrar com Google**. Conta vazia cai
   no onboarding **Monte seu treino**: PDF, IA preferida ou manual, sempre com
   revisão antes de salvar na conta da pessoa.
3. Toque no círculo de foto no canto superior esquerdo para trocar a foto
   (galeria) e no nome para editar. Nome e foto vêm do Google na primeira
   entrada e ficam salvos na sua conta.

## Arquivos
- `index.html`, `styles.css`, `app.js`, `workout-parser.js` — o app e o parser de treino.
- `config.js` / `config.js.example` — URL e chave pública do Supabase.
- `llms.txt` / `conector.html` — instruções públicas para a IA da pessoa criar o conector com chave pessoal.
- `manifest.webmanifest`, `sw.js` (sem cache), ícones — adicionar à tela principal.
- `tests/run.mjs`, `AGENTS.md`, `TESTES.md` — suíte e regras de teste (ver abaixo).
- `supabase/schema.sql` — tabelas + RLS (isolamento por usuário).

## Poréns do plano grátis (honesto)
- O Supabase Free **pausa o projeto após ~1 semana sem uso**; abrir o app
  acorda, mas pode demorar. Sem backup automático: use **Exportar progresso** e a exportação
  JSON nos Ajustes de tempos em tempos.
- A Vercel Hobby é **só para uso pessoal/não comercial**. Quando o TGA virar
  produto, migra para os planos pagos sem refazer o app.
- A foto de perfil fica como imagem comprimida (320×320) no banco — simples
  e suficiente para a v1; vira Storage quando tiver muita gente.

## Rodar local (demo)
```bash
cd tga-fit-off-muse
python3 -m http.server 8000
# abra http://localhost:8000
```

## Mapa corporal (músculos)

Os paths anatômicos do mapa corporal (frente e costas, no detalhe do
exercício) vêm do projeto
[react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter),
de ELABBASSI Hicham, licença MIT — Copyright (c) 2022 ELABBASSI Hicham.
Os paths foram adaptados para o app vanilla (coordenadas arredondadas,
cores grafite + cobalto do TGA Fit); o mapeamento exercício → músculo
específico é próprio do TGA Fit.

## Testar antes de publicar (regra Akita)

Todo bug corrigido vira teste de regressão em `tests/run.mjs` — ver
`AGENTS.md` e `TESTES.md`. Antes de publicar:

```bash
node tests/run.mjs   # suíte inteira; vermelha = não publica
python3 -m http.server 8000
```

Ao publicar, suba o cache-busting `?v=` no `index.html`, senão o
celular serve a versão antiga. Chave pessoal da IA, pareamento de
login da tela principal e histórico de treinos vivem no
`supabase/schema.sql` (RLS + RPCs; segredo nunca no cliente).
