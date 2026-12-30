const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao, corpoValido, camposInesperados } = require('../validacao');
const { autenticar, exigirPapel } = require('../auth');
const { avisarAluno } = require('../fila');

const router = express.Router();

// todas as rotas deste ficheiro exigem login
router.use(autenticar);

const camposEmprestimo = {
    id: true,
    estado: true,
    criadoEm: true,
    dataPrevista: true,
    entregueEm: true,
    devolvidoEm: true,
    equipamento: { select: { id: true, name: true } },
    aluno: { select: { id: true, nome: true } }
};

const ESTADOS = ['pendente', 'aprovado', 'entregue', 'devolvido', 'rejeitado', 'cancelado'];

// o aluno só vê os seus; o técnico e o admin veem todos
function filtroDono(user) {
    return user.role === 'ALUNO' ? { alunoId: user.id } : {};
}

// GET /api/emprestimos
router.get('/', async (req, res) => {
    const pag = lerPaginacao(req, res);
    if (!pag) return;

    const where = filtroDono(req.user);

    const { estado } = req.query;
        if (estado !== undefined) {
            if (!ESTADOS.includes(estado)) {
                return errors(res, 400, 'Pedido inválido', `estado deve ser: ${ESTADOS.join(', ')}`);
            }
        where.estado = estado;
    }

    const total = await prisma.emprestimo.count({ where });
    const items = await prisma.emprestimo.findMany({
        where,
        select: camposEmprestimo,
        orderBy: { id: 'desc' },
        skip: pag.skip,
        take: pag.limit
    });

    res.status(200).json({ page: pag.page, limit: pag.limit, total, items });
});

const MAX_EM_CURSO = 3;
const MAX_DIAS = 30;
const EM_CURSO = ['pendente', 'aprovado', 'entregue'];

// recebe "2027-01-15" e devolve o fim desse dia, ou null se for inválida
function lerData(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null;

    const data = new Date(texto + 'T23:59:59.000Z');
    if (isNaN(data) || data.toISOString().slice(0, 10) !== texto) return null; // ex.: 30 de fevereiro

    return data;
}

