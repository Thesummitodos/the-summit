# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-23 (dias estudados: 6, 16/12, 17/12, 18/12, 21/12, 22/12 e 23/12)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta; a ordem da capa segue o campo `ordem` (17/12), não o `hype` total. Os vídeos saem pelos 2 maiores `hype`: bateu em 18, 21, 22 e 23/12 (4 de 4). 23/12: n1 (56,5) e n5 (20) | critério de editoria e de "bolso" escrito em regra; pilar de `secao` "Brasil" (22 e 23/12: a mesma `secao` deu Seu bolso e Seus direitos); coluna fora da `lista.json` (21, 22 e 23/12) | escrever o dicionário de pilar com palavras-chave por tema (ver próxima ação) |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números. 23/12: 4 números em 6 de 6 (com a coluna); `resumo` com ` // ` em 6 de 6; "Para você" em 1 de 6. 22/12: 4 números em 5 de 5. `etiqueta` segue a `secao` em 4 de 6 (23/12: n5 Economia virou Seus direitos) | resumo de 2 parágrafos (o "Para você" caiu); escolha de manchete e de ângulo | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 23/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube, descrição, `TAGS`, `SHORT`, fontes. Cenas (FALA e TELA) ainda pedem IA. 23/12: título com `:` ou `?` em 2 de 2; descrição com todos os `fontes` em 1 de 2 | cenas (FALA e TELA), abertura, escolha da palavra destacada e fatos de origem (fora da edição em 23/12 nos 2 roteiros: 2016, 2019, 2021, Lei 14.790...); leis com números diferentes no mesmo roteiro (22/12: 14.197 e 15.402) | programar cabeçalho, título e descrição a partir da matéria; fatos de origem numa tabela por tema |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena completa (`ato`, `capitulo`, `quadro`, `elementos`, `setas`, `marcas`). A cena do JSON tem a numeração da FALA menos 1 (23/12: 8 pontos conferidos, todos batem). 23/12: `numero` com `rotulo` em 23 de 23 elementos | escolha de ícone e de metáfora; `em` (palavra da fala, presente em todos os elementos de 23/12); quando o `quadro` é `novo` (18/12: 1 a cada 2 cenas; 22/12: cerca de 25 de 58 cenas no roteiro 1). 23/12: o início de cada ato é marcado pela fala ("Até aqui, a história..." e "E ...?") | catalogar os ícones, bonecos e `rosto` usados de 16/12 a 23/12 e ver quais se repetem; fechar a numeração do `SHORT` (ver próxima ação) |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos. 23/12: a foto da miniatura NÃO é a `foto` da matéria (0 de 2; 22/12: 0 de 2). Pessoa da miniatura na `busca_foto`: 1 de 1 (Flávio) | pessoa na busca (21/12: a pessoa da miniatura veio da pesquisa e não estava na busca) e a escolha da melhor entre as candidatas | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `pilar` (21/12): "Seu bolso" ou "Seus direitos". Sai da `secao` (`Direito` → Seus direitos; `Economia e Mercados` e `Coluna` → Seu bolso). 22/12: `secao` "Brasil" (Emendas) virou "Seu bolso" pelo tema "Dinheiro público". 23/12: `secao` "Brasil" (PF) virou "Seus direitos", e `secao` "Economia e Mercados" (Pix) virou "Seus direitos". O tema decide, não a `secao`. Então o dicionário precisa de palavras-chave por tema.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `dia_coberto` (21/12): data do fato, que pode ser diferente da data da edição ("domingo, 20 de dezembro" numa edição de 21/12). 22/12: "segunda-feira, 21 de dezembro" na edição de 22/12. 23/12: "terça-feira, 22 de dezembro" na edição de 23/12.
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação. 22/12: a citação da matéria 4 é de "Casas Bahia, em comunicado" (sem pessoa).
- `pessoa_no_texto` (18/12): nomes que aparecem no corpo da matéria, mesmo sem citação (ex.: "Irajá", autor do projeto). Diferente de `pessoa_citada`.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex, TSE, Câmara Legislativa.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `capa_destaque` (21/12): o número que abre a capa (ex.: "4 a 0"; 23/12: "R$ 110 mil").
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON. 18/12: a numeração é a mesma nos dois (sem diferença), o que contradiz a hipótese de 17/12. 21/12: a numeração NÃO é a mesma: o `SHORT` usa o número do roteiro (1 a 55) e o JSON é uma lista que começa em 0 (cenas[0] = cena 1). 22/12 e 23/12: confirmam o 21/12 (8 pontos conferidos em 23/12). Conflito com 18/12 ainda aberto.
- `ato` (18/12): início, meio ou fim, por cena. 21, 22 e 23/12: 3 atos em todos os vídeos.
- `ato_marcador` (23/12): a frase que abre cada ato. Meio: "Até aqui, a história. Agora, o que aconteceu..." (2 de 2). Fim: pergunta "E ...?" (2 de 2).
- `capitulo` (18/12): título de bloco de cena, com uma palavra em `*asterisco*` (ex.: "Antes do *13º*").
- `quadro` (18/12): `novo` ou `mesmo`, conforme o assunto da fala muda ou não.
- `leis_citadas` (18/12): número e data de lei (ex.: "Lei 15.270", "Lei 4.090 de 13/07/1962"). Não está na edição; veio da pesquisa. 22/12: o roteiro 1 cita "Lei 14.197/2021" (fontes) e "LEI 15.402" (cena 21). 23/12: n1 cita Lei 14.790 e Lei 9.613; n5 cita a LGPD (13.709/2018). Precisa de tabela validada.
- `fato_historico` (18/12): datas e nomes de origem (1921, 1959, 1962, 2019; em 22/12: 1944, 1952, 1957, 2009; em 23/12: 2016, 2018, 2020, 2021, 2022, 2025) com `fonte`. Não está na edição; veio da pesquisa.
- `reserva` (18/12): ícone de backup da foto (ex.: "escola", "congresso", "documento"). 21/12: aparece em 3 de 3 fotos da notícia 2 e em nenhuma das ~9 fotos da notícia 3.
- `modelo` da miniatura (23/12): "veredito" ou "alerta" (2 vistos). `foto2` e `selo` são opcionais (vazios nos 2).
- `pergunta_insta` e `pergunta_leitor` (23/12): pergunta de engajamento, em 6 de 6 matérias. Entram no catálogo.
- `chamada_insta` (23/12): frase curta do Instagram, com número ou nome, em 6 de 6.

