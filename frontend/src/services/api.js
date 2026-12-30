const BASE_URL = import.meta.env.VITE_API_URL;

// Erro único que a interface sabe mostrar: com mensagem legível e o código HTTP
export class ApiError extends Error {
    constructor(message, { status = null, network = false } = {}) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.network = network; // true quando a API está desligada
    }
}

// SESSÃO ///////////////////////////////////////
// O token é guardado pelo AuthProvider (sessionStorage) e entregue aqui,
// para ser anexado a todos os pedidos. Nunca vai no URL.

let token = null;
let aoExpirar = null; // chamado quando a API recusa o token (401)

export function definirToken(novoToken) {
    token = novoToken;
}

export function definirAoExpirar(funcao) {
    aoExpirar = funcao;
}

// Converte os erros da API numa mensagem sem detalhes técnicos
function mensagemDeErro(status, dados) {
    if (status === 400 || status === 409) return dados?.detail || 'Pedido inválido.';
    if (status === 401) return dados?.detail || 'Sessão inválida. Inicie sessão novamente.';
    if (status === 403) return 'Acesso recusado: não tem permissão para esta operação.';
    if (status === 404) return 'O registo não foi encontrado.';
    if (status === 429) return 'Demasiados pedidos. Aguarde um pouco e tente novamente.';
    if (status >= 500) return 'Ocorreu um erro no servidor. Tente novamente mais tarde.';
    return dados?.detail || 'Ocorreu um erro inesperado.';
}

async function request(caminho, { method = 'GET', body } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const tokenEnviado = token;
    if (tokenEnviado) headers.Authorization = `Bearer ${tokenEnviado}`;

    let resposta;

    try {
        resposta = await fetch(BASE_URL + caminho, {
            method,
            headers,
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new ApiError(
            'Não foi possível ligar ao servidor. Verifique se a API está a correr e tente novamente.',
            { network: true }
        );
    }

    if (resposta.status === 204) return null; // DELETE sem corpo

    let dados = null;
    try {
        dados = await resposta.json();
    } catch {
        // resposta sem JSON
    }

    if (!resposta.ok) {
        // token expirado ou inválido: termina a sessão (não se aplica ao próprio login)
        if (resposta.status === 401 && tokenEnviado && aoExpirar) {
            aoExpirar();
        }
        throw new ApiError(mensagemDeErro(resposta.status, dados), { status: resposta.status });
    }

    return dados;
}

// só envia os parâmetros que têm valor
function paraQuery(params = {}) {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([chave, valor]) => {
        if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
            q.set(chave, String(valor).trim());
        }
    });
    const texto = q.toString();
    return texto ? '?' + texto : '';
}

// as mesmas cinco operações para cada recurso
function crud(recurso) {
    const base = '/api/' + recurso;
    return {
        listar: (params) => request(base + paraQuery(params)),
        obter: (id) => request(`${base}/${id}`),
        criar: (dados) => request(base, { method: 'POST', body: dados }),
        atualizar: (id, dados) => request(`${base}/${id}`, { method: 'PUT', body: dados }),
        remover: (id) => request(`${base}/${id}`, { method: 'DELETE' })
    };
}

export const equipamentosApi = crud('equipamentos'); // listar devolve { page, limit, total, items }

export const emprestimosApi = {
    listar: (params) => request('/api/emprestimos' + paraQuery(params)),
    pedir: (dados) => request('/api/emprestimos', { method: 'POST', body: dados }),
    // acao: cancelar, aprovar, rejeitar, entregar ou devolver
    mudar: (id, acao) => request(`/api/emprestimos/${id}/${acao}`, { method: 'PATCH' })
};

// GRAPHQL ///////////////////////////////////////
// o painel do técnico pede tudo de uma vez; em REST seriam vários pedidos

const PAINEL = `
    query Painel($estado: EstadoEmprestimo!, $page: Int) {
        painel(estado: $estado, page: $page) {
            contagens { pendente aprovado entregue emAtraso }
            page limit total
            items {
                id estado dataPrevista
                aluno { nome emCurso }
                equipamento { name state }
            }
        }
    }
`;

export async function lerPainel(estado, page) {
    const resposta = await request('/api/graphql', {
        method: 'POST',
        body: { query: PAINEL, variables: { estado, page } }
    });
    // em GraphQL os erros podem vir numa resposta 200
    if (resposta.errors) throw new ApiError(resposta.errors[0].message);
    return resposta.data.painel;
}

export const notificacoesApi = {
    listar: (params) => request('/api/notificacoes' + paraQuery(params)),
    marcarLida: (id) => request(`/api/notificacoes/${id}/lida`, { method: 'PATCH' })
};

export const usersApi = {
    listar: (params) => request('/api/users' + paraQuery(params)),
    mudarPapel: (id, role) => request(`/api/users/${id}/papel`, { method: 'PATCH', body: { role } })
};

export const authApi = {
    login: (credenciais) => request('/api/auth/login', { method: 'POST', body: credenciais }),
    registar: (credenciais) => request('/api/auth/register', { method: 'POST', body: credenciais }),
    eu: () => request('/api/auth/me')
};
