# The Summit: o projeto completo

*Documento de referência, atualizado em 7 de dezembro de 2026. Reúne tudo o que existe no projeto: a revista, o site, os robôs, as automações, as contas e o que ainda falta fazer. O dia a dia de cada sessão continua no `HISTORICO.md` da raiz do repositório.*

---

## 1. O que é

**The Summit** é uma revista digital diária de **política, economia, religião e direito** ("temas juntos e misturados"). Sai uma edição por dia em PDF (estilo revista impressa, A4, cerca de 25 a 40 páginas) e cada matéria também vai para o site.

| Quem | Papel |
|---|---|
| **Matheus Senra** | Fundador e editor. Aprova a seleção do dia, escreve/cola colunas, publica. |
| **Henrique Neves** | Parte técnica e colunista de economia. Também tem uma coluna num jornal (fora da The Summit). |
| **Brenda Senra, Lennon Romão** | Colunistas (retratos em `public/uploads/autores/`). |
| **Claude** | Programa e mantém tudo; em alguns dias escreve a coluna do Henrique a partir dos dados do robô. |

Regras da marca que não mudam:
- O nome visível é **"The Summit"** (nunca trocar o nome nem o título da home). "The Summit Brasil" existe só escondido no schema (`alternateName`).
- Cores: creme `#F2EEE7`, preto `#191612`, dourado `#E2A23B`, vermelho `#B3321F`, cinza `#5E574F`, verde `#2F6B3A`, bege `#D6CDBF`, linha `#D9D2C5`.
- Fontes: **PT Serif** (títulos e texto) e **PT Sans Narrow** (rótulos, cabeçalhos).
- Sem travessão nos textos (vira vírgula). Fotos só de fonte livre (Wikimedia Commons com licença livre, agências oficiais). **Foto de jornal comercial (Folha, G1, Reuters, AFP, Getty) não entra** (direito autoral, Lei 9.610/98).

---

## 2. Visão geral: como uma edição nasce

```
 Notícias do dia (RSS de ~25 veículos)
            │
            ▼
 📰 Seleção do dia no Telegram  ──►  Matheus marca ✅ / ❌, adiciona link, cola colunas
            │
            ▼
 🤖 "Fazer a revista sozinho"  ──►  o robô lê as agências livres e reescreve (sem IA, redator.mjs)
            │                         (ou: "Pedido para o Claude" → Claude do Matheus escreve → manda o arquivo de volta)
            ▼
 🛠️ Montador  ──►  PDF da revista (Chrome headless + molde.css), fotos do Commons conferidas pelo CLIP
            │
            ├──► PDF chega no Telegram (botões: Publicar, Tirar matérias, Adicionar/Editar coluna, Corrigir)
            ├──► ~25 min depois: 2ª versão com fotos escolhidas pela IA (Ollama + CLIP)
            ▼
 🌐 Publicar no site  ──►  um commit na main (matérias, fotos, PDF, edição) → Cloudflare reconstrói o site
            │
            ▼
 ✉️ Newsletter (Brevo)  ──►  6h10, ou logo depois do Publicar se a edição sair mais tarde
```

Tudo roda **na nuvem** (Cloudflare + GitHub Actions). O computador pode ficar desligado.

---

## 3. Onde fica cada coisa

- **Repositório:** GitHub `Thesummitodos/the-summit` (privado, branch `main`). É a fonte única de tudo.
- **Site no ar:** https://thesummitbrasil.com.br (e www). Painel do editor: https://thesummitbrasil.com.br/admin
- **Hospedagem:** Cloudflare Pages, projeto `the-summit`. Cada push na `main` publica o site em 1 a 2 minutos.
- **Memória do robô:** um Gist secreto da conta da marca, "The Summit: memória do robô do Telegram" (`estado.json`, `numero.json`, `radar.json`, `fotos-usadas.json`).
- **Computador do Henrique:** passou para Linux em 30/11/2026. Basta clonar o repositório (ver seção 12).

### Estrutura do repositório

