# Radar de economia (para os seus vídeos)

Robô do Telegram só seu, separado da The Summit e do robô da coluna. **3 vezes por dia (perto das 9h, 13h e 18h)** ele manda:

1. **As notícias de economia mais quentes do dia** (até 8): quantos veículos deram cada assunto (🔥), 🆕 quando não estava na rodada anterior, 💰 quando mexe no bolso (preço, juros, salário, imposto, dívida...), um resumo, os links e uma **ideia de abertura para o vídeo**. No alto vêm dólar, Ibovespa e petróleo; no fim, os **posts de economia mais comentados no Reddit brasileiro** (r/investimentos, r/farialimabets, r/brasil, r/conversas) e o que está **em alta nas buscas do Google** (só o que for de economia). Assunto que o **Poder360** ou a **InfoMoney** deram sobe na lista, e o link deles vem primeiro. **UOL nunca entra.**
2. **A pauta do vídeo do assunto nº 1**: como cada veículo deu a notícia, com a estrutura sugerida de um vídeo de 60 segundos.
3. **Um arquivo para o Claude** (`roteiro-economia-...txt`): mande o arquivo no Claude e escreva "roteiro do vídeo" (ou "roteiro do assunto 3"). As instruções já vão dentro do arquivo: ele devolve o roteiro, 3 títulos de capa, a legenda e as hashtags. Sem custo extra (usa a sua assinatura).

Não usa IA e não tem custo (roda no GitHub Actions, menos de 1 minuto por rodada). Lê os mesmos sites do robô da coluna (`coluna/fontes.json`).

## Como ligar (uma vez só)

1. No Telegram, abra o **@BotFather**, mande `/newbot`, escolha um nome (ex.: "Radar Economia Henrique") e um usuário terminado em `bot`. Ele responde com um **token**. **Não cole o token no chat com o Claude.**
2. Abra o robô novo (link na mensagem do BotFather) e toque em **Iniciar**.
3. No GitHub (conta Thesummitodos): repositório **the-summit → Settings → Secrets and variables → Actions → New repository secret**. Nome: `RADAR_ECO_TELEGRAM_TOKEN`, valor: o token.
4. **Actions → Radar de economia → Run workflow**. As mensagens chegam em 1 minuto. A primeira traz no fim o número da conversa: crie mais um secret, `RADAR_ECO_CHAT_ID`, com esse número.

## Ligar o Reddit (opcional, uma vez só)

O Reddit não deixa robô ler sem login, então é preciso uma chave de graça:

1. Entre no Reddit (no computador) e abra **https://www.reddit.com/prefs/apps**.
2. Clique em **"create another app..."** (ou "are you a developer? create an app...").
3. Preencha: nome `radar-economia`, marque **script**, em *redirect uri* ponha `http://localhost:8080`. Clique em **create app**.
   - Se o Reddit pedir para preencher um formulário de acesso à API antes, preencha (uso pessoal, só leitura, poucas chamadas por dia) e espere a liberação.
4. Aparecem dois códigos: o que fica **embaixo do nome do app** (curto) é o *client id*; o do campo **secret** é o segredo. **Não cole no chat com o Claude.**
5. No GitHub (the-summit → Settings → Secrets and variables → Actions) crie `REDDIT_CLIENT_ID` e `REDDIT_CLIENT_SECRET`.

Sem esses secrets o radar funciona igual, só sem a parte do Reddit.

**Instagram:** não tem como. O Instagram não oferece lista de "mais comentados", e ler sem login é bloqueado e proibido pelas regras dele.

## Pedir um radar na hora

GitHub (site ou app do celular) → **Actions → Radar de economia → Run workflow**.

## Ajustes (arquivo `radar-economia/config.json`)

- `quantidade`: quantos assuntos por rodada.
- `palavrasBolso`: assuntos que sobem na lista e ganham 💰.
- `preferidos`: seus veículos favoritos (sobem na lista). `bloqueados`: veículos que nunca entram.
- `reddit`: comunidades lidas e quantos posts mostrar.
- Os sites lidos ficam em `coluna/fontes.json` (valem também para o robô da coluna).
- `aberturas`: as frases de abertura sugeridas (troque pelas suas).
- `estrutura` e `instrucoesClaude`: o roteiro sugerido e o pedido que vai para o Claude.
- **Horários**: em `.github/workflows/radar-economia.yml`, linha `cron: '47 11,15,20 * * *'` (em UTC; Brasília = UTC − 3).

Teste no computador (só mostra, não envia): `node radar-economia/radar-eco.mjs --seco`
