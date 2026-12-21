# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-21 (dias estudados: 4, 16/12, 17/12, 18/12 e 21/12)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta; a ordem da capa segue o campo `ordem` (17/12), não o `hype` total. 18/12 e 21/12: os 2 vídeos foram os 2 maiores `hype` da lista (21/12: itens 3 e 2, não 1 e 2) | critério de editoria e de "bolso" escrito em regra; critério de quais itens viram vídeo (17/12: itens 1 e 4 sim, 2 e 3 não; 18/12: itens 1 e 2 sim, 3 a 5 não; 21/12: itens 2 e 3 sim, 1, 4 e 5 não). Coluna do Henrique Neves fica fora da `lista.json` (21/12) | perguntar ao Henrique ou ao Matheus o critério dos vídeos; ver o `hype` e o `video_gerado` de 17/12 para checar se a regra "2 maiores `hype`" bate também lá |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números, não o texto. 18/12: `materia-N.txt` é cópia do bloco da matéria na edição (conferido na 1). 21/12: 4 números em 6 de 6 matérias; 2 parágrafos em 6 de 6; pilar (etiqueta) pela `secao` em 6 de 6 | resumo de 2 parágrafos (o "Para você" não se repetiu em 17/12 nem em 21/12); escolha de manchete e de ângulo | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 17/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube, descrição, `TAGS`, `SHORT`, fontes. Cenas (FALA e TELA) ainda pedem IA | cenas (FALA e TELA), abertura em pergunta e a escolha da palavra destacada; 18/12: a pesquisa trouxe história e leis que não estão na edição; 21/12: a pesquisa trouxe a Agenda BC+, o Lift, o Plano Diretor de 2014 e o decreto 64.244 | programar o cabeçalho e a miniatura a partir do `resumo` e da `citacao`; criar uma tabela de fatos de origem por tema (ver variáveis) |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena completa (`ato`, `capitulo`, `quadro`, `elementos`, `setas`, `marcas`). A cena do JSON tem a mesma numeração da FALA do roteiro (18/12, conferido em 4 cenas) | escolha de ícone e de metáfora; `em` (palavra da fala); quando o `quadro` é `novo` (18/12: 1 a cada 2 cenas, em média). 21/12: a numeração do JSON começa em 0 e a do SHORT em 1 (conflito com 18/12); `reserva` aparece só na notícia 2 | catalogar os ícones, bonecos e `rosto` usados em 16/12, 17/12, 18/12 e 21/12 e ver quais se repetem; conferir a numeração (ver próxima ação) |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos; a foto da miniatura é a mesma foto do campo `foto` da matéria (18/12: 2 de 2; 21/12: 1 de 2). 21/12: o animador usa nomes de lugar específicos ("Edifício Esther", "Ponte Eusébio Matoso") | pessoa na busca (falhou em 17/12, matéria 1; falhou em 18/12, 2 de 2; 21/12: a pessoa da miniatura veio da pesquisa e não está na busca) e a escolha da melhor entre as candidatas | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `pilar` (21/12): "Seu bolso" ou "Seus direitos". Sai da `secao` (`Direito` → Seus direitos; `Economia e Mercados` e `Coluna` → Seu bolso). Sem IA: dicionário de 2 entradas.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `dia_coberto` (21/12): data do fato, que pode ser diferente da data da edição ("domingo, 20 de dezembro" numa edição de 21/12).
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação.
- `pessoa_no_texto` (18/12): nomes que aparecem no corpo da matéria, mesmo sem citação (ex.: "Irajá", autor do projeto). Diferente de `pessoa_citada`.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `capa_destaque` (21/12): o número que abre a capa (ex.: "4 a 0").
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON. 18/12: a numeração é a mesma nos dois (sem diferença), o que contradiz a hipótese de 17/12. **21/12: a numeração NÃO é a mesma: o `SHORT` usa o número do roteiro (1 a 55) e o JSON é uma lista que começa em 0 (cenas[0] = cena 1). Conflito a resolver.**
- `ato` (18/12): início, meio ou fim, por cena. Vídeo 1: início (cena 1), meio (23), fim (47). Confirmado de novo em 21/12 (3 atos nos 2 vídeos).
- `capitulo` (18/12): título de bloco de cena, com uma palavra em `*asterisco*` (ex.: "Antes do *13º*").
- `quadro` (18/12): `novo` ou `mesmo`, conforme o assunto da fala muda ou não.
- `leis_citadas` (18/12): número e data de lei (ex.: "Lei 15.270", "Lei 4.090 de 13/07/1962"). Não está na edição; veio da pesquisa.
- `fato_historico` (18/12): datas e nomes de origem (1921, 1959, 1962, 2019) com `fonte`. Não está na edição; veio da pesquisa.
- `reserva` (18/12): ícone de backup da foto (ex.: "escola", "congresso", "documento"). 21/12: aparece em 3 de 3 fotos da notícia 2 e em nenhuma das ~9 fotos da notícia 3.

