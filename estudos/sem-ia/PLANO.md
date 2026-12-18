# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-18 (dias estudados: 3, 16/12, 17/12 e 18/12)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta; a ordem da capa segue o campo `ordem` (17/12), não o `hype` total. 18/12: os 2 vídeos foram os 2 maiores `hype` da lista (65.5 e 61) | critério de editoria e de "bolso" escrito em regra; critério de quais itens viram vídeo (17/12: itens 1 e 4 sim, 2 e 3 não; 18/12: itens 1 e 2 sim, 3 a 5 não, e os 2 maiores `hype` foram escolhidos) | perguntar ao Henrique ou ao Matheus o critério dos vídeos; ver o `hype` e o `video_gerado` de 17/12 para checar se a regra "2 maiores `hype`" bate também lá |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números, não o texto. 18/12: `materia-N.txt` é cópia do bloco da matéria na edição (conferido na 1) | resumo de 2 parágrafos (o "Para você" não se repetiu em 17/12); escolha de manchete e de ângulo | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 17/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube, descrição, `TAGS`, `SHORT`, fontes. Cenas (FALA e TELA) ainda pedem IA | cenas (FALA e TELA), abertura em pergunta e a escolha da palavra destacada; 18/12: a pesquisa trouxe história e leis que não estão na edição (1962, Lei 15.270, Lei 4.090) | programar o cabeçalho e a miniatura a partir do `resumo` e da `citacao`; criar uma tabela de fatos de origem por tema (ver variáveis) |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena completa (`ato`, `capitulo`, `quadro`, `elementos`, `setas`, `marcas`). A cena do JSON tem a mesma numeração da FALA do roteiro (18/12, conferido em 4 cenas) | escolha de ícone e de metáfora; `em` (palavra da fala); quando o `quadro` é `novo` (18/12: 1 a cada 2 cenas, em média) | catalogar os ícones, bonecos e `rosto` usados em 16/12, 17/12 e 18/12 e ver quais se repetem |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos; a foto da miniatura é a mesma foto do campo `foto` da matéria (18/12: 2 de 2) | pessoa na busca (falhou em 17/12, matéria 1; falhou também em 18/12, 2 de 2: a `busca_foto` não tem o nome da pessoa da miniatura) e a escolha da melhor entre as candidatas | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação.
- `pessoa_no_texto` (18/12): nomes que aparecem no corpo da matéria, mesmo sem citação (ex.: "Irajá", autor do projeto). Diferente de `pessoa_citada`.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON. 18/12: a numeração é a mesma nos dois (sem diferença), o que contradiz a hipótese de 17/12.
- `ato` (18/12): início, meio ou fim, por cena. Vídeo 1: início (cena 1), meio (23), fim (47).
- `capitulo` (18/12): título de bloco de cena, com uma palavra em `*asterisco*` (ex.: "Antes do *13º*").
- `quadro` (18/12): `novo` ou `mesmo`, conforme o assunto da fala muda ou não.
- `leis_citadas` (18/12): número e data de lei (ex.: "Lei 15.270", "Lei 4.090 de 13/07/1962"). Não está na edição; veio da pesquisa.
- `fato_historico` (18/12): datas e nomes de origem (1921, 1959, 1962, 2019) com `fonte`. Não está na edição; veio da pesquisa.
- `reserva` (18/12): ícone de backup da foto (ex.: "escola", "congresso", "documento").

## Regras já confirmadas (vistas em 3 dias ou mais)
- SE o título do YouTube é diferente do título da matéria ENTÃO ele tem `:` (dois-pontos) ou é pergunta (16/12: 3 de 3; 17/12: 2 de 2; 18/12: 2 de 2; acumulado 7 de 7, em 3 dias).

