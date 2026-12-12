# Velô Sprint - Configurador de Veículo Elétrico

Aplicação web em React para configuração e compra do veículo elétrico **Velô Sprint**.

## Sobre o Projeto

Uma SPA (Single Page Application) que permite:
- Personalizar cores, rodas e opcionais do veículo
- Calcular preços em tempo real
- Realizar pedidos com análise de crédito
- Consultar status de pedidos

**Especificações do Velô Sprint:** 450 km de autonomia | 0-100 km/h em 3.2s | 500 cv

---

## Stack Tecnológica

| Categoria | Tecnologias |
|-----------|-------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui |
| **Estado** | Zustand (global), React Hook Form (formulários) |
| **Validação** | Zod |
| **Data Fetching** | TanStack Query |
| **Backend** | Supabase (PostgreSQL + Edge Functions) |

---

## Instalação

Utilize Node.js 24.x, conforme definido em `engines.node` no `package.json`.

```bash
# Instalar dependências
npm install

# Rodar em desenvolvimento
npm run dev
```

Acesse: `http://localhost:8080`

---

## Deploy na Vercel

Utilize Node.js 24.x no build. O campo `engines.node` do `package.json` fixa
essa versão para evitar incompatibilidades das dependências com Node.js 26.
Em **Settings → Build and Deployment → Node.js Version**, selecione **24.x**
e faça um novo deploy após publicar as alterações.

O `vercel.json` encaminha as rotas da SPA para `/index.html`, permitindo
acesso direto e refresh em rotas como `/order` sem retornar 404.

### Pipeline da main

O workflow [Continuous Deployment](.github/workflows/cd.yml) executa testes
unitários, cria um deploy Preview na Vercel e roda os testes E2E nesse deploy.
Se os testes passarem, gera um novo build do mesmo commit com as variáveis de
Production e o publica somente após validar que o bundle aponta para o
Supabase Production. O envio ao TestDino está temporariamente desativado; o
relatório do Playwright continua disponível nos artefatos do GitHub Actions.

Antes do primeiro push, configure em **Settings → Secrets and variables →
Actions** no GitHub os secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
`VERCEL_PROJECT_ID` e `PREVIEW_DATABASE_URL`. Para reativar o TestDino, também
é necessário configurar o secret `TD_TOKEN`.
`PREVIEW_DATABASE_URL` deve conter a connection string PostgreSQL do banco
Preview, com permissão para inserir e excluir pedidos de teste.
Crie o token na Vercel, preferencialmente com acesso
limitado ao projeto. Para obter os IDs, execute `yarn vercel link` localmente
e consulte `orgId` e `projectId` em `.vercel/project.json`; não envie esse
arquivo nem o token ao repositório.

Configure as variáveis necessárias em **Settings → Environment Variables** da
Vercel para o ambiente **Preview**, preferencialmente usando um Supabase
separado de produção, e as variáveis equivalentes de Production no ambiente
**Production**. O pipeline valida as configurações e os bundles de ambos os
ambientes e só aceita uma conexão de testes identificada como Preview.

---

## Testes unitários

Execute `yarn test` para rodar os testes unitários com Vitest, sem modo watch.
O workflow [Continuous Deployment](.github/workflows/cd.yml) executa esses
testes a cada push na branch `main`, com Node.js 24 e Yarn 1.22.22.

---

## Testes de consulta de pedidos

Use o Supabase Preview com as migrações aplicadas. No arquivo local ignorado
`.env.preview`, defina as variáveis `VITE_SUPABASE_*` e `DATABASE_URL` com a
connection string do banco Preview. Não utilize o banco de produção nem salve
a senha no repositório. Para iniciar o front-end e executar o Playwright:

```bash
yarn dev:preview --port 5174 --strictPort
# Em outro terminal:
TEST_ENV=preview BASE_URL=http://localhost:5174 yarn playwright test --workers=1
```

Os testes criam e excluem pedidos no banco Preview e podem deixar registros de
teste. Sem `BASE_URL`, o Playwright inicia o servidor local na porta 5173;
ele não reutiliza um servidor já existente nessa porta.

---

## Configuração do Supabase

### 1. Criar Projeto

1. Acesse [supabase.com](https://supabase.com) e crie uma conta
2. Clique em **New Project**
3. Escolha um nome e senha para o banco
4. Aguarde a criação (~2 minutos)

### 2. Variáveis de Ambiente

Crie o arquivo `.env` na raiz do projeto:

```env
VITE_SUPABASE_PROJECT_ID="seu_project_id"
VITE_SUPABASE_PUBLISHABLE_KEY="sua_chave_anon_publica"
VITE_SUPABASE_URL="https://seu_project_id.supabase.co"
```

> Encontre essas informações em: **Project Settings → API**

### 3. Deploy (banco + functions)

```bash
# Instalar CLI
yarn add supabase -D

# Login e vincular projeto
yarn supabase login
yarn supabase link --project-ref najqjxrkxzkkmvhbbtte

# Aplicar migrações (cria tabelas e RLS)
yarn supabase db push

# Deploy das Edge Functions
yarn supabase functions deploy
```

Pronto! O banco e as functions estarão configurados.

---

## Estrutura Principal

```
src/
├── pages/           # Páginas da aplicação
├── components/      # Componentes React
│   ├── configurator/   # Configurador do carro
│   ├── landing/        # Landing page
│   └── ui/             # Componentes shadcn/ui
├── store/           # Estado global (Zustand)
├── hooks/           # Hooks customizados
└── integrations/    # Cliente Supabase
```

---

## Rotas

| Rota | Descrição |
|------|-----------|
| `/` | Landing page |
| `/configure` | Configurador do veículo |
| `/order` | Checkout/Pedido |
| `/success` | Confirmação do pedido |
| `/lookup` | Consulta de pedidos |

---

## Modelo de Preços

- **Preço base:** R$ 40.000
- **Rodas Sport:** +R$ 2.000
- **Precision Park:** +R$ 5.500
- **Flux Capacitor:** +R$ 5.000
- **Financiamento:** 12x com juros de 2% a.m.

---

## Banco de Dados

**Tabela `orders`** — campos principais:
- `order_number` — Formato: VLO-XXXXXX
- `color`, `wheel_type`, `optionals` — Configuração
- `customer_name`, `customer_email`, `customer_cpf` — Cliente
- `payment_method`, `total_price` — Pagamento
- `status` — pending, approved, rejected, analysis

---

## Análise de Crédito

| Score | Resultado |
|-------|-----------|
| > 700 | Aprovado |
| 501-700 | Em análise |
| ≤ 500 | Reprovado |

*Se entrada ≥ 50% do total, aprova mesmo com score < 700*

---

## Fluxo Principal

```
Landing → Configurador → Checkout → Análise de Crédito → Confirmação
```

---

## Scripts

```bash
npm run dev      # Desenvolvimento
npm run build    # Build de produção
npm run lint     # Verificar código
```