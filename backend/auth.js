const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');
const prisma = require('./db');
const { errors } = require('./errors');
const { corpoValido, camposInesperados } = require('./validacao');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CUSTO_BCRYPT = 12;

// hash de uma password que não existe: quando o email não está registado,
// o login faz na mesma uma comparação bcrypt e demora o mesmo tempo
const HASH_FALSO = bcrypt.hashSync('password-que-nao-existe', CUSTO_BCRYPT);

// limite de tentativas no registo e no login (por IP)
const limiteAuth = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) =>
        errors(res, 429, 'Demasiados pedidos', 'Demasiadas tentativas. Tente novamente mais tarde.')
});

// MIDDLEWARE ///////////////////////////////////////

// exige um JWT válido no cabeçalho Authorization: Bearer <token>
async function autenticar(req, res, next) {
    const [tipo, token] = (req.get('Authorization') || '').split(' ');

    if (tipo !== 'Bearer' || !token) {
        return errors(res, 401, 'Não autenticado', 'Credencial em falta');
    }

    let payload;
    try {
        // valida assinatura, algoritmo permitido e expiração (exp)
        payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
        return errors(res, 401, 'Não autenticado', 'Credencial inválida ou expirada');
    }

    // o token diz quem é; o papel lê-se da base de dados, para uma mudança valer logo
    const user = await prisma.user.findUnique({
        where: { id: Number(payload.sub) },
        select: { id: true, role: true }
    });

    if (!user) {
        return errors(res, 401, 'Não autenticado', 'Credencial inválida ou expirada');
    }

    req.user = user;
    next();
}

// exige um dos papéis indicados (usar depois de autenticar)
function exigirPapel(...papeis) {
    return (req, res, next) => {
        if (!req.user || !papeis.includes(req.user.role)) {
            return errors(res, 403, 'Acesso recusado', 'Não tem permissão para esta operação');
        }
        next();
    };
}

// VALIDAÇÃO ///////////////////////////////////////

function validarCredenciais(body, permitidos) {
    if (!corpoValido(body)) {
        return { erro: 'Corpo do pedido inválido' };
    }

    // allowlist: só email e password (ex.: "role": "ADMIN" é recusado)
    const extra = camposInesperados(body, permitidos)
    if (extra.length > 0) {
        return { erro: `Campos não permitidos: ${extra.join(', ')}` };
    }

    const { email, password } = body;

    if (typeof email !== 'string' || typeof password !== 'string') {
        return { erro: 'email e password são obrigatórios e devem ser texto' };
    }

    const emailNormalizado = email.trim().toLowerCase();

    if (emailNormalizado.length > 254 || !EMAIL_REGEX.test(emailNormalizado)) {
        return { erro: 'email inválido' };
    }

    return { email: emailNormalizado, password };
}

function validarPassword(password) {
    // o bcrypt só usa os primeiros 72 bytes
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
        return 'A password deve ter entre 8 e 72 caracteres';
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return 'A password deve ter letras e números';
    }
    return null;
}

// ROTAS ///////////////////////////////////////

const router = express.Router();

// POST /api/auth/register (cria sempre um ALUNO)
router.post('/register', limiteAuth, async (req, res) => {
    const dados = validarCredenciais(req.body, ['nome', 'email', 'password']);
    if (dados.erro) {
        return errors(res, 400, 'Pedido inválido', dados.erro);
    }

    const { nome } = req.body;
    if (typeof nome !== 'string' || nome.trim() === '' || nome.trim().length > 100) {
        return errors(res, 400, 'Pedido inválido', 'nome é obrigatório e deve ter até 100 caracteres');
    }

    const erroPassword = validarPassword(dados.password);
    if (erroPassword) {
        return errors(res, 400, 'Pedido inválido', erroPassword);
    }

    try {
        const user = await prisma.user.create({
            data: {
                nome: nome.trim(),
                email: dados.email,
                passwordHash: await bcrypt.hash(dados.password, CUSTO_BCRYPT),
                role: 'ALUNO' // o papel é decidido pelo servidor
            },
            select: { id: true, nome: true, email: true, role: true } // nunca devolve o passwordHash
        });

        res.location('/api/auth/me');
        return res.status(201).json(user);
    } catch (err) {
        if (err.code === 'P2002') {
            return errors(res, 409, 'Conflito', 'Este email já está registado');
        }
        throw err;
    }
});

// POST /api/auth/login
router.post('/login', limiteAuth, async (req, res) => {
    const dados = validarCredenciais(req.body, ['email', 'password']);
    if (dados.erro) {
        return errors(res, 400, 'Pedido inválido', dados.erro);
    }

    const user = await prisma.user.findUnique({ where: { email: dados.email } });
    const passwordCerta = await bcrypt.compare(dados.password, user ? user.passwordHash : HASH_FALSO);

    // a mesma mensagem para email inexistente e password errada (sem enumeração)
    if (!user || !passwordCerta) {
        return errors(res, 401, 'Não autenticado', 'Credenciais inválidas');
    }

    // só leva o id (sub); nada de dados sensíveis
    const token = jwt.sign({}, config.jwtSecret, {
        subject: String(user.id),
        expiresIn: config.jwtExpiresIn,
        algorithm: 'HS256'
    });

    return res.status(200).json({
        token,
        tokenType: 'Bearer',
        expiresIn: config.jwtExpiresIn,
        user: { id: user.id, nome: user.nome, email: user.email, role: user.role }
    });
});

// GET /api/auth/me (dados do utilizador autenticado)
router.get('/me', autenticar, async (req, res) => {
    const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, nome: true, email: true, role: true }
    });
    if (!user) {
        return errors(res, 401, 'Não autenticado', 'Credencial inválida ou expirada');
    }

    return res.status(200).json(user);
});

module.exports = { router, autenticar, exigirPapel, validarPassword, EMAIL_REGEX, CUSTO_BCRYPT };
