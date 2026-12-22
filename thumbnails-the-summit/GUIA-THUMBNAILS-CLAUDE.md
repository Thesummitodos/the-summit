# Novo Padrão de Thumbnails — Canal THE SUMMIT

Este guia documenta exatamente como foram criadas as 6 thumbnails de referência desta pasta e como instruir o **Claude** (no Claude Code, `CLAUDE.md` ou chat) para adotar esse padrão daqui para frente no lugar do layout antigo.

---

## 1. O que morreu vs. o novo padrão

### Proibido (layout antigo — baixo CTR)
- Barra lateral preta ocupando metade da tela.
- Tag amarela de editoria (`ECONOMIA E MERCADOS · SEU BOLSO`).
- Subtítulo explicando a notícia dentro da imagem.
- Logo `THE SUMMIT` e crédito de foto poluindo a thumbnail.
- Repetir o título do vídeo na imagem (se a thumb já entrega a resposta, ninguém clica).
- Imagens genéricas que não comunicam o tema em 0,3 segundo (prédio de banco para falar de Pix, rua vazia para falar de emprego, foto histórica P&B para assunto urgente de hoje).

### Obrigatório (novo padrão — alto CTR)
1. **Imagem 100% full-bleed (16:9 / 1280x720):** fotografia ou cena cinematográfica ocupando toda a tela, com alto contraste e iluminação dramática.
2. **Máximo de 2 a 4 palavras gigantes:** fonte sans-serif condensada ultra-bold, em **branco + amarelo vibrante** e/ou **caixa vermelha**, com contorno/sombra preta pesada para leitura instantânea no celular.
3. **Curiosity Gap (ambiguidade inteligente):** a thumbnail provoca tensão, choque ou dúvida **sem entregar a resposta** — o título do vídeo complementa o contexto.
4. **Sinal visual instantâneo:** o objeto ou rosto na imagem precisa deixar claro do que se trata antes mesmo de ler o texto (ex.: tela do Pix bloqueada, fachada da Casas Bahia fechada, prédio popular simples com seta, carteira de trabalho rasgando, holerite circulado em vermelho).
5. **Variedade de templates:** alternar entre os 5 modelos abaixo para evitar "cegueira de banner" no feed.

---

## 2. Os 5 Templates Oficiais (e como cada imagem desta pasta foi feita)

### Template 1 — "Alerta no Bolso"
**Quando usar:** bancos, Pix, varejo, inflação, dívidas, serviços que afetam o dinheiro do espectador hoje.
- **Referências na pasta:** `01-casas-bahia-vai-fechar.jpg` e `04-pix-travou-a-noite.jpg`
- **Composição:** Objeto ou marca reconhecível em 0,2s (fachada da loja escurecida/fechada, celular com tela do Pix + cadeado vermelho `BLOQUEADO`) + iluminação noturna/dramática + 2 a 3 palavras de alerta no canto esquerdo.
- **Palavras que funcionam:** `VAI FECHAR?`, `TRAVOU À NOITE?`, `BLOQUEADO`, `VAI QUEBRAR?`, `SEU DINHEIRO`, `EM RISCO`.
- **Estrutura de prompt usada:**
  > 16:9 high-CTR YouTube thumbnail, full-bleed dramatic photo (NO black sidebar, NO tags, NO subtitles, NO channel logo). Subject: [fachada/objeto real em clima de crise ou tela de celular com alerta vermelho]. Huge ultra-bold condensed sans-serif text on the left reading "[2-3 PALAVRAS EM PT-BR]" in crisp white and vivid yellow/red with heavy dark outline and drop shadow for mobile readability. Cinematic lighting, high contrast.

---

