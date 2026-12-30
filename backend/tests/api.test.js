const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { prisma, PASSWORD, iniciar, terminar, pedir, daquiA, criarEquipamento } = require('./preparar');

before(iniciar);
after(terminar);
beforeEach(() => prisma.emprestimo.deleteMany());

const pedirEmprestimo = (quem, equipamentoId) =>
    pedir('POST', '/api/emprestimos', quem, { equipamentoId, dataPrevista: daquiA(7) });
const mudar = (quem, id, acao) => pedir('PATCH', `/api/emprestimos/${id}/${acao}`, quem);
const estadoDo = async (id) => (await pedir('GET', `/api/equipamentos/${id}`)).body.state;

describe('Autenticação', () => {
    test('o registo cria um aluno e não devolve a password', async () => {
        const r = await pedir('POST', '/api/auth/register', null, { nome: 'Rita', email: 'Rita@teste.pt', password: PASSWORD });
        assert.equal(r.status, 201);
        assert.deepEqual(Object.keys(r.body).sort(), ['email', 'id', 'nome', 'role']);
        assert.equal(r.body.role, 'ALUNO');
        assert.equal(r.body.email, 'rita@teste.pt');
    });

    test('ninguém escolhe o próprio papel no registo', async () => {
        const r = await pedir('POST', '/api/auth/register', null, { nome: 'X', email: 'x@teste.pt', password: PASSWORD, role: 'ADMIN' });
        assert.equal(r.status, 400);
    });

    test('email repetido dá 409 e password fraca dá 400', async () => {
        assert.equal((await pedir('POST', '/api/auth/register', null, { nome: 'Ana', email: 'ana@teste.pt', password: PASSWORD })).status, 409);
        assert.equal((await pedir('POST', '/api/auth/register', null, { nome: 'Y', email: 'y@teste.pt', password: 'curta' })).status, 400);
    });

    test('email inexistente e password errada dão a mesma resposta', async () => {
        const a = await pedir('POST', '/api/auth/login', null, { email: 'ana@teste.pt', password: 'errada123' });
        const b = await pedir('POST', '/api/auth/login', null, { email: 'nada@teste.pt', password: 'errada123' });
        assert.equal(a.status, 401);
        assert.deepEqual(a, b);
    });
});

describe('Equipamentos', () => {
    test('a leitura é pública e a escrita é só do admin', async () => {
        assert.equal((await pedir('GET', '/api/equipamentos')).status, 200);
        assert.equal((await pedir('POST', '/api/equipamentos', null, { name: 'Novo' })).status, 401);
        assert.equal((await pedir('POST', '/api/equipamentos', 'ana', { name: 'Novo' })).status, 403);
        assert.equal((await pedir('POST', '/api/equipamentos', 'tecnico', { name: 'Novo' })).status, 403);
        assert.equal((await pedir('POST', '/api/equipamentos', 'admin', { name: 'Novo' })).status, 201);
        assert.equal((await pedir('POST', '/api/equipamentos', 'admin', { name: 'NOVO' })).status, 409);
    });

    test('dados inválidos dão 400 e um id que não existe dá 404', async () => {
        assert.equal((await pedir('POST', '/api/equipamentos', 'admin', { name: '' })).status, 400);
        assert.equal((await pedir('POST', '/api/equipamentos', 'admin', { name: 'A', state: 'emprestado' })).status, 400);
        assert.equal((await pedir('GET', '/api/equipamentos/abc')).status, 400);
        assert.equal((await pedir('GET', '/api/equipamentos/999999')).status, 404);
    });
});