## Regras já confirmadas (vistas em 3 dias ou mais)
- SE o título do YouTube é diferente do título da matéria ENTÃO ele tem `:` (dois-pontos) ou é pergunta (16/12: 3 de 3; 17/12: 2 de 2; 18/12: 2 de 2; 21/12: 2 de 2; 22/12: 2 de 2; 23/12: 2 de 2; acumulado 13 de 13, em 6 dias).
- SE o vídeo sai para os 2 maiores `hype` da lista ENTÃO é esse critério, não a posição (18/12: itens 1 e 2, que eram os 2 maiores; 21/12: itens 2 e 3, com 36 e 38,5; 22/12: itens 4 (47) e 1 (46,5), e o 3 (36,5) não virou vídeo; 23/12: itens 1 (56,5) e 5 (20), e o 2 (11) e o 4 (8) não viraram). Bate em 4 dias. 17/12 não conferido.
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (acumulado 33 de 37; 23/12: 23 de 23 elementos `numero` com `rotulo`).
- SE o `SHORT` diz `cenas: a, b, c, d` ENTÃO o JSON traz `a-1, b-1, c-1, d-1` (21/12: 4 de 4; 22/12: confirmado na cena 1 das 2 notícias; 23/12: 8 de 8 pontos conferidos pelo conteúdo da FALA). Conflita com 18/12 (numeração igual em 4 de 4 cenas): rever o 18/12.
- SE o vídeo tem 3 atos ENTÃO o último capítulo é "*Resumindo*" (21/12: 2 de 2; 22/12: 2 de 2; 23/12: 2 de 2; 18/12 também tinha 3 atos).

