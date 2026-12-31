# Caixa de peças de massinha: guia para montar cenas
Gerado por `guia.py`; não editar à mão. O roteiro é um JSON: `{"cenas":[...]}`. Só use nomes desta lista; `filme.py valida` recusa o resto.

- **cenario** (50): `rua`, `praia`, `sala`, `cozinha`, `loja`, `hospital`, `escola`, `gabinete`, `ponto_onibus`, `estudio`, `palacio`, `congresso`, `plenario`, `tribunal`, `delegacia`, `mundo`, `bolsa_sobe`, `bolsa_cai`, `banco`, `supermercado`, `feira`, `posto`, `igreja`, `vaticano`, `natal`, `escritorio`, `fabrica`, `obra`, `predios`, `favela`, `metro`, `transito`, `aeroporto`, `fazenda`, `porto`, `floresta`, `cristo`, `pao_de_acucar`, `estadio`, `palco`, `digital`, `p_moedas`, `p_sobe`, `p_desce`, `p_calendario`, `p_balanca`, `p_votacao`, `p_antes_agora`, `p_lampadas`, `p_final`
- **quem** (23): `reporter`, `avo`, `avo_homem`, `cuidadora`, `comerciante`, `moco`, `moca`, `crianca`, `medica`, `operario`, `autoridade`, `juiza`, `padre`, `policial`, `bombeiro`, `gari`, `agricultor`, `motoboy`, `executiva`, `professora`, `turista`, `papai_noel`, `torcedor`
- **objeto** de mão (28): `microfone`, `celular`, `cartaz`, `papel`, `dinheiro`, `copo`, `leque`, `sorvete`, `guarda_chuva`, `sacola`, `balde`, `lanterna`, `martelo`, `bebe`, `cartao`, `carteira`, `presente`, `livro`, `mala`, `pasta`, `megafone`, `bola`, `espiga`, `cesta`, `seringa`, `panela`, `chave`, `vassoura`
- **chao** (14, até 2 por cena): `moedas`, `cofre`, `botijao`, `caixas`, `cone`, `ventilador`, `urna`, `barris`, `arvore_natal`, `cofrinho`, `papelada`, `carrinho`, `lixeira`, `berco`
- **gesto** (13): `parado`, `fala`, `acena`, `aponta`, `aponta_cima`, `pensa`, `cintura`, `comemora`, `susto`, `dar_ombros`, `pare`, `testa`, `anda`
- **expressao** (10): `neutra`, `feliz`, `triste`, `preocupada`, `assustada`, `brava`, `surpresa`, `cansada`, `aliviada`, `desconfiada`
- **movel** (2): `balcao`, `mesa` | **clima** (3): `chuva`, `alagado`, `confete` | **plano**: `geral`, `medio`, `perto`

## Regras
- Até 3 pessoas por cena. Balão até 16 letras, letreiro até 30, escrito em objeto até 14. Cena com balão não mostra placa.
- Cenários `p_...` são painéis sem gente: letreiro = `"NÚMERO|legenda"`. Em `p_votacao`, `"SIM 69|NÃO 2"`.
- Pessoas são sempre genéricas. Nunca representar uma pessoa real nem dar a ela fala que não consta na fonte.
- Número, nome e fala só se estiverem na matéria. Morte, violência sexual, guerra com vítimas e tragédia não viram massinha.
- Terminar com `p_final` (logo oficial).

## Exemplo
```json
{"cenas":[{"id":"c01","cenario":"supermercado","pessoas":[{"quem":"cuidadora","objeto":"cesta","gesto":"susto","expressao":"surpresa"}],"balao":{"texto":"QUE CARO!","quem":0}},
{"id":"c02","cenario":"p_sobe","letreiro":"+11%|CEIA DE NATAL","pessoas":[]},{"id":"c03","cenario":"p_final","pessoas":[]}]}
```
