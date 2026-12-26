const prisma = require('../db');

const EQUIPAMENTOS = [
    { name: 'Portátil 1' },
    { name: 'Portátil 2' },
    { name: 'Projetor 1' },
    { name: 'Câmara 1' },
    { name: 'Tablet 1', state: 'manutencao' }
];

async function main() {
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