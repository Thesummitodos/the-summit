# Coluna de economia do Henrique no edital (edição automática)

Aprovado pelo Henrique em 13/12/2026. De segunda a sexta, a edição automática (`.github/workflows/diario.yml`)
grava `edicoes-claude/pedidos/pedido-coluna-AAAA-MM-DD.txt` com os dados do dia (mercado, juro real, Focus,
as notícias de economia mais repercutidas com o resumo de cada veículo e a agenda). O Claude que escreve a
edição usa esse arquivo para escrever a coluna como **mais um bloco `=== MATÉRIA ===`, o último antes da
`=== AGENDA ===`**. Ela sai em uma página no edital, no site e num post próprio no Instagram às 21h.

## O que é a coluna

- Uma coluna curta, de **uma página**, que responde a uma pergunta: **o que pesa no bolso do leitor hoje?**
- Escolha UM assunto de economia do pedido que mexe com o dinheiro das pessoas (preço de combustível,
  comida, dólar, juros, crédito, cartão, impostos, salário, benefícios). Não repita uma notícia que já está
  na edição: se o assunto for o mesmo, mostre o lado do bolso que a matéria não mostrou.
- É opinião, assinada por Henrique Neves. Primeira pessoa com moderação ("na minha leitura"), frases curtas,
  tom de conversa, sem jargão sem explicação ("juro real, o que sobra depois da inflação").
- Expressões do Henrique que valem: "Vamos direto ao ponto.", "Traduzindo:", "Faça a conta:",
  "Minha leitura:". Termine com uma frase de posição clara, sem ficar em cima do muro.

## Regras de precisão

- Números, nomes, cargos e datas: só o que está no pedido da coluna ou no pedido da edição. Nunca invente
  número, declaração ou aspas. Cite o veículo no texto ("segundo a Folha e o Valor").
- Mínimo 2 fontes. Dados do Banco Central (Selic, Focus) e do IBGE (IPCA) contam como fonte.
- Sem travessão (— ou –). Sem emoji. Sem conselho de investimento (ação, cripto, fundo): no máximo dicas
  gerais de consumo e crédito ("se der para adiar a compra parcelada, adie").
- Os números do mercado são do fechamento do dia anterior: diga "na sexta (11)", "ontem (15)" etc.
  Lembre que a coluna é lida de manhã, no dia da edição: "hoje" é o dia da edição.

## Formato do bloco

```
=== MATÉRIA ===
secao: Coluna
etiqueta: Seu bolso · Economia
autor: Henrique Neves
revisada: sim
titulo: O petróleo despencou. A gasolina não cai hoje
linha_fina: A folga veio de fora, mas quem decide o preço na bomba é a Petrobras. E o que pesa mesmo no seu mês continua sendo o juro.
chamada_insta: O petróleo despencou. A gasolina não cai hoje
numeros:
- -6% | Petróleo Brent na sexta (11)
- R$ 5,75 | Dólar no fechamento de sexta
- 13,75% | Selic, ao ano
- 8,5% | Juro real, já tirada a inflação
em_uma_linha: O petróleo deu uma folga, o juro não. Por enquanto, quem manda no seu mês é o Banco Central, não o barril.
resumo: O petróleo Brent caiu cerca de 6% na sexta (11), para US$ 84,77. A Petrobras não anunciou mudança no preço da gasolina nem do diesel: a queda abre espaço para um corte, mas espaço não é corte. // Com a Selic em 13,75% e a inflação em 4,82%, o juro real fica perto de 8,5%. Cartão parcelado, cheque especial e financiamento continuam caros. Se der para adiar a compra grande parcelada, adie.
fontes:
- Gazeta Mercantil: queda do Brent na sexta (11)
- TV Sim Brasil: queda do Brent e Petrobras sem reajuste
- Banco Central: Selic e Boletim Focus
- IBGE: IPCA em 12 meses
---
Vamos direto ao ponto. Na sexta (11), o barril do petróleo Brent caiu cerca de 6%...

## Gasolina mais barata, só depois
Não de imediato. A Petrobras não anunciou mudança...

## O dólar na semana
...

## O que pesa de verdade
...

## O que isso muda pra você
...

:::quadro Para acompanhar
- **Hoje (14), 8h30:** o Banco Central divulga o Boletim Focus.
- **Petrobras:** qualquer anúncio de preço nos combustíveis.
:::

Minha leitura: o petróleo deu uma folga, o juro não. Por enquanto, quem manda no seu mês é o Banco Central, não o barril.
```

- **Texto: 1.800 a 2.300 caracteres** (contando o quadro). Mais que isso não cabe numa página.
- 1 parágrafo de abertura sem intertítulo, depois 3 ou 4 intertítulos curtos (`## ...`), um deles
  "O que isso muda pra você". **Intertítulo nunca termina com "?"** (o programa trata como pergunta de
  entrevista e ele fica solto na página). Cada parágrafo com 2 a 4 frases.
- `:::quadro Para acompanhar` com 1 a 3 itens da agenda que mexem com o assunto.
- O último parágrafo começa com "Minha leitura:" e é igual ao `em_uma_linha`.
- `titulo`: até 60 letras, forte, sem clickbait. `chamada_insta`: igual ao título ou parecida.
- `resumo`: 2 partes separadas por ` // `, cada uma com 35 a 55 palavras. A 1ª conta o que aconteceu; a 2ª, o
  que pesa no bolso. Elas viram os slides 2 e 3 do post do Instagram.
- `numeros`: exatamente 4, todos tirados do pedido.
- Sem `foto:` (a foto da coluna é o retrato do Henrique, que o programa põe sozinho).
- Não ponha a coluna em `chamadas` nem conte como notícia na `abertura` ou na legenda do carrossel.