### Template 2 — "O Veredito Ambíguo"
**Quando usar:** STF, política, decisões judiciais, declarações polêmicas, figuras públicas conhecidas.
- **Referência na pasta:** `02-stf-moraes-ele-soltou.jpg`
- **Composição:** Close bem fechado no rosto do protagonista na metade direita (expressão séria/tensa, iluminação dramática de recorte, fundo desfocado do plenário/ambiente real) + 2 palavras gigantes na esquerda, com a segunda palavra dentro de uma caixa vermelha.
- **Palavras que funcionam:** `ELE SOLTOU?`, `ACABOU?`, `ELE CEDEU?`, `BRECHA NA LEI`, `ISSO É LEGAL?`, `NINGUÉM VIU`.
- **Estrutura de prompt usada:**
  > 16:9 high-CTR YouTube thumbnail, full-bleed dramatic composition (NO black sidebar, NO tags, NO subtitles, NO channel logo). Tight dramatic close-up on the right half of [figura pública / protagonista] with intense cinematic rim lighting against a dark blurred [plenário/cenário]. Huge ultra-bold condensed sans-serif text on the left reading "[PALAVRA 1]" in bright white and "[PALAVRA 2]" inside a bold red highlight box.

---

### Template 3 — "O Absurdo Visual"
**Quando usar:** preços surreais, desperdício de dinheiro público, golpes, contrastes gritantes entre realidade e valor.
- **Referência na pasta:** `03-casa-popular-1-2-milhao.jpg`
- **Composição:** Foto realista e crua do objeto simples/comum ocupando a tela + seta vermelha grossa apontando para ele + valor gigante em branco/amarelo + carimbo vermelho inclinado questionando o rótulo (`POPULAR?`, `GRÁTIS?`, `NORMAL?`).
- **Palavras que funcionam:** `R$ 1,2 MILHÃO?!` + `POPULAR?`, `TUDO ISSO?!`, `VOCÊ PAGA`, `ISSO VALE ISSO?`.
- **Estrutura de prompt usada:**
  > 16:9 high-CTR YouTube thumbnail, full-bleed realistic photo (NO black sidebar, NO tags, NO subtitles, NO channel logo). Crisp realistic daytime photo of [objeto simples/realista] filling the frame, slightly darkened on the left for text contrast. Bold bright red curved arrow pointing directly at the subject. Massive ultra-bold white/yellow text on the left reading "[VALOR CHOCANTE]" plus a tilted red rubber-stamp badge reading "[RÓTULO?]".

---

### Template 4 — "Detalhe Escondido / Tarja"
**Quando usar:** imposto de renda, 13º salário, leis com pegadinha, documentos, extratos, contratos, mudanças silenciosas.
- **Referência na pasta:** `06-13-salario-sumiu-do-seu.jpg`
- **Composição:** Close inclinado em um documento real (holerite, extrato, boleto, texto de lei) com a linha principal **circulada de caneta vermelha grossa + seta vermelha apontando** + dinheiro/contexto sutil no fundo + pergunta curta no topo esquerdo.
- **Palavras que funcionam:** `SUMIU DO SEU?`, `OLHA ISSO`, `NÃO PAGUE`, `ESCONDERAM`, `LEIA ANTES`.
- **Estrutura de prompt usada:**
  > 16:9 high-CTR YouTube thumbnail, full-bleed dramatic close-up photo (NO black sidebar, NO tags, NO subtitles, NO channel logo). Close-up angled shot of [holerite/extrato/documento] on a dark desk with subtle blurred context in background. A key line reading "[TRECHO-CHAVE]" is boldly circled with thick bright red marker and a red arrow pointing straight at it. Huge ultra-bold text on the top-left reading "[2-3 PALAVRAS]" in vivid yellow-green and crisp white with heavy black outline.

---

