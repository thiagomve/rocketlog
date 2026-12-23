# RocketLog

API REST de controle de entrega de encomendas, desenvolvida como projeto de estudo na formacao Fullstack da Rocketseat.

O objetivo do projeto e praticar a construcao de uma API Node.js com TypeScript, autenticacao, autorizacao por papeis (roles), banco relacional com ORM e testes automatizados de integracao.

## Sumario

- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Regras de negocio](#regras-de-negocio)
- [Como rodar o projeto](#como-rodar-o-projeto)
- [Variaveis de ambiente](#variaveis-de-ambiente)
- [Scripts](#scripts)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Modelagem do banco de dados](#modelagem-do-banco-de-dados)
- [Rotas da API](#rotas-da-api)
- [Conceitos estudados](#conceitos-estudados)
- [Testes](#testes)

## Tecnologias utilizadas

| Tecnologia | Para que serve neste projeto |
| --- | --- |
| Node.js | Ambiente de execucao |
| TypeScript | Tipagem estatica |
| Express 4 | Framework HTTP (rotas, middlewares) |
| express-async-errors | Permite lancar erros em handlers `async` sem `try/catch`, caindo direto no middleware de erros |
| Prisma 5 | ORM, migrations e client tipado |
| PostgreSQL | Banco de dados relacional |
| Docker Compose | Sobe o PostgreSQL localmente |
| Zod | Validacao de body, params e variaveis de ambiente |
| bcrypt | Hash de senhas |
| jsonwebtoken | Geracao e verificacao de tokens JWT |
| tsx | Executa TypeScript em desenvolvimento com watch |
| Jest + ts-jest | Framework de testes com suporte a TypeScript |
| Supertest | Faz requisicoes HTTP contra o `app` nos testes |

## Regras de negocio

- Existem dois papeis de usuario: `customer` (cliente) e `sale` (vendedor).
- Todo usuario criado pela rota publica nasce como `customer` (e o valor default no banco). Para testar as rotas de vendedor e preciso alterar o `role` direto no banco.
- Somente `sale` pode criar encomendas, listar todas as encomendas, alterar o status e criar logs.
- Uma encomenda tem tres status: `processing`, `shipped` e `delivered`.
- Ao alterar o status de uma encomenda, um log com o novo status e criado automaticamente.
- Nao e possivel criar log manual para encomenda `delivered` (erro 400) nem para encomenda ainda em `processing` (erro 400, pedindo para mudar para `shipped` antes).
- Um `customer` so pode visualizar os logs das proprias encomendas (erro 403 caso contrario). Um `sale` pode ver de qualquer uma.

## Como rodar o projeto

Pre-requisitos: Node.js 20+, Docker e npm.

```bash
# 1. Instalar dependencias
npm install

# 2. Criar o arquivo .env a partir do exemplo
cp .env-example .env
# Edite o .env e preencha o JWT_SECRET

# 3. Subir o PostgreSQL
docker compose up -d

# 4. Aplicar as migrations
npx prisma migrate dev

# 5. Iniciar o servidor em modo desenvolvimento
npm run dev
```

O servidor sobe em `http://localhost:3333`.

Comandos uteis do Prisma:

```bash
npx prisma studio            # interface visual para ver/editar os dados
npx prisma migrate dev       # cria e aplica uma nova migration a partir do schema
npx prisma generate          # regenera o Prisma Client
```

## Variaveis de ambiente

Definidas em `.env` (modelo em `.env-example`) e validadas com Zod em [src/env.ts](src/env.ts). Se alguma estiver ausente ou invalida, a aplicacao nao inicia.

| Variavel | Descricao |
| --- | --- |
| `DATABASE_URL` | URL de conexao com o PostgreSQL |
| `JWT_SECRET` | Chave secreta usada para assinar os tokens JWT |

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Inicia o servidor com `tsx watch`, carregando o `.env` |
| `npm run test:dev` | Roda o Jest em modo watch, em serie (`--runInBand`) |

## Estrutura de pastas

```
prisma/
  schema.prisma          # modelos, enums e relacionamentos
  migrations/            # historico de migrations SQL
src/
  app.ts                 # configura o Express (json, rotas, tratamento de erro)
  server.ts              # sobe o servidor na porta 3333
  env.ts                 # validacao das variaveis de ambiente
  configs/auth.ts        # configuracao do JWT (secret e expiracao)
  controllers/           # logica de cada recurso
  routes/                # definicao das rotas e dos middlewares de cada uma
  middlewares/           # autenticacao, autorizacao e tratamento de erros
  database/prisma.ts     # instancia unica do PrismaClient
  types/express.d.ts     # estende o tipo Request com o campo `user`
  utils/AppError.ts      # classe de erro com status HTTP
  tests/                 # testes de integracao
```

## Modelagem do banco de dados

```
User (1) ----- (N) Delivery (1) ----- (N) DeliveryLog
```

- **User**: `id`, `name`, `email`, `password` (hash), `role` (`customer` | `sale`)
- **Delivery**: `id`, `userId`, `description`, `status` (`processing` | `shipped` | `delivered`)
- **DeliveryLog**: `id`, `deliveryId`, `description`

Todas as tabelas tem `created_at` e `updated_at`. No schema, os campos usam camelCase e sao mapeados para snake_case no banco com `@map` e `@@map`. Os ids sao UUIDs.

## Rotas da API

Rotas protegidas exigem o header `Authorization: Bearer <token>`.

| Metodo | Rota | Acesso | Descricao |
| --- | --- | --- | --- |
| POST | `/users` | Publico | Cria um usuario |
| POST | `/sessions` | Publico | Autentica e retorna `token` e `user` |
| POST | `/deliveries` | `sale` | Cria uma encomenda |
| GET | `/deliveries` | `sale` | Lista todas as encomendas com nome e email do cliente |
| PATCH | `/deliveries/:id/status` | `sale` | Altera o status e gera um log automaticamente |
| POST | `/delivery-logs` | `sale` | Cria um log para uma encomenda |
| GET | `/delivery-logs/:delivery_id/show` | `sale`, `customer` | Mostra a encomenda com seus logs e o cliente |

Exemplos de body:

```json
// POST /users
{ "name": "Maria", "email": "maria@email.com", "password": "123456" }

// POST /sessions
{ "email": "maria@email.com", "password": "123456" }

// POST /deliveries
{ "user_id": "<uuid do cliente>", "description": "Mouse gamer" }

// PATCH /deliveries/:id/status
{ "status": "shipped" }

// POST /delivery-logs
{ "delivery_id": "<uuid>", "description": "Saiu para entrega" }
```

## Conceitos estudados

### Arquitetura em camadas simples
Rota recebe a requisicao, passa pelos middlewares e delega para um controller. O controller valida os dados, aplica a regra de negocio e usa o Prisma para acessar o banco.

### Controllers como classes
Cada controller e uma classe com metodos no padrao REST: `index`, `show`, `create`, `update`. Quando um recurso precisa de uma acao fora do CRUD (como alterar o status), cria-se um controller separado (`DeliveriesStatusController`).

### Validacao com Zod
Body e params sao validados com `schema.parse(...)`. Se falhar, o Zod lanca um `ZodError`, que o middleware de erros transforma em resposta 400 com os detalhes. O Zod tambem valida as variaveis de ambiente em [src/env.ts](src/env.ts).

### Tratamento centralizado de erros
- [src/utils/AppError.ts](src/utils/AppError.ts): erro customizado com `message` e `statusCode` (padrao 400).
- [src/middlewares/error-handling.ts](src/middlewares/error-handling.ts): trata `AppError`, `ZodError` e erros inesperados (500).
- `express-async-errors` faz os erros lancados em funcoes `async` chegarem a esse middleware.

### Autenticacao com JWT
No login ([src/controllers/sessions-controller.ts](src/controllers/sessions-controller.ts)):
1. Busca o usuario pelo email.
2. Compara a senha enviada com o hash usando `bcrypt.compare`.
3. Assina um token com o `role` no payload e o `id` do usuario como `subject` (`sub`), valido por 1 dia.
4. Retorna o token e o usuario sem o campo `password`.

### Hash de senha
No cadastro, a senha e transformada com `bcrypt.hash` antes de ir ao banco. A senha nunca e retornada nas respostas.

### Middlewares de autenticacao e autorizacao
- `ensureAuthenticated`: le o header `Authorization`, valida o JWT e injeta `request.user` (`id` e `role`).
- `verifyUserAuthorization(["sale"])`: funcao que retorna um middleware (closure) e checa se o `role` do usuario esta na lista permitida.
- O tipo `Request` foi estendido em [src/types/express.d.ts](src/types/express.d.ts) para o TypeScript reconhecer `request.user`.

### Prisma ORM
- Definicao de models, enums e relacionamentos 1:N no `schema.prisma`.
- Migrations para versionar o banco.
- Consultas com `findFirst`, `findUnique`, `findMany`, `create`, `update`.
- `include` e `select` para trazer relacionamentos e limitar os campos retornados.
- Logs de query ativados fora de producao em [src/database/prisma.ts](src/database/prisma.ts).

### Path alias
O alias `@/*` aponta para `src/*`. Esta configurado no `tsconfig.json` (`paths`) e no `jest.config.ts` (`moduleNameMapper`), permitindo imports como `import { app } from "@/app"`.

### Separacao entre `app` e `server`
`app.ts` exporta o Express configurado e `server.ts` apenas chama `listen`. Isso permite que o Supertest use o `app` nos testes sem abrir uma porta.

## Testes

Testes de integracao em `src/tests/`, usando Jest, ts-jest e Supertest. Eles fazem requisicoes reais ao `app` e usam o banco de dados configurado no `.env`.

Cobertura atual:
- `users-controller.test.ts`: criacao de usuario, email duplicado e email invalido.
- `sessions-controller.test.ts`: login com sucesso e recebimento do token.

Cada teste remove no `afterAll` os dados que criou, para nao deixar lixo no banco.

Configuracoes relevantes do [jest.config.ts](jest.config.ts):
- `preset: "ts-jest"` para rodar TypeScript direto.
- `bail: true` para parar na primeira falha.
- `--runInBand` (no script) para rodar os testes em serie, ja que compartilham o mesmo banco.

Para rodar:

```bash
npm run test:dev
```
