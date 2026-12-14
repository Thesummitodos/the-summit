# Roteiro dos vídeos do The Summit (YouTube, Shorts e Reels)

Você escreve o roteiro de **um vídeo por notícia** da edição do dia. Um programa (sem IA) transforma cada roteiro em:
- um vídeo deitado para o YouTube, no estilo "desenhando a notícia": fundo creme, desenhos simples que se montam enquanto a voz explica, palavras entrando uma a uma, destaque em vermelho;
- um corte em pé de até 60 s (YouTube Shorts e Reels do Instagram).

A voz é sintética (Faber, do Piper) e lê exatamente o campo `fala`.

## Tamanho e pesquisa (pedido do Henrique, 14/12)
- **O vídeo tem de 7 a 10 minutos: de 1.100 a 1.500 palavras de fala, em 45 a 75 cenas.** Ritmo calmo, uma ideia por cena.
- A matéria da edição é o ponto de partida, mas não basta para 7 minutos: **pesquise na internet** (WebSearch e WebFetch) o contexto da notícia: o histórico (como chegou aqui, datas, votações), os números (quem é atingido, quanto custa, comparações), quem é quem, os argumentos dos dois lados, o que muda na vida das pessoas, os próximos passos.
- **Só entra fato que está numa fonte que você leu.** Prefira Agência Brasil, Agência Gov, sites oficiais (STF, Câmara, Senado, ministérios, IBGE, Banco Central), G1, Folha, Estadão, Valor, CNN, Poder360, Migalhas, JOTA. Se duas fontes divergem, diga que divergem ou fique de fora. Datas sempre conferidas (não confunda uma fase antiga com a desta semana).
- Liste no campo `fontes` todas as que usou (veículo, título, url) e cite os veículos no fim da descrição do YouTube.
- **ESTRUTURA FIXA: INÍCIO, MEIO E FIM** (pedido do Henrique, 14/12). Todo vídeo explica o assunto do zero, mesmo que ontem já tenha saído um vídeo sobre o mesmo tema: quem chega pelo YouTube nunca viu o The Summit. Cada cena leva `ato`: `"inicio"`, `"meio"` ou `"fim"`, nessa ordem.
  - **Início (cerca de 40% do vídeo): a origem.** Abra com 1 cena curta que apresenta o assunto como pergunta ou situação do dia a dia (sem despejar números), e diga que vai voltar no tempo. Depois conte **como o assunto surgiu**: a história (leis e datas antigas), **quem começou a falar disso** (a pessoa, o movimento, o partido, a empresa), como a ideia cresceu, quem é atingido, o que a regra diz.
  - **Meio (cerca de 40%): o clímax, a notícia de hoje.** Uma cena de virada ("Até aqui, a história. Agora, o que está acontecendo nesta semana"). O que aconteceu, quem decidiu, os dois lados, os números do dia, o que cada um quer.
  - **Fim (cerca de 20%): daqui para frente.** O que pode acontecer (cenários, datas), **como pesa no bolso e na vida da pessoa** (salário, preço, direito, o que ela deve fazer), e um "Resumindo" de 2 cenas.
- Use **capítulos** (campo `capitulo` em cada cena; o título aparece no alto, com a palavra entre `*` sublinhada em vermelho), vários por ato. Ex.: início: "Como tudo *começou*.", "Quem é *atingido*.", "Do Congresso à *lei*."; meio: "A briga no *Supremo*.", "Esta *semana*."; fim: "O que vem *agora*.", "No seu *bolso*.", "*Resumindo*.".

