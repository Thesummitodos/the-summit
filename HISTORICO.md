# Histórico do projeto The Summit

Arquivo de continuidade entre sessões. **No começo de cada sessão, leia este arquivo inteiro.** No fim de cada sessão, acrescente uma nova entrada em "Sessões" e atualize "Estado atual" e "Pendências".

Quem fala com você é o **Henrique** (cuida da parte técnica). O dono da revista é o **Matheus Senra** (fundador e editor). Responda sempre em português, em linguagem simples, passo a passo, porque o Henrique segue as instruções olhando telas e mandando prints.

---

## Estado atual (atualizado em 25/11/2026)

### Robô da coluna de economia do Henrique (NOVO, 25/11; separado da The Summit)
- O Henrique tem uma coluna de economia num jornal (não é a The Summit). Robô próprio no Telegram, código em `coluna/` (`coluna.mjs`, `fontes.json`, `LEIA-ME.md`) e workflow `.github/workflows/coluna.yml` **já na main**. Sem IA, sem custo.
- Todo dia às 18h (cron 20h50 UTC) manda 3 mensagens: (1) mercado (dólar, euro, Ibovespa, S&P 500, Brent, Selic, IPCA 12m, Focus com seta semanal) + sugestão de pauta (assunto com mais veículos, como cada jornal abordou, 2 outras opções, ganchos do dia); (2) 12 notícias de economia mais repercutidas em 24h com links; (3) agenda de 7 dias (Copom, Focus, IBGE, comissões de economia da Câmara/Senado).
- Testado 2x no GitHub em modo `--seco` com dados reais: funciona. **Ainda não liga: falta o Henrique criar o robô** (ver Pendências item 0).
- Secrets próprios: `COLUNA_TELEGRAM_TOKEN` e `COLUNA_CHAT_ID` (não mistura com o robô da The Summit).
- Datas do Copom em `fontes.json` até dez/2027 (atualizar todo junho). Feeds que falharam no teste: IBGE (403) e UOL Economia (404).
- Melhorias possíveis: agrupamento às vezes junta assuntos diferentes ou separa o mesmo (o dólar apareceu em 3 itens em 25/11).

### Robô e revista (desde 23/11; ver Sessões)
- **Fotos com IA (25/11, na main):** toda montagem usa a escolha de sempre + o CLIP como fiscal (recusa foto principal que pareça gráfico, documento, pintura ou mapa). Depois do PDF, o robô roda de novo sozinho com `ia=true` (Ollama + gemma3:4b + CLIP, `bot/ia-fotos/escolher.mjs`) e manda uma segunda versão da revista com as fotos da IA em ~25 min. Trava de 35 rodadas de IA por mês; a versão é descartada se a edição mudou no meio tempo. Download pelo `thumb.php` quando o servidor de imagens do Wikimedia recusa.
- **Botão 🌐 Publicar no site funciona** (`bot/robo/publicar.mjs`): matérias, fotos, PDF e edição num commit só na main. Rebuild diário 0h05 e 6h05 precisa do secret `CF_DEPLOY_HOOK`.
- **Botão ⛔ Cancelar** em toda mensagem de "estou fazendo"; edição nova começa sem colunas antigas.
- **Tudo foi para dentro do repositório do site:** `site/bot/montador/` (montar.mjs, molde.css), `site/bot/robo/` (robo.mjs, redator.mjs), `site/bot/pauta-do-dia/`, `site/radar/insta/` (fotos-extras.mjs, pauta.mjs, posts e vídeos). A pasta `testes/` é a versão antiga.
- **Robô do Telegram roda na nuvem:** a Cloudflare (`functions/api/telegram.js`) recebe as mensagens e chama o workflow "Robô do Telegram" (`.github/workflows/robo.yml`), que roda `node bot/robo/robo.mjs --nuvem`. Memória do robô num Gist secreto da conta da marca ("The Summit: memória do robô do Telegram", arquivos estado.json, numero.json, radar.json). O PDF montado vai só para o Telegram (não fica guardado no GitHub); dá para baixá-lo de novo pelo `ultimoPdfId` do estado.json + token do robô (`testes/robo/.env`).
- **Revista sem IA:** o robô reescreve os textos das agências com variáveis (`redator.mjs`). Edição Nº 10 (24/11) foi a última montada.
- **Repositório é privado** (2.000 min/mês grátis de GitHub Actions).

