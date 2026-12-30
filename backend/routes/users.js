const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao, corpoValido, camposInesperados } = require('../validacao');
const { autenticar, exigirPapel, validarPassword, EMAIL_REGEX, CUSTO_BCRYPT } = require('../auth');

const router = express.Router();

// todas as rotas deste ficheiro são só para o ADMIN
router.use(autenticar, exigirPapel('ADMIN'));

const PAPEIS = ['ALUNO', 'TECNICO', 'ADMIN'];

// o passwordHash nunca sai
const camposUser = { id: true, nome: true, email: true, role: true, criadoEm: true };

// valida o que é comum a criar e editar: devolve { dados } ou { erro }
function validarUser(body, permitidos) {
    if (!corpoValido(body)) {
        return { erro: 'O corpo do pedido deve ser um objeto JSON' };
    }

    const extra = camposInesperados(body, permitidos);
    if (extra.length > 0) {
        return { erro: `Campos não permitidos: ${extra.join(', ')}` };
    }

    const { nome, email } = body;

    if (typeof nome !== 'string' || nome.trim() === '' || nome.trim().length > 100) {
        return { erro: 'nome é obrigatório e deve ter até 100 caracteres' };
    }
    if (typeof email !== 'string' || email.trim().length > 254 || !EMAIL_REGEX.test(email.trim())) {
        return { erro: 'email inválido' };
    }

    return { dados: { nome: nome.trim(), email: email.trim().toLowerCase() } };
}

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

// GET /api/users/:id
router.get('/:id', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const user = await prisma.user.findUnique({ where: { id: Number(req.params.id) }, select: camposUser });

    if (!user) {
        return errors(res, 404, 'Não encontrado', 'Utilizador não encontrado');
    }

    res.status(200).json(user);
});

// POST /api/users (o admin pode escolher o papel, ao contrário do registo)
router.post('/', async (req, res) => {
    const { dados, erro } = validarUser(req.body, ['nome', 'email', 'password', 'role']);
    if (erro) {
        return errors(res, 400, 'Pedido inválido', erro);
    }

    const { password, role } = req.body;

    const erroPassword = typeof password === 'string' ? validarPassword(password) : 'password é obrigatória';
    if (erroPassword) {
        return errors(res, 400, 'Pedido inválido', erroPassword);
    }
    if (!PAPEIS.includes(role)) {
        return errors(res, 400, 'Pedido inválido', `role deve ser: ${PAPEIS.join(', ')}`);
    }

    // email repetido (P2002) -> 409, no app.js
    const user = await prisma.user.create({
        data: { ...dados, role, passwordHash: await bcrypt.hash(password, CUSTO_BCRYPT) },
        select: camposUser
    });

    res.location('/api/users/' + user.id);
    res.status(201).json(user);
});

// PUT /api/users/:id (nome e email; o papel muda-se em /papel)
router.put('/:id', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const { dados, erro } = validarUser(req.body, ['nome', 'email']);
    if (erro) {
        return errors(res, 400, 'Pedido inválido', erro);
    }

    // não existe (P2025) -> 404 e email repetido (P2002) -> 409, no app.js
    const user = await prisma.user.update({
        where: { id: Number(req.params.id) },
        data: dados,
        select: camposUser
    });

    res.status(200).json(user);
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

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const id = Number(req.params.id);

    if (id === req.user.id) {
        return errors(res, 409, 'Conflito', 'Não pode eliminar a sua própria conta');
    }

    // com empréstimos não se elimina, para não perder o histórico
    if (await prisma.emprestimo.count({ where: { alunoId: id } }) > 0) {
        return errors(res, 409, 'Conflito', 'O utilizador tem empréstimos registados');
    }

    // não existe (P2025) -> 404, no app.js
    await prisma.user.delete({ where: { id } });

    res.status(204).send();
});

module.exports = router;
