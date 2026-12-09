# Meu Desfralde

> Acompanhamento de trocas com carinho — uma ferramenta clínica para **Clínicas
> de Terapia Ocupacional** acompanharem o **levantamento de trocas** (protocolo
> de 5 a 10 dias) de crianças pequenas, com os **registros diários feitos pelo
> responsável** (pais, avós, cuidadores) diretamente pelo celular.

Aplicativo web progressivo (PWA) em português, focado em **experiência
mobile-first**, **acolhimento** e **simplicidade**: três botões gigantes para o
responsável registrar a troca com um toque, cronômetros baseados em timestamp real,
**modo offline** (salva no aparelho e sincroniza ao voltar a conexão), e um
painel clínico com tabelas e gráfico de horários de pico para a clínica.

---

## Para quem é

- **Clínicas de Terapia Ocupacional (TO)** que aplicam protocolo de desfralde/levantamento
  de trocas e querem acompanhar várias crianças em paralelo.
- **Responsáveis** (pais, mães, avós, tios, cuidadores) que fazem os registros
  diários pelo celular, no dia a dia em casa ou na clínica.

---

## O que o app faz

### Papéis

| Papel        | O que vê                                                                                  |
|--------------|-------------------------------------------------------------------------------------------|
| **Administrador** (`role = 'super_admin'`) | Painel do Administrador com visão geral da clínica inteira: cards de métricas (crianças, responsáveis ativos, funcionários, registros hoje) e 4 abas — **Funcionários** (cadastra novos e vê quantas crianças/registros cada um fez), **Responsáveis** (todos os responsáveis vinculados, com indicador de adesão: Ativo hoje / Há Nd / Sem registros), **Crianças** (todas em acompanhamento, com funcionário responsável, responsável, dia X/Y, registros hoje e total), **Registros** (timeline completa de todos os S/X/F com filtro por origem). Pode clicar em qualquer criança para ver o detalhe em modo somente leitura. |
| **Clínica** (`role = 'therapist'`) | Painel da clínica com todas as crianças que cadastrou, cada uma com Dia X/Y, total de registros de hoje e último horário. Pode cadastrar nova criança, gerar convite para WhatsApp, abrir os detalhes em 3 abas (Folha de Registro, Quadro Resumo, Horários de Pico), exportar/imprimir a folha em PDF **e registrar trocas** diretamente de qualquer criança (registro de origem = Clínica). |
| **Responsável** (`role = 'parent'`) | Apenas a sua criança. Tela única com 3 botões gigantes (Seca / Com xixi / Com fezes), botão secundário "Xixi e Fezes juntos", toggle de localização (Casa/Clínica), dois cronômetros (15 min e 5 min vaso), botão de Instruções do Protocolo e lista dos registros do dia. |

### Legendas (cores fixas)

| Código | Significado    | Cor            | Ícone        |
|--------|----------------|----------------|--------------|
| `[S]`  | Seca           | Verde menta `#52B788` | Estrela |
| `[X]`  | Com xixi       | Amarelo sol `#F8BD40` | Gota    |
| `[F]`  | Com fezes      | Laranja vivo `#F08916` | Bebê |
| `[X+F]`| Xixi e fezes juntos | Laranja vivo `#F08916` | Bebê |

---

## Como rodar localmente

Pré-requisitos: **Node 18+** e **bun** instalados.

```bash
# 1. instale as dependências
bun install

# 2. rode o ambiente de desenvolvimento
bun run dev
# abre http://localhost:3000
```

Para regenerar os ícones do PWA (192, 512 e apple-touch-icon):

```bash
node scripts/gen-icons.mjs
```

Para checar qualidade de código:

```bash
bun run lint
```

> **Modo demonstração (sem Supabase):** se as variáveis de ambiente do Supabase
> **não** estiverem definidas, o app automaticamente roda em modo
> **localStorage** com contas demo já pré-cadastradas. Veja credenciais abaixo.

### Credenciais de demonstração

| Papel       | E-mail          | Senha    |
|-------------|----------------|----------|
| Administrador | `admin@demo.com` | `demo1234` |
| Clínica     | `to@demo.com`  | `demo1234` |
| Responsável | `maria@demo.com`| `demo1234` |

