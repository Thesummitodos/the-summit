# BRIEFING: Site oficial do The Summit (para o Claude Code)

Leia este arquivo inteiro antes de escrever qualquer código. Ele é a fonte da verdade do projeto. Se algo aqui conflitar com a prévia em HTML, vale este arquivo. Se algo não estiver aqui nem na prévia, pergunte ao Henrique antes de inventar.

---

## 0. Contexto e pessoas

- **Henrique** (quem está falando com você): constrói o projeto. Português do Brasil, fala de modo casual, mas quer entregas formais, diretas e factuais. Não encha de enrolação.
- **Matheus Senra**: dono do The Summit, revista diária de política, economia, religião e direito, ligada ao Instituto Direito de Todos. **Ele não vai usar Claude Code nem GitHub.** Ele só quer atualizar conteúdo (matérias, edição em PDF, vídeos) de forma simples, e o site precisa se organizar sozinho.
- O Matheus gera o conteúdo com o próprio Claude (chat). Esse Claude produz textos e arquivos; o site precisa aceitar esse formato sem ninguém "apontar" onde cada coisa vai.

**Objetivo:** transformar a prévia (um HTML único, demonstrativo) em um site de verdade, com várias páginas, painel de edição para o Matheus, publicação automática e a revista do dia em PDF.

**Entrega final:** repositório no GitHub **na conta do Matheus**, hospedado no Cloudflare Pages (plano grátis), domínio .com.br no nome dele, painel de edição em uma URL tipo `/admin`, mais um manual de uma página para ele.

---

## 1. Arquivos de referência (peça ao Henrique se não estiverem na pasta)

1. `The-Summit-contexto-para-o-site.md`: identidade visual, regras editoriais, "quem somos". **Obrigatório.**
2. `referencia-previa-the-summit.html`: a prévia aprovada. Serve de **referência visual e funcional** (layout, comportamento, textos de interface). É um HTML único com mídia embutida em base64. **Não reaproveite o arquivo como está**: reimplemente com a arquitetura abaixo, mantendo o visual e o comportamento.
3. Prints do New York Times (mobile) que inspiraram a estrutura. O site segue a **estrutura e funções** do NYT, mas com a identidade do The Summit.

Tudo que a prévia mostra como "ilustração demonstrativa" (vídeos e imagens geradas, dados de mercado, textos "demonstrativos") é **placeholder** e deve ser substituído por conteúdo real do Matheus.

---

## 2. Identidade visual (fixa, não improvisar)

- **Fontes (somente estas duas):** PT Serif (títulos e texto) e PT Sans Narrow (rótulos, menus, botões, metadados).
- **Paleta:**
  - creme `#F2EEE7` (fundo)
  - preto `#191612`
  - vermelho `#B3321F` (rótulos, destaques)
  - dourado `#E2A23B` (acentos)
  - cinza `#5E574F` (texto secundário)
  - linha `#d9d2c5`
  - mercado: **sobe = verde** `#2F6B3A` (`#6CC184` sobre fundo escuro); **cai = vermelho** `#B3321F`
- Sem "cara de IA": nada de gradientes roxos, emojis decorativos, ícones genéricos. Visual de jornal: linhas finas, tipografia forte, espaço em branco, caixas com borda preta.
- **Nunca usar travessão (— ou –) em textos do site.** Use vírgula, ponto, dois-pontos ou parênteses. Vale para textos de interface e para qualquer conteúdo gerado.
- Idioma: português do Brasil. Datas como "12 de novembro de 2026". Moeda "R$ 5,45". Decimais com vírgula.

---

## 3. Regras editoriais que o site deve fazer valer

Vêm do arquivo de contexto do Matheus. Resumo:

- **Duas fontes por fato.** Toda matéria lista suas fontes ("Fontes: Agência Brasil · Folha"). O campo `fontes` é obrigatório (mínimo 2 itens, o painel deve avisar se tiver menos).
- **Crédito de foto obrigatório.** Toda imagem tem campo de crédito (ex.: "Imagem: Reprodução/Agência Brasil", "Divulgação/[órgão]"). Sem crédito, o painel não deixa publicar. Enquanto não houver foto, mostrar placeholder "Foto a enviar".
- **Regra de frescor:** o "Radar"/destaques mostram só o que é recente. Matéria com mais de X dias não aparece em destaque (X configurável, padrão 2 dias).
- **"Por que importa"**: bloco curto em toda matéria.
- Matéria com conteúdo ainda não checado deve poder ser marcada como `rascunho`; só `publicado` vai ao ar.

---

## 4. Arquitetura recomendada (confirme o que for incerto na documentação atual)

- **Gerador estático:** Astro (ou Next.js em modo estático, se você justificar). Páginas HTML estáticas, rápidas, com SEO.
- **Conteúdo em arquivos Markdown com front-matter** no repositório (`/content/materias`, `/content/edicoes`, `/content/videos`, `/content/config`). Conteúdo separado de layout.
- **Painel de edição para o Matheus em `/admin`**: escolha entre Decap CMS, Keystatic ou TinaCMS. Critérios, nesta ordem:
  1. Custo zero (ou próximo de zero) para um usuário editor.
  2. Funciona no Cloudflare Pages com login do GitHub, **sem serviço pago de terceiros**. Verifique a documentação atual do que exige OAuth e como configurar o proxy de autenticação.
  3. Editor simples (formulário, upload de arquivo, pré-visualização), em português.
  4. Salva no GitHub e dispara o deploy sozinho.
  Apresente a escolha ao Henrique com prós e contras antes de implementar.
- **Hospedagem:** Cloudflare Pages (plano grátis: 500 builds/mês, banda e requisições estáticas ilimitadas, conforme o preço atual; confira). Domínio `.com.br` registrado no Registro.br (R$ 40/ano), no nome do Matheus.
- **Atenção ao limite de builds:** 500 por mês. **Não** use build agendado de hora em hora para atualizar cotações (estouraria o limite). Veja a seção 8.
- Tudo na conta do Matheus (GitHub, Cloudflare, domínio). Henrique entra como colaborador durante a construção e documenta como transferir.
- URLs reais e limpas (`/materia/slug`, `/editoria/politica`, `/edicao`, `/edicoes`, `/cotacoes`, `/videos`, `/busca`), não hash. Gere `sitemap.xml`, `rss.xml`, metatags Open Graph/Twitter por matéria, `robots.txt`, página 404.
- Acessibilidade e performance: HTML semântico, contraste, foco visível, `prefers-reduced-motion` respeitado, imagens com `alt`, lazy loading, Lighthouse alto no mobile.

---

## 5. Mapa de páginas e funções (espelhar a prévia)

### 5.1 Home (estrutura NYT adaptada)
1. Cabeçalho: menu hambúrguer (overlay com todas as seções), logo "THE SUMMIT" centralizado, busca.
2. Barra de data: data de hoje + "Edição Nº X" (link para a edição de hoje) + botão "Receba no WhatsApp".
3. Navegação de seções fixa no scroll: Política, Mercado, Economia, Direito, Religião, Mundo, Rio, Reels, Colunas, Edições, Quem somos.
4. **Ticker de mercado rolando** (Selic, Ibovespa, dólar, euro, petróleo Brent, ouro, Vale etc.). Cada item leva à página do índice.
5. **Caixa de "destaques"** com borda (estilo NYT mobile): matéria principal + secundárias.
6. **Matéria principal com vídeo logo abaixo** (Reel/vídeo da matéria), e item **AO VIVO** quando houver.
7. Chips de tópicos.
8. Painel de mercado (cards com mini-gráfico) e linha do tempo do dia.
9. Faixa de **Reels** (vídeos curtos).
10. Blocos por editoria: Economia; Direito, Religião e Rio; Colunas e convidados.
11. **Seção "Edição de hoje"**: capa da edição, legenda "Edição Nº X · data · N páginas", botões **Ler a edição completa** e **Baixar PDF**.
12. "Sobremesa" (o que olhar amanhã), chamada para o canal do WhatsApp, **Quem somos** (explica o The Summit, Matheus Senra, Instituto Direito de Todos).
13. Rodapé.

