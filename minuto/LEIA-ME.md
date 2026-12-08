# Minuto The Summit

Jornal de 1 minuto sobre **o que mexe no bolso e nos direitos** de quem assiste. Robô do Telegram próprio, separado da revista e do radar. Não usa IA de texto e não tem custo (roda no GitHub Actions; a voz do vídeo é o Piper, de graça).

## O que ele manda (todo dia, perto das 6h)

1. **A lista do dia** (até 5 notícias) com ✅ te ajuda, ⚠️ pesa pra você ou ℹ️ fica ligado, a nota de impacto (0 a 10), 🔥 quando viralizou, e o que está bombando no Reddit e nas buscas do Google.
2. **Um card por notícia** com a melhor foto que achou nos sites (a maior e mais ligada ao assunto), pra quem é, quando, quanto, links e o crédito da foto:
   - 🟢 **Foto livre**: agência oficial (Agência Brasil, Senado, gov.br...). Pode usar com o crédito.
   - 🔴 **Foto com dono**: jornal, agência comercial, banco de imagens. Tem direito autoral: só poste com licença ou autorização.
3. **O roteiro do vídeo**: exatamente o que a voz fala, frase por frase (sem vídeo, vem o texto para gravar).
4. **O vídeo pronto** (vertical 1080x1920, até 60 s): voz Faber em 1,5x, reloginho no alto contando a duração do vídeo até zero.
   - **Abertura**: tela vermelha piscando, sirene "ué-ué" feita por código (volume em `video.volumeSirene`), dedo 🫵 apontando para quem assiste e "Presta atenção! Notícias rápidas que afetam você, em um minuto." A trilha lo-fi entra depois.
   - **PADRÃO de cada notícia (sem enfeite falado)**: "Primeira." + a manchete com a foto; depois **a explicação falada enquanto aparece o MAPA "ENTENDA"** (quadros com setas: O QUE → QUANTO/QUANDO/O QUE MUDA → PRA QUEM → NO SEU BOLSO; frase da matéria com número, data ou o que muda, até ~24 palavras, sem parênteses, com a sigla no lugar do nome longo); e "Afeta <público>." só quando o título fala do público. O selo ✅/⚠️/ℹ️ fica na tela. O mapa fica pelo menos `video.tempoMapa` segundos (5) e os outros quadrinhos `video.tempoQuadrinho` (3,5).
   - Notícia que vem só com a manchete (sem texto para explicar) não entra; duas notícias do mesmo assunto também não (fica a primeira).
   - Os quadrinhos o robô monta sozinho a partir do texto das matérias:
   - **Antes → Depois** quando o texto diz "de X para Y" ou traz duas escalas (6x1 → 5x2);
   - **Número grande** contando (R$, %, "345 lojas", "330,5 milhões de transações");
   - **Calendário** com a data que importa;
   - **Mapa Entenda** em toda notícia (o número/data da frase vira um dos quadros);
   - **O que fazer** (dicas por tema, em `config.json`) quando a notícia pesa no bolso ou é golpe.
   Entram quantas notícias couberem em 60 s (geralmente 4 ou 5).
5. **O post pronto** (sem IA, mesmo molde todo dia, só das notícias que entraram no vídeo):
   - **3 opções de capa** (até 6 palavras): a do padrão ("5 coisas que mexem no bolso"), uma pelo público da principal e uma pelo valor, se o valor estiver no título;
   - **a legenda pronta** num bloco que copia com um toque: data, gancho, a lista com ✅/⚠️/ℹ️, chamada para seguir, fontes, "Imagem:" com o crédito das fotos e as hashtags;
   - **5 hashtags**: #TheSummit e #MinutoTheSummit sempre, mais as dos temas e públicos do dia;
   - **um texto curto por notícia** (até 40 palavras) para carrossel ou stories.

   Para mudar o padrão, edite o bloco `post` do `config.json` (frases da capa, chamada da legenda, hashtags). O arquivo para o Claude não vai mais; para voltar, ponha `"arquivoClaude": true`.

## Vídeo: ajustes

- Em `minuto/config.json`, bloco `video`: `velocidade` (1.5 = 1,5x), `duracaoMax` (segundos), `maxNoticias`, `volumeMusica`.
- `pronuncia`: como a voz fala siglas e nomes ("IOF": "I O F"). Ouviu algo estranho no vídeo? Ajuste aqui.
- `dicas`: as frases do quadrinho "O que fazer" de cada tema.
- **Música**: `minuto/trilha-minuto.m4a` é feita por código (`node minuto/musica.mjs`, sem direito autoral). Para usar outra, coloque `minuto/musica.mp3` (só música com licença de uso). No Instagram também dá para pôr música da biblioteca do app na hora de postar.
- Testar no PC: `node minuto/minuto.mjs --seco --video` (precisa de Piper, voz Faber, Chrome e ffmpeg; variáveis `PIPER`, `PIPER_VOZ`, `FFMPEG`).

## Como escolhe as notícias

- Lê sites de economia, consumo e tecnologia (G1, Agência Brasil, InfoMoney, Poder360, Estadão, Folha, Exame, CNN, Metrópoles, Money Times, BBC, Tecnoblog, Canaltech, Olhar Digital) e duas buscas no Google Notícias: assuntos que **viralizaram** ligados a dinheiro e direitos, e **regras novas** ("passa a valer", "a partir de"). UOL nunca entra.
- Só entra notícia de um dos temas: 📱 apps e redes, 🚨 golpes, 👷 trabalho, 🛒 consumidor, 💰 bolso, ⚖️ direitos.
- Ganha pontos quem tem **mudança** (passa a, aumenta, libera, proíbe, prazo...), **número** (R$, %), **data** e **público** definido (aposentado, CLT, entregador, quem pede delivery...). Sem nenhum desses, fica de fora.
- Fica de fora: meme, fofoca, futebol, BBB, eleição, polícia, guerra, contas do governo sem público afetado e notícia de outro país que não fala do Brasil.
- No máximo 2 do mesmo tema, e não repete notícia já mandada nos últimos 2 dias.

Tudo isso se ajusta em `minuto/config.json` (as palavras, os temas, as frases de abertura, as gírias, a velocidade da fala).

## Como ligar (uma vez só)

1. No Telegram, abra o **@BotFather**, mande `/newbot`, nome **Minuto The Summit** e um usuário terminado em `bot`. Guarde o **token** (não cole no chat com o Claude).
2. Abra o robô novo e toque em **Iniciar**.
3. No GitHub: **the-summit → Settings → Secrets and variables → Actions → New repository secret**. Nome `MINUTO_TELEGRAM_TOKEN`, valor: o token.
4. **Actions → Minuto The Summit → Run workflow**. A primeira mensagem traz o número da conversa: crie o secret `MINUTO_CHAT_ID` com ele.

Reddit (opcional): mesmos passos do `radar-economia/LEIA-ME.md` (secrets `REDDIT_CLIENT_ID` e `REDDIT_CLIENT_SECRET`, valem para os dois).

## Testar no computador

`node minuto/minuto.mjs --seco` mostra tudo na tela e salva as fotos em `minuto/saida/` (não envia nada).
