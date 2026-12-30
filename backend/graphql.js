const fs = require('fs');
const path = require('path');
const { buildSchema, GraphQLError } = require('graphql');
const { createHandler } = require('graphql-http/lib/use/express');
const prisma = require('./db');

// Só leitura: as alterações passam todas pelo REST, para as regras ficarem num só sítio.
// Quem pode entrar (TECNICO e ADMIN) é decidido no app.js, antes de chegar aqui.

const schema = buildSchema(fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8'));

const LIMITE = 10;
const EM_CURSO = ['pendente', 'aprovado', 'entregue'];

// converte o registo do Prisma para o formato do schema.graphql
function paraEmprestimo(e, agora) {
    return {
        id: e.id,
        estado: e.estado,
        criadoEm: e.criadoEm.toISOString(),
        dataPrevista: e.dataPrevista.toISOString(),
        emAtraso: e.estado === 'entregue' && e.dataPrevista < agora,
        equipamento: e.equipamento,
        aluno: {
            id: e.aluno.id,
            nome: e.aluno.nome,
            email: e.aluno.email,
            emCurso: e.aluno._count.emprestimos
        }
    };
}

async function lerPainel(estado, page) {
    const agora = new Date();
    const contar = (where) => prisma.emprestimo.count({ where });

    const contagens = {
        pendente: await contar({ estado: 'pendente' }),
        aprovado: await contar({ estado: 'aprovado' }),
        entregue: await contar({ estado: 'entregue' }),
        emAtraso: await contar({ estado: 'entregue', dataPrevista: { lt: agora } })
    };

    const emprestimos = await prisma.emprestimo.findMany({
        where: { estado },
        orderBy: { id: 'asc' }, // o pedido mais antigo primeiro
        skip: (page - 1) * LIMITE,
        take: LIMITE,
        select: {
            id: true,
            estado: true,
            criadoEm: true,
            dataPrevista: true,
            equipamento: { select: { id: true, name: true, state: true } },
            aluno: {
                select: {
                    id: true,
                    nome: true,
                    email: true,
                    _count: { select: { emprestimos: { where: { estado: { in: EM_CURSO } } } } }
                }
            }
        }
    });

    return {
        contagens,
        page,
        limit: LIMITE,
        total: await contar({ estado }),
        items: emprestimos.map((e) => paraEmprestimo(e, agora))
    };
}

const resolvers = {
    painel: async ({ estado, page }) => {
        if (page < 1 || page > 1000000) {
            throw new GraphQLError('page deve ser um inteiro positivo');
        }
        try {
            return await lerPainel(estado, page);
        } catch (err) {
            // não deixa sair detalhes da base de dados
            console.error('Erro interno (GraphQL):', err.name, err.code ?? '');
            throw new GraphQLError('Erro interno');
        }
    }
};

module.exports = createHandler({ schema, rootValue: resolvers });
