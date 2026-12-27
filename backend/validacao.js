const { errors } = require('./errors');

const LIMITE_POR_DEFEITO = 10;
const LIMITE_MAXIMO = 50;

// id inteiro positivo, até ao máximo de um Int na base de dados
function valido(valor) {
    return /^[1-9]\d*$/.test(valor) && Number(valor) <= 2147483647;
}

// lê ?page e ?limit; se forem inválidos responde 400 e devolve null
function lerPaginacao(req, res) {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? LIMITE_POR_DEFEITO);

    if (!Number.isInteger(page) || page < 1 || page > 1000000) {
        errors(res, 400, 'Pedido inválido', 'page deve ser um inteiro positivo');
        return null;
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMITE_MAXIMO) {
        errors(res, 400, 'Pedido inválido', `limit deve estar entre 1 e ${LIMITE_MAXIMO}`);
        return null;
    }

    return { page, limit, skip: (page - 1) * limit };
}

// corpo do pedido é um objeto JSON
function corpoValido(body) {
    return body !== null && typeof body === 'object' && !Array.isArray(body);
}

// devolve os campos que não são permitidos 
function camposInesperados(body, permitidos) {
    return Object.keys(body).filter((campo) => !permitidos.includes(campo));
}

module.exports = { valido, lerPaginacao, corpoValido, camposInesperados };