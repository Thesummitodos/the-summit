# Prompt que o Matheus usa hoje no Claude para montar a edição (recebido em 18/11/2026)

Guardado como referência para o projeto de automação (molde fixo da revista). Resumo do que o prompt pede:

1. Apuração em três camadas, "muitas buscas": fontes primárias (Câmara, Senado, STF, TSE, STJ, Planalto, DOU, BC, IBGE, CVM, B3, Governo do RJ, Prefeitura do Rio, Vaticano), 14 veículos nacionais, 15 internacionais; mercado (dólar, Ibovespa, altas e baixas, juros, balanços); cruzar com manchetes de 8 nacionais e 4 internacionais e com a pauta do Congresso; cada dado em 2 fontes.
2. Revista em PDF A4: Capa (manchete, foto, 4 chamadas), Sumário, Editorial (500-700 palavras), Brasil (2-3 x 700-1.200), Rio (600-900), Direito (1-2 x 700-1.200), Economia e Mercados (1-2 x 700-1.000, com gráfico), Mundo (2 x 700-1.000), Religião (quando houver), Briefing (1.200-1.800), Coluna do Matheus (600-800, rascunho), Agenda de amanhã, Fontes por matéria. Diagramação com skill de PDF e conferência visual das páginas. Fotos: espaços bege "Foto a enviar"; quando chegam, gera o PDF de novo.
3. Número da edição: maior número entre artifacts Design "The Summit · Edição Nº ..." e o Drive, +1.
4. Salvar no Google Drive, pasta "The Summit · Edições", nome "The Summit Edição Nº X (DD-MM-AAAA).pdf", e enviar ao Matheus.
5. Carrossel do Instagram num canvas Design novo "The Summit · Edição Nº X", copiando o layout da Edição Nº 2 (artifact fc927d04-427d-4587-8173-7e2c64ae503d, arquivos project/*.dc.html e project/canvas.json), com retrato do Matheus reaproveitado por from_url.
6. WhatsApp: capa quadrada 1080x1080 no mesmo canvas e texto curto do canal.
7. Mensagem final ao Matheus com PDF, link do canvas, fotos que faltam, pontos para revisar e texto do WhatsApp.

Menciona a skill "the-summit-edicao" (existe no Claude dele, para identidade visual, apuração e carrossel).

## Onde está o gasto de token (análise da Sessão 2)
- Buscas na web (apuração + checagem cruzada de 12 veículos + pauta do Congresso + mercado).
- Diagramar ~36 páginas em PDF e conferir visualmente cada página.
- Ler os arquivos do canvas da Nº 2 e montar 12 slides + capa quadrada.
- Gerar PDF e carrossel de novo quando as fotos chegam.
- Procurar o número da edição e salvar no Drive.
Só a escrita das matérias precisa de IA.
