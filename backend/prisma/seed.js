const prisma = require('../db');
const bcrypt = require('bcryptjs');

// contas de teste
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
}

main()
    .catch((err) => {
        console.error('Erro no seed:', err.message);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());