A criança **Sofia** (10 dias, início hoje) já vem com alguns registros de exemplo
para você ver as tabelas e o gráfico preenchidos. Esses dados ficam **somente
neste aparelho** (localStorage). Para resetar, limpe os dados do site nas
ferramentas do navegador.

---

## Variáveis de ambiente

| Variável                          | Descrição                                                          | Obrigatória? |
|-----------------------------------|--------------------------------------------------------------------|--------------|
| `NEXT_PUBLIC_SUPABASE_URL`        | URL do seu projeto Supabase (ex.: `https://xxxxx.supabase.co`)     | Sim (modo prod) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`   | Chave anônima (`anon public`) do projeto Supabase                  | Sim (modo prod) |
| `NEXT_PUBLIC_SITE_URL`            | URL pública onde o app está hospedado (usada no link do convite). Ex.: `https://meu-desfralde.vercel.app` | Recomendada |

> Sem `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, o app roda
> em modo **demonstração (localStorage)**. Com elas presentes e válidas, o app
> automaticamente passa a usar **Supabase Auth** + **Postgres** com RLS, sem
> qualquer alteração no código.

### Como obter as credenciais no Supabase

1. Acesse https://supabase.com e crie um novo projeto (Free tier).
2. Em **Project Settings → API**, copie:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Defina `NEXT_PUBLIC_SITE_URL` com a URL final onde o app ficará hospedado
   (em produção, a URL do Vercel; localmente pode usar `http://localhost:3000`).

---

## Configuração do Supabase

1. Crie o projeto no Supabase (Free tier é suficiente).
2. Vá em **SQL Editor → New query**, cole o conteúdo do arquivo
   `download/supabase_migrations.sql` (deste repositório) e clique em **RUN**.
   - Isso cria as tabelas `profiles`, `children`, `diaper_records`, habilita
     RLS, cria as policies e o trigger que automaticamente cria uma linha em
     `profiles` (com role='parent') para cada novo usuário que se cadastra no
     Supabase Auth.
3. Em **Authentication → Providers**, habilite **Email**.
4. Crie a primeira conta de **clínica** manualmente (a primeira não pode ser
   criada pelo próprio app, pois o trigger assume `role='parent'` por padrão):
   - Em **Authentication → Users → Add user**, adicione o usuário da clínica
     (e-mail + senha).
   - Volte ao **SQL Editor** e rode:
     ```sql
     insert into profiles (id, full_name, role)
     values ('<uuid-do-usuario-recem-criado>', 'Dra. Ana TO', 'therapist');
     ```
   - Dica: o `<uuid-do-usuario-recem-criado>` está na lista de usuários do
     Supabase Auth.
5. Pronto! A clínica agora pode entrar no app e cadastrar crianças.

### Como o administrador cadastra funcionários da clínica?

O super admin pode cadastrar novos funcionários (TOs, assistentes, estagiários)
direto pelo painel, na aba **Funcionários** → **"+ Cadastrar funcionário"**.

- **No modo demonstração (sem Supabase)**: a conta é salva localmente em
  `localStorage` (chave `meu_desfralde_mock_profiles`) e o funcionário pode
  logar imediatamente com e-mail + senha informados.
- **Em produção (Supabase)**: o cadastro direto pelo painel exige um
  endpoint Next.js protegido com a `service_role key` (que cria o
  `auth.users` + `profiles` no backend). Sem esse endpoint, o admin deve
  criar manualmente em Authentication → Users → Add user e depois inserir
  em `profiles` com `role = 'therapist'` via SQL Editor — ver passo 6
  das instruções de setup.

### Como o responsável recebe sua conta?

Há **duas formas**, dependendo de como você quer operar:

#### Opção A — Convite com auto-cadastro (mais simples, ideal para a maioria)

Na tela de "Cadastrar Nova Criança", a clínica define **e-mail do responsável** e
**senha** apenas como referência para o convite do WhatsApp. O próprio responsável
clica no link do convite, abre o app e usa o link **"Ainda não tenho conta"**
(ou faz um `signUp` via Supabase Auth). O trigger do banco cria
automaticamente o `profile` com `role='parent'` e `full_name` copiado do
e-mail. Depois, a clínica vincula esse novo `profile` à criança editando o
campo `parent_user_id` no Table Editor (ou rodando `update`).

