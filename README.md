# Requisição de Equipamentos

LEI · Laboratório de Desenvolvimento de Software · Projeto Aplicado 2026/27

## Grupo

| Elemento | Número |
|---|---|
| João Neto | 230001032 |
| Duarte Ribeiro | 240000715| 
| Artur Guerreiro | 230001100 |

## Problema

A escola empresta portáteis, projetores e outros equipamentos aos alunos. Sem um sistema, é difícil saber o que está disponível, quem tem o quê e o que está em atraso. Esta aplicação trata do percurso todo: pedido, aprovação, entrega e devolução.

| Papel | O que faz |
|---|---|
| **Aluno** | Consulta equipamentos, faz e cancela pedidos, recebe notificações |
| **Técnico** | Aprova, rejeita, regista entregas e devoluções (no site ou no programa de balcão) |
| **Admin** | Gere equipamentos e os papéis dos utilizadores |

Sem login, só se consulta a lista de equipamentos.

## Arquitetura

```mermaid
flowchart LR
    web[Interface React] -->|REST e GraphQL| api[API Express]
    cli[Cliente de balcão em Python] -->|REST e GraphQL| api
    api -->|Prisma| bd[(PostgreSQL)]
    api -->|põe tarefa na fila| bd
    worker[Worker] -->|tira tarefa e cria notificação| bd
```

| Pasta | Conteúdo |
|---|---|
| `backend/` | API (`server.js`, `app.js`, `routes/`), GraphQL, fila, worker, modelo de dados e testes |
| `frontend/` | Interface web: `pages/`, `components/` e `services/api.js` |
| `cliente/` | Programa de balcão independente, com README próprio |

### Porquê três formas de comunicação

- **REST** é a interface principal: um recurso, um endereço, e todas as alterações.
- **GraphQL** serve o painel do técnico, no site e no cliente. Precisa de contagens, empréstimos, alunos e equipamentos ao mesmo tempo; em REST seriam vários pedidos.
- **Fila assíncrona** (`pg-boss`, em PostgreSQL) para as notificações. O técnico não espera pelo aviso e, se o worker estiver desligado, a tarefa fica guardada. A tarefa entra na fila na mesma transação que muda o empréstimo: ou ficam as duas, ou nenhuma.

## Tecnologias

Node.js 22.12+ · Express 5 · PostgreSQL 16 · Prisma 7 · GraphQL 17 · pg-boss 12 · React 19 · Vite 8 · Vitest 5 · Python 3.9+

## Instalação e execução

**Pré-requisitos:** Node.js 22.12 ou mais recente, Docker e Python 3.9 ou mais recente. A porta 5432 tem de estar livre.

**1. Base de dados e API** (terminal 1)

``` bash
cd backend
npm install
cp .env.example .env          # Windows: copy .env.example .env
docker compose up -d          # esperar uns segundos até o PostgreSQL arrancar
npm run setup                 # gera o Prisma, cria as tabelas e os dados de exemplo
npm start
```

O `.env.example` funciona como está para experimentar. Para uso a sério, trocar o `JWT_SECRET` por um valor aleatório:

``` bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**2. Worker das notificações** (terminal 2)

``` bash
cd backend
npm run worker
```

**3. Interface web** (terminal 3)

``` bash
cd frontend
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm run dev
```

**4. Cliente de balcão** (terminal 4, não precisa da interface)

``` bash
cd cliente
python3 balcao.py             # Windows: python balcao.py
```

| Serviço | Endereço |
|---|---|
| Interface | http://localhost:5173 |
| API | http://localhost:3000/api |
| Documentação Swagger | http://localhost:3000/api/docs |

Sem Docker, criar a base de dados no `psql` e continuar no `npm run setup`:

``` sql
CREATE USER requisicoes WITH PASSWORD 'requisicoes_pass' CREATEDB;
CREATE DATABASE requisicoes OWNER requisicoes;
```

### Contas de demonstração

| Email | Password | Papel |
|---|---|---|
| admin@lds.local | Admin#2026 | Admin |
| tecnico@lds.local | Tecnico#2026 | Técnico |
| ana@lds.local | Ana#2026pass | Aluno, com um pedido pendente |
| bruno@lds.local | Bruno#2026pass | Aluno, com um empréstimo em atraso |

### Variáveis de ambiente

| Ficheiro | Variável | Para quê |
|---|---|---|
| `backend/.env` | `DATABASE_URL` | Ligação ao PostgreSQL |
| | `JWT_SECRET` | Assina os tokens (mínimo 32 caracteres) |
| | `JWT_EXPIRES_IN` | Duração do token (1h) |
| | `CORS_ORIGIN` | Endereço da interface autorizado |
| `frontend/.env` | `VITE_API_URL` | Endereço da API |

## Modelo de dados

| Entidade | Campos principais |
|---|---|
| **User** | nome, email (único), passwordHash, role |
| **Equipamento** | name, nameKey (nome em minúsculas, único), state |
| **Emprestimo** | estado, dataPrevista, entregueEm, devolvidoEm, aluno, equipamento |
| **Notificacao** | mensagem, lida, utilizador |

- **User** 1:N **Emprestimo** e 1:N **Notificacao**
- **Equipamento** 1:N **Emprestimo**

O email do utilizador e o nome do equipamento são únicos. Não se apaga um equipamento que já tenha empréstimos.

| Ação | Empréstimo | Equipamento |
|---|---|---|
| Pedir | `pendente` | não muda |
| Aprovar | `aprovado` | `disponivel` → `reservado` |
| Entregar | `entregue` | `reservado` → `emprestado` |
| Devolver | `devolvido` | `emprestado` → `disponivel` |
| Rejeitar / cancelar | `rejeitado` / `cancelado`, só a partir de `pendente` | não muda |

## Regras de negócio

1. Só se pede um equipamento disponível.
2. A devolução é marcada para, no máximo, os 30 dias seguintes.
3. Cada aluno tem no máximo 3 pedidos ou empréstimos em curso.
4. Quem tem um empréstimo em atraso não faz pedidos novos.
5. O aluno só vê e cancela os seus pedidos, e só enquanto estão pendentes.
6. Se dois pedidos do mesmo equipamento forem aprovados ao mesmo tempo, só um passa.
7. O admin só escolhe os estados `disponivel` e `manutencao`; os outros mudam com os empréstimos.
8. O admin não muda o seu próprio papel nem elimina a sua conta. Quem tem empréstimos não pode ser eliminado.

## API

A documentação completa, com parâmetros, respostas e erros, está em `/api/docs`.

| Método | Endpoint | Quem |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | público |
| GET | /api/auth/me | com login |
| GET | /api/equipamentos, /api/equipamentos/:id | público |
| POST, PUT, DELETE | /api/equipamentos | admin |
| GET | /api/emprestimos | aluno vê os seus; técnico e admin veem todos |
| POST | /api/emprestimos | aluno |
| PATCH | /api/emprestimos/:id/cancelar | aluno dono do pedido |
| PATCH | /api/emprestimos/:id/aprovar, /rejeitar, /entregar, /devolver | técnico |
| GET | /api/notificacoes | o próprio |
| PATCH | /api/notificacoes/:id/lida | o próprio |
| GET, POST| /api/users | admin |
| GET, PUT, DELETE | /api/users/:id | admin |
| PATCH | /api/users/:id/papel | admin |
| POST | /api/graphql | técnico e admin |

Exemplo:

``` bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ana@lds.local","password":"Ana#2026pass"}'

