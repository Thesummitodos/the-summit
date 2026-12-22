# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-22 (dias estudados: 5, 16/12, 17/12, 18/12, 21/12 e 22/12)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta; a ordem da capa segue o campo `ordem` (17/12), não o `hype` total. Os vídeos saem pelos 2 maiores `hype`: bateu em 18, 21 e 22/12 (3 de 3) | critério de editoria e de "bolso" escrito em regra; pilar de `secao` "Brasil" (22/12: Emendas virou "Seu bolso" pelo tema); coluna fora da `lista.json` (21 e 22/12) | escrever o dicionário de pilar com palavras-chave (ver próxima ação) |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números. 22/12: 4 números e 2 parágrafos em 5 de 5 matérias (com a coluna); `etiqueta` segue a `secao` em 4 de 5 (a "Brasil" foge). 21/12: 4 números em 6 de 6; pilar pela `secao` em 6 de 6 | resumo de 2 parágrafos (o "Para você" não se repetiu em 17, 21 nem 22/12); escolha de manchete e de ângulo | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 22/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube, descrição, `TAGS`, `SHORT`, fontes. Cenas (FALA e TELA) ainda pedem IA. 22/12: a descrição traz as fontes do roteiro em 1 de 2 casos | cenas (FALA e TELA), abertura, escolha da palavra destacada e fatos de origem (de fora da edição em 22/12: 1944, 1957, 1983, 2009...); 22/12: duas leis com números diferentes no mesmo roteiro (14.197 e 15.402) | programar cabeçalho, título e descrição a partir da matéria; fatos de origem numa tabela por tema |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena completa (`ato`, `capitulo`, `quadro`, `elementos`, `setas`, `marcas`). A cena do JSON tem a mesma numeração da FALA do roteiro (22/12: cena 1 = posição 0 nas 2 notícias) | escolha de ícone e de metáfora; `em` (palavra da fala); quando o `quadro` é `novo` (18/12: 1 a cada 2 cenas; 22/12: cerca de 25 de 58 cenas no roteiro 1). 21/12: `reserva` só na notícia 2 | catalogar os ícones, bonecos e `rosto` usados de 16/12 a 22/12 e ver quais se repetem; fechar a numeração do `SHORT` (ver próxima ação) |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos. 22/12: a foto da miniatura NÃO é o campo `foto` da matéria (0 de 2: fachada do STF x Moraes; "Casas Bahia" x "Loja da Casas Bahia"). 18/12: 2 de 2; 21/12: 1 de 2 | pessoa na busca (21/12: a pessoa da miniatura veio da pesquisa e não está na busca; 22/12: a da notícia 1 está na busca) e a escolha da melhor entre as candidatas | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `pilar` (21/12): "Seu bolso" ou "Seus direitos". Sai da `secao` (`Direito` → Seus direitos; `Economia e Mercados` e `Coluna` → Seu bolso). 22/12: `secao` "Brasil" (Emendas) virou "Seu bolso" pelo tema "Dinheiro público". Então o dicionário precisa de palavras-chave, não só de 2 entradas.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `dia_coberto` (21/12): data do fato, que pode ser diferente da data da edição ("domingo, 20 de dezembro" numa edição de 21/12). 22/12: "segunda-feira, 21 de dezembro" na edição de 22/12.
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação. 22/12: a citação da matéria 4 é de "Casas Bahia, em comunicado" (sem pessoa).
- `pessoa_no_texto` (18/12): nomes que aparecem no corpo da matéria, mesmo sem citação (ex.: "Irajá", autor do projeto). Diferente de `pessoa_citada`.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `capa_destaque` (21/12): o número que abre a capa (ex.: "4 a 0").
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON. 18/12: a numeração é a mesma nos dois (sem diferença), o que contradiz a hipótese de 17/12. 21/12: a numeração NÃO é a mesma: o `SHORT` usa o número do roteiro (1 a 55) e o JSON é uma lista que começa em 0 (cenas[0] = cena 1). 22/12: confirma o 21/12 na cena 1 das 2 notícias (o resto do `SHORT` não conferi). Conflito com 18/12 ainda aberto.
- `ato` (18/12): início, meio ou fim, por cena. 21 e 22/12: 3 atos em todos os vídeos.
- `capitulo` (18/12): título de bloco de cena, com uma palavra em `*asterisco*` (ex.: "Antes do *13º*").
- `quadro` (18/12): `novo` ou `mesmo`, conforme o assunto da fala muda ou não.
- `leis_citadas` (18/12): número e data de lei (ex.: "Lei 15.270", "Lei 4.090 de 13/07/1962"). Não está na edição; veio da pesquisa. 22/12: o roteiro 1 cita "Lei 14.197/2021" (fontes) e "LEI 15.402" (cena 21). Precisa de tabela validada.
- `fato_historico` (18/12): datas e nomes de origem (1921, 1959, 1962, 2019, e em 22/12: 1944, 1952, 1957, 2009) com `fonte`. Não está na edição; veio da pesquisa.
- `reserva` (18/12): ícone de backup da foto (ex.: "escola", "congresso", "documento"). 21/12: aparece em 3 de 3 fotos da notícia 2 e em nenhuma das ~9 fotos da notícia 3.