> **Observação:** Nesta versão demo, o fluxo "criar criança + gerar convite" já
> mostra o e-mail/senha no convite para facilitar o primeiro uso. Em produção,
> troque a senha por um PIN temporário ou peça para o responsável redefinir no primeiro
> acesso.

#### Opção B — API Admin (mais integrada, exige backend)

Use a `service_role key` em uma **rota de API protegida** (server-side) para
chamar `supabase.auth.admin.createUser({ email, password, email_confirm: true })`
e depois inserir/atualizar o `profiles` do responsável. **NUNCA** exponha a service
role no navegador. Esse fluxo está fora do escopo do frontend e deve ser
implementado como um endpoint Next.js (Route Handler) com checks de sessão
(usuário autenticado como `therapist`).

> No modo **demonstração (sem Supabase)** o app simplesmente grava as contas
> dos responsáveis em `localStorage` (chave `meu_desfralde_mock_profiles`) — útil para
> testar todo o fluxo sem precisar do Supabase.

---

## Deploy na Vercel

> 📖 **Guia passo a passo completo:** veja [`GUIA_DEPLOY.md`](./GUIA_DEPLOY.md) —
> inclui Supabase, GitHub, Vercel, criação do primeiro admin e teste final.

Resumo rápido:

1. Crie um projeto no **Supabase** (Free) e rode o SQL em `download/supabase_migrations.sql`
   no SQL Editor. Copie a URL e as chaves anon + service_role em Project Settings → API.
2. Crie o **primeiro Administrador** manualmente em Authentication → Users → Add user
   (marque Auto Confirm), depois rode `insert into profiles (id, full_name, role)
   values ('<uid>', 'Administrador', 'super_admin');` no SQL Editor.
3. Faça push do repositório para o **GitHub** (ver `.gitignore` já ignora `.env*`).
4. Em https://vercel.com, **New Project → Import** do repositório.
5. Em **Environment Variables**, adicione:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (SERVER only — **NÃO** prefixe com `NEXT_PUBLIC_`)
   - `NEXT_PUBLIC_SITE_URL` (a URL final da Vercel)
6. Clique em **Deploy**. Pronto — o app está no ar.
7. (Opcional) Configure um **domínio próprio** em **Settings → Domains** e
   atualize `NEXT_PUBLIC_SITE_URL` para o domínio final.

O endpoint `/api/admin/create-user` (já implementado neste projeto) usa a
`service_role` server-side para criar contas de autenticação dos funcionários
da clínica e dos responsáveis — então o admin e a clínica podem cadastrar
novos usuários direto pelo painel, sem mexer no painel Supabase.

---

## Instalar o aplicativo no celular (PWA)

### Android (Chrome)

