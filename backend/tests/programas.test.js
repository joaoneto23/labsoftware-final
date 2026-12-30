// Testes aos programas que correm à parte da API: o worker e o cliente em Python
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { prisma, PASSWORD, iniciar, terminar, pedir, daquiA, criarEquipamento } = require('./preparar');

let base;
before(async () => { base = await iniciar(); });
after(terminar);

const espera = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function novoPedido() {
    const e = await criarEquipamento();
    const r = await pedir('POST', '/api/emprestimos', 'ana', { equipamentoId: e.id, dataPrevista: daquiA(7) });
    return { id: r.body.id, equipamento: e };
}

test('a notificação espera na fila até o worker ligar', async () => {
    const { id } = await novoPedido();
    assert.equal((await pedir('PATCH', `/api/emprestimos/${id}/aprovar`, 'tecnico')).status, 200);
    assert.equal((await pedir('GET', '/api/notificacoes', 'ana')).body.total, 0);

    const worker = spawn(process.execPath, ['worker.js'], { cwd: path.join(__dirname, '..'), env: process.env });
    try {
        let lista;
        for (let i = 0; i < 40; i += 1) {
            lista = (await pedir('GET', '/api/notificacoes', 'ana')).body;
            if (lista.total > 0) break;
            await espera(500);
        }
        assert.equal(lista.porLer, 1);
        assert.match(lista.items[0].mensagem, /aprovado/);

        // outro aluno não a pode marcar como lida
        const caminho = `/api/notificacoes/${lista.items[0].id}/lida`;
        assert.equal((await pedir('PATCH', caminho, 'bruno')).status, 404);
        assert.equal((await pedir('PATCH', caminho, 'ana')).body.lida, true);
    } finally {
        worker.kill();
    }
});

// procura o Python 3 (no Windows costuma chamar-se python)
const python = ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import sys; sys.exit(sys.version_info[0] != 3)']).status === 0);

function balcao(args, env = {}) {
    return new Promise((resolve) => {
        const p = spawn(python, [path.join(__dirname, '..', '..', 'cliente', 'balcao.py'), ...args], {
            env: { ...process.env, API_URL: base, BALCAO_EMAIL: 'tecnico@teste.pt', BALCAO_PASSWORD: PASSWORD, ...env }
        });
        let texto = '';
        p.stdout.on('data', (d) => { texto += d; });
        p.stderr.on('data', (d) => { texto += d; });
        p.on('close', (codigo) => resolve({ codigo, texto }));
    });
}

const semPython = python ? false : 'Python 3 não encontrado';

test('cliente: consulta, aprova, entrega e recebe', { skip: semPython }, async () => {
    const { id, equipamento } = await novoPedido();

    const lista = await balcao(['listar', 'pendente']);
    assert.equal(lista.codigo, 0);
    assert.ok(lista.texto.includes(`#${id}  ${equipamento.name}  Ana`), lista.texto);

    for (const [acao, estado] of [['aprovar', 'aprovado'], ['entregar', 'entregue'], ['devolver', 'devolvido']]) {
        assert.equal((await balcao([acao, String(id)])).codigo, 0);
        assert.equal((await prisma.emprestimo.findUnique({ where: { id } })).estado, estado);
    }
});

test('cliente: explica os erros', { skip: semPython }, async () => {
    const casos = [
        [['aprovar', '999999'], {}, /não encontrado/],
        [['listar', 'pendente'], { BALCAO_PASSWORD: 'errada123' }, /Credenciais inválidas/],
        [['listar', 'pendente'], { BALCAO_EMAIL: 'ana@teste.pt' }, /só para técnicos/],
        [['listar', 'pendente'], { API_URL: 'http://localhost:1' }, /Está ligada\?/]
    ];
    for (const [args, env, mensagem] of casos) {
        const r = await balcao(args, env);
        assert.equal(r.codigo, 1);
        assert.match(r.texto, mensagem);
    }
});
