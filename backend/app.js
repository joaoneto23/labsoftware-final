const express = require('express');
const { errors } = require('./errors');

const app = express();

app.use(express.json({ limit: '10kb' }));

// rota para confirmar que a API está a funcionar
app.get('/api/estado', (req, res) => {
    res.json({ estado: 'ok' });
});

// rota inexistente
app.use((req, res) => {
    return errors(res, 404, 'Não encontrado', 'Rota não existe');
});

module.exports = app;