1. Abra o app pelo link (https://meu-desfralde.vercel.app ou sua URL).
2. Toque no menu **⋮** (canto superior direito).
3. Escolha **"Adicionar à tela inicial"**.
4. Toque em **"Adicionar"**.

### iPhone (Safari)

1. Abra o app pelo link no Safari.
2. Toque no botão **Compartilhar** (quadrado com seta para cima, na barra inferior).
3. Escolha **"Adicionar à Tela de Início"**.
4. Toque em **"Adicionar"**.

O app abre em **modo standalone** (sem barra do navegador), suporta tema verde
na barra de status e funciona offline (o service worker cacheia o shell do
app; os registros salvos sem conexão ficam na fila e são sincronizados quando
a conexão volta).

---

## Privacidade e segurança (RLS)

- Tabelas `profiles`, `children` e `diaper_records` têm **Row Level Security**
  habilitada.
- **Administrador** (`super_admin`) vê **todas as crianças, responsáveis, funcionários e registros** (oversight/auditoria da clínica inteira), mas só pode criar novos funcionários — não cadastra crianças nem registra trocas.
- **Clínica** vê e edita apenas as **crianças que ela própria cadastrou**
  (RLS: `therapist_id = auth.uid()`).
- **Responsável** vê **apenas a criança vinculada a ele** (`parent_user_id = auth.uid()`)
  e só pode **inserir/apagar registros dessa criança**. Não vê outras crianças
  nem outras contas.
- **Serviço admin** (criação da conta do responsável) só pode ser feito com a
  `service_role key` em um endpoint server-side — nunca no navegador.

---

## Stack técnica

- **Next.js 16** (App Router, TypeScript)
- **Tailwind CSS 4** + **shadcn/ui** (componentes)
- **@supabase/supabase-js** (Auth + Postgres, com fallback automático para
  `localStorage` em modo demo)
- **recharts** (gráfico de horários de pico)
- **framer-motion** (animações sutis)
- **sonner** (toasts)
- **lucide-react** (ícones)
- PWA: `manifest.json`, service worker (`/sw.js`), ícones gerados via `sharp`.

---

## Estrutura do projeto

```
.
├── download/
│   ├── supabase_migrations.sql     # SQL completo (tabelas + RLS + trigger)
│   ├── README.md                   # este arquivo
│   └── screenshots/               # capturas de verificação
├── public/
│   ├── manifest.json
│   ├── sw.js
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
├── scripts/
│   └── gen-icons.mjs               # gerador de ícones (sharp)
└── src/
    ├── app/
    │   ├── layout.tsx              # meta PWA + fontes + Sonner
    │   ├── page.tsx                # roteamento por estado (login/admin/clínica/responsável/detalhe)
    │   └── globals.css             # cores da marca + estilos de impressão
    ├── components/
    │   ├── LoginScreen.tsx
    │   ├── RecordScreen.tsx          # tela de registro (usada por clínica e responsável)
    │   ├── TherapistDashboard.tsx
    │   ├── SuperAdminDashboard.tsx   # painel do administrador (visão geral da clínica)
    │   ├── ChildDetail.tsx
    │   ├── InstructionsModal.tsx
    │   ├── LegendBadge.tsx           # badges S/X/F + ícone de origem (Responsável/Clínica)
    │   ├── PWAInstallBanner.tsx
    │   └── ServiceWorkerRegister.tsx
    ├── hooks/
    │   └── use-persistent-countdown.ts
    └── lib/
        ├── config.ts                # constantes da marca e chaves de storage
        ├── types.ts                 # tipos compartilhados
        ├── supabase.ts              # cliente supabase (se houver env)
        ├── db.ts                    # camada de dados (Supabase ou mock localStorage)
        └── auth-context.tsx         # AuthProvider + useAuth
```

---

## Notas de produção

- Em produção, o app detecta as env vars do Supabase e automaticamente passa
  a usar Auth + Postgres reais. **Nenhuma alteração no código é necessária.**
- O **service worker** é progressivo: se falhar, o app continua funcionando.
- Os registros salvos offline são enviados automaticamente quando a conexão
  retorna (filas em `localStorage`).
- A opção de criar a conta do responsável **diretamente a partir do painel** requer a
  `service_role key` — implemente um endpoint Next.js protegido (ver Opção B
  acima). No modo demo, as contas dos responsáveis ficam apenas em `localStorage`.
- **Impressão em PDF:** o botão "Exportar / Imprimir Folha (PDF)" abre o
  diálogo de impressão do navegador (com layout otimizado via CSS print).
  Escolha "Salvar como PDF" como destino.

---

## Licença e créditos

Projeto de uso clínico, **pt-BR**, identidade visual acolhedora. Cores da
marca:
- Verde menta `#52B788` (legenda S — significado clínico preservado)
- Amarelo sol `#F8BD40` (legenda X — extraído da paleta da imagem)
- Laranja vivo `#F08916` (legenda F + marca/CTA — extraído da paleta da imagem)
- Fundo creme suave `#FBF3E9` (extraído da paleta da imagem)
- Texto principal slate `#464F53`
- Bordas cinza claro `#DDE1E6`
- Azul-céu suave `#83A3C0` (acento secundário)
- Roxo suave `#856F85` (acento terciário)

A paleta foi extraída da imagem fornecida (7 ícones circulares) usando k-means clustering e aplicada em todo o projeto. A legenda S (verde) mantém-se por significado clínico do protocolo de AVDs (a imagem não continha verde). Veja `download/paleta_meu_desfralde.png` para o cartão de referência visual.

Tipografia: **Nunito** (corpo) e **Quicksand** (títulos), do Google Fonts.
