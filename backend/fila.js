const { PgBoss, fromPrisma } = require('pg-boss');
require('dotenv/config');

const FILA = 'emprestimo-mudou';

// a fila fica guardada no mesmo PostgreSQL, num schema à parte (pgboss)
const boss = new PgBoss(process.env.DATABASE_URL);

boss.on('error', (err) => console.error('Erro na fila:', err.name));

async function iniciarFila() {
    await boss.start();
    // se o worker falhar
    await boss.createQueue(FILA, { retryLimit: 3, retryDelay: 5 });
}

// Põe a tarefa na fila dentro da transação do empréstimo:
// se o empréstimo não mudar, a tarefa também não fica na fila.
function avisarAluno(tx, emprestimoId, estado) {
    return boss.send(FILA, { emprestimoId, estado }, { db: fromPrisma(tx) });
}

module.exports = { boss, FILA, iniciarFila, avisarAluno };