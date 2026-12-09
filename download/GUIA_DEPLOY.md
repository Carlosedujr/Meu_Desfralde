# Guia de Deploy — Meu Desfralde

> Colocar a aplicação no ar, de graça, usando **Supabase** (banco + auth) e
> **Vercel** (hospedagem). Leva cerca de 30 minutos.

---

## Pré-requisitos

- Conta no **GitHub** (para hospedar o código)
- Conta no **Supabase** (https://supabase.com — Free tier)
- Conta na **Vercel** (https://vercel.com — Free tier)
- O código deste projeto (você já tem, baixado neste computador)

> ⚠️ **Importante:** quando você publicar o app na Vercel, ele vai parar de usar o
> modo demo (localStorage) e passar a usar o Supabase de verdade. Os dados demo
> (Sofia e os registros de exemplo) **não aparecem** em produção — eles eram só
> para teste local. A primeira coisa a fazer depois de publicar é criar a conta
> do **Administrador** manualmente no Supabase (passo 2 abaixo).

---

## Passo 1 — Criar o projeto Supabase

1. Acesse https://supabase.com e faça login.
2. Clique em **New project**.
3. Preencha:
   - **Name:** `meu-desfralde` (ou o nome que quiser)
   - **Database Password:** crie uma senha forte e **guarde** (você vai precisar
     no futuro se for fazer backup do banco).
   - **Region:** escolha a mais próxima do Brasil (ex: `South America (São Paulo)`).
   - **Plan:** Free.
4. Clique em **Create new project** e aguarde (leva ~2 minutos).

---

## Passo 2 — Rodar o SQL de migração (cria as tabelas + RLS)

1. No painel do seu projeto Supabase, vá no menu lateral em **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `download/supabase_migrations.sql` que veio neste projeto,
   copie TODO o conteúdo e cole no editor.
4. Clique em **RUN** (botão verde, canto inferior direito).
5. Você deve ver a mensagem `Success. No rows returned.` no rodapé.
6. Vá no menu lateral em **Table Editor** e confirme que as 3 tabelas aparecem:
   - `profiles`, `children`, `diaper_records`.

> 💡 Se der erro de "already exists" em alguma tabela, é porque o projeto já
> tinha dados. Você pode ignorar (o `if not exists` no SQL protege contra isso)
> ou rodar `drop table public.profiles, public.children, public.diaper_records cascade;`
> e rodar o SQL de novo (isso apaga os dados existentes).

---

## Passo 3 — Configurar autenticação por e-mail

1. No painel Supabase, vá no menu lateral em **Authentication → Providers**.
2. Clique em **Email** e confirme que está **Enabled** (ativado).
3. (Opcional) Em **Authentication → Sign In / Providers → Email**, você pode
   desativar **Confirm email** se não quer exigir confirmação por e-mail para
   novos cadastros. No nosso fluxo de criação via painel, o endpoint já marca
   o e-mail como confirmado automaticamente, então não é obrigatório.
4. (Opcional) Em **Authentication → URL Configuration**, defina a **Site URL**
   para o domínio que você vai usar na Vercel (ex: `https://meu-desfralde.vercel.app`).
   Isso evita que o Supabase bloqueie redirecionamentos.

---

## Passo 4 — Criar o primeiro Administrador (manual)

Como o app em produção começa vazio, você precisa criar a conta de **Administrador**
manualmente no Supabase para poder acessar o painel.

1. No painel Supabase, vá em **Authentication → Users → Add user**.
2. Preencha:
   - **Email:** `admin@suaclinica.com` (use um e-mail real seu)
   - **Password:** crie uma senha forte (anote!)
   - Marque **Auto Confirm User** (para não precisar confirmar por e-mail).
3. Clique em **Create user**. Você será redirecionado para a lista de usuários.
4. **Copie o UID** do usuário que acabou de criar (clique no usuário → copie o
   campo `User UID` — é um UUID longo tipo `abc12345-...`).
5. Vá no **SQL Editor → New query** e rode:

```sql
insert into profiles (id, full_name, role)
values ('COLE_O_UID_AQUI', 'Administrador do Sistema', 'super_admin');
```

6. Pronto! Agora você pode fazer login no app publicado como Administrador.

> 💡 Para criar também o primeiro **Funcionário da clínica** (terapeuta) sem
> precisar do painel admin, repita o processo acima, mas troque `'super_admin'`
> por `'therapist'` no SQL. Em produção, depois do admin logado, ele pode criar
> os outros funcionários pelo próprio painel.

---

## Passo 5 — Subir o código no GitHub

### 5.1 — Criar repositório no GitHub

1. Acesse https://github.com e faça login.
2. Clique em **+** (canto superior direito) → **New repository**.
3. Preencha:
   - **Repository name:** `meu-desfralde`
   - **Description:** (opcional) "PWA clínico para acompanhamento de desfralde"
   - **Private** (recomendado — o código da clínica não precisa ser público).
4. **NÃO** marque "Add a README" nem "Add .gitignore" (o projeto já tem).
5. Clique em **Create repository**. Você será levado a uma página com comandos.

### 5.2 — Enviar o código do computador para o GitHub

No terminal (Linux/Mac) ou no Git Bash (Windows), na pasta do projeto:

```bash
# Inicializa o git (se ainda não foi inicializado)
git init

# Adiciona todos os arquivos
git add .

# Cria o primeiro commit
git commit -m "Versão inicial do Meu Desfralde"

# Define a branch principal
git branch -M main

# Conecta ao repositório remoto (troque USUARIO pelo seu usuário GitHub)
git remote add origin https://github.com/USUARIO/meu-desfralde.git

# Envia o código
git push -u origin main
```

> 💡 Se você não tem o git configurado, configure uma vez:
> ```bash
> git config --global user.name "Seu Nome"
> git config --global user.email "seu@email.com"
> ```

> 💡 Se aparecer pedindo senha, o GitHub não aceita mais senha — use um
> **Personal Access Token** (GitHub → Settings → Developer settings → Personal
> access tokens → Generate new token, marque `repo` scope). Cole o token no
> lugar da senha quando pedir.

> 🚫 **IMPORTANTE — confirme que NÃO subiu nada sensível:**
> O arquivo `.gitignore` do projeto já ignora `.env*` (suas chaves locais) e
> `node_modules`. Antes de fazer `git add .`, confirme com `git status` que
> nenhum arquivo `.env` aparece na lista. Se aparecer, NÃO faça commit.

---

## Passo 6 — Criar projeto na Vercel e conectar ao GitHub

1. Acesse https://vercel.com e faça login (pode ser com a conta GitHub).
2. Clique em **Add New…** → **Project**.
3. Em **Import Git Repository**, encontre o repositório `meu-desfralde` que
> você acabou de subir. Clique em **Import**.
4. Na tela de configuração:
   - **Framework Preset:** Next.js (a Vercel detecta automaticamente).
   - **Root Directory:** `./` (padrão).
   - **Build Command:** `next build` (padrão).
   - **Output Directory:** deixe vazio.
   - **Install Command:** `bun install` (ou `npm install` se preferir).
5. **NÃO clique em Deploy ainda** — primeiro configure as variáveis de ambiente
> (passo 7 abaixo).

---

## Passo 7 — Configurar as variáveis de ambiente na Vercel

Na mesma tela de import do projeto (antes de clicar em Deploy):

1. Expanda a seção **Environment Variables**.
2. Adicione **3 variáveis** (uma por vez). Para cada uma: preencha o nome no
> campo **KEY**, o valor no campo **VALUE**, e clique em **Add**.

### 7.1 — `NEXT_PUBLIC_SUPABASE_URL`

- No painel Supabase → **Project Settings → API**.
- Copie o **Project URL** (algo como `https://abcdefg.supabase.co`).
- Na Vercel: KEY=`NEXT_PUBLIC_SUPABASE_URL`, VALUE=`https://abcdefg.supabase.co`.

### 7.2 — `NEXT_PUBLIC_SUPABASE_ANON_KEY`

- No painel Supabase → **Project Settings → API**.
- Em **Project API Keys**, copie a chave `anon` `public` (uma string JWT bem
> longa começando com `eyJ...`).
- Na Vercel: KEY=`NEXT_PUBLIC_SUPABASE_ANON_KEY`, VALUE=`eyJhbGciOi...`.

### 7.3 — `SUPABASE_SERVICE_ROLE_KEY` (SERVER ONLY — não exponha no navegador!)

- No painel Supabase → **Project Settings → API**.
- Em **Project API Keys**, copie a chave `service_role` (uma string JWT ainda
> mais longa começando com `eyJ...`).
- ⚠️ **NUNCA** use o prefixo `NEXT_PUBLIC_` nesta variável — ela só deve ser
> lida pelo servidor (endpoint `/api/admin/create-user`).
- Na Vercel: KEY=`SUPABASE_SERVICE_ROLE_KEY`, VALUE=`eyJhbGciOi...`.

### 7.4 — `NEXT_PUBLIC_SITE_URL` (opcional)

- KEY=`NEXT_PUBLIC_SITE_URL`, VALUE=`https://meu-desfralde.vercel.app`
- (A Vercel atribui o domínio automaticamente; você pode ajustar depois.)

3. Depois de adicionar as 3 (ou 4) variáveis, clique em **Deploy**.

---

## Passo 8 — Aguardar o build e acessar o app

1. A Vercel vai mostrar o log do build (leva ~2-3 minutos).
2. Quando terminar, você verá **"Congratulations!"** e um botão **Visit**.
3. Clique em **Visit** para abrir o app. A URL será algo como
> `https://meu-desfralde.vercel.app`.
4. Salve esta URL — você vai usá-la em:
   - `NEXT_PUBLIC_SITE_URL` (passo 7.4) — ajuste e re-deploy.
   - Convite do WhatsApp (o app monta automaticamente).
   - Configuração do Supabase Auth (passo 3).

> 💡 A partir de agora, **toda vez que você fizer `git push` para a branch
> `main`**, a Vercel re-deploya automaticamente o app em produção.

---

## Passo 9 — Testar o app publicado

1. Acesse a URL da Vercel (ex: `https://meu-desfralde.vercel.app`).
2. Faça login com o **Administrador** criado no Passo 4.
3. Você deve ver o "Painel do Administrador".
4. **Teste criar um funcionário:**
   - Aba **Funcionários** → **+ Cadastrar funcionário**.
   - Preencha Nome, E-mail, Senha → **Cadastrar**.
   - Se apareceu "Funcionário cadastrado com sucesso!" → o endpoint
> `/api/admin/create-user` está funcionando! 🎉
   - Se apareceu erro de permissão, confira no painel Supabase que o
> `SUPABASE_SERVICE_ROLE_KEY` está correto na Vercel.
5. **Faça logout** e entre com o novo funcionário → deve ver o "Painel da Clínica".
6. **Teste cadastrar uma criança:**
   - Botão **+ Cadastrar Nova Criança** → preencha Nome, Data, Período,
> E-mail do responsável, Senha → **Cadastrar**.
   - Se apareceu "Criança cadastrada!" e o convite do WhatsApp → tudo certo.
   - O endpoint criou o auth account do responsável automaticamente.
7. **Faça logout** e entre como o responsável (com o e-mail/senha que você
> definiu no cadastro da criança) → deve ver a tela de registro com o nome
> da criança.

---

## Passo 10 — Salvar o app no celular (PWA)

Com o app publicado, você e os responsáveis podem salvar no celular:

### Android (Chrome)
1. Abra a URL no Chrome do celular.
2. Toque no menu ⋮ (canto superior direito).
3. **Adicionar à tela inicial** → **Adicionar**.
4. Um ícone laranja aparece na tela inicial; abre em tela cheia (sem barra do navegador).

### iPhone (Safari)
1. Abra a URL no Safari.
2. Toque no botão **Compartilhar** (quadrado com seta para cima, na barra inferior).
3. Role para baixo e toque em **Adicionar à Tela de Início** → **Adicionar**.

> 💡 O app também funciona offline (no banheiro, na escola, no consultório):
> registros salvos localmente são sincronizados automaticamente quando a
> conexão volta.

---

## Solução de problemas comuns

### ❌ "E-mail ou senha inválidos" no login em produção
- Você não criou o usuário no Supabase (Passo 4). Crie em
> **Authentication → Users → Add user** e marque **Auto Confirm User**.
- Você não rodou o `insert into profiles (...)` no SQL Editor. Sem o perfil,
> o login passa mas o app não sabe qual é o papel (role) do usuário.

### ❌ "Erro ao criar funcionário" no painel do admin
- A variável `SUPABASE_SERVICE_ROLE_KEY` não foi configurada na Vercel, ou está
> errada. Confira em **Vercel → Project → Settings → Environment Variables**.
- Depois de alterar uma variável na Vercel, é preciso **re-deployar** (faça um
> novo commit + push, ou clique em **Redeploy** no painel da Vercel).

### ❌ Tela em branco / "Cannot read property of undefined"
- As variáveis `NEXT_PUBLIC_*` não foram configuradas. Confira as 3 variáveis
> no painel da Vercel.
- Lembre: variáveis `NEXT_PUBLIC_*` ficam visíveis no navegador; a
> `SUPABASE_SERVICE_ROLE_KEY` (sem prefixo) fica só no servidor.

### ❌ "Row Level Security bloqueou a operação"
- O SQL de migração não foi rodado, ou foi rodado parcialmente. Volte ao
> Passo 2 e rode TODO o arquivo `supabase_migrations.sql` de uma vez.

### ❌ O convite do WhatsApp não abre o app
- A variável `NEXT_PUBLIC_SITE_URL` na Vercel está com valor errado (ex:
> ainda aponta para `https://meu-desfralde.vercel.app` quando o seu domínio real
> é outro). Ajuste e re-deploy.

### ❌ Build da Vercel falha com erro de TypeScript / ESLint
- O `next.config.ts` do projeto trata build errors como warnings, então isso
> é raro. Se acontecer, leia o log do build — geralmente é uma variável de
> ambiente mal formada.

---

## Próximos passos sugeridos

1. **Domínio próprio** — Em Vercel → Project → Settings → Domains, você pode
> adicionar um domínio próprio (ex: `desfralde.minhaclinica.com.br`). A Vercel
> emite SSL automaticamente e grátis.
2. **Backup do banco** — No Supabase → Database → Backups, configure backups
> diários (Free tier mantém 7 dias de backup).
3. **Convidar mais funcionários** — O admin cria cada funcionário pelo painel
> (Passo 9.4). Não é preciso compartilhar a senha do admin com ninguém.
4. **Desativar a confirmação de e-mail** — Se quiser simplificar o onboarding
> dos responsáveis, desative em Supabase → Authentication → Providers → Email
> → "Confirm email" = OFF. O endpoint `/api/admin/create-user` já marca o
> e-mail como confirmado automaticamente, então isso é opcional.

---

## Resumo das URLs e credenciais que você precisa ter em mãos

- **Painel Supabase:** https://supabase.com/dashboard/project/SEU_PROJETO
- **Painel Vercel:** https://vercel.com/SEU_USUARIO/meu-desfralde
- **URL do app publicado:** `https://meu-desfralde.vercel.app` (ou domínio próprio)
- **E-mail do Administrador:** `admin@suaclinica.com` (criado no Passo 4)
- **Senha do Administrador:** (a que você definiu no Passo 4)

Boa sorte com o deploy! Qualquer dúvida ou erro, me avise qual passo você está
e qual mensagem apareceu — ajudo a destravar.
