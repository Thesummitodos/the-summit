# Plano: o fluxo do The Summit sem IA

Atualizado em: 2026-12-16 (dias estudados: 1, o primeiro registro deste plano)

## Etapas
| Etapa | Hoje | Dá para programar? | O que falta | Próxima ação |
|---|---|---|---|---|
| Seleção das notícias | IA (Claude escolhe o que entra; o robô já ranqueia por veículos e palavras da pauta) | parcial: ranking por número de veículos e palavras da pauta | critério de editoria e de "bolso" escrito em regra, não só em palavra-chave | listar as 5 matérias de 16/12 e ver se o ranking teria escolhido as mesmas |
| Escrita da edição | IA (skill /edicao) | parcial: estrutura e números, não o texto | resumo de 2 parágrafos, "Para você, ...", escolha de manchete | criar o modelo de edição com lacunas (`chamada`, `numeros`, `etiqueta`) a partir da matéria 1 |
| Roteiro do vídeo | IA (agente roteirista) | parcial: cabeçalho, miniatura, título do YouTube e fontes | cenas (FALA e TELA) e a escolha da palavra destacada | programar o cabeçalho e a miniatura a partir do `resumo` e da `citacao` |
| Animação | IA (agente animador, `noticia-N.json`) | parcial: estrutura de cena (`numero` + `rotulo`) | escolha de ícone e de metáfora; `em` (palavra da fala) | catalogar os ícones e bonecos usados em 16/12 e ver quais se repetem |
| Fotos | busca + IA olha | sim, em parte: a `busca_foto` já tem 3 termos fixos | foto de pessoa e a escolha da melhor entre as candidatas | confirmar se a pessoa citada entra sempre na `busca_foto` (regra 1 do estudo) |

## Variáveis (catálogo)
- `editoria` e `etiqueta`: categoria e subcategoria da matéria (ex.: "Seu bolso · Trabalho"). Sem IA viria de dicionário de palavras-chave.
- `tema_principal`: ideia central em 1 frase (ex.: "jornada cai para 42 h").
- `numero_principal`, `unidade`, `o_que_mede`: dado-chave da matéria (ex.: "42 h", "R$ 15 bi", "90%").
- `data_vigencia`: quando começa ou termina a mudança (ex.: "hoje", "jan/2027", "3 fev 2027"). Hoje está no texto.
- `pessoa_citada` + `cargo`: nome e papel de quem fala (ex.: "Flávio Dino, relator"). Hoje está no texto da citação.
- `orgao_decisor`: STF, Senado, Congresso, Copom.
- `fonte_veiculo`: veículo, título e URL (já existe na lista de fontes do vídeo).
- `efeito_no_bolso`: o que muda em R$ ou em direito. Hoje é frase escrita à mão.
- `status_da_norma`: em votação, aprovado, promulgado, vigente.
- `foto_busca`: 3 termos separados por " | " (já existe como `busca_foto`).

## Regras já confirmadas (vistas em 3 dias ou mais)
- Nenhuma ainda. (1 dia estudado.)

## Regras candidatas (1 dia)
- SE a matéria tem pessoa citada com cargo ENTÃO `miniatura.pessoa` e `busca_foto` recebem o nome dela (16/12: 3 de 3).
- SE a matéria tem 2 ou mais `numeros` ENTÃO a cena de número usa `numero` + `rotulo` (16/12: noticia-1).
- SE o `resumo` tem 2 parágrafos ENTÃO o segundo termina com "Para você, ..." (16/12: 2 de 2 conferidas).
- SE há mais de 3 notícias na lista ENTÃO só as 3 primeiras viram vídeo (16/12: lista de 4, 3 roteiros; confirmar no config).
- SE o título do YouTube é diferente do título da matéria ENTÃO ele é pergunta ou frase com `:` (16/12: 3 de 3).

## Modelos (templates) prontos para programar
- **Chamada de capa:** `[ETIQUETA] | [MANCHETE]`
- **Linha de número:** `[NÚMERO] [UNIDADE] | [O QUE MEDE]`
- **Miniatura:** `texto: [FRASE CURTA COM *PALAVRA*] | apoio: [LINHA FINA RESUMIDA] | pessoa: [NOME] | foto: [LOCAL OU OBJETO]`
- **Título do YouTube:** `[ASSUNTO]: [PERGUNTA OU CONSEQUÊNCIA]?`
- **Descrição do vídeo:** `[FATO EM 2 FRASES] // O vídeo volta a [ORIGEM]: [3 FATOS]. // [O QUE DECIDIU] // [EFEITO NO BOLSO OU NO DIREITO].`
- **Cena de elemento:** `{id, onde, em: "[PALAVRA DA FALA]", icone | boneco | foto | numero}`

## Próxima ação de programação (um passo pequeno)
- Escrever um script que leia `edicoes-claude/AAAA-MM-DD.txt` e liste, por matéria, `etiqueta`, `titulo`, `numeros` e `busca_foto` num arquivo só. Sem IA, só leitura de campos. Serve para conferir a regra "pessoa na busca" e a de número com `rotulo`.
