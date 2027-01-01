# Plano: o fluxo do The Summit sem IA

Atualizado em: 2027-01-01 (dias estudados: 14, ou seja, 11, 16/12, 17/12, 18/12, 21/12, 22/12, 23/12, 24/12, 25/12, 28/12, 29/12, 30/12, 31/12 e 01/01)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: `hype` = soma de bônus (rio, serviço, exclusiva, bolso, ordem); veículos entram na soma de forma inversa (`exclusiva` = (6 − veículos) / 2, lido em `hype.mjs` em 28/12; 25/12: n2 com 77 veículos ficou em 2º porque a exclusiva dele é 0); a ordem da capa segue o campo `ordem` (17/12), não o `hype` total. Os vídeos saem pelos 2 maiores `hype`: bateu em 18, 21, 22, 23 e 24/12 (5 de 5). 24/12: empate em 1,5 entre n1 e n3 (o n3 saiu; desempate não escrito) | critério de editoria e de "bolso" escrito em regra; pilar de `secao` "Brasil" e "Rio de Janeiro" (24/12: Rio virou Seus direitos sem regra); desempate do `hype`; coluna fora da `lista.json` (21 a 25/12); tabela de bônus do `hype` (achada em `hype.mjs` em 28/12; a soma bate em 9 de 9; o HISTORICO descreve a fórmula de forma incompleta) | escrever o dicionário de pilar com palavras-chave por tema e a tabela de bônus do `hype` (ver próxima ação) |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números. 24/12: 4 números em 5 de 5 (a coluna conta); `resumo` com ` // ` em 5 de 5; "Para você" em 0 de 5. `etiqueta` segue a `secao` em 4 de 5 (24/12: a matéria de Rio virou Seus direitos) | resumo de 2 parágrafos (o "Para você" caiu); escolha de manchete e de ângulo; chamadas de capa sem campo fixo (24/12: "Direito", "Rio", "Seu bolso") | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 23/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube, descrição, `TAGS`, `SHORT`, fontes. Cenas (FALA e TELA) ainda pedem IA. 24/12: título com `:` ou `?` em 2 de 2 (acumulado 15 de 15); descrição com todos os `fontes` em 0 de 2 (25/12: 1 de 2; acumulado 3 de 8); linha em branco entre parágrafos em 1 de 2 | cenas (FALA e TELA), abertura, escolha da palavra destacada e fatos de origem (fora da edição também em 24/12: 1808, 1937, 1965, 1969, PIS 1970, EC 135...); leis com números diferentes no mesmo roteiro (22/12: 14.197 e 15.402) | programar cabeçalho, título e descrição a partir da matéria; fatos de origem numa tabela por tema |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena completa (`ato`, `capitulo`, `cenario`, `elementos`, `setas`, `marcas`). SHORT = índice do JSON + 1 em 8 pontos conferidos (24/12). 24/12: `numero` com `rotulo` em 21 de 24 (faltam "50 anos", "R$ 263,3 mi" e "30 dias"); `reserva` em 21 de 24 fotos em 24/12 e 38 de 38 em 25/12 (21/12 dizia o contrário) | escolha de ícone e de metáfora; `em` (presente em todos os elementos lidos em 24/12); campo `quadro` ausente nos 2 JSON de 24/12 (0 de 2); quando o `quadro` é `novo` (18/12: 1 a cada 2 cenas; 22/12: cerca de 25 de 58 cenas no roteiro 1) | catalogar os ícones, bonecos e `rosto` usados de 16/12 a 24/12 e ver quais se repetem; conferir o SHORT pelo script (ver próxima ação) |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos. 24/12: a foto da miniatura NÃO é a `foto` da matéria (0 de 2; acumulado 0 de 6; 25/12: 0 de 2, acumulado 0 de 8). Busca em inglês em 5 de 12 fotos do n3 e em 0 do n2 (24/12); em 6 de 25 do n1 e 0 de 13 do n2 (25/12) | pessoa na busca (21/12: a pessoa da miniatura veio da pesquisa e não estava na busca); escolha da melhor entre as candidatas; língua da busca (ver `idioma_busca`) | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `pilar` (21/12): "Seu bolso" ou "Seus direitos". Sai da `secao` (`Direito` → Seus direitos; `Economia e Mercados` e `Coluna` → Seu bolso). 22/12: `secao` "Brasil" (Emendas) virou "Seu bolso" pelo tema "Dinheiro público". 23/12: `secao` "Brasil" (PF) virou "Seus direitos", e `secao` "Economia e Mercados" (Pix) virou "Seus direitos". 24/12: `secao` "Rio de Janeiro" (UFRJ) virou "Seus direitos" sem palavra do dicionário. O tema decide, não a `secao`. Então o dicionário precisa de palavras-chave por tema.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `dia_coberto` (21/12): data do fato, que pode ser diferente da data da edição ("domingo, 20 de dezembro" numa edição de 21/12). 22/12: "segunda-feira, 21 de dezembro" na edição de 22/12. 23/12: "terça-feira, 22 de dezembro" na edição de 23/12. 24/12: "quarta-feira, 23 de dezembro".
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação. 22/12: a citação da matéria 4 é de "Casas Bahia, em comunicado" (sem pessoa).
- `pessoa_no_texto` (18/12): nomes que aparecem no corpo da matéria, mesmo sem citação (ex.: "Irajá", autor do projeto). Diferente de `pessoa_citada`.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex, TSE, Câmara Legislativa.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção. 24/12: "falta a sanção do presidente Lula" (roteiro 3).
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `idioma_busca` (24/12): a busca de foto e a `foto` da cena mudam de língua entre roteiros (n3: 5 de 12 em inglês; n2: 0 de 12 puras). Campo novo, a conferir.
- `capa_destaque` (21/12): o número que abre a capa (ex.: "4 a 0"; 23/12: "R$ 110 mil").
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa. 24/12: `hype` empatado (1,5) entre dois itens; desempate não aparece nos arquivos.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `bolso`, `ordem`, `veiculos`, `rio` (30/12, hipótese de 1 dia; ver `estudos/sem-ia/2026-12-30.md`): `bolso` = 1 só nos pilares "Seu bolso" (4 de 4); `ordem` = (4 − posição na lista) / 2 (4 de 4); `veiculos` = google + 2 × radar (31/12: 4 de 4; `hype.mjs` linha 125); `rio` = 3 quando a etiqueta tem "Rio" (31/12: n1; em 30/12 a etiqueta não tinha, então 0), 4 se o texto cita lugar do Rio e o título bate no fato (linha 123). A hipótese "google + radar + 1" de 30/12 estava errada: o +1 é do `bolso`.
- `prazo` (30/12): tempo ou data limite do fato ("4 horas, contadas da intimação"). Hoje está no texto.
- `local` (30/12): bairros e cidades citados. Sem IA viria de um dicionário de bairros.
- `numeros_fora_da_edicao` (01/01): números que a pesquisa do roteirista trouxe e que não estão na edição. n1 tem mais de 10; n2 tem mais de 10. Hoje não há como saber sem ler o roteiro.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON. 18/12: a numeração é a mesma nos dois (sem diferença), o que contradiz a hipótese de 17/12. 21/12: a numeração NÃO é a mesma: o `SHORT` usa o número do roteiro (1 a 55) e o JSON é uma lista que começa em 0 (cenas[0] = cena 1). 22/12, 23/12 e 24/12: confirmam o 21/12 (8 pontos conferidos em 24/12). Conflito com 18/12 ainda aberto.
- `ato` (18/12): início, meio ou fim, por cena. 21, 22, 23 e 24/12: 3 atos em todos os vídeos.
- `ato_marcador` (23/12): a frase que abre cada ato. Meio: "Até aqui, a história. Agora, o que aconteceu..." (4 de 4 em 23 e 24/12). Fim: pergunta "E ...?" (2 de 2 em 23/12; 0 de 2 em 24/12).
- `capitulo` (18/12): título de bloco de cena, com uma palavra em `*asterisco*` (ex.: "Antes do *13º*").
- `quadro` (18/12): `novo` ou `mesmo`, conforme o assunto da fala muda ou não. 24/12: ausente nos 2 JSON.
- `leis_citadas` (18/12): número e data de lei (ex.: "Lei 15.270", "Lei 4.090 de 13/07/1962"). Não está na edição; veio da pesquisa. 22/12: o roteiro 1 cita "Lei 14.197/2021" (fontes) e "LEI 15.402" (cena 21). 23/12: n1 cita Lei 14.790 e Lei 9.613; n5 cita a LGPD (13.709/2018). Precisa de tabela validada.
- `fato_historico` (18/12): datas e nomes de origem (1921, 1959, 1962, 2019; em 22/12: 1944, 1952, 1957, 2009; em 23/12: 2016, 2018, 2020, 2021, 2022, 2025; em 24/12: 1808, 1920, 1937, 1965, 1968, 1969, 1972-73, 1978, 1970, 1990) com `fonte`. Não está na edição; veio da pesquisa.
- `reserva` (18/12): ícone de backup da foto (ex.: "escola", "congresso", "documento"). 21/12: aparece em 3 de 3 fotos da notícia 2 e em nenhuma das ~9 fotos da notícia 3. 24/12: aparece em 9 de 12 fotos do n2 e em 12 de 12 do n3. A regra mudou ou depende da edição: não programar só com 21/12.
- `modelo` da miniatura (23/12): "veredito" ou "alerta" (2 vistos). 24/12: "alerta" e "absurdo" (modelo novo). `foto2` é opcional. `selo`: vazio em 23/12 (2 de 2); preenchido em 24/12 (1 de 2, "NA SAÚDE?").
- `pergunta_insta` e `pergunta_leitor` (23/12): pergunta de engajamento, em 6 de 6 matérias. Entram no catálogo. 24/12: em 5 de 5 (a coluna conta).
- `chamada_insta` (23/12): frase curta do Instagram, com número ou nome, em 6 de 6.