describe('Pedir e cancelar', () => {
    test('o pedido fica em nome de quem fez login', async () => {
        const e = await criarEquipamento();
        const r = await pedirEmprestimo('ana', e.id);
        assert.equal(r.status, 201);
        assert.equal(r.body.estado, 'pendente');
        assert.equal(r.body.aluno.nome, 'Ana');

        const falso = await pedir('POST', '/api/emprestimos', 'ana', { equipamentoId: e.id, dataPrevista: daquiA(7), alunoId: 1 });
        assert.equal(falso.status, 400);
    });

    test('sem login dá 401 e o técnico não pede', async () => {
        const e = await criarEquipamento();
        assert.equal((await pedirEmprestimo(null, e.id)).status, 401);
        assert.equal((await pedirEmprestimo('tecnico', e.id)).status, 403);
    });

    test('datas inválidas dão 400', async () => {
        const { id } = await criarEquipamento();
        for (const dataPrevista of [daquiA(-1), daquiA(40), '2027-02-30', 'amanhã', undefined]) {
            assert.equal((await pedir('POST', '/api/emprestimos', 'ana', { equipamentoId: id, dataPrevista })).status, 400);
        }
    });

    test('equipamento em manutenção dá 409', async () => {
        assert.equal((await pedirEmprestimo('ana', (await criarEquipamento('manutencao')).id)).status, 409);
    });

    test('no máximo 3 em curso, mesmo com pedidos ao mesmo tempo', async () => {
        const e = await criarEquipamento();
        const r = await Promise.all([1, 2, 3, 4, 5].map(() => pedirEmprestimo('ana', e.id)));
        assert.deepEqual(r.map((x) => x.status).sort(), [201, 201, 201, 409, 409]);
    });

    test('quem tem um atraso não faz pedidos novos', async () => {
        const e = await criarEquipamento('emprestado');
        const ana = await prisma.user.findUnique({ where: { email: 'ana@teste.pt' } });
        await prisma.emprestimo.create({
            data: { alunoId: ana.id, equipamentoId: e.id, estado: 'entregue', dataPrevista: new Date(Date.now() - 1000) }
        });
        const r = await pedirEmprestimo('ana', (await criarEquipamento()).id);
        assert.equal(r.status, 409);
        assert.match(r.body.detail, /atraso/);
    });

    test('cada aluno só vê e cancela os seus', async () => {
        const e = await criarEquipamento();
        const { body } = await pedirEmprestimo('ana', e.id);
        assert.equal((await pedir('GET', '/api/emprestimos', 'ana')).body.total, 1);
        assert.equal((await pedir('GET', '/api/emprestimos', 'bruno')).body.total, 0);
        assert.equal((await mudar('bruno', body.id, 'cancelar')).status, 404);
        assert.equal((await mudar('ana', body.id, 'cancelar')).body.estado, 'cancelado');
        assert.equal((await mudar('ana', body.id, 'cancelar')).status, 409);
    });
});

describe('Técnico', () => {
    test('percurso completo: aprovar, entregar e devolver', async () => {
        const e = await criarEquipamento();
        const { id } = (await pedirEmprestimo('ana', e.id)).body;

        assert.equal((await mudar('tecnico', id, 'aprovar')).status, 200);
        assert.equal(await estadoDo(e.id), 'reservado');
        assert.equal((await mudar('tecnico', id, 'entregar')).status, 200);
        assert.equal(await estadoDo(e.id), 'emprestado');
        assert.equal((await mudar('tecnico', id, 'devolver')).status, 200);
        assert.equal(await estadoDo(e.id), 'disponivel');
    });

    test('um aluno não aprova o próprio pedido', async () => {
        const { id } = (await pedirEmprestimo('ana', (await criarEquipamento()).id)).body;
        assert.equal((await mudar('ana', id, 'aprovar')).status, 403);
    });

    test('não se saltam passos', async () => {
        const { id } = (await pedirEmprestimo('ana', (await criarEquipamento()).id)).body;
        assert.equal((await mudar('tecnico', id, 'entregar')).status, 409);
        assert.equal((await mudar('tecnico', id, 'devolver')).status, 409);
    });

    test('duas aprovações ao mesmo tempo: só uma passa e a outra é desfeita', async () => {
        const e = await criarEquipamento();
        const a = (await pedirEmprestimo('ana', e.id)).body.id;
        const b = (await pedirEmprestimo('bruno', e.id)).body.id;
        const r = await Promise.all([mudar('tecnico', a, 'aprovar'), mudar('tecnico', b, 'aprovar')]);
        assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
        assert.equal(await prisma.emprestimo.count({ where: { equipamentoId: e.id, estado: 'pendente' } }), 1);
    });
});