## Regras já confirmadas (vistas em 3 dias ou mais)
- SE o título do YouTube é diferente do título da matéria ENTÃO ele tem `:` (dois-pontos) ou é pergunta (16/12: 3 de 3; 17/12: 2 de 2; 18/12: 2 de 2; 21/12: 2 de 2; acumulado 9 de 9, em 4 dias).

## Regras candidatas
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela. ESTÁ EM DÚVIDA: 16/12: 3 de 3; 17/12: 1 de 2; 18/12: 0 de 2 (a pessoa da miniatura não é a da citação, e não está na `busca_foto`); 21/12: 0 de 1 (a citação era "Corretor", sem nome). Reformular (ver abaixo).
- SE a pessoa da miniatura não está no corpo da matéria ENTÃO ela veio da pesquisa do roteirista (21/12: Ricardo Nunes, 1 de 1). Acumulado com a regra anterior: "pessoa no corpo" = 1 de 3 (18/12: 1 de 2; 21/12: 0 de 1). Hipótese, 2 dias.
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (16/12: noticia-1; 17/12: `rotulo` nas cenas de `rosto`, não conferi todas as de número; 18/12: não conferi; 21/12: 7 de 11 cenas de número com `rotulo`, então não se confirma como está).
- SE a palavra destacada da miniatura aparece no título da matéria ENTÃO ela é a palavra-chave dele (18/12: 2 de 2; 21/12: 0 de 2, "travar" e "popular" não estão no título). Acumulado: 2 de 4. Em dúvida.
- SE a ordem da capa é por `ordem` do `hypeInfo` ENTÃO a matéria de maior `hype` nem sempre vem primeiro (17/12: a matéria de `hype` 55 é a última). Hipótese, 1 dia. (18/12 e 21/12: não confirma nem nega. A capa e a lista vêm na mesma ordem.)
- SE o vídeo sai para os 2 maiores `hype` da lista ENTÃO é esse critério que decide, não a posição (18/12: itens 1 e 2, que eram os 2 maiores; 21/12: itens 2 e 3, com 36 e 38,5, e não os itens 1 e 2). Hipótese: 2 dias batem. 17/12 não conferido.
- SE a `TELA` de uma cena cita um elemento ENTÃO ela diz em qual palavra da `FALA` ele aparece (18/12: visto em todas as cenas que li, no formato `em "palavra"`; 21/12: o mesmo formato nas cenas que li de ambos os vídeos). Só amostra; não contei todas as cenas.
- SE a etiqueta é "Seu bolso" ENTÃO a cena 1 e a última parte têm o boneco "você" (21/12: 2 de 2). Hipótese, 1 dia.
- SE o vídeo tem 3 atos ENTÃO o último capítulo é "*Resumindo*" (21/12: 2 de 2; 18/12 também tinha 3 atos). Hipótese, 2 dias.
- SE a `secao` é "Direito" ENTÃO a etiqueta é "Seus direitos ·", e SE é "Economia e Mercados" ENTÃO "Seu bolso ·" (21/12: 6 de 6). Hipótese, 1 dia. Na prática, é o dicionário do `pilar`.
- SE o SHORT diz `cenas: a, b, c, d` ENTÃO o JSON traz `a-1, b-1, c-1, d-1` (21/12: 4 de 4 cenas de `noticia-3`, conferidas pelo texto da FALA). Conflita com 18/12 (numeração igual em 4 de 4 cenas). Reabre a hipótese de 17/12; resolver antes de usar.

