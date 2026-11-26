# Robô da coluna de economia

Todo dia às **18h** (horário de Brasília) chegam 3 mensagens no Telegram:

1. **Mercado + sugestão de pauta**: dólar, euro, Ibovespa, S&P 500, petróleo, Selic, IPCA em 12 meses e as previsões do Boletim Focus (com seta quando mudaram na semana). Depois vem a sugestão de tema para a coluna (o assunto que mais veículos deram), como cada jornal tratou o tema, outras 2 opções e os "ganchos do dia" (dólar ou Bolsa com movimento forte, Focus mudando, Copom/IBGE no dia seguinte).
2. **Notícias mais repercutidas** nas últimas 24 horas, com links para cada veículo.
3. **Agenda econômica dos próximos 7 dias**: Copom, Boletim Focus, divulgações do IBGE (IPCA, PIB, desemprego...), comissões de economia da Câmara e do Senado.

4. **Sua coluna pronta**: um rascunho completo (título, abertura com o assunto do dia, citação de um veículo, mercado, juro real, Focus, outros temas, agenda e fechamento), montado sem IA com as frases do arquivo `coluna/estilo.json`.

5. **Arquivo para o Claude** (`pedido-coluna-AAAA-MM-DD.txt`): para os dias em que você quer análise crítica de verdade. Encaminhe o arquivo ao projeto "Coluna de Economia" no seu Claude e ele devolve a coluna pronta, com impacto, riscos e o outro lado. Sem custo extra (usa a sua assinatura).

## Projeto "Coluna de Economia" no Claude (uma vez só)

1. No Claude (site ou app), **Projetos → Novo projeto**, nome "Coluna de Economia".
2. Em **Instruções do projeto**, cole todo o texto de `coluna/INSTRUCOES-CLAUDE.md`.
3. Em **Arquivos do projeto**, anexe 2 ou 3 colunas suas já publicadas: o Claude imita o seu tom.
4. Todo dia que quiser: abra o projeto, anexe o arquivo do Telegram e mande "coluna de hoje".

## Seu jeito de escrever (arquivo `coluna/estilo.json`)

Cada parte da coluna sorteia uma frase de uma lista (aberturas, pontes, fechamentos...). O sorteio muda a cada dia. Para a coluna soar como você, troque as frases pelas suas expressões; em `vicios`, ponha palavras que você costuma trocar (ex.: `"importante": "fundamental"`). Em `assinatura`, o seu nome como sai no jornal.

Não usa IA e não tem custo (roda no GitHub Actions, uns 30 segundos por dia).

## Como ligar (uma vez só)

1. No Telegram, abra o **@BotFather**, mande `/newbot`, escolha um nome (ex.: "Minha Coluna de Economia") e um usuário terminado em `bot`. Ele responde com um **token** (uma senha comprida). **Não cole o token no chat com o Claude.**
2. Abra o robô novo (o link aparece na mensagem do BotFather) e toque em **Iniciar**.
3. No GitHub: repositório → **Settings → Secrets and variables → Actions → New repository secret**. Nome: `COLUNA_TELEGRAM_TOKEN`, valor: o token.
4. **Actions → Coluna de economia → Run workflow**. As mensagens chegam em menos de 1 minuto. A primeira traz no fim o número da conversa: crie mais um secret, `COLUNA_CHAT_ID`, com esse número (sem ele, o robô pode não achar a conversa depois de alguns dias).

Pronto: a partir daí chega sozinho todo dia às 18h (o GitHub às vezes atrasa alguns minutos).

## Ajustes (arquivo `coluna/fontes.json`)

- **fontes**: os sites lidos. Para acrescentar um, copie uma linha e troque nome e endereço do RSS.
- **pauta**: palavras que contam como economia (para os sites que falam de tudo).
- **fora**: palavras que tiram a notícia (futebol, novela, promoção...).
- **copom**: dias em que o Copom anuncia a Selic. Atualizar em junho de cada ano, quando o Banco Central divulga o calendário do ano seguinte (já tem até dezembro de 2027).
- **datasExtras**: lembretes seus na agenda, ex.: `"datasExtras": { "2026-12-15": "Sai a ata do Copom" }`.
- **Horário**: em `.github/workflows/coluna.yml`, linha `cron: '50 20 * * *'` (é em UTC: 20h50 UTC = 17h50 de Brasília).

Teste no computador (só mostra, não envia): `node coluna/coluna.mjs --seco`