### 5.2 Outras páginas
- **Matéria** (`/materia/slug`): título, linha fina, autor, data, tempo de leitura, imagem/vídeo com crédito, corpo completo, **"Por que importa"**, **Fontes**, controle de tamanho da fonte (A− / A+), copiar link, barra de progresso de leitura, "Anterior/Próxima", "Leia também".
- **Editoria** (`/editoria/slug`): destaque + lista.
- **Vídeos** (`/videos`): grade de Reels. Ao clicar, **visualizador em tela cheia** (overlay): swipe/setas/teclado, barra de segmentos, botão de tela cheia nativa, fechar.
- **Edição de hoje** (`/edicao`): leitor das páginas do PDF com miniaturas, setas e teclado, botão Baixar PDF, e (opcional) link da página para a matéria correspondente.
- **Arquivo de edições** (`/edicoes`): lista de todas as edições, cada uma com capa, data, número, ler e baixar.
- **Busca** (`/busca`): busca em título, linha fina, tag e corpo (no cliente, índice gerado no build, ex. Pagefind).
- **Cotações** (`/cotacoes`) e **detalhe do índice** (`/cotacoes/<id>`): tabela com ~40 itens (índices, câmbio, juros, commodities, ações) agrupados, cada um com página de detalhe (valor, variação, gráfico).
- **404**.

### 5.3 Vídeo e imagem (comportamento aprovado)
- Vídeo **toca sozinho quando entra na tela** (IntersectionObserver, `muted loop playsinline`), sem botão de play visível.
- Se o leitor tocar no vídeo, ele **pausa e mostra o play**; fica pausado até tocar de novo.
- Vídeos em `.mp4` (H.264) pequenos; sugerir ao Matheus 9:16 para Reels e 16:9 para matérias.
- Hospedagem de vídeo: avaliar limite de tamanho por arquivo do Cloudflare Pages e, se necessário, usar Cloudflare R2/Stream ou YouTube/Instagram embed. Pergunte ao Henrique antes de gastar dinheiro.

### 5.4 Animações (aprovadas)
- **Abertura (splash):** tela escura com "THE SUMMIT" surgindo letra por letra, linha dourada e a **data/edição do dia**; sobe e libera o site em cerca de 2,7 s; toque para pular; **uma vez por sessão**. Respeitar `prefers-reduced-motion`.
- **Transição entre páginas:** barra dourada de carregamento no topo + fade com leve deslize.
- **Reveal ao rolar** (cards e blocos) e leve elevação em hover.
- Sem dependência pesada: CSS + JS puro, ou view transitions se estiver bem suportado.

---

## 6. Modelo de conteúdo

### 6.1 Matéria: `content/materias/AAAA-MM-DD-slug.md`
```yaml
---
titulo: "Zanin nega pedido do PSD por segundo turno no Rio"
slug: zanin-nega-pedido-psd-segundo-turno-rio
linha_fina: "O ministro do STF rejeitou a ação do partido..."
editoria: politica            # politica | economia | direito | religiao | mundo | rio | colunas
tag: "Política · Direito"
data_publicacao: 2026-11-12T21:40:00-03:00
edicao: 2026-11-12            # data da edição a que pertence
autor: "Redação The Summit"
tempo_leitura: 4              # opcional; calcular se vazio
status: publicado             # rascunho | publicado
destaque: false               # true = candidata à manchete
ordem_destaque: 0             # menor = mais acima
ao_vivo: false
imagem:
  arquivo: /uploads/zanin.jpg
  credito: "Imagem: Reprodução/Agência Brasil"
  alt: "..."
video: ""                     # caminho opcional de .mp4
fontes: ["Agência Brasil", "Diário do Rio"]   # mínimo 2
por_que_importa: "A decisão define quem governa o Rio..."
---
Corpo da matéria em Markdown. Subtítulos com ## .
```