curl -X POST http://localhost:3000/api/emprestimos \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"equipamentoId":2,"dataPrevista":"AAAA-MM-DD"}'
```

Exemplo em GraphQL, com o token do técnico:

``` graphql
{
  painel(estado: pendente) {
    contagens { pendente aprovado entregue emAtraso }
    items { id aluno { nome emCurso } equipamento { name state } }
  }
}
```

Os erros têm sempre `status`, `title` e `detail`: 400 dados inválidos, 401 sem login, 403 sem permissão, 404 não existe, 409 conflito com uma regra, 429 demasiados pedidos.

## Autenticação e segurança

- As passwords são guardadas com bcrypt e nunca saem nas respostas.
- O login devolve um JWT que dura 1 hora e só identifica o utilizador. O papel é lido da base de dados em cada pedido, por isso uma mudança vale logo.
- O papel e o dono de um pedido nunca vêm do cliente: campos como `role` ou `alunoId` são recusados.
- O pedido ou a notificação de outra pessoa dá 404, para não revelar que existe.
- O login responde o mesmo para email inexistente e password errada, e tem limite de tentativas.
- Limite geral de pedidos, corpo até 10 KB e CORS só para a interface.
- O Prisma envia os valores à parte do SQL, o que evita injeção. O React escreve os dados como texto, o que evita XSS.
- Os erros internos não mostram detalhes, e os segredos ficam no `.env`, fora do Git.

## Testes
 
Com a base de dados ligada:
 
``` bash
cd backend
npm test
 
cd ../frontend
npm test
```
 
Os testes da API usam uma base de dados à parte (`requisicoes_test`), criada automaticamente.
 
| Grupo | O que se testa | Resultado |
|---|---|---|
| Autenticação | Registo sempre como aluno, `role` recusado, email repetido, password fraca, login errado | 4/4 |
| Equipamentos | Leitura pública, escrita só do admin (401 e 403), nome repetido, dados inválidos | 2/2 |
| Pedir e cancelar | Datas inválidas, manutenção, máximo de 3 em simultâneo, bloqueio por atraso, cada aluno só vê os seus | 7/7 |
| Técnico | Percurso completo, aluno não aprova, não se saltam passos, duas aprovações ao mesmo tempo | 4/4 |
| GraphQL | Painel num só pedido, acesso negado a alunos e sem login | 2/2 |
| Utilizadores | Só o admin cria, edita, muda papeis e elimina; efeito imediato; não mexe no proprio papel nem elimina a sua conta | 4/4 |
| Worker | A notificação espera na fila até o worker ligar | 1/1 |
| Cliente em Python | Consulta, aprova, entrega e devolve; password errada, sem permissão e API desligada | 2/2 |
| **Total da API** | | **26/26** |
| **Interface** (`api.js`) | Pedidos, token e mensagens de erro | **13/13** |
 
O resultado completo da última execução e as capturas de ecrã estão em `docs/`.
 


## Limitações

- Um pedido aprovado que o aluno nunca levanta fica reservado; não há forma de o anular.
- As notificações aparecem no site em até 20 segundos, porque a interface pergunta de tempos a tempos.
- Não há recuperação de password.
- A interface guarda o token no `sessionStorage`: perde-se ao fechar o separador e ficaria exposto se houvesse uma falha XSS.

## Utilização de IA

- **Ferramenta:** Claude (Anthropic).
- **Finalidade:** apoio no planeamento, apoio na escrita de código e testes 
- **Contributos:** Aproveitando o código já criado para as TPs de um dos elementos do grupo, a IA propôs o modelo de dados e as regras. <br>
Ajudou a adaptar o código das TPs para o novo plano (correçao de erros e servindo de guia em algumas partes) <br>
Apoiou na escrita do código da interface, a base do cliente em Python foi proposta pela IA tendo sido depois adaptada por nós, testes.
