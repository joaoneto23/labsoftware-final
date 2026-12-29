// tira tarefas da fila e cria as notificações.
const prisma = require('./db');
const { boss, FILA, iniciarFila } = require('./fila');

const MENSAGENS = {
    aprovado: (nome) => `O seu pedido de "${nome}" foi aprovado. Pode levantar o equipamento.`,
    rejeitado: (nome) => `O seu pedido de "${nome}" foi rejeitado.`,
    entregue: (nome) => `Levantou "${nome}". Não se esqueça da data de devolução.`,
    devolvido: (nome) => `A devolução de "${nome}" foi registada. Obrigado!`
};

async function tratar({ emprestimoId, estado }) {
    const emprestimo = await prisma.emprestimo.findUnique({
        where: { id: emprestimoId },
        select: { alunoId: true, equipamento: { select: { name: true } } }
    });

    if (!emprestimo || !MENSAGENS[estado]) return; // nada a avisar

    await prisma.notificacao.create({
        data: {
            userId: emprestimo.alunoId,
            mensagem: MENSAGENS[estado](emprestimo.equipamento.name)
        }
    });
    console.log(`Notificação criada: empréstimo ${emprestimoId} ${estado}`);
}

async function main() {
    await iniciarFila();
    await boss.work(FILA, async (tarefas) => {
        for (const tarefa of tarefas) {
            await tratar(tarefa.data);
        }
    });
    console.log('Worker à espera de tarefas');
}

main().catch((err) => {
    console.error('O worker não arrancou:', err.message);
    process.exit(1);
});