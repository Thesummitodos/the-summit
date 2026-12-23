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
- **Formato da edição (modelo B, desde 11/12/2026):** a edição sai como uma newsletter longa numa coluna
  (topo, abertura, "Na edição de hoje", "Giro rápido", matérias separadas por "• • • •", "Aspas do dia",
  "Foto do dia", agenda, fontes, perguntas ao leitor, "até amanhã" e a arte da semana). Não há limite fixo de
  páginas, mas mantenha curta: **4 matérias** (5 se forem curtas), escolhidas entre as que **pesam no bolso**
  (imposto, juros, preços, emprego, consumidor) **ou nos direitos de quem lê** (leis, Justiça, saúde,
  segurança). Sem Editorial, sem Briefing, sem Mundo/Rio/Religião só para preencher.
  **A PROPORÇÃO (pedido do Henrique, 23/12/2026):** dessas 4 ou 5 matérias, **no máximo 2** são as grandes do dia
  (as marcadas com muitos veículos no pedido, que o leitor já viu em todo lugar) e **todas as outras são pauta
  própria** (marcadas com `PAUTA PRÓPRIA: 🎯`). O motivo está medido: em dezembro, 70 posts tirados da manchete
  grande somaram 5 mil de alcance no Instagram, e **um** post de pauta própria fez 97 mil. Disputar a manchete
  nacional com a Folha e o G1 não funciona. Conta como pauta própria a **notícia do Rio** marcada com `📍` (bairro,
  rua, operação, rua fechada, falta de água), e pelo menos uma matéria da edição deve ser dessas quando houver.
  Se num dia faltar pauta própria boa, aí sim complete com as grandes. Cada matéria com 220 a 350
  palavras, etiqueta "Seu bolso · ..." ou "Seus direitos · ...", `numeros:` com 4 itens, `citacao:` (a 1ª vira
  as "Aspas do dia"), intertítulos `##` curtos (viram o começo do parágrafo em negrito), um quadro prático curto e
  "O que isso muda pra você" quando couber. Agenda com 3 itens que afetam o leitor.
- **Escolha pelo que gera debate (pedido do Henrique, 18/12/2026):** o Instagram cresce com comentário, e o que
  faz a pessoa comentar é **indignação**. Entre as notícias que pesam no bolso ou nos direitos, prefira as que têm
  **dois lados claros**: privilégio × quem paga a conta (supersalário, penduricalho, aumento de político, fundão),
  injustiça e preconceito (racismo, discriminação, violência contra a mulher), imposto/taxa/tarifa nova ou benefício
  cortado, impunidade (soltura, prescrição, anistia, pena reduzida), escândalo com dinheiro público, briga aberta
  entre Poderes. O pedido marca com `Polêmica: 🔥` as notícias com essas palavras (é uma pista, não uma ordem: use
  o seu julgamento). Notícia morna de boletim (ata do Copom, Focus, bolsa do dia) só entra se mexer forte no bolso,
  e nunca como a primeira. **A primeira matéria é a de maior potencial de debate**, não só a "maior".
  A polêmica vem do FATO e do ângulo (quem ganha, quem paga, o que é justo), nunca de exagero: continua só com
  fatos do pedido, as duas fontes e os dois lados ouvidos quando houver. Sem xingamento, sem tomar partido no texto.
- **PAUTA PRÓPRIA, marcada com `PAUTA PRÓPRIA: 🎯` no pedido (pedido do Henrique, 23/12/2026):** é a notícia que
  os grandes veículos **não** deram, vinda de fonte de nicho (STJ, TST, Procon, Agência Pública, Repórter Brasil).
  Por que ela importa: em dezembro, **um** post desse tipo (racismo no trote da UERJ, 15/12) alcançou 97 mil contas
  e trouxe 89 seguidores; os outros 70 posts do mês somados alcançaram 5 mil. Disputar a manchete nacional com a
  Folha e o G1 não funciona; o que funciona é a pauta que ninguém mais tem. **Dê a ela o mesmo peso de uma manchete**
  e nunca a corte para "sobrar espaço". Ao escrever uma matéria marcada assim, siga o molde do post da UERJ:
  1. **Quem sofre, com nome do grupo:** os alunos de tal faculdade, os moradores de tal bairro, quem recebe tal
     benefício, os motoristas de tal app. Nunca "a população".
  2. **O fato concreto**, com a frase ou o número que choca, logo no começo.
  3. **Bloco "o que diz a lei":** a regra, a pena ou o direito, com o nome da lei ou do artigo. Sempre no `quadro`.
  4. **Bloco "o que fazer agora":** o telefone, o prazo, o órgão ou o link para quem está naquela situação.
     Esse bloco é **obrigatório** na pauta própria; é ele que faz a pessoa compartilhar.
  5. **O que vem depois:** prazo, votação, audiência — algo com data.
  Em `chamada_insta:`, use a frase concreta do caso, não o resumo abstrato. Continua valendo tudo: só fatos do
  pedido, duas fontes, nada inventado, sem travessão.
