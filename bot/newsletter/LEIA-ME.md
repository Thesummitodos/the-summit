# Newsletter diária do The Summit

Todo dia às 6h10 sai um e-mail com a edição do dia:

- saudação informal;
- dólar, euro, Selic e IPCA (Banco Central);
- resumão de cada matéria (linha fina + "por que importa");
- um botão para ler a revista completa no site (/edicao), onde dá para folhear e baixar o PDF. O PDF não vai anexado.

O texto é escrito sem IA: usa o que o robô já escreveu para a revista, com frases de ligação que variam conforme a data.

Se a edição for publicada depois das 6h, o robô do Telegram manda a newsletter logo depois do 🌐 Publicar no site. Cada edição é enviada uma vez só.

## Ligar (uma vez só)

1. **Criar a conta grátis no Brevo** (brevo.com) com o e-mail da marca. O plano grátis manda até 300 e-mails por dia.
2. **Remetente:** Brevo → Senders, domains & dedicated IPs.
   - O melhor é autenticar o domínio `thesummitbrasil.com.br`. O Brevo mostra uns registros DNS para pôr na Cloudflare.
   - Depois, criar o remetente `newsletter@thesummitbrasil.com.br`.
   - Com Gmail como remetente, o e-mail tende a cair no spam.
3. **Lista:** Brevo → Contacts → Lists → criar a lista "Newsletter The Summit" e anotar o número (ID) dela.
4. **Formulário de inscrição do site:**
   - Brevo → Contacts → Forms → criar um formulário ligado a essa lista, com confirmação por e-mail (double opt-in).
   - No código de "incorporar" (embed), copiar o endereço que está em `action="..."`.
   - No painel do site (/admin → Configurações), colar esse endereço em "Endereço do formulário da newsletter" e escrever `EMAIL` em "Nome do campo de e-mail".
5. **Chave da API:** Brevo → SMTP & API → API Keys → Generate. **Não cole a chave no chat.**
6. **Secrets no GitHub** (the-summit → Settings → Secrets and variables → Actions → New repository secret):
   - `BREVO_API_KEY`: a chave;
   - `BREVO_LISTA`: o número da lista;
   - `NEWSLETTER_REMETENTE`: o e-mail remetente verificado;
   - `NEWSLETTER_TESTE`: seu e-mail, para os testes (pode pôr vários separados por vírgula).
7. **Testar:** Actions → Newsletter → Run workflow → modo `teste`. O e-mail chega só para quem está em `NEWSLETTER_TESTE`.

## Ver a prévia no PC

```
node bot/newsletter/newsletter.mjs --data 2026-11-27
```

A prévia é gravada em `bot/newsletter/previas/`. É só abrir o arquivo no navegador.

## Observações

- O PDF não vai anexado (decisão do Henrique, 30/11/2026). Além disso, o Brevo recusa campanha com anexo acima de 4 MB, e e-mail pesado cai mais no spam.
- O descadastro ("Não quero mais receber") e a lista de inscritos ficam com o Brevo, como pede a LGPD.