- `url_materia` (25/12): o link de "Leia a matéria completa" é sempre a home (2 de 2). O site já grava cada matéria em `content/materias/AAAA-MM-DD-slug.md`, então o programa pode montar o link.
- `onde` (25/12): grade de 9 posições (esq, centro, dir, mais alto, meio e baixo, combinadas).
- `cenario` (25/12): 8 valores vistos (sala, rua, planta, campo, escritorio, congresso, hospital, tribunal).
- `capa_destaque` (25/12): igual ao `numeros[0]` da matéria 1 (39.737). Hipótese, 1 dia.
- `quadro` (25/12): ausente nos 2 JSON (0 de 2). Com 24/12, são 0 de 4 em 2 dias.
- `urgente` (28/12): "sim" no Méier (bombeiros) e "não" na CDD (adolescente). Ausente nas outras 4 matérias.
- `nomes_fora_da_edicao` (28/12): Daniel dos Santos, Jorge Luiz dos Santos Gama, Luís André Bruzzi Ribeiro, Lucas Nunes. A edição diz só "um adolescente", "um juiz" e "a Defensoria". Hoje vem da pesquisa do roteirista.
- `reserva` (28/12): em 14 de 18 fotos. Deixou de ser 100% (25/12: 38 de 38). 29/12: 11 de 19. 31/12: n1 3 de 11 (cenas 1 a 26), n4 8 de 8 (cenas 1 a 32).
- `subetiqueta` (29/12): a parte depois do "·" da `etiqueta`. A chamada de capa usa (3 de 4).
- `pessoa_publica` (29/12): sim se tem cargo público. Decide `rosto` ou `boneco`.
- `numero_com_unidade` (29/12): se a unidade está dentro do campo `numero`. Explica o `rotulo` que faltou.
- `urgente` (29/12): ausente nas 5 matérias da edição (existia em 28/12). Não é estável.
- `nomes_fora_da_edicao` (29/12): Fernanda Oliveira (moradora), Alexandre Padilha (ministro), Nelsinho Trad (relator).

