# TGA Fit — regras para agentes de IA

Inspirado no que Fabio Akita defende no Flow Podcast #663 (15/10/2026):
https://www.youtube.com/watch?v=N3eU-2VIByQ

## Regra nº 1 — bug corrigido vira teste de regressão

Toda vez que corrigir um bug, crie ou ajuste um teste em `tests/run.mjs`
que falharia se aquele bug voltasse, referenciando o caso. Antes de
reportar conclusão ou publicar, rode a suíte inteira:

```sh
node tests/run.mjs
```

Suíte vermelha = não publica. "Funcionou na minha máquina" não é teste.

## Dividir e conquistar

Uma mudança por vez, testada, depois a próxima. Nunca seis pedaços de
uma vez: quando quebrar, ninguém sabe qual pedaço quebrou.

## Segurança e dados de terceiros

- Dado que não precisa coletar, não coleta. O que coletar, protege:
  RLS no banco, chave pessoal só como hash, segredo nunca no cliente,
  nunca no chat, nunca no Git.
- Entrada do usuário é perigosa: escapar HTML, validar formato e
  tamanho, limitar taxa (rate limit) antes de virar custo ou abuso.
- LGPD desde o começo, não "depois": saber onde cada dado mora e como
  apagar.

## Débito técnico

Código sem teste nasce como dívida e cobra juros. Cortar teste para
andar rápido é assumir a dívida sabendo — registre em `TESTES.md`
quando acontecer, com plano de pagar.

## Documentação mínima

README explica como roda, como publica e como testa. Projeto sem isso
é mau projeto — inclusive para o próximo agente que chegar.

## Invariantes duras (nunca quebrar)
- Login Google e pareamento da tela principal funcionando.
- RLS: pessoa só enxerga o próprio treino; chave pessoal só hash,
  revogável, rate limit; segredo nunca no cliente/chat/Git.
- Seed/SQL pessoal nunca publicado; conta nova nasce zerada.
- Versão exibida congelada v3.0; visual grafite/cobalto aprovado.
- Registro nunca apaga carga/histórico sem ordem explícita.

## Pedir ao agente em 4 blocos
Objetivo, forma geral, o que NÃO fazer e como validar. Restrição
não dita vira bug: o modelo não adivinha contexto.
"Pronto" = suíte verde + torture/QA por último + Thiago no iPhone.

## Segurança perecível
Scanner/agente ofensivo nunca em produção: só staging com dado
sintético, sem PII/chave real. Checagem limpa elimina o óbvio,
não substitui revisão. Migração de banco: expand-contract —
adiciona o novo antes de remover o antigo, nunca no mesmo passo.
