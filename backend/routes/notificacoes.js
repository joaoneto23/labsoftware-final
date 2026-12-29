const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao } = require('../validacao');
const { autenticar } = require('../auth');

const router = express.Router();

router.use(autenticar);

const camposNotificacao = { id: true, mensagem: true, lida: true, criadoEm: true };

// GET /api/notificacoes (cada um só vê as suas)
router.get('/', async (req, res) => {
    const pag = lerPaginacao(req, res);
    if (!pag) return;

    const where = { userId: req.user.id };

    const total = await prisma.notificacao.count({ where });
    const porLer = await prisma.notificacao.count({ where: { ...where, lida: false } });
    const items = await prisma.notificacao.findMany({
        where,
        select: camposNotificacao,
        orderBy: { id: 'desc' },
        skip: pag.skip,
        take: pag.limit
    });

    res.status(200).json({ page: pag.page, limit: pag.limit, total, porLer, items });
});

// PATCH /api/notificacoes/:id/lida
router.patch('/:id/lida', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const id = Number(req.params.id);

    // o dono vai na própria condição: a notificação de outra pessoa dá 404
    const { count } = await prisma.notificacao.updateMany({
        where: { id, userId: req.user.id },
        data: { lida: true }
    });

    if (count === 0) {
        return errors(res, 404, 'Não encontrado', 'Notificação não encontrada');
    }

    res.status(200).json(await prisma.notificacao.findUnique({ where: { id }, select: camposNotificacao }));
});

module.exports = router;