## Regras já confirmadas (vistas em 3 dias ou mais)
- SE o título do YouTube é diferente do título da matéria ENTÃO ele tem `:` (dois-pontos) ou é pergunta (16/12: 3 de 3; 17/12: 2 de 2; 18/12: 2 de 2; 21/12: 2 de 2; 22/12: 2 de 2; 23/12: 2 de 2; 24/12: 2 de 2; 25/12: 2 de 2; acumulado 23 de 23, em 11 dias, até 30/12; 31/12: 2 de 2, acumulado 25 de 25; 01/01: 2 de 2, acumulado 27 de 27).
- SE o vídeo sai para os 2 maiores `hype` ENTÃO é esse critério, não a posição (18/12: itens 1 e 2; 21/12: itens 2 e 3, com 36 e 38,5; 22/12: itens 4 (47) e 1 (46,5); 23/12: itens 1 (56,5) e 5 (20); 24/12: itens 2 (2) e 3 (1,5, empatado com o 1). Bate em 6 de 6 dias, com um empate em 24/12 cujo desempate não está escrito; 25/12: itens 1 (6,5) e 2 (3); 29/12: itens 1 (5,5) e 2 (3, empatado com o item 5, que ficou fora: saiu o 2, com ordem 1 contra 0, critério não escrito)). 30/12: itens 1 (3,5) e 2 (2), com a coluna fora da lista; 31/12: itens 1 (5) e 4 (4), com os itens 2 (3) e 3 (1,5) fora. 01/01: itens 1 (6) e 2 (1,5, empatado com o 3; saiu o 2, com ordem 1 contra 0,5); 17/12 não conferido.
- SE a cena fala "Até aqui, a história. Agora, ..." ENTÃO começa o ato meio (23, 24, 25 e 28/12: 8 de 8 em 4 dias; 29/12: 2 de 2; 30/12: 2 de 2; 31/12: 2 de 2, total 14 de 14 em 7 dias; 01/01: 2 de 2, total 16 de 16; confirmada em 25/12).
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (acumulado 33 de 37 até 22/12; 23/12: 23 de 23; 24/12: 21 de 24, faltam 3 no n2; 31/12: 12 de 14, faltam 2 no n1). Continua quase sempre, não é 100%.
- SE o `SHORT` diz `cenas: a, b, c, d` ENTÃO o JSON traz `a-1, b-1, c-1, d-1` (21/12: 4 de 4; 22/12: confirmado na cena 1 das 2 notícias; 23/12: 8 de 8 pontos conferidos pelo conteúdo da FALA; 24/12: 8 de 8; 25/12: 8 de 8; 29/12: 6 de 6 pontos conferidos; 30/12: 7 de 7; 31/12: 8 de 8, pelo `short.cenas`; 01/01: 7 de 7, pelo `short.cenas` dos dois JSON). Conflita com 18/12 (numeração igual em 4 de 4 cenas): rever o 18/12.
- SE o vídeo tem 3 atos ENTÃO o último capítulo é "*Resumindo*" (21/12 a 25/12, 28/12 e 29/12: 14 de 14 vídeos; 30/12 e 31/12: 4 de 4; 01/01: 2 de 2; 18/12 também tinha 3 atos).
- SE a FALA de uma cena tem um elemento ENTÃO a TELA diz em qual palavra da FALA ele aparece, no formato `em "palavra"` (18/12, 21/12, 22/12, 23/12 e 24/12: cinco dias, roteiros lidos).
- SE a matéria tem foto ENTÃO a foto da miniatura NÃO é a foto da matéria (22/12, 23/12 e 24/12: 0 de 6 iguais; 29/12: 0 de 2; 31/12: 0 de 2).
- SE a matéria é a 1ª da capa e tem `numeros` ENTÃO `capa_destaque` = `numeros[0]` (25/12, 28/12 e 29/12: 3 de 3, em 3 dias). Movida de candidata em 29/12. **30/12: quebrou** (capa "9 mil"; `numeros[0]` "4 horas"; acumulado 3 de 4). Ver a hipótese da linha fina nas candidatas. **31/12: voltou** (capa "73 bairros" = `numeros[0]` "73"; acumulado 4 de 5). **01/01: igual** (capa "42%" = `numeros[0]` "42%"; acumulado 5 de 6).
- SE a soma de `rio` + `serviço` + `exclusiva` + `bolso` + `ordem` do `hypeInfo` ENTÃO é o `hype` (25/12: 4 de 4; 28/12: 5 de 5; 29/12: 5 de 5; 18 de 18 em 4 dias; 30/12: 4 de 4; 31/12: 4 de 4, total 22 de 22; 01/01: 4 de 4, total 26 de 26). Fórmula em `bot/video/hype.mjs`.

