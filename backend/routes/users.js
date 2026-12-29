const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao, corpoValido, camposInesperados } = require('../validacao');
const { autenticar, exigirPapel } = require('../auth');

const router = express.Router();

// todas as rotas deste ficheiro são só para o ADMIN
router.use(autenticar, exigirPapel('ADMIN'));

const PAPEIS = ['ALUNO', 'TECNICO', 'ADMIN'];

// o passwordHash nunca sai
const camposUser = { id: true, nome: true, email: true, role: true, criadoEm: true };

// GET /api/users
router.get('/', async (req, res) => {
    const pag = lerPaginacao(req, res);
    if (!pag) return;

    const total = await prisma.user.count();
    const items = await prisma.user.findMany({
        select: camposUser,
        orderBy: { id: 'asc' },
        skip: pag.skip,
        take: pag.limit
    });

    res.status(200).json({ page: pag.page, limit: pag.limit, total, items });
});

// PATCH /api/users/:id/papel
router.patch('/:id/papel', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }
    if (!corpoValido(req.body) || camposInesperados(req.body, ['role']).length > 0) {
        return errors(res, 400, 'Pedido inválido', 'O corpo só pode ter o campo role');
    }

    const { role } = req.body;
    if (!PAPEIS.includes(role)) {
        return errors(res, 400, 'Pedido inválido', `role deve ser: ${PAPEIS.join(', ')}`);
    }

    const id = Number(req.params.id);

    // evita que o admin se despromova por engano e fique ninguém a gerir
    if (id === req.user.id) {
        return errors(res, 409, 'Conflito', 'Não pode mudar o seu próprio papel');
    }

    // não existe (P2025) -> 404, no app.js
    const user = await prisma.user.update({ where: { id }, data: { role }, select: camposUser });

    res.status(200).json(user);
});

module.exports = router;