## Regras candidatas
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela. Em dúvida: 16/12: 3 de 3; 17/12: 1 de 2; 18/12: 0 de 2; 21/12: 0 de 1 (a citação era "Corretor", sem nome). 22/12: sem caso decisivo. Reformular.
- SE a pessoa da miniatura não está no corpo da matéria ENTÃO ela veio da pesquisa do roteirista (21/12: Ricardo Nunes, 1 de 1). Acumulado: "pessoa no corpo" = 1 de 3. Hipótese, 2 dias.
- SE a `TELA` de uma cena cita um elemento ENTÃO ela diz em qual palavra da `FALA` ele aparece (18/12, 21/12, 22/12 e 23/12: o formato `em "palavra"` nas cenas que li). Só amostra.
- SE o vídeo tem cena 1 e um último ato ENTÃO o boneco "você" aparece no fim (22/12: 2 de 2; 21/12: 2 de 2; 23/12: 2 de 2). Na cena 1 não confirmou em 23/12 (0 de 2). Parcial.
- SE a descrição tem "Fontes:" ENTÃO lista os veículos de `fontes` (22/12: 1 de 2; 23/12: 1 de 2, n1 deixou de fora Regional Notícia e Câmara dos Deputados). Acumulado 2 de 4. Hipótese, 2 dias.
- SE a cena 1 começa com "Imagine que você" ENTÃO os roteiros usam esse início (22/12: 2 de 2; 23/12: 0 de 2). Acumulado 2 de 4. Enfraqueceu.
- SE a cena fala "Até aqui, a história. Agora, o que aconteceu..." ENTÃO começa o ato meio (23/12: 2 de 2). Hipótese, 1 dia.
- SE a cena começa com pergunta "E ...?" ENTÃO começa o ato fim (23/12: 2 de 2). Hipótese, 1 dia.
- SE a matéria trata de polícia, justiça, Pix ou dados pessoais ENTÃO a etiqueta é "Seus direitos"; SE trata de preço, ceia, BRB ou dinheiro público ENTÃO "Seu bolso" (23/12: 5 de 5 com essas palavras). Hipótese, 1 dia.

## Regras caídas
- ~~SE a palavra destacada da miniatura aparece no título da matéria ENTÃO ela é a palavra-chave dele~~ (18/12: 2 de 2; 21/12: 0 de 2; 22/12: 0 de 2; 23/12: 0 de 2, com "AMIGOS?" e "VAZOU?" fora dos títulos). Acumulado 2 de 8, zero nos últimos 3 dias. Caiu, como o próprio critério previa.
- ~~SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*`~~ (16/12: 3 de 3; 17/12: 2 de 2). Caída em 18/12: "*último*" é adjetivo e "*primeiro emprego*" é substantivo (0 de 2 para ação ou valor). Substituída pela regra "palavra do título" acima, que também caiu.
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2; 21/12: 0 de 6; 22/12: 0 de 5; 23/12: 1 de 6, só na n1). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12, 18/12 e 21/12 mostram que o critério não é posição; ver a regra dos 2 maiores `hype`).
- ~~SE o `hype` manda, a capa segue o `hype`~~ não se aplica: a capa segue `ordem` (ver Seleção).

## Perguntas para o Henrique ou o Matheus
- A coluna do Henrique Neves fica fora da `lista.json` pelo 3º dia (21, 22 e 23/12). É regra?
- `videosPorDia`: o `bot/video/config.json` diz 2 (conferido em 22 e 23/12, saíram 2 vídeos em 23/12), mas o `HISTORICO.md` diz 3 desde 15/12. Qual vale?

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]` (22/12 e 23/12: 4 de 4).
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `modelo: [veredito|alerta] | texto: [PARTE 1] / *[PALAVRA?]* | pessoa: [NOME ou vazio] | foto: [LOCAL OU OBJETO] | foto2: [opcional] | selo: [opcional]` (23/12: 2 de 2, com " / " no texto e "?" dentro do asterisco).
- **Título do YouTube:** dois modelos já apareceram, ambos com `:` ou `?`.
  - `[ASSUNTO]: [PERGUNTA]?` (22/12: 2 de 2; 23/12: 1 de 2).
  - `[PERGUNTA CURTA]? [FATO OU CONSEQUÊNCIA]` (23/12: 1 de 2, n5; 21/12: 2 de 2 com a forma "O que [ÓRGÃO OU FONTE] [VERBO]...").