## Regras candidatas
- SE a linha fina tem número ENTÃO a cena de número do SHORT usa um deles (30/12: n2 "263,3" = cena 32; n1 tem "quatro horas" e "9 mil" na linha fina e o SHORT pegou "9 mil"). Critério de desempate não escrito. Hipótese, 2 casos.
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela. Em dúvida: 16/12: 3 de 3; 17/12: 1 de 2; 18/12: 0 de 2; 21/12: 0 de 1 (a citação era "Corretor", sem nome). 22/12: sem caso decisivo. 30/12: 0 de 1 (Rodrigo Brandão, diretor, na citação; `pessoa` vazio). 01/01: 1 de 2 (n2 Fachin preenchido; n1 Higino Viegas, com cargo na citação, vazio). Reformular.
- SE a pessoa da miniatura não está no corpo da matéria ENTÃO ela veio da pesquisa do roteirista (21/12: Ricardo Nunes, 1 de 1). Acumulado: "pessoa no corpo" = 1 de 3. Hipótese, 2 dias.
- SE a cena fala "Até aqui, a história. Agora, o que aconteceu..." ENTÃO começa o ato meio (23/12: 2 de 2; 24/12: 2 de 2). Hipótese, 2 dias.
- SE a cena começa com pergunta "E ...?" ENTÃO começa o ato fim (23/12: 2 de 2; 24/12: 0 de 2; 25/12: 2 de 2, com "E daqui para frente?"; 31/12: 1 de 2 (n4 sim; n1 não); acumulado 5 de 8). Oscila: não confirmar ainda.
- SE a matéria trata de polícia, justiça, Pix ou dados pessoais ENTÃO a etiqueta é "Seus direitos"; SE trata de preço, ceia, BRB ou dinheiro público ENTÃO "Seu bolso" (23/12: 5 de 5 com essas palavras). 24/12: só 1 de 3 matérias tem palavra do dicionário ("Justiça", no corpo da matéria 1). Enfraqueceu: o dicionário precisa de mais palavras.
- SE a `secao` é Direito ENTÃO "Seus direitos"; SE é Economia ou Coluna ENTÃO "Seu bolso" (24/12: 4 de 4; 25/12: 3 de 3; 21/12 a 23/12 também batem, exceto um caso de Economia que virou Seus direitos em 23/12). Não cobre `secao` "Rio de Janeiro" nem "Brasil".
- SE a descrição tem "Fontes:" ENTÃO lista todos os veículos de `fontes` (22/12: 1 de 2; 23/12: 1 de 2; 24/12: 0 de 2; acumulado 2 de 6). 29/12: n1 sim (13 de 13); n2 não (cita 8 de 15). 30/12: 0 de 2 (n1 cita 7 de 15 e um veículo fora de `fontes`, "Aneel"; n2 cita 9 de 10; 31/12: 0 de 2, n1 cita 6 de 14 e deixa de fora G1 e O Globo, que não estão em `fontes`; n4 cita 10 de 11; 01/01: 0 de 2, n1 cita 11 de 13 e n2 cita 10 de 13 e um fora de `fontes`). Não confirmar.
- SE a descrição tem parágrafos ENTÃO há linha em branco entre eles (24/12: n2 sim, n3 não; 25/12: 2 de 2; 28/12: n1 sim, n3 não; 29/12: no roteiro, 2 de 2; no JSON, 1 de 2, pois o n2 perdeu as linhas). Acumulado 8 de 10 (31/12: 2 de 2; 01/01: 2 de 2).

