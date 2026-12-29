import { describe, it, expect, vi, afterEach } from 'vitest';
import { equipamentosApi, authApi, definirToken, definirAoExpirar } from './api';

// simula uma resposta da API com o código e o corpo indicados
function resposta(status, corpo) {
    return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' }
    });
}

function simularFetch(status, corpo) {
    const fetchMock = vi.fn(async () => resposta(status, corpo));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

afterEach(() => {
    vi.unstubAllGlobals();
    definirToken(null);
    definirAoExpirar(null);
});

describe('camada de serviço (api.js)', () => {

    it('listar faz GET e devolve os dados', async () => {
        const lista = [{ id: 1, name: 'Item1' }];
        const fetchMock = simularFetch(200, lista);

        const dados = await equipamentosApi.listar();

        expect(dados).toEqual(lista);
        expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/equipamentos$/);
        expect(fetchMock.mock.calls[0][1].method).toBe('GET');
    });

    it('listar envia o filtro name sem espaços e ignora filtros vazios', async () => {
        const fetchMock = simularFetch(200, []);

        await equipamentosApi.listar({ name: '  item  ', sort: '' });

        expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/equipamentos\?name=item$/);
    });

    it('criar faz POST com o corpo em JSON', async () => {
        const novo = { name: 'Projetor', state: 'disponivel' };
        const fetchMock = simularFetch(201, { id: 5, ...novo });

        const criado = await equipamentosApi.criar(novo);

        const [url, opcoes] = fetchMock.mock.calls[0];
        expect(url).toMatch(/\/api\/equipamentos$/);
        expect(opcoes.method).toBe('POST');
        expect(opcoes.headers['Content-Type']).toBe('application/json');
        expect(JSON.parse(opcoes.body)).toEqual(novo);
        expect(criado.id).toBe(5);
    });

    it('remover devolve null quando a API responde 204', async () => {
        simularFetch(204);

        await expect(equipamentosApi.remover(1)).resolves.toBeNull();
    });

    it('409 mostra a mensagem (detail) devolvida pela API', async () => {
        simularFetch(409, { status: 409, title: 'Conflito', detail: 'Já existe um equipamento com esse nome' });

        await expect(equipamentosApi.criar({ name: 'Equip 1', state: 'disponivel' }))
            .rejects.toMatchObject({ status: 409, message: 'Já existe um equipamento com esse nome' });
    });

    it('404 dá uma mensagem de registo não encontrado', async () => {
        simularFetch(404, { status: 404, title: 'Não encontrado', detail: 'id inexistente' });

        await expect(equipamentosApi.obter(999999))
            .rejects.toMatchObject({ status: 404, message: 'O registo não foi encontrado.' });
    });

    it('500 não expõe detalhes técnicos', async () => {
        simularFetch(500, { status: 500, title: 'Erro inesperado', detail: 'PrismaClientKnownRequestError ...' });

        const erro = await equipamentosApi.listar().catch((e) => e);

        expect(erro.status).toBe(500);
        expect(erro.message).not.toContain('Prisma');
    });

    it('API desligada dá erro de ligação (network)', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));

        await expect(equipamentosApi.listar())
            .rejects.toMatchObject({ network: true, status: null });
    });
});

describe('sessão (TP5)', () => {

    it('anexa o token no cabeçalho Authorization: Bearer', async () => {
        const fetchMock = simularFetch(200, []);
        definirToken('token-de-teste');

        await equipamentosApi.listar();

        expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer token-de-teste');
        expect(fetchMock.mock.calls[0][0]).not.toContain('token-de-teste'); // nunca no URL
    });

    it('sem sessão não envia Authorization', async () => {
        const fetchMock = simularFetch(200, { page: 1, limit: 10, total: 0, items: [] });

        await equipamentosApi.listar();

        expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    });

    it('401 com token termina a sessão', async () => {
        simularFetch(401, { status: 401, title: 'Não autenticado', detail: 'Credencial inválida ou expirada' });
        const aoExpirar = vi.fn();
        definirToken('token-expirado');
        definirAoExpirar(aoExpirar);

        await expect(equipamentosApi.listar()).rejects.toMatchObject({ status: 401 });
        expect(aoExpirar).toHaveBeenCalledTimes(1);
    });

    it('login falhado (401 sem token) mostra a mensagem genérica e não termina sessão', async () => {
        simularFetch(401, { status: 401, title: 'Não autenticado', detail: 'Credenciais inválidas' });
        const aoExpirar = vi.fn();
        definirAoExpirar(aoExpirar);

        await expect(authApi.login({ email: 'a@b.pt', password: 'errada1' }))
            .rejects.toMatchObject({ status: 401, message: 'Credenciais inválidas' });
        expect(aoExpirar).not.toHaveBeenCalled();
    });

    it('403 dá uma mensagem de acesso recusado', async () => {
        simularFetch(403, { status: 403, title: 'Acesso recusado', detail: 'Não tem permissão para esta operação' });

        await expect(equipamentosApi.criar({ name: 'X', state: 'disponivel' }))
            .rejects.toMatchObject({ status: 403, message: 'Acesso recusado: não tem permissão para esta operação.' });
    });
});