// POST /api/emprestimos (ALUNO)
router.post('/', exigirPapel('ALUNO'), async (req, res) => {
    if (!corpoValido(req.body)) {
        return errors(res, 400, 'Pedido inválido', 'O corpo do pedido deve ser um objeto JSON');
    }

    // alunoId não é aceite: o aluno é sempre quem fez login
    const extra = camposInesperados(req.body, ['equipamentoId', 'dataPrevista']);
    if (extra.length > 0) {
        return errors(res, 400, 'Pedido inválido', `Campos não permitidos: ${extra.join(', ')}`);
    }

    const { equipamentoId } = req.body;
    if (typeof equipamentoId !== 'number' || !valido(String(equipamentoId))) {
        return errors(res, 400, 'Pedido inválido', 'equipamentoId inválido');
    }

    const agora = new Date();
    const limite = new Date(agora.getTime() + MAX_DIAS * 24 * 60 * 60 * 1000);
    const dataPrevista = lerData(req.body.dataPrevista);

    if (!dataPrevista || dataPrevista < agora || dataPrevista > limite) {
        return errors(res, 400, 'Pedido inválido', `dataPrevista deve ser AAAA-MM-DD, nos próximos ${MAX_DIAS} dias`);
    }

    // equipamento existe e está disponível?
    const equipamento = await prisma.equipamento.findUnique({ where: { id: equipamentoId } });
    if (!equipamento) {
        return errors(res, 404, 'Não encontrado', 'Equipamento não encontrado');
    }
    if (equipamento.state !== 'disponivel') {
        return errors(res, 409, 'Conflito', 'O equipamento não está disponível');
    }

    // aluno tem algum empréstimo em atraso?
    const atrasados = await prisma.emprestimo.count({
        where: { alunoId: req.user.id, estado: 'entregue', dataPrevista: { lt: agora } }
    });
    if (atrasados > 0) {
        return errors(res, 409, 'Conflito', 'Tem um empréstimo em atraso. Devolva-o antes de fazer outro pedido');
    }

    const novo = await prisma.$transaction(async (tx) => {
        // bloqueia a linha do aluno: os pedidos dele passam um de cada vez
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${req.user.id} FOR UPDATE`;

        // já chegou ao limite?
        const emCurso = await tx.emprestimo.count({
            where: { alunoId: req.user.id, estado: { in: EM_CURSO } }
        });
        if (emCurso >= MAX_EM_CURSO) return null;

        return tx.emprestimo.create({
            data: { alunoId: req.user.id, equipamentoId, dataPrevista },
            select: camposEmprestimo
        });
    });

    if (!novo) {
        return errors(res, 409, 'Conflito', `Só pode ter ${MAX_EM_CURSO} pedidos ou empréstimos em curso`);
    }

    res.status(201).json(novo);
});

// PATCH /api/emprestimos/:id/cancelar (ALUNO, só os seus e pendentes)
router.patch('/:id/cancelar', exigirPapel('ALUNO'), async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const id = Number(req.params.id);
    const doAluno = { id, alunoId: req.user.id };

    const { count } = await prisma.emprestimo.updateMany({
        where: { ...doAluno, estado: 'pendente' },
        data: { estado: 'cancelado' }
    });

    const emprestimo = await prisma.emprestimo.findFirst({ where: doAluno, select: camposEmprestimo });

    // o pedido de outro aluno também dá 404, para não revelar que existe
    if (!emprestimo) {
        return errors(res, 404, 'Não encontrado', 'Empréstimo não encontrado');
    }
    if (count === 0) {
        return errors(res, 409, 'Conflito', 'Só pode cancelar pedidos pendentes');
    }

    res.status(200).json(emprestimo);
});


// erro que desfaz a transação e chega ao cliente como 409
class Conflito extends Error {}

// Muda o estado do empréstimo e, se for preciso, o do equipamento.
// Vai tudo na mesma transação: ou mudam os dois, ou não muda nenhum.
async function mudarEstado(req, res, { de, para, data, equipamentoDe, equipamentoPara }) {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const id = Number(req.params.id);

    try {
        const emprestimo = await prisma.$transaction(async (tx) => {
            // só muda se ainda estiver no estado esperado
            const mudou = await tx.emprestimo.updateMany({
                where: { id, estado: de },
                data: { estado: para, ...data }
            });

            const atual = await tx.emprestimo.findUnique({ where: { id }, select: camposEmprestimo });

            if (!atual) return null;
            if (mudou.count === 0) {
                throw new Conflito(`O empréstimo está ${atual.estado} e tinha de estar ${de}`);
            }

            if (equipamentoPara) {
                const equip = await tx.equipamento.updateMany({
                    where: { id: atual.equipamento.id, state: equipamentoDe },
                    data: { state: equipamentoPara }
                });
                if (equip.count === 0) {
                    throw new Conflito(`O equipamento já não está ${equipamentoDe}`);
                }
            }
            await avisarAluno(tx, id, para);

            return atual;
        });

        if (!emprestimo) {
            return errors(res, 404, 'Não encontrado', 'Empréstimo não encontrado');
        }
        return res.status(200).json(emprestimo);
    } catch (err) {
        if (err instanceof Conflito) {
            return errors(res, 409, 'Conflito', err.message);
        }
        throw err;
    }
}

// PATCH /api/emprestimos/:id/aprovar (TECNICO)
router.patch('/:id/aprovar', exigirPapel('TECNICO'), (req, res) =>
    mudarEstado(req, res, {
        de: 'pendente', para: 'aprovado',
        equipamentoDe: 'disponivel', equipamentoPara: 'reservado'
    })
);

// PATCH /api/emprestimos/:id/rejeitar (TECNICO)
router.patch('/:id/rejeitar', exigirPapel('TECNICO'), (req, res) =>
    mudarEstado(req, res, { de: 'pendente', para: 'rejeitado' })
);

// PATCH /api/emprestimos/:id/entregar (TECNICO)
router.patch('/:id/entregar', exigirPapel('TECNICO'), (req, res) =>
    mudarEstado(req, res, {
        de: 'aprovado', para: 'entregue', data: { entregueEm: new Date() },
        equipamentoDe: 'reservado', equipamentoPara: 'emprestado'
    })
);

// PATCH /api/emprestimos/:id/devolver (TECNICO)
router.patch('/:id/devolver', exigirPapel('TECNICO'), (req, res) =>
    mudarEstado(req, res, {
        de: 'entregue', para: 'devolvido', data: { devolvidoEm: new Date() },
        equipamentoDe: 'emprestado', equipamentoPara: 'disponivel'
    })
);

module.exports = router;