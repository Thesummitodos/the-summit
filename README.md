# The Summit: site oficial

Site da revista diária The Summit (política, economia, religião e direito). Gerado com **Astro** (páginas estáticas), hospedado no **Cloudflare Pages** (plano grátis), com painel de edição **Decap CMS** em `/admin` e cotações oficiais do **Banco Central** via Pages Function.

## Rodar localmente

Requisitos: Node 22.12 ou superior.

```bash
npm install
npm run dev            # site em http://localhost:4321 (sem as funções /api)
npm run build          # gera dist/
npm run preview        # dist/ + funções /api com o Wrangler em http://localhost:8788
npm run check:links    # audita todos os links internos de dist/
```

## Estrutura

```
content/
  materias/AAAA-MM-DD-slug.md   matérias (front-matter + corpo em Markdown)
  edicoes/AAAA-MM-DD.md         edições (data + PDF; o resto é automático)
  videos/*.md                   reels
  config/site.yml               links, Quem somos, janela de frescor, tópicos, sobremesa
public/
  uploads/                      fotos, vídeos e PDFs enviados pelo painel
  admin/                        painel Decap CMS (index.html + config.yml)
functions/api/
  cotacoes.js                   cotações do BCB com cache e último valor de reserva
  auth.js, callback.js          login do painel com GitHub (OAuth próprio, sem terceiros)
src/
  content.config.ts             esquema do conteúdo (validação no build)
  lib/site.ts                   regras: edição vigente, número, manchete, frescor, datas
  layouts/, components/, pages/ layout e páginas
  scripts/                      JS do navegador (vídeos, leitor de PDF, busca, cotações)
extras/rebuild-diario.yml   rebuild diário às 6h05 (mover para .github/workflows/ ao ativar)
```

## Regras automáticas

- **Edição vigente** = edição publicada com a data mais recente até hoje (fuso America/Sao_Paulo). Data do topo, abertura, "Edição de hoje" e títulos vêm dela.
- **Número da edição**: o informado; se vazio, o da edição anterior + 1.
- **Capa**: página 1 do PDF renderizada no navegador com pdf.js (ou o campo `capa`, se preenchido). Nenhum passo manual.
- **Leitor**: pdf.js no navegador, com miniaturas, setas, teclado e deslizar no celular.
- **Edições anteriores** vão sozinhas para `/edicoes`.
- **Manchete**: `destaque: true` com menor `ordem_destaque`; sem marcação, a mais recente.
- **Frescor**: só matérias dentro de `janela_frescor_dias` (padrão 2) entram na caixa de destaques. Se nenhuma estiver na janela, a caixa mostra as mais recentes com o rótulo "As matérias mais recentes".
- **Rascunho** nunca vai ao ar; só `status: publicado`.
- Como o site é estático, essas regras são aplicadas no build. Por isso há o **rebuild diário às 6h05** (GitHub Actions chamando o Deploy Hook do Cloudflare Pages). Cada publicação no painel também gera um build.

## Painel (/admin)

Decap CMS 3 carregado do unpkg, em português. Coleções: Matérias, Edições, Vídeos, Configurações. Validações: fontes ≥ 2 (para publicar), crédito obrigatório quando há foto, bloqueio de travessão no texto, limite de 24 MB por arquivo.

Login: GitHub OAuth App próprio. As funções `functions/api/auth.js` e `callback.js` fazem a troca do código pelo token. Variáveis no Cloudflare Pages: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`. Callback URL do OAuth App: `https://<domínio>/api/callback`.

## Cotações

`/api/cotacoes` busca no Banco Central (SGS, gratuito, sem chave): dólar (série 1), euro (21619), Selic meta (432), CDI anualizado (4389) e IPCA 12 meses (13522). Cache de 30 minutos no edge; se o BCB cair, devolve o último valor guardado (até 14 dias) marcado como atrasado. O navegador também guarda o último valor válido. Ibovespa, ações, commodities e cripto aparecem como "dados indisponíveis" até uma fonte ser aprovada. Nenhum número é inventado.

## Limites do plano grátis

- Cloudflare Pages: 500 builds/mês, 25 MiB por arquivo, 20.000 arquivos. Pages Functions dividem a cota de 100.000 requisições/dia do Workers grátis.
- GitHub: 100 MB por arquivo (o painel limita a 24 MB).
- Vídeos grandes: se passarem de 24 MB, comprimir ou usar Cloudflare R2/Stream (custo a decidir).

## Integração futura com o fluxo do Matheus

O conteúdo é Markdown com front-matter. Qualquer automação futura (o Claude do Matheus, um bot) pode publicar criando um arquivo em `content/materias/` pela API do GitHub; o Cloudflare Pages reconstrói o site sozinho. Ver `INSTRUCOES-CLAUDE-DO-MATHEUS.md`.