- SE o 1º capítulo é "A *X*." ENTÃO X aparece na fala da cena 1 (25/12: 2 de 2; 29/12: 0 de 1, pois n2 abre com "A *espera*." e a palavra não está na fala da cena 1). Hipótese, 2 dias.
- SE a cena mostra pessoa real com nome ENTÃO usa `rosto` (25/12: 19 cenas). Exceções: Davi Alcolumbre é `personagem` e Aildo é `boneco` em 4 cenas. Decidir se Aildo é escolha de estilo.
- SE a matéria é a 1ª da capa e tem `numeros` ENTÃO `capa_destaque` = `numeros[0]` e o SHORT tem a cena desse número (25/12: 1 de 1 na capa; o SHORT bate em 2 de 2). Confirmada em 29/12, ver acima.
- SE há dois números para o mesmo dado ENTÃO a cena diz de qual veículo vem cada um (25/12: 337 e 336, com a Folha citada). Hipótese, 1 caso.
- SE a cena final faz pergunta ao público ENTÃO é a `pergunta_leitor` da edição (28/12: 2 de 2 no sentido; 1 de 2 palavra por palavra, porque n1 reescreve; 29/12: 0 de 2 na forma exata, pois n1 faz um pedido e n2 pergunta outra coisa; 01/01: 1 de 2, n2 quase igual e n1 termina com "Teve prejuízo?"). Enfraqueceu.
- SE o SHORT tem a manchete ENTÃO entram as cenas com a palavra dela (28/12: n1 "câmeras" nas cenas 40 e 58; n3 "desconto" na 51). Hipótese, 1 dia.
- SE a matéria é de "Rio de Janeiro" ENTÃO pilar "Seus direitos" (24/12: 1 de 1; 28/12: 3 de 3; 29/12: 2 de 3, pois a IPVA saiu "Seu bolso" pela palavra "imposto"; 30/12: 1 de 1; 31/12: 1 de 1; 01/01: 1 de 1). Enfraqueceu: o tema vence a `secao`.
- SE o 1º capítulo é "Uma noite *comum*." ou "Sem *luz*." (sem o formato "A *X*.") ENTÃO a regra da palavra na cena 1 não se aplica (28/12: 2 casos). Só conta o formato "A *X*.".
- SE a etiqueta tem "imposto" ENTÃO pilar "Seu bolso" (29/12: 2 de 2, IPVA e Imposto).
- SE o número traz a unidade dentro do campo (ex.: "60 dias", "77 anos") ENTÃO não há `rotulo` (29/12: 4 de 5; "US$ 2,26 bi" tem rótulo). 30/12: caiu. A maioria dos números com unidade tem rótulo; 31/12: 2 sem rótulo (US$ 2,26 bi, R$ 28 milhões). Não programar.
- SE a pessoa tem cargo público ENTÃO `rosto`; SE é pessoa comum ENTÃO `boneco` com o nome no `rotulo` (29/12: senador em `rosto` 1 de 1; Erli, filha e cuidadora em `boneco` 3 de 3; 28/12: o pastor era `personagem`). Hipótese, 1 dia. 31/12: JFK e Herman Benjamin (cargo) em `rosto`; os juristas Ada Pellegrini e Kazuo Watanabe, sem cargo, em `personagem`; a moradora Lana Mara em `boneco`. Os juristas enfraquecem a regra.
- SE a foto é de objeto genérico ENTÃO a busca é em inglês (29/12: 4 de 5 objetos; lugares e prédios em português). Conflita com 28/12 (viatura em português) e 30/12 (CTPS e lotérica em português, n2). Enfraquece: testar "objeto ou lugar brasileiro" em vez de "objeto genérico". 31/12: lugar brasileiro em português em 10 de 14 (n1 Rio 7 de 10; n4 3 de 4); objeto genérico em inglês em 2 de 2 (n4, lojas). 01/01: lugar brasileiro em português em 4 de 4 (praias e prédio do Rio, n1).
- SE o SHORT é montado ENTÃO entram a cena 1 e a cena do primeiro número (29/12: cena 1 em 2 de 2; a do primeiro número só no n1, pois no n2 o primeiro número é "781 mil", cena 11). Hipótese, 2 dias.

