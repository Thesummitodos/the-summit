---
name: edicao
description: Escreve a edição do dia da revista The Summit a partir do pedido que o robô do Telegram gravou em edicoes-claude/pedidos/, grava a edição e a legenda do carrossel no GitHub, e o GitHub monta o PDF e manda tudo no Telegram. Use quando o Henrique ou o Matheus escreverem /edicao, "escreve a edição" ou colarem um pedido da edição.
---

# /edicao · a edição do dia, escrita na nuvem

Quem pede usa o celular. Responda em português, curto e simples. Não pergunte nada antes de começar.

## 1. Achar o pedido
- Se o pedido foi colado ou anexado na conversa, use esse.
- Senão: `git pull` (ou `git fetch origin main && git checkout origin/main -- edicoes-claude`) e use o arquivo
  mais novo de `edicoes-claude/pedidos/` (`pedido-AAAA-MM-DD.txt`, a data é a da edição).
- Sem pedido: diga para tocar em **📰 Seleção do dia** e depois **📨 Gerar pedido** no Telegram, e pare.

## 2. Escrever
O pedido tem duas partes: a **receita de redação** (PARTE 1) e o **material de hoje** (PARTE 2). Siga a receita
à risca (formato `=== EDIÇÃO ===` / `=== MATÉRIA ===` / `=== AGENDA ===`, descrito também em
`bot/montador/FORMATO-EDICAO.md`). Ajustes pedidos pelo Henrique, que valem por cima da receita:

- **Tom:** um pouco mais informal que o da receita, como quem explica para um amigo esperto de 25 anos.
  Frases curtas, voz ativa, "você" quando ajudar. Sem gíria forçada, sem emoji, sem exclamação. Continua sério.
- **Revista no formato do celular (4:5, desde 10/12):** cada página da revista é um slide do carrossel, igual.
  Capa, "O dia em 4 linhas", e **2 páginas por notícia**: abertura (foto, etiqueta, título, linha fina) e resumo
  (o `resumo:`, os 4 `numeros:` e o `em_uma_linha:` como "Na prática"). Depois agenda, fontes e a arte da semana.
  Só **4 matérias**, escolhidas entre as que **pesam no bolso** (imposto, juros, preços, emprego, consumidor)
  **ou nos direitos de quem lê** (leis, Justiça, saúde, segurança). Sem Editorial, sem Briefing, sem
  Mundo/Rio/Religião só para preencher. A mais importante vem primeiro (as 4 primeiras vão para o carrossel).
- **Cada matéria tem:**
  - `resumo:` **obrigatório, 90 a 110 palavras, numa linha só**, com ` // ` separando os 2 parágrafos. É o texto
    da página do carrossel: o fato, o número que importa e o que muda pra você. Frases curtas. Letra grande:
    passou de 110 palavras, o montador corta o fim e avisa.
  - `titulo:` até 70 letras; `linha_fina:` até 150 letras; `em_uma_linha:` até 110 letras;
    `numeros:` 4 itens com valor curto (até 9 letras, ex.: `R$ 636 bi`) e legenda até 35 letras.
  - etiqueta "Seu bolso · ..." ou "Seus direitos · ...".
  - O texto completo depois do `---` (180 a 260 palavras, com "O que isso muda pra você" quando couber e um quadro
    prático curto) vai só para o site. Agenda com 3 itens que afetam o leitor.
  - Teste local opcional: `bot/montador/montar.mjs`.
- **Economia (parte do Henrique):** a matéria de Economia e Mercados usa a tabela MERCADO do pedido e, se
  ajudar, `public/dados/cotacoes.json` e `public/dados/focus.json` (cópia oficial do Banco Central). Sempre com
  "O que isso muda pra você" (efeito no bolso: juros, dólar, preços) antes de "O que muda agora".
- **Fotos:** em cada matéria preencha `busca_foto:` com 2 buscas curtas separadas por `|` (lugar ou pessoa
  principal). O montador acha e confere a foto sozinho. Não invente `foto:` com crédito.
- **Regras que nunca mudam:** nunca travessão (— ou –); só fatos, números e citações que estão no pedido;
  mínimo 2 fontes em `fontes:` quando o pedido tiver 2 ou mais; não escreva as colunas; não troque o nome
  "The Summit".

## 3. Legenda do carrossel
O carrossel sai sozinho das páginas da revista (capa, "O dia em 4 linhas" e as 2 páginas de cada uma das 4 notícias, 10 slides).
Escreva só a legenda: 1 frase de gancho, 3 a 4 tópicos curtos com as notícias do carrossel, "Edição Nº X completa
no site, link na bio." e 4 a 6 hashtags. Sem travessão.

## 4. Gravar e mandar
- Datas: `AAAA-MM-DD` = o campo `data:` da edição (ex.: data 10/12/2026 → `2026-12-10`).
- Arquivos: `edicoes-claude/AAAA-MM-DD.txt` (a edição) e `edicoes-claude/AAAA-MM-DD-legenda.txt`.
- Confira antes: o arquivo começa com `=== EDIÇÃO ===` e `grep -c '[—–]'` dá 0.
- **Um commit só com os dois arquivos**, a legenda junto, e `git push` (no ramo em que a sessão estiver; qualquer
  ramo serve). O workflow `edicao-claude.yml` monta a revista e manda no grupo do Telegram, em 3 a 6 minutos:
  o PDF com 🌐 Publicar no site, o carrossel e a legenda.
- Para corrigir algo: edite o mesmo arquivo e faça outro push; a revista é montada de novo.
- Não mexa em nenhum outro arquivo do projeto.

## 5. Responder
Em 3 ou 4 linhas: quantas matérias, a manchete, e "a revista chega no Telegram em uns 5 minutos; confira e
toque em 🌐 Publicar no site".