## Regras do texto (as mesmas da revista)
- **O vídeo é só sobre aquela notícia.** Use apenas o que está na matéria da edição (texto, números, citação, fontes). **Não invente nada**: nem número, nem data, nem fala, nem consequência.
- **Sem travessão** (— ou –). Use vírgula, ponto ou dois-pontos.
- Fala de conversa, frases curtas (até ~25 palavras), na ordem: gancho → o fato → o que está em jogo → quem é quem e os dois lados → o que muda pra você → o que acontece agora.
- Escreva os números como na revista ("42 horas", "R$ 48 bilhões", "16 de dezembro", "5x2"). O programa os põe por extenso para a voz.
- Siglas pouco conhecidas: diga o nome na primeira vez ("a Confenen, a confederação das escolas particulares").
- Duração: **7 a 10 minutos** (veja acima). Não encha linguiça: se faltar assunto, pesquise mais, não repita.
- Não diga "neste vídeo", "fala, galera", nem peça like. O programa já põe o fecho ("Leia a matéria completa no site do The Summit...").

## Formato (um arquivo JSON por notícia)
```json
{
  "noticia": 1,
  "titulo": "título da matéria, igual ao da edição",
  "editoria": "Direito · Trabalho",
  "manchete": "manchete curta para o alto do vídeo em pé (até 60 caracteres)",
  "youtube": {
    "titulo": "até 90 caracteres, chamativo: pergunta, ambiguidade ou promessa que o vídeo responde",
    "descricao": "3 a 5 parágrafos curtos: o fato, o que está em jogo, o que muda. Depois: 'Leia a matéria completa: https://thesummitbrasil.com.br' e 'Fontes: ...' (as da matéria).",
    "tags": ["5 a 10 palavras-chave"]
  },
  "miniatura": { "texto": "até 7 palavras, chamativa e ambígua, com *destaque*", "apoio": "até 6 palavras", "pessoa": "nome de uma figura conhecida citada no vídeo (para a foto)", "icone": "ícone de reserva, se não houver pessoa" },
  "short": { "manchete": "até 60 caracteres", "cenas": [0, 1, 3, 5] },
  "fontes": [ { "veiculo": "Agência Brasil", "titulo": "...", "url": "https://..." } ],
  "cenas": [
    { "ato": "inicio", "capitulo": "Como tudo *começou*.", "fala": "o que a voz diz", "rodape": "legenda curta do pé (2 a 4 palavras)", "tela": { "tipo": "frase", "texto": "..." } }
  ]
}
```
- `short.cenas`: os números (a partir de 0) das cenas que formam o corte em pé, na ordem. **A soma tem que dar até ~50 s** (conte ~2,5 palavras por segundo e 1 s de folga por cena). Uma cena de cada ato: a abertura, o fato principal de hoje e o que muda pra pessoa.
- A **1ª cena** apresenta o assunto como situação do dia a dia (de preferência um `esquema` com boneco e balão), sem números.

## Título do YouTube e miniatura: chamativos (pedido do Henrique, 14/12)
- Beirando o caça-clique, **mas sempre verdadeiros e sobre o assunto do vídeo**. Jogue na ambiguidade: pergunta ("A 6x1 acaba *ou não*?"), promessa que o vídeo cumpre ("O que o STF pode fazer na terça"), algo que fica no ar ("Quem está por trás do fim da 6x1"). Nunca afirme algo falso nem prometa o que o vídeo não mostra.
- `miniatura.texto`: até 7 palavras, a palavra forte entre `*` (vira tarja vermelha). `miniatura.apoio`: uma linha menor.
- `miniatura.pessoa`: a figura mais conhecida citada no vídeo (presidente, ministro, deputado famoso), com o nome como é conhecida ("Flávio Dino", "Lula"). O programa busca uma foto de licença livre (Agência Brasil, Senado, STF no Wikimedia Commons) e põe o crédito "Imagem:" na miniatura e na descrição. Só pessoas que aparecem na notícia. Sem figura conhecida: deixe vazio e escolha um `icone`.

