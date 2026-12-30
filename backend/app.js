const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const openapi = require('./openapi.json');
const { errors } = require('./errors');
const { router: rotasAuth, autenticar, exigirPapel } = require('./auth');

const app = express();

// só o nosso frontend pode chamar a API a partir do browser
app.use(cors({ origin: config.corsOrigin }));

// no máximo 300 pedidos por IP em cada 15 minutos
app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => errors(res, 429, 'Demasiados pedidos', 'Tente novamente mais tarde')
}));

app.use(express.json({ limit: '10kb' }));

// rota para confirmar que a API está a funcionar
app.get('/api/estado', (req, res) => {
    res.json({ estado: 'ok' });
});

app.use('/api/auth', rotasAuth);
app.use('/api/users', require('./routes/users'));
app.use('/api/equipamentos', require('./routes/equipamentos'));
app.use('/api/emprestimos', require('./routes/emprestimos'));
app.use('/api/notificacoes', require('./routes/notificacoes'));

// GraphQL: painel do técnico
app.all('/api/graphql', autenticar, exigirPapel('TECNICO', 'ADMIN'), require('./graphql'));

// documentação da API (Swagger)
app.get('/api/openapi.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));

// rota inexistente
app.use((req, res) => {
    return errors(res, 404, 'Não encontrado', 'Rota não existe');
});

// erros inesperados: não mostra detalhes a quem fez o pedido
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return errors(res, 400, 'Pedido inválido', 'JSON malformatado');
    }
    if (err.type === 'entity.too.large') {
        return errors(res, 413, 'Pedido demasiado grande', 'O corpo do pedido excede o limite');
    }

    // erros conhecidos do Prisma
    if (err.code === 'P2025') {
        return errors(res, 404, 'Não encontrado', 'Registo não encontrado');
    }
    if (err.code === 'P2002') {
        return errors(res, 409, 'Conflito', 'Já existe um registo com esse valor');
    }
    if (err.code === 'P2003') {
        return errors(res, 409, 'Conflito', 'O registo está a ser usado por outros');
    }

    console.error('Erro interno:', err.name, err.code ?? '');
    return errors(res, 500, 'Erro inesperado', 'Erro interno');
});

module.exports = app;