| Pasta / arquivo | O que é |
|---|---|
| `src/` | O site (Astro): páginas, layout, componentes, estilos. |
| `content/materias/` | Uma matéria por arquivo: `AAAA-MM-DD-slug.md`. |
| `content/edicoes/` | Uma edição por arquivo: `AAAA-MM-DD.md` (número, PDF, páginas ligadas às matérias). |
| `content/videos/`, `content/config/site.yml` | Vídeos e configurações (WhatsApp, Instagram, e-mail, Quem somos). |
| `public/uploads/` | Fotos das matérias (`AAAA-MM-DD/`), PDFs (`edicoes/`), retratos (`autores/`). |
| `public/dados/focus.json` | Cópia do Boletim Focus (o servidor do BC recusa a Cloudflare). |
| `functions/api/` | Funções da Cloudflare: login do painel (`auth.js`, `callback.js`), robô do Telegram (`telegram.js`), cotações (`cotacoes.js`), inscrição na newsletter (`newsletter.js`). |
| `bot/robo/` | O robô da revista: `robo.mjs` (cérebro), `redator.mjs` (reescreve sem IA), `publicar.mjs` (sobe no site), receita para o Claude. |
| `bot/montador/` | Monta o PDF: `montar.mjs`, `molde.css`, cache de fotos. |
| `bot/ia-fotos/` | Escolha de fotos com IA (Ollama + CLIP). |
| `bot/newsletter/` | Newsletter diária (Brevo). |
| `bot/pauta-do-dia/` | Mercado, notícias por editoria e agenda (usado pelo robô). |
| `radar/` | Radar de notícias da revista + `radar/insta/` (posts e vídeos do Instagram, fotos, tradução). |
| `coluna/` | Robô da coluna de economia do Henrique (separado da revista). |
| `radar-economia/` | Robô do radar de economia para vídeos do Henrique (separado da revista). |
| `scripts/` | `importar-edicao.mjs` (lê um PDF e cria as matérias), `check-links.mjs`. |
| `.github/workflows/` | Todas as automações (seção 9). |
| `docs/` | Documentos de apoio (este arquivo, guias antigos). |
| `HISTORICO.md` | Diário oficial do projeto, sessão por sessão. **Toda sessão nova do Claude começa lendo ele** (instrução no `CLAUDE.md`). |
| `MANUAL-MATHEUS.md`, `PUBLICACAO.md`, `GUIA-DO-AGENTE-THE-SUMMIT.md`, `README.md` | Manuais para o Matheus e guias antigos. |

---

## 4. O site

- **Tecnologia:** Astro 6 (site estático), Decap CMS 3.17 como painel (login pelo GitHub com OAuth próprio nas funções da Cloudflare), Cloudflare Pages.
- **Páginas:** home (manchete, destaques, "Últimas", edição de hoje), `/materia/slug`, `/editoria/...`, `/edicao` (folhear a edição do dia e baixar o PDF), `/edicoes` (arquivo), `/autor/...`, `/cotacoes`, `/busca`, `/videos`, RSS, sitemap, `robots.txt`, `/llms.txt`.
- **Cotações (`/cotacoes` e faixa do alto):** 20 indicadores do Banco Central (dólar, euro, libra, iene, Selic, CDI, poupança, TR, IPCA, IPCA-15, IGP-M, INPC, desemprego, IBC-Br, PIB, dívida/PIB, reservas, commodities) + tabela do Boletim Focus.
- **SEO e IAs:** Google Search Console e Publisher Center, Bing Webmaster, schema NewsArticle/NewsMediaOrganization, Open Graph, página de autor, `/llms.txt`. Robôs de IA liberados (GPTBot, ClaudeBot, PerplexityBot etc. já visitam).
- **Edição com data futura** fica escondida até o dia dela; o *Rebuild diário* (0h05 e 6h05) vira a edição do dia.
- Fotos em pé enquadradas pelo rosto (`object-position: 50% 22%`).
- **Números:** 14 edições e 230 matérias publicadas até 07/12/2026. Última: **Nº 19, 07/12/2026**.

### Formato de uma matéria (`content/materias/AAAA-MM-DD-slug.md`)
Cabeçalho com `titulo`, `slug`, `linha_fina`, `editoria` (politica, economia, direito, rio, mundo, religiao, colunas), `tag`, `data_publicacao`, `edicao`, `autor`, `status` (publicado/rascunho), `destaque`, `imagem` (arquivo, crédito, alt), `fontes`, `por_que_importa`, `numeros`, `citacao`; depois o texto em Markdown (intertítulos com `##`).

