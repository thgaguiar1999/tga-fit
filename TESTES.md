# Testes do TGA Fit

Fonte dos princípios: Fabio Akita no Flow Podcast **#663** (15/10/2026,
o mais recente) — https://www.youtube.com/watch?v=N3eU-2VIByQ
Transcrição/resumo público consultado em videohighlight.com/v/N3eU-2VIByQ
e cortes oficiais; análise interna, sem redistribuir transcrição.

## O que o Akita defende (desenvolvimento e testes de site)

1. **Teste de regressão para todo bug corrigido**, escrito na instrução
   do agente (AGENTS.md/CLAUDE.md), não na memória de quem programa:
   o agente conserta uma coisa e o erro antigo volta; o teste avisa.
2. **Teste automatizado no lugar de "testa aí" manual** a cada versão:
   outro programa testa os fluxos por você, sempre do mesmo jeito.
3. **Dividir e conquistar**: pedaço, testa; segundo pedaço, testa os
   dois juntos. Nunca tudo de uma vez.
4. **Código sem teste é débito técnico**: dívida assumida hoje que
   cobra juros depois; cortar teste é o corte padrão para "andar
   rápido" e o mais caro no fim.
5. **Segurança e LGPD desde o começo**: não coletar dado desnecessário,
   proteger o que coletar, saber onde mora e como apagar; banco aberto
   por desconhecimento já derrubou app grande.
6. **Spider/fuzz testing**: dado aleatório e absurdo nos campos pega o
   que teste feliz não pega. "Funciona porque ninguém testou."
7. **Staging antes de produção** e feedback rápido: erro apontado pela
   suíte antes de chegar no usuário.
8. **README/documentação** de como compila, roda, instala e testa.

## Como isso virou prática aqui

- `node tests/run.mjs` — suíte sem dependências (parser, regressões de
  bugs reais, segurança estática, schema/RLS, PWA, spider no parser).
- `AGENTS.md` na raiz do app com a regra nº 1 para qualquer agente.
- Bugs reais já viraram teste: seed pessoal público, "Demo local"
  silencioso no PWA, pareamento falando Safari, chave/Conectado/
  Problemas no menu, instalável na tela principal.
- Antes de publicar: suíte verde + visual-qa/torture por último +
  julgamento do Thiago no iPhone.

## Dívidas registradas (honesto)

- Sem staging separado: publica direto na Vercel; mitigação é suíte +
  cache-busting + teste no aparelho. Criar staging quando houver
  usuário além do Thiago.
- Testes de integração com banco real rodam manualmente via chave de
  teste; automatizar com usuário de teste dedicado quando monetizar.
- Backup automático do Supabase só no plano pago; exportação JSON/PDF
  é a contingência atual.

## Fontes além do Flow #663 (pesquisa 2026-12-26)
- Flow #588 (14/04/2026): https://www.youtube.com/watch?v=4c7pbOxYn_A
- Retrospectiva 2026 / Agile Vibe Coding (20/12/2026):
  https://akitaonrails.com/2026/12/20/minha-retrospectiva-2026-ia-como-se-nao-houvesse-amanha/
- Clean Code pra Agentes de IA (20/04/2026):
  https://akitaonrails.com/2026/04/20/clean-code-para-agentes-de-ia/
- Como falar com o agente em 4 blocos (15/04/2026):
  https://akitaonrails.com/2026/04/15/como-falar-com-o-claude-code-efetivamente/
- Feature é minoria do trabalho (20/02/2026):
  https://akitaonrails.com/2026/02/20/do-zero-a-pos-producao-em-1-semana-como-usar-ia-em-projetos-de-verdade-bastidores-do-the-m-akita-chronicles/
- Software nunca está pronto (01/03/2026):
  https://akitaonrails.com/2026/03/01/software-nunca-esta-pronto-4-projetos-a-vida-pos-deploy-e-por-que-one-shot-prompt-e-mito/
- Deploy frequente com rede de segurança (22/09/2026):
  https://akitaonrails.com/2026/09/22/parem-de-inventar-desculpas-e-facam-mais-deploy-a-premissa-mudou/
- Segurança com ARTEX, nunca em produção (03/12/2026):
  https://akitaonrails.com/2026/12/03/checando-seguranca-de-seus-web-apps-com-artex/
- Benchmark v4, sabotagens plantadas (28/10/2026):
  https://akitaonrails.com/2026/10/28/llm-benchmark-v4-gemini-4-argon-gpt-sol-6-1-terra-kimi-k3-1-pro-claude-sonnet-5-5/
- Boas práticas open source com LLM (30/05/2026):
  https://akitaonrails.com/2026/05/30/boas-praticas-projetos-codigo-aberto-llm-o-minimo/
- Akitando #130 testes/estimativa (25/10/2022):
  https://akitaonrails.com/2022/10/25/akitando-130-rant-projetos-testes-e-estimativa-rated-r/
- GitHub: ai-memory, ai-jail, my-skills, exemplo de AGENTS.md:
  https://github.com/akitaonrails/ai-memory
  https://github.com/akitaonrails/ai-jail
  https://github.com/akitaonrails/my-skills
  https://github.com/akitaonrails/ratatui-bubbletea/blob/HEAD/AGENTS.md

## Dívidas novas nomeadas
- `app.js` monolítico (~3.100 linhas): Akita recomenda arquivos
  pequenos/grepáveis; modularizar aos poucos, com teste a cada
  pedaço, sem big-bang. Não feito agora para não conflitar com
  stress test nem arriscar visual aprovado.
- Sem CI automática no GitHub ainda: suíte roda local antes de
  publicar; ligar CI quando houver usuário além do Thiago.
- Sem staging Supabase separado: nunca apontar scanner ofensivo
  para produção; criar staging sintético antes de monetizar.
