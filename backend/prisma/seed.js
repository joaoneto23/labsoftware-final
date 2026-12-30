// dados iniciais: npm run seed (pode repetir-se sem duplicar)
const bcrypt = require('bcryptjs');
const prisma = require('../db');

// contas de teste, com passwords fictícias
const UTILIZADORES = [
    { nome: 'Administrador', email: 'admin@lds.local', password: 'Admin#2026', role: 'ADMIN' },
    { nome: 'Tiago Técnico', email: 'tecnico@lds.local', password: 'Tecnico#2026', role: 'TECNICO' },
    { nome: 'Ana Aluna', email: 'ana@lds.local', password: 'Ana#2026pass', role: 'ALUNO' },
    { nome: 'Bruno Aluno', email: 'bruno@lds.local', password: 'Bruno#2026pass', role: 'ALUNO' }
];

const EQUIPAMENTOS = [
    { name: 'Portátil 1' },
    { name: 'Portátil 2' },
    { name: 'Projetor 1' },
    { name: 'Câmara 1' },
    { name: 'Tablet 1', state: 'manutencao' }
];

async function main() {
    for (const { password, ...dados } of UTILIZADORES) {
        const passwordHash = await bcrypt.hash(password, 12);
        await prisma.user.upsert({
            where: { email: dados.email },
            update: {},
            create: { ...dados, passwordHash }
        });
    }
    console.log('Utilizadores criados');

    for (const e of EQUIPAMENTOS) {
        const nameKey = e.name.toLowerCase();
        await prisma.equipamento.upsert({
            where: { nameKey },
            update: {},
            create: { ...e, nameKey }
        });
    }
    console.log('Equipamentos criados');

    // dois empréstimos de exemplo, só se ainda não houver nenhum
    if (await prisma.emprestimo.count() === 0) {
        const daquiA = (dias) => new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
        const ana = await prisma.user.findUnique({ where: { email: 'ana@lds.local' } });
        const bruno = await prisma.user.findUnique({ where: { email: 'bruno@lds.local' } });
        const portatil = await prisma.equipamento.findUnique({ where: { nameKey: 'portátil 1' } });
        const projetor = await prisma.equipamento.findUnique({ where: { nameKey: 'projetor 1' } });

        // a Ana tem um pedido à espera do técnico
        await prisma.emprestimo.create({
            data: { alunoId: ana.id, equipamentoId: portatil.id, dataPrevista: daquiA(7) }
        });

        // o Bruno tem um empréstimo em atraso e não pode pedir mais nada
        await prisma.emprestimo.create({
            data: {
                alunoId: bruno.id, equipamentoId: projetor.id, estado: 'entregue',
                criadoEm: daquiA(-10), entregueEm: daquiA(-9), dataPrevista: daquiA(-2)
            }
        });
        await prisma.equipamento.update({ where: { id: projetor.id }, data: { state: 'emprestado' } });
        console.log('Empréstimos de exemplo criados');
    }
}

main()
    .catch((err) => {
        console.error('Erro no seed:', err.message);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
