const express = require('express');
const { errors } = require('./errors');

const app = express();

app.use(express.json({ limit: '10kb' }));
app.use('/api/auth', require('./auth').router);
app.use('/api/equipamentos', require('./routes/equipamentos'));
app.use('/api/emprestimos', require('./routes/emprestimos'));

// rota para confirmar que a API está a funcionar
app.get('/api/estado', (req, res) => {
    res.json({ estado: 'ok' });
});

// rota inexistente
app.use((req, res) => {
    return errors(res, 404, 'Não encontrado', 'Rota não existe');
});

// erros inesperados: não mostra detalhes a quem fez o pedido
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return errors(res, 400, 'Pedido inválido', 'JSON malformatado');
    }
    console.error('Erro interno:', err.name, err.code ?? '');

    // erros do Prisma
    if (err.code === 'P2025') {
        return errors(res, 404, 'Não encontrado', 'Registo não encontrado');
    }
    if (err.code === 'P2002') {
        return errors(res, 409, 'Conflito', 'Já existe um registo com esse valor');
    }
    if (err.code === 'P2003') {
        return errors(res, 409, 'Conflito', 'O registo está a ser usado por outros');
    }

    return errors(res, 500, 'Erro inesperado', 'Erro interno');
});

module.exports = app;