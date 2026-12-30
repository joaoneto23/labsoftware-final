// Prepara cada ficheiro de testes: base de dados à parte, limpa, e a API numa porta livre.
require('dotenv/config');
const { execSync } = require('node:child_process');

// a mesma ligação do .env, mas noutra base de dados: os testes nunca tocam nos dados reais
const url = new URL(process.env.DATABASE_URL);
url.pathname += '_test';
process.env.DATABASE_URL = url.toString();
process.env.AUTH_RATE_LIMIT = '1000'; // para os testes não serem travados no login

const bcrypt = require('bcryptjs');
const prisma = require('../db');
const app = require('../app');
const { boss, iniciarFila } = require('../fila');

const PASSWORD = 'Teste#2026';
const tokens = {};
let servidor;
let base;

async function iniciar() {
    // cria a base de dados de teste, se ainda não existir, e aplica as migrações
    execSync('npx prisma migrate deploy', { stdio: 'pipe' });

    await prisma.notificacao.deleteMany();
    await prisma.emprestimo.deleteMany();
    await prisma.equipamento.deleteMany();
    await prisma.user.deleteMany();

    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    await prisma.user.createMany({
        data: [
            { nome: 'Admin', email: 'admin@teste.pt', role: 'ADMIN', passwordHash },
            { nome: 'Técnico', email: 'tecnico@teste.pt', role: 'TECNICO', passwordHash },
            { nome: 'Ana', email: 'ana@teste.pt', role: 'ALUNO', passwordHash },
            { nome: 'Bruno', email: 'bruno@teste.pt', role: 'ALUNO', passwordHash }
        ]
    });

    await iniciarFila();
    await boss.deleteAllJobs();

    await new Promise((pronto) => { servidor = app.listen(0, pronto); });
    base = `http://localhost:${servidor.address().port}`;

    for (const nome of ['admin', 'tecnico', 'ana', 'bruno']) {
        const r = await pedir('POST', '/api/auth/login', null, { email: `${nome}@teste.pt`, password: PASSWORD });
        tokens[nome] = r.body.token;
    }
    return base;
}

async function terminar() {
    servidor?.closeAllConnections();
    servidor?.close();
    await boss.stop({ graceful: false });
    await prisma.$disconnect();
}

// quem: 'admin', 'tecnico', 'ana', 'bruno' ou null (sem login)
async function pedir(metodo, caminho, quem, corpo) {
    const headers = {};
    if (quem) headers.Authorization = `Bearer ${tokens[quem]}`;
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';

    const resposta = await fetch(base + caminho, {
        method: metodo,
        headers,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined
    });
    const texto = await resposta.text();
    return { status: resposta.status, body: texto ? JSON.parse(texto) : null };
}

const daquiA = (dias) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

let numero = 0;
function criarEquipamento(state = 'disponivel') {
    numero += 1;
    const name = `Equipamento ${numero}`;
    return prisma.equipamento.create({ data: { name, nameKey: name.toLowerCase(), state } });
}

module.exports = { prisma, PASSWORD, iniciar, terminar, pedir, daquiA, criarEquipamento };