- **Descrição do vídeo:** no formato real (22 e 23/12), parágrafos separados por linha em branco, com `Leia a matéria completa: <url>` e `Fontes: ...` no fim. O formato com ` // ` (antigo) não apareceu em 22 e 23/12.
  `[FATO EM 2 FRASES]` / linha em branco / `[ORIGEM, CONTEXTO OU OUTRO LADO]` / linha em branco / `[O QUE MUDA NO BOLSO OU NO DIREITO]` / `Leia a matéria completa: [URL]` / `Fontes: [VEÍCULOS]`.
- **Início do roteiro (22/12, 2 de 2):** `Imagine que você [SITUAÇÃO DO LEITOR]. [O QUE ACONTECE COM O VALOR OU O DIREITO].` (23/12: 0 de 2; cair se não voltar.)
- **Ponte histórica (22 e 23/12):** `Para entender [ASSUNTO], [a gente precisa | vale] voltar [TEMPO] no tempo.`
- **Início do ato meio (23/12, 2 de 2):** `Até aqui, a história. Agora, o que aconteceu [QUANDO]: [FATO].`
- **Início do ato fim (23/12, 2 de 2):** `E [O QUE ISSO TEM A VER COM VOCÊ OU O LEITOR]?`
- **Fecho do roteiro (22/12, 2 de 2):** `Resumindo: [FATO EM UMA FRASE]. [O QUE FALTA OU O QUE ESPERAR].` (23/12: o 2º parágrafo não disse o que falta, 0 de 2.)
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Cena de número com rótulo:** `{id, numero: "[VALOR]", onde, em: "[PALAVRA DA FALA]", rotulo: "[O QUE MEDE]"}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]` (números do roteiro, base 1)
- **Cena do roteiro (18/12):** `### [N] · [início|meio|fim] · [Capítulo] *[palavra]*` / `FALA: [texto]` / `TELA: [QUADRO NOVO|MESMO QUADRO] [elemento] em "[palavra da fala]" aparece [tipo] [rótulo]`
- **Cena do JSON (18/12):** `{ato, capitulo, quadro: "novo"|"mesmo", fala, elementos: [{id, boneco|icone|foto|rosto, onde, em, rotulo|legenda|texto_icone, reserva?}], setas: [{de, para, em, cor, curva|fluxo}], marcas: [{alvo, tipo: "x"|"circulo", em, cor}]}`
- **Bloco da matéria (cópia):** `materia-N.txt` = bloco da matéria da edição (secao, etiqueta, titulo, linha_fina, busca_foto, numeros, citacao, resumo, fontes e o corpo). Conferido na matéria 1 de 18/12, nas matérias 1 e 4 de 22/12 e nas matérias 1 e 5 de 23/12.
- **Dicionário de pilar (23/12):** palavras-chave por tema, não só a `secao`. Seus direitos: "Polícia Federal", "STF", "Justiça", "Pix", "dados", "golpe". Seu bolso: "preço", "ceia", "dinheiro público", "BRB", "imposto", "aluguel". Sem palavra, revisar.
- **Linha de pilar (21/12):** `[pilar] · [tema]`, com `pilar` vindo do dicionário acima.

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `secao`, `etiqueta`, `titulo`, nº de `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos.
- Incluir no mesmo script checagens de texto: (a) a palavra em `*asterisco*` da miniatura está no título da matéria; (b) o título do YouTube tem `:` ou `?`; (c) o `SHORT` aponta para cenas que existem no roteiro; (d) a numeração do `SHORT` é o índice do JSON + 1 (23/12 confirma em 8 pontos); (e) a descrição lista todos os `fontes` da matéria (23/12: n1 deixa 2 de fora); (f) a 1ª cena do meio e a 1ª do fim começam com os marcadores de ato (23/12: 2 de 2 nos dois casos). Tudo por string, sem IA.
- Incluir também (g): o dicionário de pilar com palavras-chave por tema, porque a `secao` não basta (22/12 e 23/12 mostram a `secao` apontando para o lado errado).
- Serve para resolver o conflito de numeração (18/12 contra 21, 22 e 23/12), para conferir a regra "pessoa na busca" e para medir a regra de título com `:` ou `?` com o script.
