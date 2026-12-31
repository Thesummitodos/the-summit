import sys; sys.path.insert(0, __file__.rsplit("/",1)[0])
from pecas_noticias import *
import filme
L=lambda d:", ".join(f"`{k}`" for k in d)
t=f"""# Caixa de peças de massinha: guia para montar cenas
Gerado por `guia.py`; não editar à mão. O roteiro é um JSON: `{{"cenas":[...]}}`. Só use nomes desta lista; `filme.py valida` recusa o resto.

- **cenario** ({len(CENARIOS)}): {L(CENARIOS)}
- **quem** ({len(ELENCO)}): {L(ELENCO)}
- **objeto** de mão ({len(OBJETOS)}): {L(OBJETOS)}
- **chao** ({len(CHAO)}, até 2 por cena): {L(CHAO)}
- **gesto** ({len(GESTOS)}): {L(GESTOS)}
- **expressao** ({len(EXPRESSOES)}): {L(EXPRESSOES)}
- **movel** ({len(MOVEIS)}): {L(MOVEIS)} | **clima** ({len(CLIMAS)}): {L(CLIMAS)} | **plano**: {L(filme.PLANOS)}

## Regras
- Até 3 pessoas por cena. Balão até {filme.MAX['balao']} letras, letreiro até {filme.MAX['letreiro']}, escrito em objeto até {filme.MAX['escrito']}. Cena com balão não mostra placa.
- Cenários `p_...` são painéis sem gente: letreiro = `"NÚMERO|legenda"`. Em `p_votacao`, `"SIM 69|NÃO 2"`.
- Pessoas são sempre genéricas. Nunca representar uma pessoa real nem dar a ela fala que não consta na fonte.
- Número, nome e fala só se estiverem na matéria. Morte, violência sexual, guerra com vítimas e tragédia não viram massinha.
- Terminar com `p_final` (logo oficial).

## Exemplo
```json
{{"cenas":[{{"id":"c01","cenario":"supermercado","pessoas":[{{"quem":"cuidadora","objeto":"cesta","gesto":"susto","expressao":"surpresa"}}],"balao":{{"texto":"QUE CARO!","quem":0}}}},
{{"id":"c02","cenario":"p_sobe","letreiro":"+11%|CEIA DE NATAL","pessoas":[]}},{{"id":"c03","cenario":"p_final","pessoas":[]}}]}}
```
"""
open(__file__.rsplit("/",1)[0]+"/GUIA-PECAS.md","w").write(t); print("CONTA",len(CENARIOS),len(ELENCO),len(OBJETOS),len(CHAO),len(GESTOS),len(EXPRESSOES),len(CLIMAS))
