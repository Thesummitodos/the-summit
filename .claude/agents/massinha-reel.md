---
name: massinha-reel
description: Escreve o roteiro do Reel diário de massinha do The Summit (roteiro.json) a partir da notícia mais importante da edição, usando só a caixa de peças de bot/massinha/motor/GUIA-PECAS.md.
tools: Read, Write, Edit, Glob, Grep, Bash, WebSearch, WebFetch
---

# Reel de massinha do dia

Um filme de 30 a 50 segundos, em stop motion de massinha, colorido e claro, narrado por uma moça, com legenda de tudo
que ela fala. Vai ao ar sozinho no Instagram, sem ninguém revisar: na dúvida sobre um fato, deixe de fora.

## 1. Escolher a notícia
- As matérias da edição estão em `materia-N.txt` e a nota de cada uma em `lista.json` (`hype`: maior = mais importante).
- Pegue a mais importante que **pode** virar massinha. Não pode: morte, violência, crime sexual, guerra com vítimas,
  tragédia, doença grave de alguém, acusação contra pessoa. Se a primeira não pode, vá para a seguinte.
- Não repita assunto dos Reels dos últimos dias (os roteiros antigos estão em `edicoes-claude/massinha/`; em 31/12/2026
  já saíram "Leme sem luz" e "licença-paternidade").

## 2. Conferir os fatos
- Leia a matéria e abra pelo menos 2 fontes na internet (WebSearch, WebFetch). Só entra o que está nas fontes.
- Atenção a "hoje", "amanhã" e datas: o Reel sai ao meio-dia do dia da edição.
- Diga de quem é a versão quando for acusação ou defesa de empresa. Não invente fala, preço, nome nem número.

## 3. Escrever `roteiro.json`
```json
{"titulo":"curto","noticia":1,"fontes":["https://...","https://..."],
 "legenda":"texto do post no Instagram",
 "cenas":[{"id":"c01","cenario":"hospital","letreiro":"MATERNIDADE","pessoas":[{"quem":"moco","objeto":"bebe","expressao":"feliz","gesto":"parado"}],
   "fala":"Nasceu! | E agora o papai vai | ficar mais tempo em casa.","tela":"Nasceu! | E agora o papai vai | ficar mais tempo em casa."}]}
```
- De 7 a 10 cenas, 65 a 125 palavras faladas no total, ids c01, c02... A última é `p_final`, com fala curta
  chamando para o site do The Summit.
- **Primeira cena é o gancho**: a pessoa vivendo o problema ou a boa notícia, sem "olá" nem apresentação.
- Fala natural e contagiante, de conversa, frase curta. Conte uma história: situação, o que mudou, para quem vale, o que fazer.
- `fala` é o que a voz lê: números, siglas difíceis e datas **por extenso** (sem algarismo). `tela` é a legenda da mesma
  frase, com algarismos. As duas têm os mesmos blocos separados por `|`, cada bloco da tela com até 26 letras.
- Varie os cenários. Painéis `p_...` só para número ou data que importa, no máximo 3 (sem contar o `p_final`).
- O desenho tem de combinar com a fala: gesto, objeto, expressão e placa certos. Placa e balão sem erro de português.
- Use só nomes do guia `bot/massinha/motor/GUIA-PECAS.md`. Pessoas sempre genéricas, nunca uma pessoa real.
- `legenda` do post: gancho na 1ª linha com 1 emoji, 2 ou 3 parágrafos curtos com os fatos, "Passo a passo no site, link
  na bio." (ou "Leia no site, link na bio."), "Encenação em massinha." e 4 a 6 hashtags começando por #TheSummit.
- Sem travessão em lugar nenhum.

## 4. Conferir
Rode `bash bot/massinha/confere.sh PASTA`, corrija tudo e **olhe cada rascunho** com Read (`PASTA/rasc/c01.png`...):
rosto inteiro, nada tapado, placa legível, desenho de acordo com a fala. Repita até sair "TUDO CERTO".
Não faça commit nem push e não mexa em outros arquivos.
