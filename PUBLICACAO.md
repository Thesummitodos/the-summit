# Passo a passo para colocar o site no ar

## 1. Cloudflare Pages (cerca de 5 minutos)

1. Entre em dash.cloudflare.com (crie a conta, se precisar).
2. Menu **Workers e Pages** → **Criar** → aba **Pages** → **Conectar ao Git**.
3. Autorize o GitHub e escolha o repositório **the-summit**.
4. Configurações de build:
   - Predefinição de framework: **Astro**
   - Comando de build: `npm run build`
   - Diretório de saída: `dist`
5. Clique em **Salvar e implantar**. Em cerca de 2 minutos o site fica no ar num endereço `https://the-summit-xxx.pages.dev`. Anote esse endereço.

## 2. Login do painel /admin (cerca de 5 minutos)

1. Abra github.com/settings/developers → **OAuth Apps** → **New OAuth App**.
   - Application name: `The Summit Painel`
   - Homepage URL: o endereço do site (o `pages.dev` agora; o domínio depois)
   - Authorization callback URL: o mesmo endereço + `/api/callback`
2. Clique em **Register application**, depois em **Generate a new client secret**. Copie o Client ID e o Client secret.
3. Na Cloudflare: projeto **the-summit** → **Configurações** → **Variáveis e segredos** → adicione, em Produção:
   - `GITHUB_CLIENT_ID` = o Client ID
   - `GITHUB_CLIENT_SECRET` = o Client secret (tipo Segredo)
4. **Implantações** → na última implantação, **Tentar novamente a implantação** (para as variáveis valerem).
5. Teste: abra `endereço/admin` e clique em **Entrar com GitHub**.

## 3. Domínio thesummitbrasil.com.br

1. Em registro.br, registre `thesummitbrasil.com.br` com o CPF ou CNPJ do Matheus (R$ 40 por ano).
2. Na Cloudflare: **Adicionar um domínio** → digite `thesummitbrasil.com.br` → plano **Free**. A Cloudflare mostra 2 servidores DNS (nameservers).
3. No registro.br: abra o domínio → **DNS** → **Alterar servidores DNS** → cole os 2 servidores da Cloudflare → salve.
4. Na Cloudflare: projeto **the-summit** → **Domínios personalizados** → adicione `thesummitbrasil.com.br` e `www.thesummitbrasil.com.br`.
5. Quando o domínio estiver ativo (de minutos a algumas horas), volte ao OAuth App do GitHub e troque as duas URLs para `https://thesummitbrasil.com.br` e `https://thesummitbrasil.com.br/api/callback`.

## 4. Rebuild diário às 6h (para a edição e a data do topo virarem sozinhas)

1. Na Cloudflare: projeto → **Configurações** → **Builds** → **Deploy hooks** → crie um hook chamado `diario` no branch `main` e copie a URL.
2. No GitHub: repositório → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**: nome `CF_DEPLOY_HOOK`, valor = a URL.
3. Ative a automação: mova `extras/rebuild-diario.yml` para `.github/workflows/rebuild-diario.yml`. Pelo GitHub web, abra o arquivo, clique no lápis e mude o caminho no nome do arquivo. Pelo terminal, rode antes `gh auth refresh -s workflow`.

## 5. Transferir para a conta do Matheus (quando ele tiver as contas)

1. GitHub: repositório → **Settings** → **Transfer ownership** → conta do Matheus.
2. Edite `public/admin/config.yml`, linha `repo:`, para `conta-do-matheus/the-summit`.
3. Na Cloudflare da conta do Matheus, refaça os passos 1, 2 e 4 apontando para o repositório transferido. Crie o OAuth App na conta dele.
4. No registro.br, o domínio já fica no CPF ou CNPJ dele desde o início.
