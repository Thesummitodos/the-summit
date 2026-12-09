# Edições escritas pelo Claude na nuvem

- `pedidos/pedido-AAAA-MM-DD.txt`: o robô grava aqui o pedido quando alguém toca em 📨 Gerar pedido no Telegram.
- `AAAA-MM-DD.txt`: a edição que o Claude escreveu (comando `/edicao`). Ao chegar no GitHub, o workflow
  `edicao-claude.yml` monta a revista e manda no Telegram o PDF, o carrossel e a legenda.
- `AAAA-MM-DD-legenda.txt`: a legenda do carrossel (vai no mesmo commit da edição).
