const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao } = require('../validacao');

const router = express.Router();

// campos que saem na resposta (o nameKey é interno)
const camposPublicos = { id: true, name: true, state: true, criadoEm: true };

// GET /api/equipamentos?name=&page=&limit=
router.get('/', async (req, res) => {
    const pag = lerPaginacao(req, res);
    if (!pag) return;

    const { name } = req.query;
    const where = {};

    if (typeof name === 'string' && name.trim() !== '') {
        where.name = { contains: name.trim(), mode: 'insensitive' };
    }

    const total = await prisma.equipamento.count({ where });
    const items = await prisma.equipamento.findMany({
        where,
        select: camposPublicos,
        orderBy: { id: 'asc' },
        skip: pag.skip,
        take: pag.limit
    });

    res.status(200).json({ page: pag.page, limit: pag.limit, total, items });
});

// GET /api/equipamentos/:id
router.get('/:id', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const equipamento = await prisma.equipamento.findUnique({
        where: { id: Number(req.params.id) },
        select: camposPublicos
    });

    if (!equipamento) {
        return errors(res, 404, 'Não encontrado', 'Equipamento não encontrado');
    }

    res.status(200).json(equipamento);
});

module.exports = router;