---

## 5. O robô da revista (Telegram)

**Como funciona por dentro:** o Telegram manda cada mensagem para a Cloudflare (`functions/api/telegram.js`). O que é simples (menu, ✅/❌, colar coluna) é respondido na hora. O que dá trabalho chama o GitHub Actions (`robo.yml`), que roda `node bot/robo/robo.mjs --nuvem` e responde no grupo em 1 a 5 minutos.

**Grupo:** "Radar The Summit" no Telegram.

### Menu e botões
- **📡 Radar agora (com posts):** as 10 notícias mais importantes + carrossel e posts do Instagram + vídeos (Radar e Plantão). Só na mão desde 27/11 (economiza minutos).
- **📰 Seleção do dia:** lista por editoria (Brasil, Economia e Mercados, Direito, Rio, Mundo, Religião) com ✅/❌ em cada notícia.
- **➕ Adicionar notícia** (manda o link), **✍️ Adicionar coluna** (nome do colunista, depois o texto; 1ª linha = título; "Terminei"), **✏️ Editar coluna inserida** (colar de novo ou apagar), **📝 Observação para o Claude**.
- **🤖 Fazer a revista sozinho:** sem IA; lê as agências livres (Agência Brasil, Agência Senado, Agência Câmara, Vatican News etc.), reescreve com variações (`redator.mjs`), traduz as estrangeiras, monta o PDF.
- **📨 Pedido para o Claude:** gera `pedido-edicao-N.txt` para o projeto "The Summit · Redação" no Claude do Matheus; o arquivo que o Claude devolve é mandado de volta ao robô, que monta a revista.
- **Depois do PDF:** 🌐 Publicar no site · ✂️ Tirar matérias (marca e remonta) · ✍️ Adicionar/Editar coluna (remonta sem passar pelo Claude) · Corrigir · 📕 Última revista · 📱 Posts.
- **⛔ Cancelar** em toda mensagem de "estou fazendo".

### Regras importantes
- **Número da edição** só avança quando a edição é **publicada no site** (o `numero.json` do Gist muda no 🌐 Publicar). Edição montada e não publicada não gasta número. Se publicar fora do robô, atualizar o `numero.json` à mão.
- **Data da edição** (corrigido em 07/12): montada **à noite**, leva a data de amanhã; montada **de madrugada ou de manhã (antes do meio-dia)**, leva a data de hoje e cobre as notícias de ontem.
- Edição nova começa sem colunas antigas (só ficam as coladas nas últimas 12 horas).
- Colunas entram como foram escritas (revisadas), sem selo de rascunho.

### A revista em PDF (montador)
- Capa com foto e manchete, sumário (1 página ou 2 colunas), matérias em 2 colunas com capitular, linha fina, números em destaque, citação, quadros, "Em uma linha"/"Contexto", agenda do dia seguinte, fontes por matéria, página "The Summit" e contracapa.
- Foto de abertura em uma de 8 posições (sorteio pela data, sem repetir a anterior); foto extra dentro do texto na última página da matéria; fotos nunca cortadas nem esticadas.
- **Fotos:** Wikimedia Commons (só licenças livres) ou agências oficiais com crédito liberado. O **CLIP** confere toda foto principal (recusa gráfico, documento, mapa, pintura). A rodada com **IA** (Ollama + gemma3:4b + CLIP) manda uma 2ª versão ~25 min depois, limitada a 35 rodadas por mês. **Mesma foto não repete por 30 dias.** As fotos dos veículos comerciais servem só de referência para achar uma foto livre parecida.

### Publicar no site
`bot/robo/publicar.mjs` transforma a edição em matérias do site, baixa as fotos, junta o PDF e grava tudo num commit só na `main`. Depois chama a newsletter, se já passou das 6h.

---

## 6. Newsletter (Brevo)

