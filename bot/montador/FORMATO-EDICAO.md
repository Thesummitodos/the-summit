# Formato da edição em texto (versão de teste)

O Claude entrega **um único arquivo de texto** com a edição inteira, neste formato. Um programa transforma esse texto no PDF da revista, sem IA. O Claude **não diagrama, não gera PDF e não desenha páginas**.

O arquivo tem blocos. Cada bloco começa com uma linha de marcação (`=== EDIÇÃO ===`, `=== MATÉRIA ===`, `=== AGENDA ===`). Dentro de cada bloco vêm os **campos** (`campo: valor`, um por linha), depois uma linha só com `---`, e depois o **texto** (quando houver).

## 1. Bloco da edição (o primeiro do arquivo)

```
=== EDIÇÃO ===
numero: 8
data: 18/11/2026
dia_coberto: terça-feira, 17 de novembro
capa_destaque: R$ 5,81
capa_manchete: O dólar sobe pelo terceiro dia e o Senado adia o ajuste
capa_foto: Painel de cotações na B3 | Imagem: Reprodução
chamadas:
- Brasil | Senado decide hoje quanto sobra do ajuste fiscal
- Direito | A 6x1 a 30 dias: o que vale sem o Supremo
- Rio | Na Maré, a 17ª operação do ano fecha 41 escolas
- Convidado | Henrique Neves e a IA sem euforia
---
```

- `capa_destaque`: o número ou a palavra grande da capa (opcional).
- `capa_foto`: descrição da foto, uma barra `|` e o crédito começando com "Imagem:".
- `chamadas`: até 4, no formato `seção | texto curto`.

## 2. Um bloco por matéria, na ordem da revista

```
=== MATÉRIA ===
secao: Brasil
etiqueta: Brasil · Senado
titulo: Senado decide hoje quanto sobra do ajuste fiscal
linha_fina: Quatro destaques da oposição podem tirar pedaços do PLP 299/2026
autor: Redação The Summit
foto: Plenário do Senado Federal | Imagem: Reprodução
numeros:
- 45 a 31 | Placar do texto-base
- R$ 56,1 bi | Ganho estimado em 2027
- 2% | Novo teto real do gasto, ante 2,5%
- 41 | Votos da maioria absoluta
citacao: Todo destaque supressivo, quem tem que colocar os 41 votos não somos nós, são eles. | Eduardo Braga, relator
em_uma_linha: Se os destaques caírem, o texto vai à Câmara como está.
fontes:
- Agência Senado: "Plenário retoma votação de medidas de ajuste fiscal nesta terça" (16/11/2026)
- Tribuna do Planalto e Agência Pública: autores e conteúdo dos destaques
---
O plenário do Senado conclui nesta terça-feira (17) a votação...

Segundo parágrafo...

## O que está nos destaques
Texto do intertítulo...

:::quadro Os quatro destaques em votação
- **Lei Kandir.** Retira o adiamento de R$ 12 bi em repasses aos estados.
- **Previdência.** Separa o limite de R$ 3 bi por ano.
:::

## O que muda agora
Primeira frase do que muda...
```

**Campos:**

| Campo | Obrigatório | O que é |
|---|---|---|
| `secao` | sim | Editorial, Brasil, Rio de Janeiro, Direito, Economia e Mercados, Mundo, Religião, Briefing, Convidado ou Coluna |
| `etiqueta` | sim | o chapéu vermelho, ex.: "Brasil · Senado" |
| `titulo` | sim | |
| `linha_fina` | sim | uma ou duas frases |
| `autor` | não | padrão "Redação The Summit"; Editorial = "The Summit"; Coluna = "Matheus Senra" |
| `foto` | não | `descrição | Imagem: crédito`. Sem foto, a página mostra "Foto a enviar" |
| `busca_foto` | não | termos para buscar fotos do assunto, separados por `|`, começando pela cena que o título promete (ex.: delivery mais caro → `Entregador de Ifood | Entregador de app`; `NVIDIA Headquarters | Nvidia GPU`). Use palavras que estejam no título ou na linha fina. Elas preenchem o espaço em branco no fim da matéria. Prefira nomes de lugares, instituições e pessoas; em inglês costuma achar mais |
| `numeros` | não | até 4 linhas `valor | legenda` |
| `citacao` | não | `frase | autor` |
| `resumo` | sim (desde 13/12) | texto dos slides de resumo do Instagram (carrossel e post da notícia, `posts.mjs`): 90 a 110 palavras numa linha só, ` // ` separa os 2 parágrafos. Sem ele, os posts usam as primeiras frases do texto. O texto completo continua indo para o site e para o PDF |
| `em_uma_linha` | não | resumo de uma frase; vira o "Por que importa" do site |
| `chamada_insta` | não | frase curta e forte que abre o post do Instagram (até 110 letras, sem clickbait, sem travessão). Sem ela, o post abre com o título |
| `pergunta_insta` | não | tarja vermelha no alto da capa do post da notícia. Uma destas, igual: `Isso vai pesar no seu bolso?`, `Isso mexe nos seus direitos?`, `Quem paga essa conta?` ou `Isso é justo?`. Sem ela, sai pela etiqueta (Seu bolso / Seus direitos) |
| `pergunta_leitor` | não | pergunta de opinião (até 90 letras, neutra, responde em uma palavra) que fecha a legenda e o último slide do post, para puxar comentário. Sem ela: "E você, o que acha disso?" |
| `urgente` | não | `sim` só para fato grave e de última hora (morte, prisão, internação, ataque, renúncia, decisão que muda tudo). Ganha o selo 🚨 URGENTE no post. No máximo 1 ou 2 por edição |
| `fontes` | sim | uma por linha: `Veículo: o que foi usado`. Mínimo 2 |

**Texto da matéria (depois do `---`):**
- Parágrafos separados por uma linha em branco.
- Intertítulo: `## Título do intertítulo` (vira negrito no começo do parágrafo seguinte).
- Termine com `## O que muda agora`.
- Quadro: entre `:::quadro Título` e `:::`, com itens começando com `- ` ou `1. `. Use `**negrito**` no começo do item, se quiser.
- Entrevista (Convidado): cada pergunta como `## 1. Pergunta?` e a resposta nos parágrafos seguintes.
- Coluna: o programa marca sozinho como RASCUNHO para revisão do Matheus.
- **Nunca use travessão** (— ou –).

## 3. Bloco da agenda (o último)

```
=== AGENDA ===
---
- **Senado, 14h:** votação dos destaques do PLP 299/2026
- **Nvidia:** balanço do 3º trimestre após o fechamento
```

## O que o programa faz sozinho
Capa, sumário com números de página, cabeçalho e rodapé, capitular, colunas, página de Fontes (agrupada pela etiqueta de cada matéria), contracapa, cores e fontes da revista, e o PDF pronto para o site ler.

## Abertura (molde "edital", desde 11/12/2026)

No bloco `=== EDIÇÃO ===`, dois campos opcionais:

```
abertura_titulo: tudo tem número
abertura: bom dia. o imposto novo ganhou número, a Selic ficou onde estava e o Senado quer acabar com o prazo para punir estupro.
```

Sem eles, a abertura sai com as manchetes do dia. As `chamadas:` viram o "Giro rápido" e a 1ª `citacao:` vira as "Aspas do dia".
