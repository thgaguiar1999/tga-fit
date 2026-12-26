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