- E-mail diário às **6h10** (ou logo depois do Publicar): saudação, dólar, euro, Selic e IPCA, resumão de até 8 matérias, "Também na edição" e botão para ler a revista em `/edicao`. **Sem PDF anexado** (o Brevo só aceita até 4 MB).
- Cada edição é enviada **uma vez só**.
- Inscrição pelo site: caixinha "Assinar" → `functions/api/newsletter.js` → e-mail de confirmação do Brevo (double opt-in).
- Remetente `newsletter@thesummitbrasil.com.br`, lista nº 3 "Newsletter The Summit".
- Teste na mão: Actions → Newsletter → Run workflow → modo `teste` (manda só para o e-mail de teste), `previa` (não manda), `enviar` (lista inteira), `diagnostico`.
- Guia: `bot/newsletter/LEIA-ME.md`.

---

## 7. Robô da coluna de economia do Henrique (separado da revista)

Para a coluna diária do Henrique num jornal. Código em `coluna/`, workflow `coluna.yml`. **Ligado desde 26/11.**

Todo dia às **18h** manda no Telegram (robô próprio):
1. **Mercado + sugestão de pauta:** dólar, euro, Ibovespa, S&P 500, Brent, Selic, IPCA 12 meses, Focus com seta da semana; o assunto mais repercutido, como cada jornal tratou, outras opções e os "ganchos do dia".
2. **12 notícias de economia** mais repercutidas em 24 h, com links.
3. **Agenda de 7 dias:** Copom, Focus, IBGE, comissões de economia da Câmara e do Senado.
4. **"Sua coluna pronta":** rascunho sem IA, com as frases de `coluna/estilo.json`.
5. **Arquivo para o Claude** (`pedido-coluna-AAAA-MM-DD.txt`): encaminhar ao projeto "Coluna de Economia" no Claude (instruções em `coluna/INSTRUCOES-CLAUDE.md`) para a coluna com análise crítica.

Ajustes em `coluna/fontes.json` (sites, palavras de pauta, palavras de fora, datas do Copom até dez/2027, lembretes). Guia: `coluna/LEIA-ME.md`.

---

## 8. Radar de economia para vídeos do Henrique (separado da revista)

Criado em 06/12. Código em `radar-economia/`, workflow `radar-economia.yml`. **Ainda não ligado** (falta criar o robô, seção 13).

**3 vezes por dia (perto das 9h, 13h e 18h)** manda:
1. **As notícias de economia mais quentes do dia** (até 8): 🔥 conforme o número de veículos, 🆕 se é novo desde a rodada anterior, 💰 se mexe no bolso, resumo, links e uma **ideia de abertura para o vídeo**. No alto, dólar, Ibovespa e petróleo. No fim, os posts de economia **mais comentados no Reddit** brasileiro (se ligado) e o que está **em alta no Google**. Poder360 e InfoMoney têm prioridade; UOL nunca entra.
2. **Pauta do vídeo do assunto nº 1:** como cada veículo deu a notícia + estrutura de um vídeo de 60 s.
3. **Arquivo para o Claude** (`roteiro-economia-...txt`): mandar no Claude com "roteiro do vídeo"; volta roteiro, 3 títulos de capa, legenda e hashtags.

Reaproveita a leitura de notícias do robô da coluna (`coluna/coluna.mjs` exporta as funções). Ajustes em `radar-economia/config.json` (quantidade, palavras de bolso, aberturas, estrutura, instruções do Claude). Guia: `radar-economia/LEIA-ME.md`.

---

## 9. Automações (GitHub Actions)

Horários em UTC no arquivo; aqui já em horário de Brasília.