### Template 5 — "Confronto / Quem Perde"
**Quando usar:** reformas trabalhistas, Congresso vs. população, projetos de lei, corte de direitos, embates entre instituições.
- **Referência na pasta:** `05-primeiro-emprego-armadilha.jpg`
- **Composição:** Cena em camadas/dividida com forte contraste de cor: no fundo/esquerda, o símbolo do poder sob céu tenso (Congresso Nacional, Banco Central, Planalto); em primeiro plano na direita, o símbolo do cidadão sofrendo impacto (Carteira de Trabalho rachando/rasgando com brilho vermelho) + 1 ou 2 palavras gigantes em amarelo na base esquerda.
- **Palavras que funcionam:** `ARMADILHA?`, `VOLTOU PIOR?`, `QUEM PERDE?`, `VOCÊ PAGA`, `FIM DOS DIREITOS?`.
- **Estrutura de prompt usada:**
  > 16:9 high-CTR YouTube thumbnail, full-bleed dramatic layered news composition (NO black sidebar, NO tags, NO subtitles, NO channel logo). Left/background: [instituição/Congresso] under dark stormy blue-gray sky. Right/foreground: [símbolo do cidadão, ex: Carteira de Trabalho] with dramatic glowing red crack/tear effect. Massive ultra-bold yellow text on the lower-left reading "[1-2 PALAVRAS]" with thick black outline and subtle red glow.

---

## 3. Padrão Vertical — Capas para Reels, YouTube Shorts e TikTok (9:16)

Nunca mais deixar o Shorts/Reels usando um frame aleatório do vídeo (fundo bege/quadro branco). Toda capa vertical segue a mesma linguagem visual de alto CTR do YouTube 16:9, adaptada nativamente para **9:16 (1080×1920)**:

### Regras obrigatórias do 9:16
1. **Full-bleed vertical (9:16):** a cena/foto preenche 100% da altura e largura (céu/fundo escuro estendido em cima, rua/mesa/ambiente estendido embaixo — zero bordas brancas ou pretas).
2. **Zona segura central (CRÍTICO):**
   - Deixar ~**18% de respiro no topo** e ~**22% de respiro na base** (para o recorte 3:4 da grade do perfil do Instagram não cortar rosto nem texto, e para a legenda do Reels/Shorts embaixo não cobrir nada).
   - Evitar texto colado na borda direita (~12% de margem) por causa dos ícones de curtir/comentar/compartilhar.
3. **Texto empilhado em 2 linhas curtas:** fonte condensada ultra-bold centralizada na zona segura (ex.: `VAI` / `FECHAR?`, `ELE` / `SOLTOU?`, `TRAVOU` / `À NOITE?`, `R$ 1,2` / `MILHÃO?!` + `POPULAR?`, `ARMADILHA?`).
4. **Consistência com o vídeo longo:** usar o mesmo conceito visual e a mesma frase curta da thumbnail 16:9 correspondente, recomposto em retrato.

### Referências verticais na subpasta `reels/`
- `reels/01-casas-bahia-vai-fechar.jpg`
- `reels/02-stf-moraes-ele-soltou.jpg`
- `reels/03-casa-popular-1-2-milhao.jpg`
- `reels/04-pix-travou-a-noite.jpg`
- `reels/05-primeiro-emprego-armadilha.jpg`

### Estrutura de prompt para capa 9:16
> STRICT vertical 9:16 portrait cover thumbnail (1080x1920 aspect ratio) for Instagram Reels and YouTube Shorts, full-bleed dramatic photo (NO white/beige borders, NO tags, NO subtitles, NO channel logo). Subject: [rosto/objeto focal dramático ocupando o centro]. Safe-zone layout: keep the focal subject and all headline text cleanly inside the central vertical safe zone (leaving ~18% breathing room at the top and ~22% at the bottom for Instagram grid cropping and Reels/Shorts UI). Huge ultra-bold condensed sans-serif stacked text centered in the safe zone reading "[2-3 PALAVRAS EM PT-BR]" in crisp white and vivid yellow/red with heavy black outline.

---

## 4. Como mandar isso para o Claude

### Opção A — Colar no `CLAUDE.md` do projeto do canal (permanente)

Copie o bloco abaixo e adicione no `CLAUDE.md` (ou arquivo de regras/skill de thumbnails) do seu projeto:

```markdown
## Padrão obrigatório de thumbnails e capas de Reels/Shorts (ATUALIZADO)

NUNCA mais usar o layout antigo (metade esquerda preta + tag amarela de editoria + subtítulo + logo "THE SUMMIT" + crédito da foto) nem deixar Reels/Shorts com frame bege de quadro branco. Esse modelo foi aposentado por baixo CTR.

A partir de agora, toda thumbnail (16:9 YouTube) e toda capa vertical (9:16 Reels/Shorts) deve seguir rigorosamente este padrão:
1. **Full-bleed sem poluição:** imagem ocupando 100% do quadro (16:9 para YouTube; 9:16 para Reels/Shorts), sem barras laterais, sem tags de categoria, sem subtítulos e sem logo do canal.
2. **Texto mínimo e gigante:** no máximo 2 a 4 palavras em fonte sans-serif condensada ultra-bold (branco + amarelo vibrante e/ou destaque em caixa vermelha, com contorno/sombra preta forte para leitura no celular).
3. **Curiosity gap (nunca repetir o título):** a thumbnail traz uma frase curta, tensa ou ambígua (ex.: "VAI FECHAR?", "ELE SOLTOU?", "TRAVOU À NOITE?", "ARMADILHA?", "SUMIU DO SEU?", "R$ 1,2 MILHÃO?!"). O contexto completo fica só no título.
4. **Visual autoexplicativo em 0,3s:** usar close dramático no protagonista, objeto real reconhecível (celular com Pix bloqueado, fachada fechada, prédio simples, carteira de trabalho, holerite circulado em vermelho) e elementos gráficos diretos (seta vermelha, círculo de marcador, carimbo). Nunca usar prédios genéricos ou fotos desconexas.
5. **Zona segura no 9:16 (Reels/Shorts):** manter texto e ponto focal dentro do miolo central (~18% livres no topo e ~22% livres embaixo) para não cortar na grade 3:4 do Instagram nem bater nos botões/legenda.
6. **Alternar entre os 5 templates oficiais:** (1) Alerta no Bolso, (2) Veredito Ambíguo, (3) Absurdo Visual, (4) Detalhe Escondido/Tarja, (5) Confronto.
7. **Referências visuais aprovadas:** consultar as 6 imagens 16:9 em `thumbnails-the-summit/` e as 5 capas verticais 9:16 em `thumbnails-the-summit/reels/`.
```

### Opção B — Mensagem pronta para mandar no chat do Claude agora

Se quiser atualizar o Claude direto na conversa onde você gera/automatiza os vídeos, mande esta mensagem:

> Mudamos 100% o padrão de thumbnails do YouTube (16:9) e das capas de Reels/Shorts (9:16) do canal porque o layout antigo não estava dando clique.
>
> Lê o arquivo `thumbnails-the-summit/GUIA-THUMBNAILS-CLAUDE.md` e olha as referências 16:9 em `thumbnails-the-summit/` (`01` a `06`) e as referências verticais 9:16 em `thumbnails-the-summit/reels/` (`01` a `05`).
>
> A partir de agora, atualiza o código/prompt/skill de geração de thumbnails e capas verticais do projeto para seguir exatamente esse novo estilo: imagem 100% full-bleed, zero barra preta/tag/subtítulo/logo/fundo bege, 2 a 4 palavras gigantes com gancho ambíguo que NÃO repete o título, zona segura central no 9:16, e visual que comunica o drama na hora usando um dos 5 templates do guia.

---

## 5. Checklist rápido antes de subir a thumbnail ou capa de Reels

- [ ] Se reduzir a imagem para o tamanho de um polegar (tela de celular), o texto continua 100% legível?
- [ ] Tem **no máximo 4 palavras** (e zero subtítulo/tag/logo)?
- [ ] A frase **não repete** o título do vídeo e deixa uma dúvida aberta que só se resolve clicando?
- [ ] Sem ler nenhuma palavra, a imagem já deixa claro o tema ou a tensão do vídeo?
- [ ] Se for **9:16 (Reels/Shorts)**, o texto e o rosto/objeto principal estão dentro da zona segura central (sem encostar no topo nem na base)?
- [ ] A ortografia e os acentos em português estão 100% corretos?