### 6.2 Edição: `content/edicoes/AAAA-MM-DD.md`
```yaml
---
data: 2026-11-12
numero: 2              # opcional: se vazio, calcular pela ordem das edições
pdf: /uploads/edicoes/2026-11-12.pdf
capa: ""               # opcional; se vazio, gerar da página 1 do PDF
paginas: []            # opcional: [{pagina: 3, titulo: "Economia hoje", materia: slug}]
---
```
O Matheus só precisa **enviar o PDF e a data**. O resto é automático (seção 7).

### 6.3 Vídeo/Reel: `content/videos/*.md` com `titulo`, `arquivo`, `legenda`, `duracao`, `data`, `materia` (opcional), `credito`.

### 6.4 Config: `content/config/site.yml`
Links reais do canal do WhatsApp e do Instagram (na prévia são genéricos: `whatsapp.com/channels/`, `instagram.com/`), textos do "Quem somos", janela de frescor, e-mail de contato.

---

## 7. Regra central: a edição do dia organiza o site sozinha

Isto é requisito principal. O Matheus **não aponta onde nada vai**.

1. **Edição vigente = a edição com a data mais recente (≤ hoje, fuso America/Sao_Paulo).**
2. Data no topo, na abertura (splash), na seção "Edição de hoje" e nos títulos vêm **da edição vigente**, nunca escritas à mão.
3. **Número da edição**: calculado pela ordem cronológica se não preenchido.
4. **Capa**: gerada automaticamente da página 1 do PDF (ou usar `capa` se informada). Escolha uma abordagem que funcione no build do Cloudflare Pages ou no navegador (ex.: pdf.js renderizando no cliente, ou geração no build com biblioteca Node). Documente a escolha. **Nenhum passo manual para o Matheus.**
5. **Leitor das páginas**: renderiza o PDF (pdf.js ou imagens geradas no build). Funciona em celular.
6. **Edição anterior** vai sozinha para `/edicoes`.
7. Matérias: entram em `editoria` pela chave `editoria`, ordenadas por `data_publicacao`. A manchete é a de maior prioridade (`destaque: true` + menor `ordem_destaque`); sem marcação, usar a mais recente.
8. Matérias com `data_publicacao` fora da janela de frescor saem do bloco de destaques, mas continuam acessíveis por editoria, busca e arquivo.
9. Se o PDF do dia ainda não foi enviado, a seção "Edição de hoje" mostra a última edição disponível com a legenda correta (sem quebrar a página).
10. Limites a verificar: tamanho máximo de arquivo no Cloudflare Pages (documentado como 25 MiB por arquivo; confirme) e no GitHub (100 MB). Se o PDF passar disso, o painel deve avisar e o manual deve dizer como reduzir. Considere otimização de PDF.

---

## 8. Dados de mercado (ticker, painel, cotações)

- Na prévia, **só o dólar** (R$ 5,4511, −0,64%, fechamento de 11/11/2026, Forbes Brasil) é real. **Todo o resto é ilustrativo** (Ibovespa, Selic exibida, etc.). Não publique números inventados.
- Para o site real, pesquise e proponha ao Henrique fontes **gratuitas e legais** para: Selic/CDI/IPCA (ex.: API do Banco Central, SGS), câmbio (PTAX/BCB ou outra), Ibovespa e ações (B3 com atraso, ou provedor gratuito com termos que permitam uso), commodities. Verifique **termos de uso, limites de requisição e atraso** de cada uma.
- Arquitetura: buscar no navegador (se a API permitir CORS) ou via função/worker com cache, **sem rebuild do site a cada atualização** (limite de 500 builds/mês). Se usar Worker/Pages Functions, respeite o limite do plano grátis.
- Sempre exibir **horário/data da cotação** e **fonte**. Se a fonte cair, mostrar o último valor com aviso de atraso, nunca zero ou número falso.
- Mini-gráficos da prévia são pseudoaleatórios: substituir por séries reais ou remover.