| Workflow | Quando roda | O que faz |
|---|---|---|
| **Robô do Telegram** (`robo.yml`) | Chamado pela Cloudflare a cada toque | Seleção, revista, montagem, publicação, posts, vídeos, fotos com IA. |
| **Radar de notícias** (`radar.yml`) | Só na mão (botão 📡) | Notícias do momento + posts e vídeos do Instagram. |
| **Newsletter** (`newsletter.yml`) | 6h10 e depois do Publicar | Envia a edição do dia pelo Brevo. |
| **Rebuild diário** (`rebuild-diario.yml`) | 0h05 e 6h05 | Reconstrói o site para virar a edição do dia. |
| **Focus** (`focus.yml`) | Dias úteis, 9h e 13h | Grava as projeções do Boletim Focus para o site. |
| **Coluna de economia** (`coluna.yml`) | Todo dia, ~18h | Robô da coluna do Henrique. |
| **Radar de economia** (`radar-economia.yml`) | ~9h, 13h e 18h | Radar de vídeos do Henrique (sem token, só avisa). |
| **Importar edição do PDF** (`importar-edicao.yml`) | Quando muda `content/edicoes/` | Lê um PDF publicado pelo painel e cria as matérias (como rascunho). |
| **Inscrição na newsletter** (`inscricao-newsletter.yml`) | Caminho reserva | Inscreve no Brevo pelo GitHub (hoje não é usado). |
| **Configurar Brevo** (`configurar-brevo.yml`) | Na mão | Cria/ajusta lista, modelo e remetente no Brevo. |
| **Teste das fotos com IA** (`ia-fotos-teste.yml`) | Na mão | Testa a escolha de fotos. |

O repositório é privado: são **2.000 minutos grátis por mês** de Actions. A rodada de fotos com IA é a mais cara (~22 min).

---

## 10. Contas e segredos

Todas as contas são **da marca**, no Gmail `TheSummitodos@gmail.com`: Gmail, GitHub **Thesummitodos**, Cloudflare (DNS + Pages), Brevo, Registro.br (domínio pago pelo Henrique, **vence 16/11/2027**).

> **Nunca colar senha ou token no chat com o Claude.** Segredos ficam só nos lugares abaixo.

**Secrets do GitHub** (repositório → Settings → Secrets and variables → Actions):

| Nome | Para quê |
|---|---|
| `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID` | Robô e radar da revista. |
| `ROBO_GIST_ID`, `ROBO_GIST_TOKEN` | Memória do robô (Gist). |
| `BREVO_API_KEY`, `BREVO_LISTA`, `NEWSLETTER_REMETENTE`, `NEWSLETTER_TESTE` | Newsletter. |
| `CF_DEPLOY_HOOK` | Rebuild diário (opcional; sem ele faz um commit vazio). |
| `COLUNA_TELEGRAM_TOKEN`, `COLUNA_CHAT_ID` | Robô da coluna. |
| `RADAR_ECO_TELEGRAM_TOKEN`, `RADAR_ECO_CHAT_ID` | Radar de economia (a criar). |
| `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` | Reddit no radar de economia (opcional). |

**Variáveis da Cloudflare** (Workers & Pages → the-summit → Settings): `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (login do painel), `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`, `ROBO_SEGREDO`, `GITHUB_TOKEN_ROBO`, `ROBO_GIST_ID`, `BREVO_API_KEY`, `BREVO_LISTA`, `BREVO_DOI_TEMPLATE`. Segredo novo na Cloudflare só vale depois de republicar o site.

---

## 11. Como fazer as tarefas mais comuns

**Fazer a edição do dia (Matheus ou Henrique, pelo Telegram):**
1. Menu → 📰 Seleção do dia. Marcar ✅/❌.
2. ✍️ Adicionar coluna para cada colunista (nome, texto, Terminei).
3. 🤖 Fazer a revista sozinho (3 a 5 min). Conferir o PDF.
4. Se precisar: ✂️ Tirar matérias, ✏️ Editar coluna.
5. 🌐 Publicar no site. A newsletter sai sozinha.

**Corrigir algo no site:** pelo painel (`/admin`) ou pedindo ao Claude (ele edita o arquivo e manda para a `main`).

**Edição esquecida ou feita fora de hora:** o Claude consegue acionar o robô pela nuvem com os mesmos toques do Telegram (feito na Nº 19, 07/12) ou publicar a partir de um PDF (feito nas Nº 12 e 13).

**Coluna do Henrique com análise:** mandar o `pedido-coluna-...txt` para o Claude (projeto "Coluna de Economia").

**Vídeo de economia:** mandar o `roteiro-economia-...txt` do radar para o Claude com "roteiro do vídeo".

---

## 12. Trabalhar no projeto (computador ou Claude)

- **Sessão do Claude:** sempre começa lendo o `HISTORICO.md`. Ao fim, pedir "atualiza o histórico". Para continuar no PC o que foi feito no celular: "puxa o que foi feito pelo celular" (faz `git pull`).
- **Computador (Linux):** instalar git, Node 22 e gh (`gh auth login` com a conta Thesummitodos). Depois: `git clone https://github.com/Thesummitodos/the-summit.git`, e `npm install` na raiz e em `bot/`, `bot/ia-fotos/`, `radar/insta/`.
- **Antes de mandar código:** sempre `git pull --rebase` (o Matheus publica pelo painel e o robô faz commits).
- **Testes sem enviar nada:** `node coluna/coluna.mjs --seco`, `node radar-economia/radar-eco.mjs --seco`, `node scripts/importar-edicao.mjs content/edicoes/AAAA-MM-DD.md --seco`.
- **Ver o site localmente:** `npm run build` e abrir `dist/`, ou `npm run dev`.
- A sessão do Claude na nuvem alcança o repositório e o GitHub Actions, mas **não** alcança o Gist nem o site no ar (bloqueio de rede). Para mexer no Gist, usar o PC.