## Regras já confirmadas (vistas em 3 dias ou mais)
- SE o título do YouTube é diferente do título da matéria ENTÃO ele tem `:` (dois-pontos) ou é pergunta (16/12: 3 de 3; 17/12: 2 de 2; 18/12: 2 de 2; 21/12: 2 de 2; 22/12: 2 de 2; acumulado 11 de 11, em 5 dias).
- SE o vídeo sai para os 2 maiores `hype` da lista ENTÃO é esse critério, não a posição (18/12: itens 1 e 2, que eram os 2 maiores; 21/12: itens 2 e 3, com 36 e 38,5; 22/12: itens 4 (47) e 1 (46,5), e o 3 (36,5) não virou vídeo). Bate em 3 dias. 17/12 não conferido.

## Regras candidatas
- SE a palavra destacada da miniatura aparece no título da matéria ENTÃO ela é a palavra-chave dele (18/12: 2 de 2; 21/12: 0 de 2; 22/12: 0 de 2). Acumulado: 2 de 6. Se 23/12 também der 0, cai.
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela. Em dúvida: 16/12: 3 de 3; 17/12: 1 de 2; 18/12: 0 de 2; 21/12: 0 de 1 (a citação era "Corretor", sem nome). 22/12: sem caso decisivo (a matéria 1 não tem `citacao`; a 4 tem citação sem pessoa). Reformular.
- SE a pessoa da miniatura não está no corpo da matéria ENTÃO ela veio da pesquisa do roteirista (21/12: Ricardo Nunes, 1 de 1). Acumulado: "pessoa no corpo" = 1 de 3. 22/12: não se aplica (Moraes está no corpo da matéria 1). Hipótese, 2 dias.
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (16/12: noticia-1; 17/12: `rotulo` nas cenas de `rosto`; 21/12: 7 de 11 cenas de número com `rotulo`; 22/12: 3 de 3 elementos `numero` com `rotulo`). Acumulado: 10 de 14.
- SE a `TELA` de uma cena cita um elemento ENTÃO ela diz em qual palavra da `FALA` ele aparece (18/12, 21/12 e 22/12: o formato `em "palavra"` nas cenas que li). Só amostra.
- SE o vídeo tem cena 1 e um último ato ENTÃO o boneco "você" aparece na cena 1 e no fim (22/12: 2 de 2, nos dois temas; 21/12: 2 de 2). Hipótese, 2 dias.
- SE a `secao` é "Direito" ENTÃO a etiqueta é "Seus direitos ·", e SE é "Economia e Mercados" ENTÃO "Seu bolso ·" (21/12: 6 de 6; 22/12: 2 de 2). Mas `secao` "Brasil" fica de fora: vira "Seu bolso" pelo tema. Hipótese, 2 dias.
- SE o vídeo tem 3 atos ENTÃO o último capítulo é "*Resumindo*" (21/12: 2 de 2; 22/12: 2 de 2; 18/12 também tinha 3 atos). Hipótese, 2 dias.
- SE o SHORT diz `cenas: a, b, c, d` ENTÃO o JSON traz `a-1, b-1, c-1, d-1` (21/12: 4 de 4 cenas de `noticia-3`; 22/12: cena 1 das 2 notícias). Conflita com 18/12 (numeração igual em 4 de 4 cenas). Resolver antes de usar.
- SE a descrição tem "Fontes:" ENTÃO lista os veículos de `fontes` (22/12: 1 de 2; o roteiro 4 deixa de fora Wikipedia, Suno e Arena do Dinheiro). Hipótese, 1 dia.
- SE a cena 1 começa com "Imagine que você" ENTÃO os roteiros usam esse início (22/12: 2 de 2). Hipótese, 1 dia.

