const express = require('express');
const prisma = require('../db');
const { errors } = require('../errors');
const { valido, lerPaginacao, corpoValido, camposInesperados } = require('../validacao');
const { autenticar, exigirPapel } = require('../auth');

const router = express.Router();

// campos que saem na resposta (o nameKey é interno)
const camposPublicos = { id: true, name: true, state: true, criadoEm: true };

// o admin só escolhe estes dois; 'reservado' e 'emprestado' mudam com os empréstimos
const ESTADOS_MANUAIS = ['disponivel', 'manutencao'];

// devolve { dados } prontos a guardar, ou { erro } com a mensagem
function validarEquipamento(body) {
    if (!corpoValido(body)) {
        return { erro: 'O corpo do pedido deve ser um objeto JSON' };
    }

    const extra = camposInesperados(body, ['name', 'state']);
    if (extra.length > 0) {
        return { erro: `Campos não permitidos: ${extra.join(', ')}` };
    }

    const { name, state } = body;

    if (typeof name !== 'string' || name.trim() === '' || name.trim().length > 100) {
        return { erro: 'name é obrigatório e deve ter até 100 caracteres' };
    }
    if (state !== undefined && !ESTADOS_MANUAIS.includes(state)) {
        return { erro: 'state deve ser disponivel ou manutencao' };
    }

    const nome = name.trim();
    return { dados: { name: nome, nameKey: nome.toLowerCase(), state } };
}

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

// POST /api/equipamentos (ADMIN)
router.post('/', autenticar, exigirPapel('ADMIN'), async (req, res) => {
    const { dados, erro } = validarEquipamento(req.body);
    if (erro) {
        return errors(res, 400, 'Pedido inválido', erro);
    }

    // nome repetido (P2002) -> 409, no app.js
    const novo = await prisma.equipamento.create({ data: dados, select: camposPublicos });

    res.location('/api/equipamentos/' + novo.id);
    res.status(201).json(novo);
});

// PUT /api/equipamentos/:id (ADMIN)
router.put('/:id', autenticar, exigirPapel('ADMIN'), async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    const { dados, erro } = validarEquipamento(req.body);
    if (erro) {
        return errors(res, 400, 'Pedido inválido', erro);
    }

    const id = Number(req.params.id);
    const where = { id };

    // só muda o estado se o equipamento não estiver reservado nem emprestado
    if (dados.state !== undefined) {
        where.state = { in: ESTADOS_MANUAIS };
    }

    const { count } = await prisma.equipamento.updateMany({ where, data: dados });
    const equipamento = await prisma.equipamento.findUnique({ where: { id }, select: camposPublicos });

    if (!equipamento) {
        return errors(res, 404, 'Não encontrado', 'Equipamento não encontrado');
    }
    if (count === 0) {
        return errors(res, 409, 'Conflito', 'Não pode mudar o estado de um equipamento reservado ou emprestado');
    }

    res.status(200).json(equipamento);
});

// DELETE /api/equipamentos/:id (ADMIN)
router.delete('/:id', autenticar, exigirPapel('ADMIN'), async (req, res) => {
    if (!valido(req.params.id)) {
        return errors(res, 400, 'Pedido inválido', 'id inválido');
    }

    // não existe (P2025) -> 404, no app.js
    await prisma.equipamento.delete({ where: { id: Number(req.params.id) } });

    res.status(204).send();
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