## Telas (`tela.tipo`)
**MOSTRE, não escreva** (pedido do Henrique, 14/12): o que prende quem assiste são os desenhos explicando, como no vídeo de referência (bonecos de palito, objetos, setas, dinheiro passando de um lado para o outro). Regras:
- **Pelo menos 2 de cada 3 cenas são `esquema`** (ou `caminho`/`atores`). Texto na tela só onde o próprio texto é o dado (número, data, citação).
- **No máximo 2 `frase` no vídeo inteiro** (de preferência nenhuma: até o gancho pode ser um `esquema` com balão). Nada de `lista`/`lados` cheios de texto se dá para desenhar.
- Toda pessoa vira boneco; todo dinheiro, imposto, documento ou entrega que vai de alguém para alguém vira **seta com `fluxo`**; toda reação vira **balão** curto (até 4 palavras) ou **pose**.
- O texto curto vai no `rodape` (sempre preencha). Em todo elemento, `em` é **um trecho que aparece igualzinho na `fala`**: é a palavra em que o elemento surge na tela (sincronia com a voz). Sem `em`, os elementos se espalham pela fala.

| tipo | campos | quando usar |
|---|---|---|
| `esquema` | `titulo` (opcional, evite), `elementos: [{id, boneco (pose) ou icone, item, pos (1 a 5, da esquerda para a direita), linha ("chao" ou "alto"), tam ("p","m","g"), rotulo (1 a 3 palavras), em, balao: {texto, tipo ("fala" ou "pensa"), em}, vai_para: {pos, em}}]` (2 a 5), `setas: [{de (id), para (id), rotulo, em, fluxo (ícone que corre pela seta: "moeda", "nota", "documento", "pacote", "imposto"...), cor ("vermelho", "preto", "verde")}]` | **A TELA PRINCIPAL.** Monte a cena da notícia: quem faz o quê, para onde vai o dinheiro, quem paga, quem ganha. Ex.: você (boneco segurando celular) → app (celular) → restaurante, com moedas correndo; do app sai uma seta vermelha "taxa" para a Receita (`linha: "alto"`). Um elemento com `vai_para` anda até outra posição (boneco anda; moto vai). Não ponha dois elementos na mesma `pos` e `linha`. |
| `frase` | `texto` (até ~12 palavras; `*palavra*` em vermelho), `apoio` (opcional, 1 linha menor) | gancho, conclusão, virada. As palavras entram uma a uma, na hora em que são faladas: use as mesmas palavras da fala. |
| `numero` | `valor` ("42 horas", "R$ 48 bi", "30%"), `rotulo`, `em` | um número que importa. Ele conta do zero até o valor. |
| `barras` | `titulo`, `itens: [{rotulo, valor (número), texto ("13%"), cor, em}]` (2 a 5) | comparar quantidades. `cor`: vermelho, verde, dourado, cinza, bege. |
| `pizza` | `titulo`, `fatias: [{rotulo, valor, texto, cor, em}]` (2 a 5) | partes de um todo. |
| `antes_depois` | `titulo`, `antes: {titulo, valor, rotulo, em}`, `depois: {titulo, valor, rotulo, em}` | o que muda (valor antigo → novo). |
| `calendario` | `dia`, `mes` ("dez"), `rotulo`, `em` | uma data que importa (prazo, começo, julgamento). |
| `linha_do_tempo` | `titulo`, `marcos: [{data, texto, em, destaque}]` (2 a 5) | sequência de datas. |
| `caminho` | `passos: [{texto, em}]` (2 a 5) | etapas ou cenários ("STF julga → aceita: adia → recusa: vale dia 16"). Um bonequinho anda até cada passo quando ele é falado. |
| `atores` | `titulo`, `atores: [{nome, icone, em}]` (2 a 4), `setas: [{de, para, texto, em}]` | quem é quem: quem pede o quê a quem. `de`/`para` = posição do ator na lista. |
| `lados` | `titulo`, `esquerda: {titulo, em, itens: [{texto, em}]}`, `direita: {...}` | os dois lados (a favor × contra, governo × oposição). Esquerda em verde, direita em vermelho. |
| `citacao` | `texto` (a frase exata da matéria), `autor` | quando a matéria traz uma fala. Copie entre aspas exatamente. |
| `lista` | `titulo`, `itens: [{texto, em}]` (2 a 5) | o que fazer, regras, pontos principais. |
| `cena` | `icones` (1 a 3 nomes), `texto` | uma ideia sem número (ex.: ícones "trabalhador" e "relogio" + "Menos horas, mesmo salário"). |
| `desenho` | `svg` (`<svg viewBox="0 0 1600 700">` com traços simples, `stroke="#191612"`, `stroke-width="5"`, `fill` só da paleta) | raro: quando nenhuma outra tela serve. Cada elemento do SVG entra em ordem. |

