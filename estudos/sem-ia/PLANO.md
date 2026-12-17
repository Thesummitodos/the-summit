# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-17 (dias estudados: 2, 16/12 e 17/12)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta; a ordem da capa segue o campo `ordem` (17/12), não o `hype` total | critério de editoria e de "bolso" escrito em regra; critério de quais itens viram vídeo (17/12: itens 1 e 4 sim, 2 e 3 não) | perguntar ao Henrique ou ao Matheus o critério dos vídeos; depois listar as 5 matérias de 17/12 e ver se o ranking teria escolhido as mesmas |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números, não o texto | resumo de 2 parágrafos (o "Para você" não se repetiu em 17/12); escolha de manchete e de ângulo | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 de 17/12 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube e fontes | cenas (FALA e TELA), abertura em pergunta e a escolha da palavra destacada | programar o cabeçalho e a miniatura a partir do `resumo` e da `citacao` |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena (`numero` + `rotulo`, `rosto` + `rotulo`) | escolha de ícone e de metáfora; `em` (palavra da fala); conversão da numeração das cenas do `SHORT` | catalogar os ícones, bonecos e `rosto` usados em 16/12 e 17/12 e ver quais se repetem |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos | pessoa na busca (falhou em 17/12, matéria 1) e a escolha da melhor entre as candidatas | fazer o script de conferência (ver próxima ação) e marcar as matérias em que a pessoa da miniatura não está na busca |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação.
- `orgao_decisor`: STF, Senado, Congresso, Copom, Alerj, Camex.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente, sancionado ou não, pendente de sanção.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).
- `hype` e `ordem` (17/12): já existem em `lista.json`. `ordem` é o que decide a posição na capa.
- `video_gerado` (17/12): sim ou não por item da lista. Nem todo item vira vídeo.
- `base_cena` (17/12): se a numeração das cenas começa em 0 ou 1. Precisa para ligar o `SHORT` ao JSON.

## Regras já confirmadas (vistas em 3 dias ou mais)
- Nenhuma ainda. (2 dias estudados.)

## Regras candidatas
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela (16/12: 3 de 3; 17/12: 1 de 2 entre as com vídeo; acumulado 4 de 5, mas falhou em 17/12 na matéria 1).
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (16/12: noticia-1; 17/12: `rotulo` nas cenas de `rosto`, não conferi todas as de número).
- SE o título do YouTube é diferente do título da matéria ENTÃO ele é pergunta ou frase com `:` (16/12: 3 de 3; 17/12: 2 de 2; acumulado 5 de 5).
- SE a palavra destacada da miniatura é de ação ou de valor ENTÃO ela vem entre `*asteriscos*` (16/12: verbo ou advérbio em 3 de 3; 17/12: "R$ 7 milhões" e "recusar", 2 de 2; a regra foi reformulada porque valor em número também entra).
- SE a ordem da capa é por `ordem` do `hypeInfo` ENTÃO a matéria de maior `hype` nem sempre vem primeiro (17/12: a matéria de `hype` 55 é a última). Hipótese, 1 dia.
- SE o `SHORT` diz `cenas: a, b, c, d` ENTÃO o JSON traz os mesmos números menos 1 (17/12: 2 de 2 vídeos, com diferença de 1 em todas as cenas). Confirmar com mais dias antes de virar regra.

## Regras caídas
- ~~SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..."~~ (16/12: 2 de 2; 17/12: 0 de 2 nas matérias 1 e 2). Não é padrão de todo dia.
- ~~SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo~~ (16/12 parecia confirmar; 17/12 mostra vídeos para os itens 1 e 4 e nenhum para 2 e 3). O critério não é posição. Pergunta aberta.

## Perguntas para o Henrique ou o Matheus
- Qual critério escolhe os itens que viram vídeo (17/12: 1 e 4 sim; 2 e 3 não)?
- A numeração das cenas do `SHORT` deve começar em 0 ou em 1? (O roteiro está 1 a mais que o JSON.)

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]`
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `texto: [FRASE CURTA COM *PALAVRA*] | apoio: [LINHA FINA RESUMIDA] | pessoa: [NOME] | foto: [LOCAL OU OBJETO]`
- **Título do YouTube:** `[ASSUNTO]: [PERGUNTA OU CONSEQUÊNCIA]?`
- **Descrição do vídeo:** `[FATO EM 2 FRASES] // O vídeo volta a [ORIGEM]: [3 FATOS]. // [O QUE DECIDIU] // [EFEITO NO BOLSO OU NO DIREITO].`
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero | rosto}`
- **Linha de SHORT:** `cenas: [N1], [N2], [N3], [N4] | manchete: [MANCHETE CURTA]`

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `etiqueta`, `titulo`, `numeros`, `citacao` e `busca_foto` num arquivo só. Depois, se houver `edicoes-claude/videos/AAAA-MM-DD/noticia-N.json`, comparar `miniatura.pessoa` com a `busca_foto` e marcar "pessoa fora da busca". Sem IA, só leitura de campos. Serve para conferir a regra "pessoa na busca" (caso de 17/12, matéria 1) e a de número com `rotulo`.
