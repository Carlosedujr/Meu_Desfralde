# Meu Desfralde

PWA clínico para **Terapeutas Ocupacionais** acompanharem o **levantamento de trocas** (protocolo de 5 a 10 dias) de crianças pequenas, com os **registros diários feitos pelo responsável** (pais, mães, avós, cuidadores) diretamente pelo celular.

> Aplicativo web progressivo (PWA) em português, **mobile-first**, **acolhedor** e
> **offline-first**. Hospedagem 100% gratuita em **Vercel** + **Supabase** (Free tier).

---

## 📖 Documentação completa

- [`download/README.md`](./download/README.md) — Visão geral, papéis, paleta, funcionalidades
- [`download/GUIA_DEPLOY.md`](./download/GUIA_DEPLOY.md) — Passo a passo para publicar (Supabase + GitHub + Vercel)
- [`download/supabase_migrations.sql`](./download/supabase_migrations.sql) — SQL para criar tabelas + RLS no Supabase

---

## 🚀 Como rodar localmente

```bash
# 1. Instale as dependências (Node 18+)
npm install
#   ou: bun install / pnpm install

# 2. Copie as variáveis de ambiente
cp .env.example .env.local
#   (no .env.local, preencha os valores do Supabase — ou deixe vazio para
#    rodar em modo demonstração com localStorage)

# 3. Rode o ambiente de desenvolvimento
npm run dev

# 4. Abra http://localhost:3000
```

### Credenciais de demonstração (modo local sem Supabase)

| Papel         | E-mail          | Senha    |
|---------------|----------------|----------|
| Administrador | `admin@demo.com` | `demo1234` |
| Clínica       | `to@demo.com`  | `demo1234` |
| Responsável   | `maria@demo.com`| `demo1234` |

A criança **Sofia** (10 dias, início hoje) já vem com 7 registros de exemplo.

---

## 🎨 Stack técnica

- **Next.js 16** (App Router) + **TypeScript**
- **Tailwind CSS 4** + **shadcn/ui** (componentes)
- **Supabase** (Auth + PostgreSQL + RLS) — opcional em modo demo
- **Recharts** (gráficos) + **Framer Motion** (animações) + **Sonner** (toasts)
- **PWA** completo: `manifest.json`, service worker, ícones, meta tags iOS/Android

---

## 📦 Deploy

Veja [`download/GUIA_DEPLOY.md`](./download/GUIA_DEPLOY.md) — guia completo em 10 passos:

1. Criar projeto Supabase
2. Rodar SQL de migração
3. Configurar Auth por e-mail
4. Criar primeiro Administrador
5. Subir código no GitHub
6. Conectar GitHub na Vercel
7. Configurar 4 variáveis de ambiente
8. Deploy
9. Testar o app publicado
10. Salvar no celular (PWA)

---

## 🔒 Privacidade (RLS)

- **Administrador** vê tudo (oversight da clínica)
- **Clínica** vê apenas as crianças que cadastrou
- **Responsável** vê apenas a criança vinculada a ele
- A criação de contas de funcionários/responsáveis usa a `service_role key` em
  endpoint server-side (`/api/admin/create-user`) — nunca exposta no navegador

---

Projeto desenvolvido para uso clínico, em **português (pt-BR)**.