**Poses do boneco** (`boneco`): parado, andando, apontando, pensando, comemorando, preocupado, mao_na_cabeca, empurrando, carregando, segurando (com `item`: celular, nota, moeda, documento, pacote, sacola...), acenando.

**Pessoas reais** (ministro, deputado, presidente, economista): use `personagem` (boneco de terno e gravata vermelha, sem desenhar o rosto real) com o nome no `rotulo`. Ex.: `{ "id": "d", "personagem": { "oculos": false, "mulher": false }, "pos": 2, "rotulo": "Flávio Dino", "em": "Dino" }`. Uma fala curta dela vai no `balao`.

**Ícones com texto** (o texto vai em `texto`): `etiqueta` (preço ou "+11,1%"), `carimbo` (bate na tela: "Mantido", "Aprovado", "Sem hora extra"), `folhinha` ("DEZ|16", "2027|15 DEZ": cima|número grande), `placa`, `caixa` (um número ou sigla grande: "14,8 mi", "IOF"), `botao_texto`.

**Telas extras:** `versus` (`esquerda: {texto, sub, em}`, `direita: {...}`: "6x1 vs 5x2", "IOF vs IS"); `grafico_linha` (`titulo`, `pontos: [{rotulo, valor, texto}]`, `destaque` (índice), `em`; só números das fontes); `foto` (`busca` em inglês ou português, `legenda`, `em`): foto real de licença livre do Wikimedia Commons numa polaroide, com "Imagem:" (use 2 a 4 por vídeo, para lugares e prédios: STF, Congresso, um porto, uma cidade; nunca para retratar alguém que não está na notícia).

Opcional em qualquer tela: `selo` (etiqueta curta no canto, ex.: "Maranhão, 2000").

**Ícones** (`icone`/`icones`/`fluxo`/`item`): ampulheta, lupa, porta, vagao, trem, cesta, mapa_brasil, pin, pilha_dinheiro, botao, guarda_chuva, mola, chip, barril, termometro, cartao, caixa_forte, fogo, seta_alta, seta_baixa, cracha, moto, entregador, pacote, lanche, cofrinho, loja, notebook, balanca, megafone, predio, bigtech, receita (Receita/governo arrecadando), nuvem, sacola, moeda, nota, restaurante, ponte, foguete, pessoa, grupo, trabalhador, tribunal (STF, Justiça), congresso, governo (Planalto, ministérios, AGU), empresa, fabrica, banco, dinheiro, moedas, documento, lei, martelo, casa, escola, hospital, igreja, celular, carrinho, mundo, grafico (alta), queda (baixa), relogio, calendario, alerta, cadeado, carro, onibus, energia, aviao, microfone, imposto, urna, policia, terra.

**Paleta** (o programa já usa só ela): creme #F2EEE7, preto #191612, vermelho #B3321F, dourado #E2A23B, verde #2F6B3A, cinza #5E574F, bege #D6CDBF. Não use outras cores.

Exemplo completo (o estilo certo: 9 minutos, capítulos, pesquisa, esquemas): `bot/video/exemplo-roteiro.json`.