## Regras candidatas
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela. ESTÁ EM DÚVIDA: 16/12: 3 de 3; 17/12: 1 de 2; 18/12: 0 de 2 (a pessoa da miniatura não é a da citação, e não está na `busca_foto`). Reformular (ver abaixo).
- SE a pessoa da miniatura é nomeada no corpo da matéria ENTÃO ela é a `miniatura.pessoa` (18/12: 1 de 2; Irajá sim, João Goulart não estava na matéria, veio da pesquisa). Hipótese, 1 dia.
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (16/12: noticia-1; 17/12: `rotulo` nas cenas de `rosto`, não conferi todas as de número; 18/12: não conferi).
- SE a palavra destacada da miniatura aparece no título da matéria ENTÃO ela é a palavra-chave dele (18/12: "último" e "primeiro emprego", 2 de 2). Hipótese, 1 dia.
- SE a ordem da capa é por `ordem` do `hypeInfo` ENTÃO a matéria de maior `hype` nem sempre vem primeiro (17/12: a matéria de `hype` 55 é a última). Hipótese, 1 dia. (18/12: não confirma nem nega. A capa e a lista vêm na mesma ordem, e o `hype` também cai do 1 ao 5, então a amostra não separa os dois critérios.)
- SE o vídeo sai para os 2 maiores `hype` da lista ENTÃO os itens 1 e 2 viram vídeo (18/12: 2 de 2). Hipótese: 17/12 bate com a posição, não com o `hype`. Conferir `lista.json` de 17/12.
- SE a `TELA` de uma cena cita um elemento ENTÃO ela diz em qual palavra da `FALA` ele aparece (18/12: visto em todas as cenas que li, no formato `em "palavra"`). Só amostra; não contei todas as cenas.

## Regras caídas
- ~~SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*`~~ (16/12: 3 de 3; 17/12: 2 de 2). Caída em 18/12: "*último*" é adjetivo e "*primeiro emprego*" é substantivo (0 de 2 para ação ou valor). Substituída pela regra "palavra do título" acima.
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12 mostra vídeos para os itens 1 e 4 e nenhum para 2 e 3; 18/12: vídeos para 1 e 2, com 5 itens na lista). O critério não é posição. Pergunta aberta.
- ~~SE o `SHORT` diz `cenas: a, b, c, d` ENTÃO o JSON traz os mesmos números menos 1~~ (17/12 dizia isso com 2 de 2; 18/12 mostrou numeração igual em 4 de 4 cenas do vídeo 1). Hipótese caída até conferir de novo.

## Perguntas para o Henrique ou o Matheus
- Qual critério escolhe os itens que viram vídeo (17/12: 1 e 4 sim; 2 e 3 não; 18/12: 1 e 2 sim, 3 a 5 não)?
- O `videosPorDia` do `config.json` é 2 ou 3? (O `HISTORICO.md` diz 3 desde 15/12, mas hoje saíram 2 de 5 itens. Não conferi o `config.json`.)

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]`
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `texto: [FRASE CURTA COM *PALAVRA*] | apoio: [LINHA FINA RESUMIDA] | pessoa: [NOME] | foto: [LOCAL OU OBJETO]`
- **Título do YouTube:** `[ASSUNTO]: [PERGUNTA OU CONSEQUÊNCIA]?`
- **Descrição do vídeo:** `[FATO EM 2 FRASES] // O vídeo volta a [ORIGEM]: [3 FATOS]. // [O QUE DECIDIU] // [EFEITO NO BOLSO OU NO DIREITO].`
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]`
- **Cena do roteiro (18/12):** `### [N] · [início|meio|fim] · [Capítulo] *[palavra]*` / `FALA: [texto]` / `TELA: [QUADRO NOVO|MESMO QUADRO] [elemento] em "[palavra da fala]" aparece [tipo] [rótulo]`
- **Cena do JSON (18/12):** `{ato, capitulo, quadro: "novo"|"mesmo", fala, elementos: [{id, boneco|icone|foto|rosto, onde, em, rotulo|legenda|texto_icone, reserva?}], setas: [{de, para, em, cor, curva|fluxo}], marcas: [{alvo, tipo: "x"|"circulo", em, cor}]}`
- **Bloco da matéria (cópia):** `materia-N.txt` = bloco da matéria da edição (secao, etiqueta, titulo, linha_fina, busca_foto, numeros, citacao, resumo, fontes e o corpo). Conferido na matéria 1 de 18/12.

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `etiqueta`, `titulo`, `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos. Serve para conferir a regra "pessoa na busca" (casos de 17/12, matéria 1, e 18/12, 2 de 2) e a de número com `rotulo`.
- Incluir no mesmo script três checagens de texto: (a) a palavra em `*asterisco*` da miniatura está no título da matéria; (b) o título do YouTube tem `:` ou `?`; (c) o `SHORT` aponta para cenas que existem no roteiro. Tudo por string, sem IA.