---

## 9. Automação de publicação (fase 2, só depois do site no ar)

O Henrique quer, no longo prazo, um fluxo em que o conteúdo publicado alimente também o canal do WhatsApp e o Instagram. Pesquisa já feita:
- **Instagram:** API oficial (Graph API, publicação de conteúdo) exige conta profissional; carrossel conta como um post; há limite de posts por 24 h. Confirme na documentação atual.
- **WhatsApp Channels:** não encontrei API oficial de postagem. Existem serviços de terceiros que operam por QR code; **risco de banimento é avaliação minha**, não fato documentado. Não implemente sem o Henrique decidir.
Nesta fase 1, **apenas deixe os campos/links no `site.yml` e o botão "Entrar no canal"**. Proponha a automação depois, com custo e risco explicados.

---

## 10. O que entregar (checklist)

1. Repositório organizado, com `README.md` técnico (como rodar, como o conteúdo é estruturado, como o deploy funciona).
2. Painel `/admin` funcionando com login, em português, com coleções: Matérias, Edições, Vídeos, Configurações. Validações: fontes ≥ 2, crédito de foto, `status`.
3. Todas as páginas da seção 5 funcionando, responsivas (celular primeiro), com a identidade da seção 2.
4. Regra da edição (seção 7) implementada e **testada** (simular troca de dia, edição sem PDF, PDF novo).
5. Deploy automático: salvar no painel → build → site atualizado.
6. Ticker e cotações com dados reais (seção 8) ou, se o Henrique ainda não decidiu a fonte, estrutura pronta com aviso "dados indisponíveis" (não números falsos).
7. Anexos de entrega: `MANUAL-MATHEUS.md` e `INSTRUCOES-CLAUDE-DO-MATHEUS.md` (rascunhos nas seções 12 e 13; refine-os ao fim).
8. Lista do que o Henrique precisa fazer na conta do Matheus (criar GitHub, Cloudflare, registrar domínio, apontar DNS) em passos numerados, sem jargão.

### Testes antes de dizer "pronto"
- Rodar o site e **auditar todos os links** (nenhum `href="#"` sobrando, nenhum 404 interno).
- Console do navegador sem erros em desktop e celular.
- Testar publicar uma matéria nova pelo painel, ver a home e a editoria atualizarem.
- Testar enviar um PDF de edição novo: capa, leitor, botão de baixar, arquivo anterior no arquivo de edições.
- Verificar o botão de baixar PDF em Chrome e Safari/iOS.
- Lighthouse mobile (performance, acessibilidade, SEO).

---

## 11. Modo de trabalho com o Henrique

- Comece com um **plano curto** (stack, CMS escolhido com justificativa, estrutura de pastas, ordem das etapas) e peça OK antes de gerar muito código.
- Divida em etapas pequenas e entregáveis: 1) esqueleto + identidade, 2) conteúdo e páginas, 3) painel, 4) regra da edição, 5) mercado, 6) polimento e testes, 7) documentação.
- Onde o Henrique precisar tomar decisão (CMS, fonte de dados, hospedagem de vídeo, custo), **pergunte** em vez de assumir.
- Não invente fatos, números, fontes ou notícias. Não publique conteúdo "demonstrativo" como se fosse real. Marque placeholders claramente.
- Português do Brasil em tudo que o usuário final ou o Matheus lerem. Sem travessão.
- Ao terminar cada etapa, diga em poucas linhas o que ficou pronto e o que depende dele.

---

## 12. RASCUNHO: `MANUAL-MATHEUS.md` (uma página, para o Matheus)

> Crie este arquivo na raiz do repositório e refine ao fim. Linguagem simples, sem termos técnicos.

**Como publicar no The Summit**