- SE dois itens empatam no 2º lugar do `hype` ENTÃO sai o de maior `ordem` (29/12: n2 ordem 1 contra 0; 01/01: n2 ordem 1 contra 0,5). 2 casos, hipótese.

## Regras caídas
- ~~SE a cena 1 começa com "Imagine que você" ENTÃO os roteiros usam esse início~~ (22/12: 2 de 2; 23/12: 0 de 2; 24/12: 0 de 2; acumulado 2 de 6). Caiu.
- ~~SE a palavra destacada da miniatura aparece no título da matéria ENTÃO ela é a palavra-chave dele~~ (18/12: 2 de 2; 21/12: 0 de 2; 22/12: 0 de 2; 23/12: 0 de 2; 24/12: 0 de 2, com "SEU NOME?" e "AULA?" fora dos títulos). Acumulado 2 de 10. Caiu, como o próprio critério previa.
- ~~SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*`~~ (16/12: 3 de 3; 17/12: 2 de 2). Caída em 18/12: "*último*" é adjetivo e "*primeiro emprego*" é substantivo (0 de 2 para ação ou valor). Substituída pela regra "palavra do título" acima, que também caiu.
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2; 21/12: 0 de 6; 22/12: 0 de 5; 23/12: 1 de 6, só na n1; 24/12: 0 de 5). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12, 18/12 e 21/12 mostram que o critério não é posição; ver a regra dos 2 maiores `hype`).
- ~~SE o `hype` manda, a capa segue o `hype`~~ não se aplica: a capa segue `ordem` (ver Seleção).

## Perguntas para o Henrique ou o Matheus
- A coluna do Henrique Neves fica fora da `lista.json` pelo 10º dia (21 a 25/12, 28/12 a 31/12 e 01/01). É regra?
- `hype` (25/12): o `hypeInfo` soma rio, serviço, exclusiva, bolso e ordem, e os veículos não entram. O HISTORICO descreve "veículos no Google + 2 × radar". Qual vale? Conferir `bot/video/hype.mjs`. **Resolvida em 28/12:** vale o código (rio, serviço, exclusiva, bolso, ordem). Veículos entram de forma inversa, na exclusiva; o HISTORICO está incompleto.
- Descrição do vídeo (25/12): o link "Leia a matéria completa" vai para a home. Deve ir para a matéria?
- `videosPorDia`: o `bot/video/config.json` diz 2 (conferido em 22, 23 e 24/12: saíram 2 vídeos em cada dia), mas o `HISTORICO.md` diz 3 desde 15/12. Qual vale? **Resolvida em 28/12:** o código lê `config.json` (2); confirmar com o Henrique se 2 é o desejado.
- Empate de `hype` (24/12: n1 e n3, ambos em 1,5): qual o critério de desempate? Hoje o n3 saiu com 4 veículos, e o n1 tinha 33.
- Empate de `hype` no 2º lugar (29/12: n2 e n5, ambos em 3): saiu o n2, com ordem 1 contra 0. Esse é o critério, ou o desempate é outro? 01/01 (n2 e n3, ambos em 1,5): saiu o n2, de novo o de maior `ordem` (1 contra 0,5).
- Descrição (31/12, n1): cita G1 e O Globo, que não estão em `fontes` (aparecem só dentro da entrada "The Summit"). Entram em `fontes` ou saem da descrição?

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]` (22/12 e 23/12: 4 de 4). 24/12: o primeiro campo veio da `secao` em 2 de 4 ("Direito", "Rio") e do pilar em 2 de 4 ("Seu bolso"). Ainda não é fixo. 29/12: a subetiqueta (depois do "·") em 3 de 4 ("Saúde", "IPVA", "Imposto"); a 1ª usou a `secao` ("Rio"). 30/12: 3 de 4 de novo (Abono, Trabalho, MEI); a 1ª usou "Rio". 31/12: 0 de 4 com subetiqueta; prefixo de pilar em 2 e de `secao` em 2.
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `modelo: [veredito|alerta|absurdo|detalhe] | texto: [PARTE 1] / *[PALAVRA?]* | pessoa: [NOME ou vazio] | foto: [LOCAL OU OBJETO] | foto2: [opcional] | selo: [opcional]` (23/12: 2 de 2; 24/12: 2 de 2, com " / " no texto e "?" dentro do asterisco). 25/12: 2 de 2 com "?" no asterisco, mas 0 de 2 com " / " no texto; 31/12: 2 de 2 com " / " e "?" no asterisco. A parte "[PARTE 1] / " é opcional até nova conferência.
- **Título do YouTube:** três formas já apareceram, todas com `:` ou `?`.
  - `[ASSUNTO]: [PERGUNTA]?` (22/12: 2 de 2; 23/12: 1 de 2; 24/12: 1 de 2).
  - `[PERGUNTA CURTA]? [FATO OU CONSEQUÊNCIA]` (23/12: 1 de 2, n5; 21/12: 2 de 2 com a forma "O que [ÓRGÃO OU FONTE] [VERBO]...").
  - `[FATO]. [PERGUNTA]?` (24/12: 1 de 2, n2).