### O site
- **No ar:** https://thesummitbrasil.com.br (e www). Painel: https://thesummitbrasil.com.br/admin
- **Nome da revista: "The Summit".** Não trocar o nome visível nem o título da home. (Só existe "The Summit Brasil" como `alternateName` escondido no schema, que o Henrique aceitou.)
- **Código:** `c:\Users\henri\Desktop\the_summit\site` → GitHub `Thesummitodos/the-summit` (branch main).
- **Stack:** Astro 6 estático, Decap CMS 3.17 (backend GitHub, OAuth próprio em Pages Functions `functions/api/auth.js` e `callback.js`), Cloudflare Pages projeto **the-summit** (build `npm run build`, saída `dist`, deploy automático a cada push em main, 1 a 2 min).
- **Conteúdo:** `content/materias/AAAA-MM-DD-slug.md`, `content/edicoes/AAAA-MM-DD.md`, `content/videos/`, `content/config/site.yml` (WhatsApp, Instagram, e-mail, Quem somos). Uploads em `public/uploads/`.
- **Edições publicadas:** Nº 6 (16/11/2026, 13 matérias + coluna do Matheus em **rascunho**) e a de 17/11/2026 (publicada pelo próprio Matheus pelo painel).
- **Para publicar mudanças de código:** sempre `git pull --rebase` antes (o Matheus publica pelo painel e cria commits no remoto). Push:
  `GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c "credential.helper=!gh auth git-credential" push -q origin main`
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Contas (todas da marca, no Gmail TheSummitodos@gmail.com)
- Gmail da marca, GitHub **Thesummitodos** (login do painel), Cloudflare (DNS + Pages), Registro.br (domínio pago pelo Henrique, vence 16/11/2027).
- OAuth App do GitHub "The Summit Painel": Client ID `Ov23liNPlhpeikm8tUIZ`; o secret está só nas variáveis da Cloudflare (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`).
- **Nunca pedir, repetir ou guardar senhas.** O Henrique já colou uma senha do Gmail no chat uma vez; foi orientado a trocá-la e ligar verificação em duas etapas.

### Divulgação / SEO / IAs (feito)
- Google Search Console: domínio verificado (TXT no DNS), sitemap `sitemap-index.xml` processado (46 páginas).
- Google Publisher Center: publicação "The Summit" cadastrada (Reader Revenue Manager não iniciado, de propósito).
- Bing Webmaster Tools: site verificado (falta confirmar se o sitemap foi enviado lá).
- No site: sitemap, robots.txt liberando tudo menos /admin, RSS, Open Graph, NewsArticle em cada matéria, **NewsMediaOrganization + WebSite** no layout (`src/layouts/Base.astro`), **/llms.txt** (`src/pages/llms.txt.ts`), **página de autor** `/autor/matheus-senra` (com foto `public/uploads/autores/matheus-senra.jpg`), byline com link para o autor, Instagram `https://www.instagram.com/thesummitodos/` em `site.yml`.
- Cloudflare AI Crawl Control: nenhum robô bloqueado; GPTBot, ClaudeBot, Googlebot, Applebot e PerplexityBot já visitam o site.

### Documentos de apoio
- `GUIA-DO-AGENTE-THE-SUMMIT.md` (na pasta the_summit e na raiz do repo): instruções para o agente de IA do Matheus montar as fichas da edição diária.
- `site/MANUAL-MATHEUS.md`, `site/PUBLICACAO.md`, `site/README.md`.

---

## Pendências
0. ✅ **Robô da coluna de economia LIGADO em 26/11** (secrets `COLUNA_TELEGRAM_TOKEN` e `COLUNA_CHAT_ID` cadastrados; teste mandou as 3 mensagens). Conferir se chega sozinho às 18h. (Passos antigos, para referência:) Passos: (1) @BotFather → `/newbot` → nome e usuário terminado em `bot` → guarda o token (nunca no chat); (2) abrir o robô novo e tocar Iniciar; (3) GitHub (Thesummitodos) → the-summit → Settings → Secrets and variables → Actions → New repository secret `COLUNA_TELEGRAM_TOKEN`; (4) Actions → "Coluna de economia" → Run workflow; (5) a 1ª mensagem traz no fim o número da conversa → criar secret `COLUNA_CHAT_ID`. Depois conferir se chegou às 18h sozinho.
0. **Fotos com IA: acompanhar as primeiras edições reais** (a 2ª versão com fotos da IA chega ~25 min depois do PDF). Conferir consumo de minutos do GitHub (cada rodada de IA ~22 min; trava de 35/mês). Testar o botão ⛔ Cancelar (depende do `GITHUB_TOKEN_ROBO` poder cancelar rodadas). Criar o secret `CF_DEPLOY_HOOK` (rebuild diário).
0b. Melhorias do redator ainda pendentes: rótulos dos números ruins ("20% · Milhares de empregados paga"), linhas finas cortadas no meio ("...Educação, card"). O "número em destaque" do montador (`numeroDestaque`) está pronto mas desligado até os rótulos melhorarem.
1. Henrique: ligar **Crawler Hints** na Cloudflare (Caching → Configuration, ou Ctrl+K "Crawler Hints").
2. Henrique: ligar **Web Analytics** (Workers & Pages → the-summit → Metrics → Enable) para contar leitores reais.
3. Henrique: no Search Console, **Solicitar indexação** da home; no Bing, URL Submission da home e envio do sitemap.
4. Preencher **link do canal de WhatsApp** e e-mail de contato em Configurações do painel (Instagram já preenchido).
5. Matheus: revisar e publicar a **coluna de 16/11** (está em rascunho); aí a página de autor passa a listar o texto.
6. Conferir no Registro.br **em nome de quem** está o domínio (se no CPF do Henrique, transferir para o Matheus ou o Instituto).
7. **Automação, fluxo novo "tudo pelo Telegram" (decidido na Sessão 4, ver lá):** próximos passos em ordem: (1) seleção do dia no Telegram com botões ✅ Entra / ❌ Fora / ➕ Adicionar / 📰 Fazer a edição (não depende de IA; precisa de Pages Function na Cloudflare para receber os toques + GitHub Actions); (2) montador na nuvem (GitHub Actions com Chrome e fontes PT Serif/PT Sans Narrow); (3) redator por API (Claude Haiku 5.5 ~US$0,50/mês ou Sonnet 5.5 ~US$10/mês; fazer teste comparando os dois); (4) robô manda PDF + link do celular com botões Publicar/Corrigir; (5) publicar no site com um toque (conversor texto→site, sem ler PDF); (6) correções por mensagem; (7) carrossel/WhatsApp. **Decisões pendentes do Henrique/Matheus:** horário da seleção (21h ou 22h); criar chave da API na conta da marca com limite de gasto (nunca colar no chat; vai para os secrets do GitHub); coluna do Matheus (ele escreve ou robô faz rascunho).
7b. **Automação (Sessão 2):** radar ✅ e importação da edição ✅. Falta: (a) Henrique avisar o Matheus do fluxo novo e trocar o guia no Claude dele pelo `GUIA-DO-AGENTE-THE-SUMMIT.md` novo; (b) acompanhar a primeira edição importada de verdade; (c) adicionar o Matheus ao grupo do Telegram e ele desligar o radar do Claude; (d) próximas partes: molde fixo da revista e dos posts (maior economia), depois textos de WhatsApp/legenda e cotações do Banco Central. Ainda vale perguntar ao Matheus como ele usa o Claude (plano, canvas) antes do molde.
8. Opcionais oferecidos: botão de compartilhar no WhatsApp já existe nas matérias; sitemap específico do Google Notícias; campo "Título para o Google" no painel; caixa de newsletter/canal na home; rebuild diário (`extras/rebuild-diario.yml`, não ativado); edição Nº 4 só com PDF na biblioteca.

---

## Sessões

### Sessão 1 (até 17/11/2026)
- Construído o site inteiro (Astro + Decap + Cloudflare Pages), publicado no domínio, painel funcionando com login GitHub.
- Corrigido erro "Missing external media library 'default'" do Decap (config `media_library` por campo, limite 24 MB).
- Publicada a Edição Nº 6 a partir do PDF (texto, fotos extraídas, PDF na biblioteca); removido o conteúdo de demonstração.
- Criado o guia para o agente do Matheus e explicado o que entregar de contas (nenhuma senha; contas já são da marca).
- Divulgação: Search Console, Publisher Center, Bing, schema de organização, llms.txt, página de autor, Instagram no site.
- Henrique pediu para **não mudar o nome "The Summit"**; o título da home foi revertido.
- Combinado: ao fim de cada sessão, atualizar este HISTORICO.md e começar sessão nova a partir dele, para evitar compactação.

### Sessão 2 (17/11/2026)
- Henrique pediu um jeito de gastar menos token e ter menos trabalho no processo do Matheus (radar, edição diária, posts, fichas para o site).
- Diagnóstico: o gasto vem de a IA fazer trabalho repetitivo que não precisa de IA: (1) radar de hora em hora com busca na web, 18 rodadas por dia; (2) redesenhar o HTML de cada slide e post no canvas todo dia; (3) redigitar a edição inteira em fichas para o Matheus copiar e colar no painel.
- Proposta: **a IA só escreve o texto, uma vez, num arquivo estruturado; scripts fazem o resto.** Radar por RSS das fontes (GitHub Actions, sem IA, ou com uma chamada barata só para ordenar); molde fixo da revista e dos posts preenchido com os dados e transformado em PDF/PNG por script; importação automática da edição para o site (sem fichas, sem copiar e colar); texto do WhatsApp e legenda gerados por modelo de texto; cotações pela API do Banco Central.
- Começamos pelo **radar por RSS**: `site/radar/radar.mjs` + `site/radar/fontes.json` (25 fontes, palavras da pauta e palavras de fora) + `.github/workflows/radar.yml` (cron UTC: 10-23h, 0-1h e 3h59/6h59, ou seja, 7h-22h de Brasília mais 0h59 e 3h59). Sem IA. Junta a mesma notícia de veículos diferentes, aplica regra de frescor, manda as 5 mais relevantes num grupo do Telegram. Estado guardado no cache do Actions (não faz commit). Teste local: `node radar/radar.mjs --seco`.
- O `gh` agora também está logado como **Thesummitodos** com permissão `workflow` (a conta pessoal henriqueneves2311 não tinha essa permissão para alterar workflows).
- **Radar funcionando no grupo "Radar The Summit"** (supergrupo `-1004327842907`, salvo no secret `TELEGRAM_CHAT_ID`). Para o robô enxergar o grupo foi preciso: `/setprivacy` → Disable no BotFather, tirar e recolocar o robô e mandar mensagem no grupo. Se um dia trocar de grupo: Actions → Radar de notícias → Run workflow marcando "Procurar de novo o grupo", pegar o id no log e atualizar o secret. Falta: Henrique avaliar a qualidade por 1 ou 2 dias, adicionar o Matheus ao grupo e o Matheus desligar o radar do Claude.
- **Parte 2 feita: importação automática da edição (18/11/2026).** `site/scripts/importar-edicao.mjs` lê o PDF sem IA (pdfjs-dist, nomes reais das fontes para negrito/itálico) e cria um .md por matéria; `.github/workflows/importar-edicao.yml` roda quando muda algo em `content/edicoes/` (o Matheus publica a edição no painel), faz commit das matérias e avisa no grupo do Telegram. Henrique escolheu a **opção B**: tudo entra como **Rascunho** (constante `MODO` no topo do script; `'automatico'` = opção A, publica as que não têm problema). Não duplica: se já existem matérias da data, não faz nada. Rodar de novo: Actions → "Importar edição do PDF" → Run workflow com a data. Teste local: `node scripts/importar-edicao.mjs content/edicoes/AAAA-MM-DD.md --seco --forcar --tudo`.
  - Conferido contra as matérias publicadas de 17/11: texto do dólar idêntico palavra por palavra; demais com diferenças mínimas. Também funciona na Nº 6 (layout de sumário diferente).
  - Lê: sumário (seção, título, página), etiqueta, título, linha fina, 4 números, legenda/crédito ("Imagem:"), citação e autor, capitular, intertítulos em negrito, perguntas de entrevista, quadros de uma coluna (viram "## Título" + lista), "Em uma linha" (vira Por que importa; senão 1ª frase de "O que muda agora"), fontes por seção (distribuídas por etiqueta e palavras em comum), manchete pela capa, nota de RASCUNHO.
  - Não faz: fotos (Matheus envia no painel), quadros em grade (avisa), gráficos (ignora).
  - Guia do agente reescrito (raiz e site): **não montar mais fichas**; lista o que o PDF precisa ter. Manual do Matheus atualizado.
  - Criado `THE-SUMMIT-COMO-FUNCIONA-AGORA.md` (pasta the_summit): arquivo único para o Matheus importar no Claude dele; substitui o guia antigo e explica radar, importação, layout do PDF e regras.
- 18/11: Matheus mandou o prompt que usa hoje (resumo e análise de gasto em `PROMPT-ATUAL-MATHEUS.md`). Plano revisto: Pauta do dia → formato de texto + montador do PDF → fotos automáticas de bancos oficiais livres (Agência Brasil etc., Matheus só confere) → carrossel/WhatsApp → prompt novo e curto. Henrique pediu: **por enquanto tudo em versão de teste, local, sem subir nada nem mudar o fluxo**.
- **Pauta do dia (TESTE, local):** `testes/pauta-do-dia/pauta.mjs` (fora do repositório do site). Rodar: `node testes/pauta-do-dia/pauta.mjs` (ou `--horas 24`). Gera `testes/pauta-do-dia/saida/pauta-AAAA-MM-DD.md` com: mercado (PTAX, Selic, IPCA do Banco Central; dólar comercial e Ibovespa do Yahoo, só para teste), notícias do dia por editoria (até 6 cada, com quantos veículos deram e links) e agenda de amanhã (Senado dados abertos; Câmara API v2, plenário + CCJC/CFT/CMO + eventos com ministros). Usa a lista de fontes do radar. Não envia nada. Na versão final: rodar às 22h no GitHub e mandar o arquivo no grupo do Telegram.
- **Montador do PDF (TESTE, local):** pasta `testes/montador/` (fora do repositório do site; tem `node_modules` próprio com `@napi-rs/canvas`, `pdfjs-dist` e `hyphen`).
  - `FORMATO-EDICAO.md`: formato de texto que o Claude do Matheus vai entregar (blocos `=== EDIÇÃO ===`, `=== MATÉRIA ===`, `=== AGENDA ===`, campos `chave: valor`, `---`, corpo com `##` e `:::quadro`).
  - `gerar-exemplo.mjs 2026-11-17`: cria `exemplo/edicao-2026-11-17.txt` a partir das matérias do site (para testar sem Claude) + `fotos-*.json`.
  - `montar.mjs [arquivo.txt]`: gera `saida/The Summit Edição Nº X (DD-MM-AAAA).pdf` com Chrome headless (`molde.css`: A4, PT Serif/PT Sans Narrow, cores, 2 colunas, capitular, olho, quadros, cabeçalho/rodapé por @page, hifenização pt via `hyphen`, palavras com hífen sem quebra). Capa, sumário (repete a montagem até os números de página estabilizarem; precisa caber em 1 página), matérias, agenda, fontes por etiqueta, contracapa. ~6 s, 38 páginas.
  - `ver-paginas.mjs arquivo.pdf 1 2 5`: salva PNG das páginas em `saida/paginas/` para conferir o visual.
  - Validação: `_importador.mjs` (cópia do leitor do site apontando para `saida/site-falso`) lê o PDF gerado: **10 de 13 matérias voltam idênticas palavra por palavra** ao original; as 3 restantes diferem só em marcador de lista/intertítulo. Editoria, etiqueta, fontes, números, citação e autor, crédito e manchete corretos.
  - **Melhorias feitas só na cópia `_importador.mjs` e que devem ir para `site/scripts/importar-edicao.mjs` quando for ao ar** (testar de novo com os PDFs originais de 16 e 17/11): ignorar itens de texto só com espaço; parágrafo todo em negrito considerando todas as linhas (perguntas de 2 linhas); membros de quadro só da mesma coluna do rótulo; margem da coluna sem contar as linhas recuadas da capitular (empate fica com a mais à esquerda).
  - **Variações de layout (pedido do Henrique, 18/11):** a foto de abertura de cada matéria vai para uma de 8 posições: largura toda no alto (só foto deitada), canto superior esquerdo/direito, canto inferior esquerdo/direito, meio no alto/centro/embaixo (foto entre as colunas com texto dos dois lados). Sorteio com semente = "número-data" da edição (cada dia diferente, mesma edição sempre igual; `--semente X` para simular), sem repetir a posição da matéria anterior. Como funciona: monta, lê o PDF (pdfjs) para saber onde caiu cada linha, insere marcadores invisíveis no texto (busca ignorando espaços) e remonta; fotos no pé são conferidas pela legenda e ajustadas de 4 em 4 pt (folga de 14 pt no pé, senão o Chrome joga a foto para a coluna seguinte); se a posição não encaixar, a foto vai para o canto superior esquerdo e aparece um aviso (nunca some). Sobra no fim de cada matéria e da agenda é preenchida por um painel da revista (lema, Instagram, site, canal do WhatsApp) com a altura exata, com teto para não oscilar. 12 a 16 voltas, ~25 a 40 s. Testado com 3 sorteios sem avisos.
  - Pendências do montador: painéis grandes em algumas matérias (até 615 pt, quase uma página) ficam repetitivos; texto às vezes passa 1 pt da margem direita sob foto no canto superior direito; gráfico de Economia; retrato do Matheus.
  - Descoberta importante: no fluxo novo o site não precisa ler o PDF; as matérias podem ir do arquivo de texto direto para o site (falta escrever esse conversor). Por isso o PDF não precisa mais ser compatível com o leitor.
  - Fotos (pedido do Henrique): sem corte nem distorção, mantêm a proporção e só diminuem (nunca esticam além do tamanho original); foto em pé tem altura máxima de 330pt e fica centralizada, legenda na largura da foto. Com as fotos de 17/11 (quase todas em pé) a revista foi de 38 para 44 páginas.
  - Ainda não tem: gráfico de Economia, retrato do Matheus na coluna, preencher sobra no fim das matérias, carrossel/WhatsApp.
- Histórico do que estava faltando (já feito, exceto o grupo): criar o robô no @BotFather, criar o grupo "Radar The Summit", cadastrar o secret `TELEGRAM_TOKEN` no repositório e rodar o "Run workflow". O grupo é descoberto sozinho; depois do primeiro envio, salvar também o secret `TELEGRAM_CHAT_ID` (o número aparece no log da rodada) para não depender do cache. Depois, adicionar o Matheus ao grupo e ele desliga o radar do Claude.

### Sessão 3 (18/11/2026)
- Sessão curta, sem mudança no projeto. Henrique perguntou se o esquema do histórico funcionava aqui: sim, o `CLAUDE.md` faz a sessão nova ler este arquivo sozinha.
- Explicado como trocar de sessão: pedir "atualiza o histórico", esperar a confirmação, digitar `/clear` (ou abrir nova sessão pelo botão "New session"/"+" no app ou no VS Code, ou `/exit` e `claude` no terminal).
- Oferecido enxugar a entrada da Sessão 2, que está longa (não feito ainda).

### Sessão 4 (18/11/2026)
- Henrique aprovou o visual do montador com as 8 posições de foto ("ficou maravilhoso").
- **Painel de sobra desligado** (lema "Política, economia, religião e direito..." no fim das matérias): constante `PREENCHER_SOBRA = false` em `testes/montador/montar.mjs`. Branco no fim da página é aceitável.
- **Ver no celular:** `testes/montador/celular.mjs` transforma o PDF mais recente em JPGs + `saida/celular/index.html`; publicado como artifact privado **https://claude.ai/artifact/DEZgs9NpYWiBgKNY5cfyGQ** (sempre o mesmo link; para atualizar: rodar `node celular.mjs` e republicar `saida/celular/index.html` com os 38 `pagina-XX.jpg` em `files`, root `saida/celular`).
- **Fotos extras do assunto** (pedido do Henrique, para diminuir o branco): `testes/montador/fotos-extras.mjs` busca no **Wikimedia Commons** (só CC0, domínio público, CC BY, CC BY-SA), usando o campo novo `busca_foto: termo | outro termo` de cada matéria (documentado em `FORMATO-EDICAO.md`; preenchido à mão no `exemplo/edicao-2026-11-17.txt`). Cache em `testes/montador/fotos-extras/` (cache.json + JPGs). 1,5 s entre pedidos, limite de 20 s por pedido, foto recusada (429) é pulada. Legenda: descrição limpa + "Imagem: autor / Wikimedia Commons (licença)".
  - **Foto DENTRO do texto** (versão final aprovada, "ficou do caralho"): na última página da matéria (nunca na de abertura), no alto de uma coluna (alterna esquerda/direita), o texto contorna. Altura começa em 2x o branco e é ajustada volta a volta (cresce se sobra branco, diminui se passa de página), até ~456 pt. Marcador invisível `\uE002` (M3). Se ainda sobrar branco ≥150 pt, entra também uma foto na largura toda no fim (`FOTOS_EXTRAS = true`). Legendas extras usam 8,3 pt de propósito (a medição da sobra ignora). ~20 voltas, ~1 min com fotos em cache.
  - Resultado na edição de 17/11: 10 de 11 matérias com foto no texto, 38 páginas. Pendente: Leão XIV não recebeu foto no texto (não investigado); vão ao lado dos quadros quando uma coluna termina antes (ex. pág. 7).
- **Permissões:** criado `C:\Users\henri\.claude\settings.json` com `defaultMode: bypassPermissions` (Henrique pediu para o Claude nunca pedir permissão). Vale a partir de sessões novas.
- **Fluxo novo decidido: tudo pelo Telegram.** 21h/22h o robô manda as notícias mais importantes do dia por editoria (importância = quantos veículos deram + vezes no radar + tema das editorias; não há "views" nos sites), com botões; Matheus aprova/tira/adiciona; robô escreve a edição, monta o PDF, manda PDF + link do celular; Matheus confere, pede correção por mensagem ou toca Publicar e o robô sobe no site. Henrique não quer gastar muito com API: recomendado **Claude Haiku 5.5** (~US$0,02 por edição, ~R$3/mês; Sonnet 5.5 ~R$55/mês), com "receita de estilo" (regras + 2-3 matérias de exemplo, em cache). Descartados: IA grátis de terceiros (cota instável, treinam com os dados, pior em português) e reescrever sem IA (plágio). Ordem de construção e decisões pendentes em Pendências item 7.
- Henrique estava pelo Claude Code do celular e pediu para continuar no PC: este histórico foi atualizado para isso.
- **Decisão final: SEM API.** O Claude do Matheus (assinatura) só escreve. Fluxo: 21h robô manda seleção do dia com botões ✅/❌ por notícia; Matheus adiciona notícia (link), **cola as colunas** (colunistas mandam pra ele no WhatsApp; botão ✍️ Adicionar coluna: nome do autor, depois o texto, 1ª linha = título, botão "Terminei"); "Gerar pedido" → robô manda arquivo `pedido-edicao-N.txt` (notícias aprovadas + texto das reportagens + mercado + agenda); Matheus encaminha ao projeto **"The Summit · Redação"** no Claude (instruções = `testes/robo/RECEITA-REDACAO.md`, gerada por `montar-receita.mjs`); manda de volta o arquivo do Claude; robô junta as colunas (entram como estão, `revisada: sim`, sem selo de rascunho), monta a revista e manda o PDF com botões Publicar / Adicionar coluna (remonta sem Claude) / Corrigir.
- **Robô de teste pronto:** `testes/robo/robo.mjs` (polling no PC, sem Cloudflare). Precisa de `testes/robo/.env` com `TELEGRAM_TOKEN=` (Henrique cria; nunca no chat) e opcional `TELEGRAM_CHAT_ID` (padrão o grupo do radar). `node robo.mjs --seco` testa sem Telegram (testado: seleção real 17 notícias, pedido 150 mil caracteres com 14 textos completos, PDF 37 páginas com capa e fotos principais automáticas do Commons). Publicar ainda só avisa (não sobe no site). `pauta-do-dia/pauta.mjs` agora exporta as funções. Montador: foto principal e da capa automáticas (1ª candidata do Commons) quando não há foto no site.

### Sessões de 19 a 23/11 (não registradas aqui na hora; resumo pelo git log)
- Radar: 3 rodadas por dia (8h, 13h, 20h), até 10 notícias; posts do Instagram (lista, carrossel, post único) e vídeos prontos no Telegram; botão Menu.
- Robô do Telegram foi para a nuvem (Cloudflare + GitHub Actions, funciona com o PC desligado); código em `site/bot/` e `site/radar/insta/`.
- Revista automática sem IA: o robô reescreve os textos das agências (`site/bot/robo/redator.mjs`). Fotos sempre do assunto, sem repetição; notícias estrangeiras traduzidas.
- Edições 9 (23/11) e 10 (24/11) montadas.

### Sessão de 23 e 24/11/2026
- **Ajustes na revista (já no ar, commit b42c009):** a pedido do Henrique, as propagandas da revista (faixas/cartões/blocos com Instagram, site, WhatsApp, QR) saíram de dentro das matérias; o bloco "The Summit" fica só na penúltima página (depois das Fontes, antes da contracapa). O branco no fim da matéria/coluna vira frase do próprio texto em destaque (`frasesReserva`, sem frase de praxe nem frase repetida do quadro); sem frase que caiba, fica o branco com um ■. Cálculo da letra das artes mais folgado no negrito (o "Em uma linha" passava do pé na pág. 27, "David Lappartient"); "Em uma linha" que repete a abertura não vira arte; frase não corta no ponto de "1.300"; códigos "&eacute;" viram letra; legenda de foto em pé estreita usa a largura da coluna; sumário em duas colunas quando não cabe numa página. Fotos: fora bicho/planta com nome do assunto (urubu-rei *Sarcoramphus papa*), museu Te Papa e montagens.
- **Fotos com IA local (TESTE, só no PC, nada no robô):** pasta `testes/ia-fotos/`. Henrique propôs IA local (tipo Ollama) no robô para escolher fotos melhores; combinado: IA de texto pequena (Ollama) diz pessoa/buscas/cena; **CLIP** (`@huggingface/transformers`, `Xenova/clip-vit-base-patch16`) olha cada foto e dá nota. Ollama já estava instalado no PC (modelos: llama3.2:3b, qwen2.5:3b, gemma3:4b). Melhor resultado com **gemma3:4b** (qwen trata anônimos como pessoa; llama3.2 sugeriu "Pope Francis").
  - Arquivos: `ia.mjs` (pedido ao Ollama com exemplos, temperatura 0, informa que o papa é Leão XIV; "pessoa" só vale com nome e sobrenome escritos na matéria), `clip.mjs`, `testar.mjs` (lê `edicao-10.txt`, busca no Commons, nota = CLIP da cena + bônus se o nome da pessoa está na foto − penalidade para documento/mapa/gráfico/pintura/selo/foto antiga; se há foto com o nome da pessoa, escolhe entre elas), `comparar.mjs` (gera `saida/index.html`). Rodar: `IA_MODELO=gemma3:4b node testar.mjs` e `node comparar.mjs resultado-gemma3-4b.json`.
  - Resultado na Nº 10: 13 de 19 certas (Hugo Motta, Mauro Benevides, Paim, Durigan, Leão XIV, Lappartient, Bolsa...); erros: golfinhos (homônimo do advogado), Moraes (foto de decreto), Lula (anúncio Rio 2016), painel da Bolsa das Filipinas. Tempo no PC: IA ~5 s/matéria, CLIP 18 s para 255 fotos. Comparação publicada: https://claude.ai/artifact/Q2fGbree3YeYMVTrtHnJZH
  - **25/11 (Henrique aprovou as fotos e mandou seguir):** ajustes no teste: pessoa só vale se está no título/linha fina ou tem verbete público na Wikipédia (`pessoaPublica`); nome identificado pela parte incomum (`sobrenome`: "Lula", não "Silva"); bônus do nome só se a foto parece gente; buscas da IA intercaladas com `termosDeTema`; se a IA devolve buscas vazias, pede de novo mais simples; fora sósias/estátuas/selos. Resultado: golfinhos, Lula, Durigan, Trump, Papa certos. **Moraes:** os arquivos "Alexandre de Moraes 01/02/03.jpg" do Commons são PÁGINAS DE CARTA (não retratos): o CLIP acertou; falta só achar retrato dele (buscar "Ministro Alexandre de Moraes" ou "Moraes TSE"). Ainda fracos: painel da Bolsa das Filipinas, ato pró-Ucrânia nos EUA. **Próximo passo: levar para o robô** (módulo no `site/radar/insta/`, Ollama + gemma3:4b + CLIP em cache no `robo.yml`, download pelo thumb.php, workflow de teste para medir tempo na nuvem antes de ligar).
  - **Wikimedia bloqueou o download de fotos do IP do PC** (429 em upload.wikimedia.org) por excesso de pedidos; a API continuou funcionando e `https://commons.wikimedia.org/w/thumb.php?f=ARQUIVO&w=330` também. Levar esse caminho alternativo para o robô.

### Sessão de 25/11/2026 (tarde, pela nuvem)
- Henrique pediu um robô do Telegram que traga notícias de economia para a coluna diária dele num jornal. Escolhas dele: separado da The Summit, às 18h, com notícias repercutidas + números do mercado + agenda + sugestão de pauta.
- Feito `coluna/` + `.github/workflows/coluna.yml` (detalhes em Estado atual). Testado no GitHub com gatilho de push temporário em modo `--seco` (já removido); corrigidos acentos de feeds em ISO-8859-1, veículos desconhecidos do Google Notícias (só lista `veiculosGoogle`, com `apelidos`), conteúdo patrocinado e nomes do IBGE ("IPCA-15 (prévia da inflação)").
- Com o "pode" do Henrique, só os 4 arquivos da coluna foram para a main (commit 3947947). O site não mudou.
- Pendente: o Henrique criar o robô e os secrets em casa (Pendências item 0).
- Henrique também perguntou o passo a passo de fazer a edição da revista pelo Telegram; explicado o fluxo atual (Menu → 📰 Seleção do dia → ✅/❌ → ✍️ colunas → 🤖 Fazer a revista sozinho → PDF → 🌐 Publicar no site).
- 26/11: Henrique viu a coluna antiga da Brenda entrando numa edição nova. Causa: `selecao()` guardava as colunas da rodada anterior. Correção: edição nova começa sem colunas; só ficam as coladas nas últimas 12 h (campo `quando`, gravado em `robo.mjs` e em `functions/api/telegram.js`).
- 26/11: botão **⛔ Cancelar e voltar ao menu** em toda mensagem de "estou fazendo" (seleção, revista, montagem, radar, posts, vídeos). Tratado na Cloudflare (`cancelarTudo`): cancela as rodadas de `robo.yml` e `radar.yml` em andamento ou na fila, limpa o que o robô esperava e mostra o menu. Depende de o `GITHUB_TOKEN_ROBO` poder cancelar rodadas do Actions (não testado).
- As duas correções foram para a main (commit 6a1e0ba).

### Sessão de 25/11/2026 (tarde, pela nuvem, outra sessão): fotos com IA no robô
- Continuou o teste das fotos com IA (ramo `ia-fotos`, depois na main). `bot/ia-fotos/escolher.mjs`: foto principal com Ollama (gemma3:4b) + CLIP; `fotos-extras.mjs` usa só com `IA_FOTOS=1` e volta ao jeito de sempre se a IA falhar.
- 1ª rodada na nuvem: fotos melhores, mas **22 min por edição** (máquina do GitHub é fraca). Por isso: montagem normal continua rápida (só o CLIP como fiscal) e a versão com fotos da IA vem depois, em segundo plano (~25 min), limitada a 35 rodadas/mês. Testado também modo só CLIP e modelo menor.
- Botão Publicar no site passou a funcionar (`bot/robo/publicar.mjs`).

### Sessão de 26/11/2026 (PC, noite)
- **Coluna de economia: 4ª mensagem "Sua coluna pronta"** (sem IA): `redigirColuna` em `coluna/coluna.mjs` + `coluna/estilo.json` (aberturas, pontes, fechamentos, vícios de linguagem, assinatura; sorteio pela data). Assinatura provisória "Henrique Neves": confirmar o nome que sai no jornal. Henrique ainda vai mandar colunas antigas ou expressões dele para o estilo ficar com a cara dele.
- **Revista (commit 1055958):** capa sem o fio das chamadas cortando a manchete (manchete e chamadas empilhadas em `.capa-pe`); matéria de 1-2 parágrafos ganha arte "Contexto" com a linha fina (pág. do Papa na Nº 12 estava meia em branco).
- Colunas antigas na edição nova e botão ⛔ Cancelar: já estavam na main (3a53bd2 e 6a1e0ba); a Nº 12 foi montada antes de subirem.

### Sessão de 26/11/2026 (PC)
- Henrique voltou ao computador e pediu para puxar o que foi feito pelo celular: `git pull` da main (tudo das duas sessões da nuvem já estava lá). Histórico do repo e o da pasta `the_summit` unificados.