describe('Painel em GraphQL', () => {
    const query = '{ painel(estado: pendente) { contagens { pendente } total items { aluno { nome emCurso } equipamento { name } } } }';

    test('o técnico recebe tudo num só pedido', async () => {
        const e = await criarEquipamento();
        await pedirEmprestimo('ana', e.id);
        const { painel } = (await pedir('POST', '/api/graphql', 'tecnico', { query })).body.data;
        assert.equal(painel.contagens.pendente, 1);
        assert.deepEqual(painel.items, [{ aluno: { nome: 'Ana', emCurso: 1 }, equipamento: { name: e.name } }]);
    });

    test('um aluno não entra, nem quem não fez login', async () => {
        assert.equal((await pedir('POST', '/api/graphql', 'ana', { query })).status, 403);
        assert.equal((await pedir('POST', '/api/graphql', null, { query })).status, 401);
    });
});

describe('Utilizadores', () => {
    test('só o admin muda papéis, e a mudança vale logo', async () => {
        const bruno = await prisma.user.findUnique({ where: { email: 'bruno@teste.pt' } });
        const caminho = `/api/users/${bruno.id}/papel`;

        assert.equal((await pedir('GET', '/api/users', 'bruno')).status, 403);
        assert.equal((await pedir('PATCH', caminho, 'bruno', { role: 'ADMIN' })).status, 403);
        assert.equal((await pedir('PATCH', caminho, 'admin', { role: 'TECNICO' })).status, 200);
        // com o mesmo token de antes
        assert.equal((await pedir('GET', '/api/auth/me', 'bruno')).body.role, 'TECNICO');
        await pedir('PATCH', caminho, 'admin', { role: 'ALUNO' });
    });

    test('o admin não muda o seu próprio papel', async () => {
        const admin = await prisma.user.findUnique({ where: { email: 'admin@teste.pt' } });
        assert.equal((await pedir('PATCH', `/api/users/${admin.id}/papel`, 'admin', { role: 'ALUNO' })).status, 409);
    });

    test('só o admin elimina, e nunca quem tem empréstimos nem a si próprio', async () => {
        const conta = await prisma.user.create({ data: { nome: 'Zé', email: 'ze@teste.pt', passwordHash: 'x' } });
        const ana = await prisma.user.findUnique({ where: { email: 'ana@teste.pt' } });
        const admin = await prisma.user.findUnique({ where: { email: 'admin@teste.pt' } });
        await pedirEmprestimo('ana', (await criarEquipamento()).id);

        assert.equal((await pedir('DELETE', `/api/users/${conta.id}`, 'tecnico')).status, 403);
        assert.equal((await pedir('DELETE', `/api/users/${ana.id}`, 'admin')).status, 409);
        assert.equal((await pedir('DELETE', `/api/users/${admin.id}`, 'admin')).status, 409);
        assert.equal((await pedir('DELETE', `/api/users/${conta.id}`, 'admin')).status, 204);
        assert.equal((await pedir('DELETE', `/api/users/${conta.id}`, 'admin')).status, 404);
    });

    test('o admin cria e edita contas, sem ver passwords', async () => {
        const novo = { nome: 'Rui', email: 'Rui@teste.pt', password: PASSWORD, role: 'TECNICO' };

        assert.equal((await pedir('POST', '/api/users', 'tecnico', novo)).status, 403);
        const r = await pedir('POST', '/api/users', 'admin', novo);
        assert.equal(r.status, 201);
        assert.equal(r.body.role, 'TECNICO');
        assert.equal(r.body.passwordHash, undefined);
        assert.equal((await pedir('POST', '/api/auth/login', null, { email: 'rui@teste.pt', password: PASSWORD })).status, 200);

        assert.equal((await pedir('POST', '/api/users', 'admin', novo)).status, 409);
        assert.equal((await pedir('POST', '/api/users', 'admin', { ...novo, email: 'a@teste.pt', password: 'curta' })).status, 400);

        const caminho = `/api/users/${r.body.id}`;
        assert.equal((await pedir('PUT', caminho, 'admin', { nome: 'Rui Silva', email: 'rui.silva@teste.pt' })).body.nome, 'Rui Silva');
        assert.equal((await pedir('PUT', caminho, 'admin', { nome: 'Rui', email: 'ana@teste.pt' })).status, 409);
        assert.equal((await pedir('PUT', caminho, 'admin', { nome: '', email: 'rui@teste.pt' })).status, 400);
        assert.equal((await pedir('PUT', caminho, 'ana', { nome: 'X', email: 'x@teste.pt' })).status, 403);
        assert.equal((await pedir('GET', caminho, 'admin')).body.email, 'rui.silva@teste.pt');
    });
});