- **Descrição do vídeo:** no formato real (22, 23 e 24/12), parágrafos separados por linha em branco, com `Leia a matéria completa: <url>` e `Fontes: ...` no fim. O formato com ` // ` (antigo) não apareceu em 22, 23 e 24/12. 24/12: uma descrição sem linha em branco (n3).
  `[FATO EM 2 FRASES]` / linha em branco / `[ORIGEM, CONTEXTO OU OUTRO LADO]` / linha em branco / `[O QUE MUDA NO BOLSO OU NO DIREITO]` / `Leia a matéria completa: [URL]` / `Fontes: [VEÍCULOS]`.
- **Início do roteiro (22/12, 2 de 2):** `Imagine que você [SITUAÇÃO DO LEITOR]. [O QUE ACONTECE COM O VALOR OU O DIREITO].` (23/12: 0 de 2; 24/12: 0 de 2. Caiu.)
- **Ponte histórica (22, 23 e 24/12):** `Para entender [ASSUNTO], [a gente precisa | vale] voltar [TEMPO] no tempo.` (24/12: 2 de 2 com "a gente precisa").
- **Início do ato meio (23 e 24/12, 4 de 4):** `Até aqui, a história. Agora, o que aconteceu [QUANDO]: [FATO].`
- **Início do ato fim (23/12, 2 de 2; 24/12: 0 de 2):** `E [O QUE ISSO TEM A VER COM VOCÊ OU O LEITOR]?`
- **Fecho do roteiro (22/12, 2 de 2):** `Resumindo: [FATO EM UMA FRASE]. [O QUE FALTA OU O QUE ESPERAR].` (23/12: o 2º parágrafo não disse o que falta, 0 de 2.)
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Cena de número com rótulo:** `{id, numero: "[VALOR]", onde, em: "[PALAVRA DA FALA]", rotulo: "[O QUE MEDE]"}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]` (números do roteiro, base 1)
- **Cena do roteiro (18/12):** `### [N] · [início|meio|fim] · [Capítulo] *[palavra]*` / `FALA: [texto]` / `TELA: [QUADRO NOVO|MESMO QUADRO] [elemento] em "[palavra da fala]" aparece [tipo] [rótulo]`
- **Cena do JSON (18/12):** `{ato, capitulo, quadro: "novo"|"mesmo", fala, elementos: [{id, boneco|icone|foto|rosto, onde, em, rotulo|legenda|texto_icone, reserva?}], setas: [{de, para, em, cor, curva|fluxo}], marcas: [{alvo, tipo: "x"|"circulo", em, cor}]}`. 24/12: sem `quadro` nos 2 JSON.
- **Bloco da matéria (cópia):** `materia-N.txt` = bloco da matéria da edição (secao, etiqueta, titulo, linha_fina, busca_foto, numeros, citacao, resumo, fontes e o corpo). Conferido na matéria 1 de 18/12, nas matérias 1 e 4 de 22/12, nas matérias 1 e 5 de 23/12 e na matéria 1 de 24/12.
- **Dicionário de pilar (23/12):** palavras-chave por tema, não só a `secao`. Seus direitos: "Polícia Federal", "STF", "Justiça", "Pix", "dados", "golpe". Seu bolso: "preço", "ceia", "dinheiro público", "BRB", "imposto", "aluguel". Sem palavra, revisar. (24/12: faltam "universidade", "aula", "mofo", "Congresso".)
- **Linha de pilar (21/12):** `[pilar] · [tema]`, com `pilar` vindo do dicionário acima.