- **NOTÍCIA DO RIO, marcada com `NOTÍCIA DO RIO: 📍` no pedido (pedido do Henrique, 23/12/2026):** aconteceu aqui,
  num lugar com nome (bairro, rua, via, município, hospital, escola): assalto a uma loja, operação policial, rua ou
  pista fechada, tumulto, falta de água ou de luz, obra parada, fila em posto de saúde. É a irmã da pauta própria,
  só que no mapa: ninguém disputa com a gente a notícia do bairro, e é a que o leitor daqui manda no grupo da
  família. Pelo menos **uma** matéria da edição deve ser do Rio quando houver candidata marcada assim. Como escrever:
  1. **O lugar exato no título e na primeira linha** (Pavuna, Leme, Linha Amarela, Duque de Caxias), nunca só "no Rio".
  2. **O que mudou para quem mora ali**: a rua que não dá para passar, a loja que fechou, a água que não chegou,
     há quantos dias, quantas pessoas.
  3. **Quem é o responsável, com nome**: prefeitura, concessionária (Light, Águas do Rio, SuperVia), batalhão, secretaria.
  4. **Onde reclamar ou denunciar**: 1746, Disque Denúncia, Procon Carioca, ouvidoria, Defensoria — telefone ou link.
  5. **O que vem depois**: prazo da obra, audiência na Alerj ou na Câmara do Rio, julgamento, nova operação.
  Vale a mesma regra de sempre: duas fontes, nada inventado, sem dar endereço de vítima nem nome de menor de idade.
- **Campos obrigatórios de cada matéria para o Instagram (os posts saem sozinhos deles, desde 13/12):**
  - `resumo:` **90 a 110 palavras numa linha só**, com ` // ` separando os 2 parágrafos. É o texto do slide de
    resumo no carrossel e no post da notícia: o fato, o número que importa e o que muda pra você. Frases curtas.
  - `em_uma_linha:` até 110 letras (vira o "O que muda pra você" do post) e `chamada_insta:` até 110 letras
    (abre o post da notícia; forte, sem clickbait). Na chamada, deixe à vista o lado que indigna (quem paga, quem
    ganha, o que muda), com o fato.
  - `pergunta_insta:` a tarja vermelha no alto da capa do post, **escolha uma destas, sem mudar nada**:
    `Isso vai pesar no seu bolso?` (imposto, preço, juros, dívida, salário), `Isso mexe nos seus direitos?` (lei,
    Justiça, saúde, segurança), `Quem paga essa conta?` (dinheiro público, privilégio, rombo) ou `Isso é justo?`
    (impunidade, preconceito, desigualdade de tratamento).
  - `pergunta_leitor:` até 90 letras, uma pergunta de opinião que dá para responder em uma palavra ou de um lado,
    ligada ao fato (ex.: "Juiz deveria ter teto de salário igual a todo mundo?"; "A pena deveria ser revista?").
    Vira o fim da legenda e o último slide do post, para puxar comentário. Neutra: não pode induzir a resposta.
  - `numeros:` 4 itens com valor curto (até 9 letras, ex.: `R$ 636 bi`) e legenda até 35 letras.
- **Abertura (no bloco `=== EDIÇÃO ===`):** `abertura_titulo:` com 2 a 4 palavras em minúsculas (ex.: "tudo
  tem número") e `abertura:` com 1 a 2 frases em minúsculas, começando com "bom dia.", resumindo o dia só com
  fatos das matérias. `chamadas:` continua igual (vira o "Giro rápido"). Teste local opcional:
  `bot/montador/montar.mjs` (MOLDE=revista volta ao desenho antigo em blocos).
- **Economia (parte do Henrique):** a matéria de Economia e Mercados usa a tabela MERCADO do pedido e, se
  ajudar, `public/dados/cotacoes.json` e `public/dados/focus.json` (cópia oficial do Banco Central). Sempre com
  "O que isso muda pra você" (efeito no bolso: juros, dólar, preços) antes de "O que muda agora".
- **Fotos:** em cada matéria preencha `busca_foto:` com 2 ou 3 buscas curtas separadas por `|`, começando pela
  **cena que o título promete**, com palavras que também estejam no título ou na linha fina. Ex.: "Delivery e apps
  mais caros" → `Entregador de Ifood | Entregador de app | Uber app smartphone` (não Receita Federal nem cédula);
  "STF julga a 5x2" → `Supremo Tribunal Federal`; notícia sobre uma pessoa → o nome dela. `foto:` descreve essa
  cena. O montador acha e confere a foto sozinho. Não invente crédito.
- **Regras que nunca mudam:** nunca travessão (— ou –); só fatos, números e citações que estão no pedido;
  mínimo 2 fontes em `fontes:` quando o pedido tiver 2 ou mais; não escreva as colunas; não troque o nome
  "The Summit".

## 3. Legenda do carrossel
O carrossel (capa "bom dia", 2 slides por notícia das 4 primeiras e o "Siga o The Summit") sai sozinho
(`bot/montador/posts.mjs`).
Escreva só a legenda: 1 frase de gancho, 3 a 4 tópicos curtos com as notícias do carrossel, "Edição Nº X completa
no site, link na bio.", **uma pergunta para puxar comentário** (ex.: "Qual dessas mais te incomoda? Comenta o
número.") e 4 a 6 hashtags. Sem travessão.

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