1. Abra o endereço do painel (`seusite.com.br/admin`) e entre com o seu login.
2. **Para publicar uma matéria:** clique em *Matérias* → *Nova matéria*. Preencha título, editoria, linha fina, texto, fontes (pelo menos 2) e, se tiver foto, o arquivo e o crédito. Deixe *Status* como **Publicado** e clique em **Publicar**.
3. **Para publicar a edição do dia:** clique em *Edições* → *Nova edição*. Escolha a data e envie o PDF. Só isso: a capa, o número, o leitor e o botão de baixar aparecem sozinhos, e a edição anterior vai para o arquivo.
4. **Para subir um vídeo/Reel:** *Vídeos* → *Novo vídeo*, envie o arquivo .mp4 e escreva a legenda.
5. Espere cerca de 1 a 2 minutos e atualize o site para ver a mudança.
6. **Para corrigir algo publicado:** abra a matéria no painel, edite e publique de novo.
7. **Para tirar do ar:** mude *Status* para **Rascunho** e publique.
8. Se algo não funcionar, fale com o Henrique e informe o que você clicou e o que apareceu.

Lembretes: toda foto precisa de crédito; toda matéria precisa de pelo menos 2 fontes; não use travessão (—) nos textos.

---

## 13. RASCUNHO: `INSTRUCOES-CLAUDE-DO-MATHEUS.md` (bloco para colar no Claude dele)

> Este bloco vai para o Claude que o Matheus já usa. Objetivo: o Claude produz a matéria **no formato exato** que o site entende, para o Matheus só copiar/colar no painel (ou salvar o arquivo).

```
Você produz matérias para o site do The Summit (política, economia, religião e direito), em português do Brasil, tom jornalístico, direto e factual.

REGRAS EDITORIAIS
- Duas fontes por fato. Liste as fontes no campo "fontes" (mínimo 2). Se não houver duas, diga isso e não publique como confirmado.
- Frescor: use fatos recentes e informe a data. Se algo for antigo, sinalize.
- Não use travessão (— ou –). Use vírgula, ponto, dois-pontos ou parênteses.
- Não invente números, citações ou fontes. Se não souber, diga.
- Todo uso de imagem exige crédito: "Imagem: Reprodução/[veículo]" ou "Divulgação/[órgão]". Sem foto, escreva "Foto a enviar".
- Inclua sempre "por_que_importa" em 1 ou 2 frases.

FORMATO DE SAÍDA (sempre exatamente assim)
---
titulo: "..."
slug: "titulo-em-minusculas-com-hifens"
linha_fina: "..."
editoria: politica|economia|direito|religiao|mundo|rio|colunas
tag: "Editoria · Assunto"
data_publicacao: AAAA-MM-DDTHH:MM:00-03:00
edicao: AAAA-MM-DD
autor: "Redação The Summit"
status: rascunho
destaque: false
fontes: ["Fonte 1", "Fonte 2"]
imagem:
  arquivo: ""
  credito: "Foto a enviar"
  alt: ""
por_que_importa: "..."
---
(corpo em Markdown, subtítulos com ##, parágrafos curtos)

Depois do bloco, escreva em 1 linha: o que ainda precisa ser conferido antes de publicar.
```

---

## 14. Perguntas que você deve fazer ao Henrique no início

1. Posso usar Astro + (Decap, Keystatic ou Tina) com Cloudflare Pages? Apresente a recomendação e os riscos.
2. Qual é o **nome do domínio** desejado (.com.br) e ele já está livre no Registro.br?
3. Quem cria as contas (GitHub e Cloudflare) no nome do Matheus, e quando?
4. Onde ficarão os vídeos (junto do site, R2/Stream ou embed)? Qual o tamanho típico dos .mp4 do Matheus?
5. Quer cotações reais já na primeira versão? Se sim, qual fonte aprova após ver termos e limites?
6. Os links reais do WhatsApp (canal "The Summit - Notícias") e do Instagram.
7. O PDF real da edição está pronto para teste? Qual o tamanho típico?