## Regras caídas
- ~~SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*`~~ (16/12: 3 de 3; 17/12: 2 de 2). Caída em 18/12: "*último*" é adjetivo e "*primeiro emprego*" é substantivo (0 de 2 para ação ou valor). Substituída pela regra "palavra do título" acima.
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2; 21/12: 0 de 6). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12 mostra vídeos para os itens 1 e 4 e nenhum para 2 e 3; 18/12: vídeos para 1 e 2, com 5 itens na lista; 21/12: vídeos para 2 e 3, com 5 itens). O critério não é posição. Pergunta aberta.

## Perguntas para o Henrique ou o Matheus
- Qual critério escolhe os itens que viram vídeo (17/12: 1 e 4 sim; 2 e 3 não; 18/12: 1 e 2 sim, 3 a 5 não; 21/12: 2 e 3 sim, 1, 4 e 5 não)?
- Por que a coluna do Henrique Neves fica fora da `lista.json` (é sempre assim?)
- O `videosPorDia` do `config.json` é 2 ou 3? (O `HISTORICO.md` diz 3 desde 15/12, mas hoje saíram 2 de 5 itens. Não conferi o `config.json`.)

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]`
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `texto: [FRASE CURTA COM *PALAVRA*] | apoio: [LINHA FINA RESUMIDA] | pessoa: [NOME] | foto: [LOCAL OU OBJETO]`
- **Título do YouTube (21/12):** `[PERGUNTA CURTA]? O que [ÓRGÃO OU FONTE] [VERBO] [LUGAR OU TEMA]` (2 de 2). Antes: `[ASSUNTO]: [PERGUNTA OU CONSEQUÊNCIA]?`. Os dois valem, desde que tenham "?" ou ":".
- **Descrição do vídeo:** `[FATO EM 2 FRASES] // O vídeo volta a [ORIGEM]: [3 FATOS]. // [O QUE DECIDIU] // [EFEITO NO BOLSO OU NO DIREITO].`
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Cena de número com rótulo (21/12):** `{id, numero: "[VALOR]", onde, em: "[PALAVRA DA FALA]", rotulo: "[O QUE MEDE]"}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]` (números do roteiro, base 1)
- **Cena do roteiro (18/12):** `### [N] · [início|meio|fim] · [Capítulo] *[palavra]*` / `FALA: [texto]` / `TELA: [QUADRO NOVO|MESMO QUADRO] [elemento] em "[palavra da fala]" aparece [tipo] [rótulo]`
- **Cena do JSON (18/12):** `{ato, capitulo, quadro: "novo"|"mesmo", fala, elementos: [{id, boneco|icone|foto|rosto, onde, em, rotulo|legenda|texto_icone, reserva?}], setas: [{de, para, em, cor, curva|fluxo}], marcas: [{alvo, tipo: "x"|"circulo", em, cor}]}`
- **Bloco da matéria (cópia):** `materia-N.txt` = bloco da matéria da edição (secao, etiqueta, titulo, linha_fina, busca_foto, numeros, citacao, resumo, fontes e o corpo). Conferido na matéria 1 de 18/12.
- **Linha de pilar (21/12):** `[pilar] · [tema]`, com `pilar` vindo de `secao` (ver regras candidatas).

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `secao`, `etiqueta`, `titulo`, nº de `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos.
- Incluir no mesmo script quatro checagens de texto: (a) a palavra em `*asterisco*` da miniatura está no título da matéria; (b) o título do YouTube tem `:` ou `?`; (c) o `SHORT` aponta para cenas que existem no roteiro; (d) a numeração do `SHORT` é o índice do JSON + 1 (testar nos 2 vídeos de 21/12 antes de assumir). Tudo por string, sem IA.
- Serve para resolver o conflito de numeração (18/12 contra 21/12) e para conferir a regra "pessoa na busca" (17/12, 18/12 e 21/12) e a de número com `rotulo` (21/12: 7 de 11).