## Próxima ação de programação (um passo pequeno)
- **01/01 (próximo passo, o passo (j)):** o conferidor não deve exigir que a `descricao` cite todos os `fontes`. Deve listar os que faltam (01/01: Headtopics e Asmetro no n1) e os que sobram (01/01: Transparência Brasil no n2; 31/12: G1 e O Globo). Lê `noticia-N.json` e sai como relatório. Os passos (a) a (l) abaixo continuam valendo.
- **31/12:** o passo (j) segue 0 de 2 (n1 cita 6 de 14 veículos; n4 cita 10 de 11). O passo (l) bate em 22 de 22, com `veiculos` = `google + 2 × radar`. A checagem (j) pode ler a `descricao` e os `fontes` do mesmo `noticia-N.json`, sem `lista.json`. Segue em aberto a pergunta sobre G1 e O Globo.
- **30/12 (próximo passo, o passo (j)):** o passo (l) já bate em 18 de 18 (4 dias), então pode ser deixado de lado. Hoje o (j) mostra 0 de 2 descrições completas: n1 cita 7 de 15 veículos e um fora de `fontes`; n2 cita 9 de 10. Antes disso, 29/12: o `hype` já bate em 14 de 14 (3 dias). Uma função que lê `lista.json`, soma os valores de `hypeInfo` e confere com `hype`, sem chamar o Google: é o passo (l). Depois, o passo (j): comparar `youtube.descricao` com `fontes` (29/12: n1 cita todos; n2 cita 8 de 15). Os passos (a) a (l) abaixo continuam valendo. A comparação da última cena com `pergunta_leitor` caiu (0 de 2 em 29/12).
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `secao`, `etiqueta`, `titulo`, nº de `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos.
- Incluir no mesmo script checagens de texto: (a) a palavra em `*asterisco*` da miniatura está no título da matéria; (b) o título do YouTube tem `:` ou `?`; (c) o `SHORT` aponta para cenas que existem no roteiro; (d) a numeração do `SHORT` é o índice do JSON + 1 (24/12 confirma em 8 pontos); (e) a descrição lista todos os `fontes` da matéria (24/12: n2 deixa 1 de fora, n3 não bate); (f) a 1ª cena do meio e a 1ª do fim começam com os marcadores de ato (24/12: meio 2 de 2; fim 0 de 2); (g) a descrição tem linha em branco entre parágrafos (24/12: 1 de 2); (h) a miniatura `foto` está na mesma língua que a `busca_foto` do roteiro (24/12: n3 usa "mofo na parede" no roteiro e "mouldy wall" no JSON). Tudo por string, sem IA.
- Incluir também (i): o dicionário de pilar com palavras-chave por tema, porque a `secao` não basta (22/12, 23/12 e 24/12 mostram a `secao` apontando para o lado errado).
- Serve para resolver o conflito de numeração (18/12 contra 21, 22, 23 e 24/12), para conferir a regra "pessoa na busca" e para medir a regra de título com `:` ou `?` com o script.
- Incluir também (j) (25/12): a `descricao` cita todos os `fontes` e nenhum veículo de fora deles (25/12: n1 cita G1, que não está em `fontes`); (k): o link da descrição é o da matéria, não a home (25/12: 2 de 2 com a home); (l): a soma dos bônus do `hypeInfo` bate com `hype` (25/12: 4 de 4). O passo (l) é o próximo, porque é o menor e não depende de outro.