## Regras caídas
- ~~SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*`~~ (16/12: 3 de 3; 17/12: 2 de 2). Caída em 18/12: "*último*" é adjetivo e "*primeiro emprego*" é substantivo (0 de 2 para ação ou valor). Substituída pela regra "palavra do título" acima.
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2; 21/12: 0 de 6; 22/12: 0 de 5). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12, 18/12 e 21/12 mostram que o critério não é posição; ver a regra dos 2 maiores `hype`).
- ~~SE o `hype` manda, a capa segue o `hype`~~ não se aplica: a capa segue `ordem` (ver Seleção).

## Perguntas para o Henrique ou o Matheus
- O vídeo sempre sai para os 2 maiores `hype`? Bateu em 18, 21 e 22/12. Se sim, a escolha vira regra e sai desta lista.
- Por que a coluna do Henrique Neves fica fora da `lista.json` (21 e 22/12)? É sempre assim?
- `videosPorDia`: o `bot/video/config.json` diz 2 (conferido em 22/12), mas o `HISTORICO.md` diz 3 desde 15/12. Qual vale?

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]`
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `texto: [FRASE CURTA COM *PALAVRA*] | apoio: [LINHA FINA RESUMIDA] | pessoa: [NOME] | foto: [LOCAL OU OBJETO]`
- **Título do YouTube:** dois modelos já apareceram.
  - `[ASSUNTO]: [PERGUNTA]?` (22/12: 2 de 2; antes: `[ASSUNTO]: [PERGUNTA OU CONSEQUÊNCIA]?`).
  - `[PERGUNTA CURTA]? O que [ÓRGÃO OU FONTE] [VERBO] [LUGAR OU TEMA]` (21/12: 2 de 2; 22/12: 0 de 2).
  - Os dois valem, desde que tenham "?" ou ":". Hoje só o primeiro bateu.
- **Descrição do vídeo:** no formato real (22/12), parágrafos separados por linha em branco, com `Leia a matéria completa: <url>` e `Fontes: ...` no fim. O formato com ` // ` (antigo) não apareceu em 22/12.
  `[FATO EM 2 FRASES]` / linha em branco / `[ORIGEM OU CONTEXTO]` / linha em branco / `[O QUE MUDA NO BOLSO OU NO DIREITO]` / `Leia a matéria completa: [URL]` / `Fontes: [VEÍCULOS]`.
- **Abertura do roteiro (22/12, 2 de 2):** `Imagine que você [SITUAÇÃO DO LEITOR]. [O QUE ACONTECE COM O VALOR OU O DIREITO].`
- **Ponte histórica (22/12, 2 de 2):** `Para entender [ASSUNTO], a gente precisa voltar [TEMPO] no tempo.`
- **Fecho do roteiro (22/12, 2 de 2):** `Resumindo: [FATO EM UMA FRASE]. [O QUE FALTA OU O QUE ESPERAR].`
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Cena de número com rótulo:** `{id, numero: "[VALOR]", onde, em: "[PALAVRA DA FALA]", rotulo: "[O QUE MEDE]"}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]` (números do roteiro, base 1)
- **Cena do roteiro (18/12):** `### [N] · [início|meio|fim] · [Capítulo] *[palavra]*` / `FALA: [texto]` / `TELA: [QUADRO NOVO|MESMO QUADRO] [elemento] em "[palavra da fala]" aparece [tipo] [rótulo]`
- **Cena do JSON (18/12):** `{ato, capitulo, quadro: "novo"|"mesmo", fala, elementos: [{id, boneco|icone|foto|rosto, onde, em, rotulo|legenda|texto_icone, reserva?}], setas: [{de, para, em, cor, curva|fluxo}], marcas: [{alvo, tipo: "x"|"circulo", em, cor}]}`
- **Bloco da matéria (cópia):** `materia-N.txt` = bloco da matéria da edição (secao, etiqueta, titulo, linha_fina, busca_foto, numeros, citacao, resumo, fontes e o corpo). Conferido na matéria 1 de 18/12 e nas matérias 1 e 4 de 22/12.
- **Dicionário de pilar (22/12):** `Direito` → Seus direitos; `Economia e Mercados` e `Coluna` → Seu bolso; `Brasil` → depende do tema (palavras como "emenda", "Orçamento" → Seu bolso; sem palavra, revisar).
- **Linha de pilar (21/12):** `[pilar] · [tema]`, com `pilar` vindo de `secao` (ver regras candidatas).

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `secao`, `etiqueta`, `titulo`, nº de `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos.
- Incluir no mesmo script quatro checagens de texto: (a) a palavra em `*asterisco*` da miniatura está no título da matéria; (b) o título do YouTube tem `:` ou `?`; (c) o `SHORT` aponta para cenas que existem no roteiro; (d) a numeração do `SHORT` é o índice do JSON + 1 (22/12 confirma na cena 1 das 2 notícias; falta conferir as outras cenas, como a cena 29 do `SHORT` da notícia 1, que deve ser a posição 28 do JSON). Tudo por string, sem IA.
- Incluir também (e): o dicionário de pilar com palavras-chave, porque a `secao` "Brasil" de 22/12 não basta.
- Serve para resolver o conflito de numeração (18/12 contra 21 e 22/12), para conferir a regra "pessoa na busca" (17/12, 18/12, 21/12 e 22/12) e a de número com `rotulo` (acumulado 10 de 14).
