# FilaFácil — Sistema Multi-Empresa de Gerenciamento de Filas

O **FilaFácil** é uma aplicação web completa para gerenciamento de filas de atendimento em tempo real com suporte a **múltiplas empresas (multi-tenant)**, atendimento **normal e preferencial**, painel administrativo, console de operadores, **Totem de autoatendimento** e **Monitor público em tempo real via SSE (Server-Sent Events)**.

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e Configuração](#instalação-e-configuração)
- [Executando o Projeto](#executando-o-projeto)
- [Telas do Sistema](#telas-do-sistema)
- [Principais Endpoints da API](#principais-endpoints-da-api)
- [Modelo de Dados](#modelo-de-dados)
- [Contribuição](#contribuição)
- [Licença](#licença)
- [Contato](#contato)

---

## Funcionalidades

- **Arquitetura Multi-Empresa:** Isolamento completo de filas, operadores, guichês e relatórios por empresa (`Company`), identificada publicamente via `slug`.
- **Autenticação e Controle de Acesso (RBAC):**
  - Cadastro de empresa com verificação por código.
  - Autenticação via JWT com perfis distintos (`ADMIN` e `OPERATOR`).
  - Recuperação e redefinição de senha.
- **Gestão de Operadores e Guichês:**
  - Cadastro, ativação e desativação de operadores pelo administrador.
  - Definição do guichê/balcão (`counterName`) e status online/offline pelo operador.
- **Fila Inteligente e Tempo Real (SSE):**
  - Emissão de senhas **Normais** e **Preferenciais** (`isPreferential`).
  - Controle de sequência de chamadas (`normalStreak`) para balancear atendimentos preferenciais e normais.
  - Atualização instantânea no Monitor e no painel dos operadores sem necessidade de recarregar a página, usando **Server-Sent Events (`sseHub`)**.
- **Totem & Monitor Público:**
  - Totem para check-in rápido do cliente usando apenas o `slug` da empresa.
  - Monitor de exibição em TV/tela com relógio em tempo real, senhas em atendimento, guichê correspondente e fila de espera.
- **Relatórios Gerenciais:**
  - Consulta de histórico de atendimentos, tempos de espera e produtividade por período.

---

## Tecnologias Utilizadas

### Backend
- **Node.js** & **TypeScript** (`tsx` em desenvolvimento)
- **Express** — Roteamento REST e arquivos estáticos
- **Prisma ORM** — Modelagem, migrations e acesso ao banco de dados
- **PostgreSQL** — Banco de dados relacional
- **JSON Web Token (JWT)** & **bcryptjs** — Autenticação e hash de senhas
- **Zod** — Validação de schemas e payloads
- **Server-Sent Events (SSE)** — Comunicação unidirecional em tempo real

### Frontend
- **HTML5**, **CSS3** e **JavaScript (Vanilla)** servidos diretamente pelo Express a partir da pasta `public/`.

---

## Estrutura do Projeto

```text
gerenciamento-filas/
├── prisma/
│   ├── migrations/          # Histórico de migrations do banco
│   └── schema.prisma        # Modelos Company, Operator, Ticket e VerificationCode
├── public/                  # Frontend (HTML, CSS e JS)
│   ├── index.html           # Landing page / Login
│   ├── register.html        # Cadastro de nova empresa
│   ├── forgot-password.html # Recuperação de senha
│   ├── admin.html           # Painel do Administrador
│   ├── operator.html        # Painel de chamada do Operador
│   ├── totem.html           # Totem de autoatendimento (público via ?slug=)
│   ├── monitor.html         # Painel de TV / Chamadas (público via ?slug=)
│   └── monitor.js           # Lógica de estado e SSE do Monitor
├── src/
│   ├── config/              # Variáveis de ambiente e configurações
│   ├── lib/                 # Instância do Prisma Client e utilitários base
│   ├── middlewares/         # Autenticação JWT, autorização e tratamento de erros
│   ├── modules/
│   │   ├── auth/            # Login, registro, verificação e recuperação de senha
│   │   ├── companies/       # Dados e perfil da empresa
│   │   ├── operators/       # CRUD e status de operadores e guichês
│   │   ├── public/          # Rotas públicas do Totem e Monitor (/:slug)
│   │   ├── queue/           # Regras de negócio da fila (chamar, finalizar, cancelar)
│   │   ├── realtime/        # Hub SSE (sseHub) para broadcast em tempo real
│   │   └── reports/         # Geração de relatórios de atendimento
│   ├── types/               # Tipagens customizadas do Express
│   ├── app.ts               # Configuração do Express e registro de rotas
│   └── server.ts            # Inicialização do servidor HTTP e conexão com PostgreSQL
├── .env.example             # Exemplo de variáveis de ambiente
├── package.json
└── tsconfig.json
```

---

## Pré-requisitos

- **Node.js** `>= 18.x`
- **npm** `>= 9.x`
- **PostgreSQL** `>= 14.x` em execução

---

## Instalação e Configuração

1. **Clone o repositório e acesse a pasta do projeto:**
   ```bash
   git clone <url-do-repositorio>
   cd gerenciamento-filas
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure as variáveis de ambiente:**
   Copie o arquivo `.env.example` para `.env` e preencha os dados do seu ambiente:
   ```bash
   cp .env.example .env
   ```

   Exemplo de configuração no `.env`:
   ```env
   PORT=3000
   DATABASE_URL="postgresql://usuario:senha@localhost:5432/filafacil?schema=public"
   JWT_SECRET="sua-chave-secreta-super-segura"
   ```

4. **Execute as migrations e gere o Prisma Client:**
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

---

## Executando o Projeto

### Ambiente de Desenvolvimento
Inicia o servidor com recarregamento automático (`tsx watch`):
```bash
npm run dev
```
O servidor ficará disponível em: `http://localhost:3000`

### Build e Produção
Compile o TypeScript para JavaScript e inicie o servidor compilado:
```bash
npm run build
npm start
```

---

## Telas do Sistema

| Tela | URL | Descrição |
| :--- | :--- | :--- |
| **Início / Login** | `http://localhost:3000/` | Acesso para Administradores e Operadores |
| **Cadastro de Empresa** | `http://localhost:3000/register.html` | Criação de conta empresarial e geração do `slug` |
| **Painel Admin** | `http://localhost:3000/admin.html` | Gestão de operadores, relatórios e links públicos |
| **Painel do Operador** | `http://localhost:3000/operator.html` | Seleção de guichê, chamada e finalização de senhas |
| **Totem Público** | `http://localhost:3000/totem.html?slug=<slug-da-empresa>` | Check-in do cliente na fila (Normal ou Preferencial) |
| **Monitor Público** | `http://localhost:3000/monitor.html?slug=<slug-da-empresa>` | Exibição em tempo real das chamadas e fila de espera |

> **Importante:** As páginas públicas (`totem.html` e `monitor.html`) exigem o parâmetro de consulta `?slug=<slug-da-empresa>` válido na URL para carregar os dados da empresa correspondente.

---

## Principais Endpoints da API

### Autenticação (`/api/auth`)
- `POST /api/auth/register` — Cadastra uma nova empresa.
- `POST /api/auth/verify` — Valida o código de verificação da empresa.
- `POST /api/auth/login` — Autentica administrador ou operador e retorna o token JWT.

### Empresas & Operadores (`/api/companies`, `/api/operators`)
- `GET /api/companies/me` — Retorna os dados da empresa autenticada.
- `GET /api/operators` — Lista os operadores da empresa (`ADMIN`).
- `POST /api/operators` — Cadastra um novo operador (`ADMIN`).
- `PATCH /api/operators/:id/status` — Ativa ou desativa um operador (`ADMIN`).
- `GET /api/operators/me` — Retorna o perfil do operador logado (`OPERATOR`).
- `PATCH /api/operators/me/desk` — Atualiza o guichê (`counterName`) do operador (`OPERATOR`).

### Fila & Relatórios (`/api/queue`, `/api/reports`)
- `GET /api/queue/snapshot` — Estado atual da fila para o painel interno.
- `POST /api/queue/call-next` — Chama o próximo cliente da fila respeitando a prioridade.
- `PATCH /api/queue/:ticketId/finish` — Conclui o atendimento de uma senha.
- `GET /api/reports` — Gera relatório de atendimentos da empresa (`ADMIN`).

### Rotas Públicas (`/api/public`)
- `GET /api/public/:slug` — Retorna dados básicos da empresa verificada.
- `POST /api/public/:slug/checkin` — Emite uma nova senha (`Ticket`) para o cliente.
- `GET /api/public/:slug/state` — Retorna senhas em atendimento e aguardando.
- `GET /api/public/:slug/stream` — Abre conexão SSE para atualizações em tempo real.

---

## Modelo de Dados

O banco de dados é estruturado em quatro entidades principais definidas em `prisma/schema.prisma`:

- **`Company`**: Armazena os dados cadastrais da empresa (`name`, `cnpj`, `email`, `industry`, `slug`, `responsible`, `timezone`, `normalStreak`, `isVerified`).
- **`Operator`**: Usuários vinculados a uma empresa (`name`, `email`, `jobTitle`, `counterName`, `isOnline`, `isActive`).
- **`Ticket`**: Senhas geradas na fila (`customerName`, `isPreferential`, `status`, `counterName`, `createdAt`, `calledAt`, `finishedAt`).
- **`VerificationCode`**: Códigos temporários para verificação de cadastro e redefinição de senha.
---

## 🤝 Contribuição

Contribuições são muito bem-vindas! Se você quiser sugerir melhorias, corrigir bugs ou adicionar novas funcionalidades ao **FilaFácil**:

1. Faça um **Fork** do projeto
2. Crie uma branch para a sua alteração (`git checkout -b feature/minha-melhoria`)
3. Faça o commit das mudanças (`git commit -m 'feat: adiciona minha melhoria'`)
4. Envie para o seu repositório (`git push origin feature/minha-melhoria`)
5. Abra um **Pull Request** descrevendo o que foi feito

---


## 📄 Licença

Este projeto está sob a licença **MIT**. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

---

## 📬 Contato

[**GitHub**](https://github.com/DevFelipreis) | [**Portfólio**](https://lfreistech.vercel.app) | [**LinkedIn**](https://linkedin.com/in/lfreistech) | [**E-mail**](mailto:lfreistech@gmail.com)

Desenvolvido por **Luiz Felipe Reis**