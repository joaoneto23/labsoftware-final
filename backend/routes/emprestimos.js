const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao, corpoValido, camposInesperados } = require('../validacao');
const { autenticar, exigirPapel } = require('../auth');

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

// o aluno só vê os seus; o técnico e o admin veem todos
function filtroDono(user) {
    return user.role === 'ALUNO' ? { alunoId: user.id } : {};
}

// GET /api/emprestimos
router.get('/', async (req, res) => {
    const pag = lerPaginacao(req, res);
    if (!pag) return;

    const where = filtroDono(req.user);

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

module.exports = router;