---

## 13. Pendências (em 07/12/2026)

**Com o Henrique:**
1. **Ligar o radar de economia:** @BotFather → `/newbot` → secret `RADAR_ECO_TELEGRAM_TOKEN` → Actions → Radar de economia → Run workflow → secret `RADAR_ECO_CHAT_ID`. Reddit opcional (passo a passo no `radar-economia/LEIA-ME.md`).
2. Criar o projeto **"Coluna de Economia"** no Claude e anexar 2 ou 3 colunas antigas (para o tom ficar igual ao dele). Confirmar a assinatura que sai no jornal.
3. Testar o `GITHUB_TOKEN_ROBO` da Cloudflare (deu 401 em 30/11; tocar 📡 Radar; se falhar, gerar chave nova).
4. Cloudflare: ligar **Crawler Hints** e **Web Analytics**.
5. Search Console: solicitar indexação da home; Bing: enviar URL e sitemap.
6. Painel: preencher o link do canal de WhatsApp e o e-mail de contato.
7. Registro.br: conferir em nome de quem está o domínio.
8. Rodar de novo o *Configurar Brevo* para o e-mail de confirmação parar de dizer "revista em PDF".

**Com o Matheus:**
9. Revisar e publicar a coluna de 16/11 (em rascunho).
10. Entrar no grupo do Telegram e trocar o guia antigo do Claude dele pelo fluxo atual.

**Melhorias técnicas conhecidas:**
11. Redator: rótulos dos números às vezes ruins; linhas finas cortadas no meio. O "número em destaque" do montador está pronto, mas desligado até isso melhorar.
12. Fotos de economia: evitar escolhas erradas por palavra no nome do arquivo (ex.: "B3" trouxe foto de astronauta na Nº 13).
13. Radar de economia: a junção de assuntos parecidos às vezes deixa o mesmo tema em 2 itens.
14. Acompanhar o consumo de minutos do GitHub (rodadas de IA).

---

## 14. Linha do tempo

- **até 17/11:** site construído e no ar; Edição Nº 6 publicada; Search Console, Bing, Publisher Center.
- **17-18/11:** radar por RSS no Telegram; importação automática de PDF; montador da revista (testes); fluxo "tudo pelo Telegram" decidido, sem API paga.
- **19-24/11:** robô vai para a nuvem; revista automática sem IA; posts e vídeos do Instagram; Edições 9 e 10.
- **25/11:** robô da coluna de economia; fotos com IA (Ollama + CLIP) no robô; botão Publicar funcionando.
- **26/11:** Edição Nº 12 a partir do PDF corrigido; ✂️ Tirar matérias; fotos guiadas pelos veículos; coluna com "pedido para o Claude".
- **27/11:** Edição Nº 13 corrigida (saiu como Nº 14 de 28/11) e publicada; radar só na mão.
- **29-30/11:** cotações completas do BC e Focus no site; newsletter pelo Brevo (sem PDF anexado); inscrição pelo site; fotos sem repetir por 30 dias; número só conta ao publicar; mudança do PC para Linux.
- **06/12:** radar de economia para vídeos do Henrique.
- **07/12:** Edição Nº 19 feita e publicada pela nuvem (coluna do Henrique escrita pelo Claude); regra da data corrigida; newsletter enviada.
